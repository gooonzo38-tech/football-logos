#!/usr/bin/env python3
"""
watch.py - lets Claude "watch" a whole video, start to finish.

  python3 watch.py <url-or-file> [--lang auto] [--max-frames 200] [--cookies-from-browser chrome] [--out DIR]
  python3 watch.py --grab <workdir> <seconds> [<seconds> ...]     # extra full-res frames
  python3 watch.py --doctor                                       # what's installed / missing

It downloads the video (YouTube, Instagram, TikTok, X, ... via yt-dlp) or uses a local file,
transcribes the full audio with Whisper, picks keyframes across the WHOLE timeline
(an even grid + every scene cut), and builds labelled contact sheets.

Output folder (printed at the end):
  WATCH.md         start here: metadata, description, chapters, sheet index, full transcript
  transcript.txt   [mm:ss] timestamped transcript
  sheets/          contact sheets of all keyframes, labelled with timestamps
  frames/          full-resolution keyframes, named by time (f012_01m05.5s.jpg)
  manifest.json    machine-readable summary

Exit codes: 0 ok | 2 missing tool | 3 download blocked / login needed | 4 download failed | 5 bad input
Only needs Python 3.8+ and ffmpeg. yt-dlp for links, a Whisper backend for speech, Pillow for nicer sheets.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

URL_RE = re.compile(r"^https?://", re.I)
AUTH_HINTS = ("login", "log in", "sign in", "cookies", "private", "not a bot", "confirm your age",
              "rate-limit", "rate limit", "registered users", "authenticat", "http error 403",
              "http error 401", "age-restricted", "unavailable for your country")
HALLUCINATIONS = ("اشتركوا في القناة", "اشترك في القناة", "نانسي قنقر", "شكرا للمشاهدة",
                  "thanks for watching", "thank you for watching", "subtitles by", "amara.org")
VIDEO_SUFFIX_SKIP = {".json", ".part", ".vtt", ".srt", ".ytdl", ".jpg", ".png", ".webp", ".wav", ".txt", ".md"}


# ----------------------------------------------------------------------------- helpers
def log(msg: str) -> None:
    print(f"[watch] {msg}", file=sys.stderr, flush=True)


def die(code: int, msg: str) -> None:
    print(f"ERROR({code}): {msg}", file=sys.stderr, flush=True)
    sys.exit(code)


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)


def fmt_t(s: float) -> str:
    s = max(0.0, float(s))
    h, rem = divmod(int(s), 3600)
    m, sec = divmod(rem, 60)
    return f"{h}:{m:02d}:{sec:02d}" if h else f"{m:02d}:{sec:02d}"


def file_t(s: float) -> str:
    m, sec = divmod(max(0.0, s), 60)
    return f"{int(m):02d}m{sec:04.1f}s"


def need(tool: str) -> str:
    p = shutil.which(tool)
    if not p:
        die(2, f"{tool} not found. Run:  python3 {Path(__file__).name} --doctor")
    return p


def ytdlp_cmd():
    exe = shutil.which("yt-dlp")
    if exe:
        return [exe]
    if importlib.util.find_spec("yt_dlp"):
        return [sys.executable, "-m", "yt_dlp"]
    return None


def slug_for(src: str) -> str:
    h = hashlib.md5(src.encode("utf-8")).hexdigest()[:6]
    tail = src.rstrip("/").split("/")[-1].split("?")[0] if URL_RE.match(src) else Path(src).stem
    if URL_RE.match(src) and "watch" in tail and "v=" in src:
        tail = re.search(r"v=([\w-]+)", src).group(1)
    tail = re.sub(r"[^A-Za-z0-9_-]+", "-", tail).strip("-")[:40] or "video"
    return f"{tail}-{h}"


# ----------------------------------------------------------------------------- download
def find_video(work: Path):
    for p in sorted(work.glob("video.*")):
        if p.suffix.lower() not in VIDEO_SUFFIX_SKIP and not p.name.endswith(".info.json"):
            return p
    return None


def download(url: str, work: Path, browser) -> Path:
    base = ytdlp_cmd()
    if not base:
        die(2, "yt-dlp not found (needed for links). Run --doctor for the install command, "
               "or download the video yourself and pass the file path.")
    cmd = base + ["--no-playlist", "--playlist-items", "1", "--no-progress",
                  "-f", "bv*+ba/b", "-S", "res:720,ext:mp4:m4a",
                  "--merge-output-format", "mp4", "--write-info-json",
                  "-o", str(work / "video.%(ext)s")]
    if browser:
        cmd += ["--cookies-from-browser", browser]
    cmd.append(url)
    log("downloading" + (f" (with {browser} login)" if browser else "") + " ...")
    r = run(cmd)
    v = find_video(work)
    if r.returncode != 0 or not v:
        err = (r.stderr or r.stdout or "").strip()
        tail = "\n".join(err.splitlines()[-6:])
        low = err.lower()
        if any(k in low for k in AUTH_HINTS):
            die(3, "the site wants a login or blocked the download.\n" + tail +
                "\nFix: rerun with --cookies-from-browser chrome (or safari/firefox/edge/brave) - "
                "uses the browser where the user is logged in. Still blocked: update yt-dlp, "
                "or ask the user for the video file.")
        die(4, "download failed.\n" + tail +
            "\nTry: update yt-dlp (python3 -m pip install -U yt-dlp), or ask the user for the file.")
    return v


def read_info(work: Path) -> dict:
    p = next(iter(work.glob("*.info.json")), None)
    if not p:
        return {}
    try:
        j = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}
    keep = {k: j.get(k) for k in ("title", "uploader", "channel", "webpage_url", "duration",
                                  "upload_date", "extractor_key", "description", "chapters",
                                  "view_count", "like_count")}
    return {k: v for k, v in keep.items() if v not in (None, "", [])}


def fetch_subs(url: str, work: Path, lang: str, browser):
    base = ytdlp_cmd()
    if not base:
        return []
    langs = "en.*,ar.*" if lang == "auto" else f"{lang}.*,en.*"
    cmd = base + ["--skip-download", "--no-playlist", "--write-subs", "--write-auto-subs",
                  "--sub-langs", langs, "--sub-format", "vtt/best", "-o", str(work / "subs.%(ext)s")]
    if browser:
        cmd += ["--cookies-from-browser", browser]
    run(cmd + [url])
    vtts = sorted(work.glob("subs*.vtt"))
    if not vtts:
        return []
    if lang != "auto":
        vtts.sort(key=lambda p: 0 if f".{lang}" in p.name else 1)
    return parse_vtt(vtts[0])


def parse_vtt(path: Path):
    ts = re.compile(r"(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})\s+-->\s+(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})")

    def sec(h, m, s, ms):
        return int(h or 0) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000

    segs, start, end, buf, last = [], None, None, [], ""
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines() + [""]:
        m = ts.search(line)
        if m:
            start, end, buf = sec(*m.groups()[:4]), sec(*m.groups()[4:]), []
            continue
        if start is None:
            continue
        if line.strip():
            buf.append(re.sub(r"<[^>]+>", "", line).strip())
            continue
        for t in buf:
            if t and t != last:
                segs.append((start, end, t))
                last = t
        start, buf = None, []
    return segs


# ----------------------------------------------------------------------------- probe / audio
def probe(path: Path) -> dict:
    r = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)])
    if r.returncode != 0:
        die(5, f"ffprobe can't read {path}: {r.stderr.strip()[:300]}")
    j = json.loads(r.stdout or "{}")
    fmt = j.get("format", {})
    streams = j.get("streams", [])
    vs = [s for s in streams if s.get("codec_type") == "video"
          and not (s.get("disposition") or {}).get("attached_pic")]
    info = {"duration": float(fmt.get("duration") or 0), "start": float(fmt.get("start_time") or 0),
            "width": 0, "height": 0, "has_video": bool(vs),
            "has_audio": any(s.get("codec_type") == "audio" for s in streams)}
    if vs:
        v = vs[0]
        w, h = int(v.get("width") or 0), int(v.get("height") or 0)
        rot = 0
        try:
            rot = int(float((v.get("tags") or {}).get("rotate", 0)))
        except ValueError:
            pass
        for sd in v.get("side_data_list") or []:
            if "rotation" in sd:
                try:
                    rot = int(float(sd["rotation"]))
                except ValueError:
                    pass
        if abs(rot) % 180 == 90:
            w, h = h, w
        info.update(width=w, height=h)
        if not info["duration"]:
            info["duration"] = float(v.get("duration") or 0)
    return info


def extract_audio(src: Path, work: Path) -> Path:
    wav = work / "audio.wav"
    r = run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000",
             "-c:a", "pcm_s16le", str(wav)])
    if r.returncode != 0 or not wav.exists():
        log("could not extract audio: " + r.stderr.strip()[:200])
        return None
    return wav


# ----------------------------------------------------------------------------- transcription
def backends():
    found = []
    apple = platform.system() == "Darwin" and platform.machine() == "arm64"
    if apple and importlib.util.find_spec("mlx_whisper"):
        found.append("mlx-whisper")
    if importlib.util.find_spec("faster_whisper"):
        found.append("faster-whisper")
    if importlib.util.find_spec("whisper"):
        found.append("openai-whisper")
    if apple and shutil.which("mlx_whisper"):
        found.append("mlx_whisper-cli")
    if shutil.which("whisper"):
        found.append("whisper-cli")
    return found


def _cli_json(cmd, out_dir: Path):
    r = run(cmd)
    js = sorted(out_dir.glob("*.json"))
    if r.returncode != 0 or not js:
        raise RuntimeError(r.stderr.strip()[-300:])
    j = json.loads(js[0].read_text(encoding="utf-8"))
    return [(s["start"], s["end"], s["text"]) for s in j.get("segments", [])], j.get("language")


def transcribe(wav: Path, work: Path, lang: str, model):
    lang_arg = None if lang == "auto" else lang
    errors = []
    for b in backends():
        log(f"transcribing with {b} (first run downloads the model, can take a few minutes) ...")
        try:
            if b == "mlx-whisper":
                import mlx_whisper
                res = mlx_whisper.transcribe(str(wav), path_or_hf_repo=model or "mlx-community/whisper-large-v3-turbo",
                                             language=lang_arg, condition_on_previous_text=False, verbose=None)
                return b, [(s["start"], s["end"], s["text"]) for s in res["segments"]], res.get("language")
            if b == "faster-whisper":
                from faster_whisper import WhisperModel
                last = None
                for name in ([model] if model else ["large-v3-turbo", "large-v3"]):
                    try:
                        m = WhisperModel(name, device="auto", compute_type="auto")
                        segs, inf = m.transcribe(str(wav), language=lang_arg, vad_filter=True,
                                                 condition_on_previous_text=False)
                        return b, [(s.start, s.end, s.text) for s in segs], inf.language
                    except Exception as e:  # older faster-whisper doesn't know "large-v3-turbo"
                        last = e
                raise last
            if b == "openai-whisper":
                import whisper
                m = whisper.load_model(model or "turbo")
                res = m.transcribe(str(wav), language=lang_arg, fp16=False, condition_on_previous_text=False)
                return b, [(s["start"], s["end"], s["text"]) for s in res["segments"]], res.get("language")
            out = work / "_asr"
            shutil.rmtree(out, ignore_errors=True)
            out.mkdir()
            if b == "mlx_whisper-cli":
                cmd = ["mlx_whisper", str(wav), "--model", model or "mlx-community/whisper-large-v3-turbo",
                       "--output-format", "json", "--output-dir", str(out), "--condition-on-previous-text", "False"]
            else:
                cmd = ["whisper", str(wav), "--model", model or "turbo", "--output_format", "json",
                       "--output_dir", str(out), "--fp16", "False", "--condition_on_previous_text", "False"]
            if lang_arg:
                cmd += ["--language", lang_arg]
            segs, detected = _cli_json(cmd, out)
            return b, segs, detected or lang_arg
        except Exception as e:
            errors.append(f"{b}: {e}")
            log(f"{b} failed: {str(e)[:200]}")
    return None, [], ("; ".join(errors) if errors else None)


def clean_segments(segs, duration: float):
    out, prev = [], None
    for st, en, tx in segs:
        t = re.sub(r"\s+", " ", str(tx)).strip()
        if not t or t == prev:
            continue
        low = t.lower()
        if len(t) < 70 and any(h in low for h in HALLUCINATIONS):
            continue
        out.append((float(st), float(en), t))
        prev = t
    return out


# ----------------------------------------------------------------------------- frames
def pick_times(src: Path, info: dict, max_frames: int):
    dur = info["duration"] or 0
    step = max(1.0, dur / (max_frames * 0.7)) if dur else 2.0
    vf = f"scale=320:-2,select='eq(n,0)+gte(t-prev_selected_t,{step:.3f})+gt(scene,0.30)',showinfo"
    log(f"scanning the whole timeline for keyframes (grid every {step:.1f}s + scene cuts) ...")
    r = run(["ffmpeg", "-hide_banner", "-nostdin", "-hwaccel", "auto", "-i", str(src), "-map", "0:v:0",
             "-an", "-sn", "-dn", "-vf", vf, "-f", "null", "-"])
    times = [float(x) - info["start"] for x in re.findall(r"pts_time:\s*(-?[\d.]+)", r.stderr)]
    if not times:  # fallback: plain even grid
        n = max(1, min(max_frames, int(dur / step) + 1))
        times = [i * step for i in range(n)]
    times = sorted(t for t in times if t >= 0 and (not dur or t < dur))
    dedup = []
    for t in times:
        if not dedup or t - dedup[-1] >= 0.4:
            dedup.append(t)
    if len(dedup) > max_frames:
        idx = sorted({round(i * (len(dedup) - 1) / (max_frames - 1)) for i in range(max_frames)})
        dedup = [dedup[i] for i in idx]
    return dedup, step


def layout(w: int, h: int):
    a = (w / h) if h else 16 / 9
    if a < 0.8:
        return 6, 2, 250    # vertical (reels / tiktok)
    if a <= 1.25:
        return 5, 3, 296    # square-ish
    return 4, 4, 376        # landscape


SCALE_FULL = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'"


def _extract(job):
    src, t, full, thumb, tw = job
    r = run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(src),
             "-filter_complex", f"[0:v]{SCALE_FULL},split=2[a][b];[b]scale={tw}:-2[t]",
             "-map", "[a]", "-frames:v", "1", "-q:v", "3", str(full),
             "-map", "[t]", "-frames:v", "1", "-q:v", "4", str(thumb)])
    return full.exists() and thumb.exists()


def load_font(size: int):
    from PIL import ImageFont
    for f in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc",
              "/Library/Fonts/Arial.ttf", "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/segoeui.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "DejaVuSans.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except Exception:
            continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def make_sheets(thumbs, times, cols, rows, out_dir: Path):
    per = cols * rows
    sheets = []
    if importlib.util.find_spec("PIL"):
        from PIL import Image, ImageDraw
        font = load_font(18)
        tw, th = Image.open(thumbs[0]).size
        gap, lab = 6, 26
        for si in range(0, len(thumbs), per):
            chunk = list(zip(thumbs[si:si + per], times[si:si + per]))
            nr = math.ceil(len(chunk) / cols)
            sheet = Image.new("RGB", (cols * tw + (cols + 1) * gap, nr * (th + lab) + (nr + 1) * gap), "white")
            d = ImageDraw.Draw(sheet)
            for k, (p, t) in enumerate(chunk):
                r, c = divmod(k, cols)
                x, y = gap + c * (tw + gap), gap + r * (th + lab + gap)
                im = Image.open(p).convert("RGB")
                if im.size != (tw, th):
                    im = im.resize((tw, th))
                sheet.paste(im, (x, y))
                d.rectangle([x, y + th, x + tw - 1, y + th + lab - 1], fill=(18, 18, 18))
                d.text((x + 8, y + th + 3), f"#{si + k + 1}   {fmt_t(t)}", fill="white", font=font)
            p = out_dir / f"sheet_{si // per + 1:02d}.jpg"
            sheet.save(p, quality=85)
            sheets.append(p)
    else:  # no Pillow: plain ffmpeg tile, timestamps only in WATCH.md
        run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-framerate", "1", "-start_number", "1",
             "-i", str(thumbs[0].parent / "%04d.jpg"),
             "-vf", f"tile={cols}x{rows}:padding=6:margin=6:color=white", "-q:v", "3",
             str(out_dir / "sheet_%02d.jpg")])
        sheets = sorted(out_dir.glob("sheet_*.jpg"))
    return sheets


def build_frames(src: Path, info: dict, work: Path, max_frames: int):
    times, step = pick_times(src, info, max_frames)
    frames_dir, thumbs_dir, sheets_dir = work / "frames", work / "_thumbs", work / "sheets"
    for d in (frames_dir, thumbs_dir, sheets_dir):
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True)
    cols, rows, tw = layout(info["width"], info["height"])
    jobs = [(src, t, frames_dir / f"_{i:04d}.jpg", thumbs_dir / f"_{i:04d}.jpg", tw) for i, t in enumerate(times)]
    log(f"extracting {len(jobs)} keyframes ...")
    with ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as ex:
        ok = list(ex.map(_extract, jobs))
    frames, thumbs, kept = [], [], []
    for (job, good) in zip(jobs, ok):
        if not good:
            continue
        n = len(kept) + 1
        f = frames_dir / f"f{n:03d}_{file_t(job[1])}.jpg"
        th = thumbs_dir / f"{n:04d}.jpg"
        job[2].rename(f)
        job[3].rename(th)
        frames.append(f)
        thumbs.append(th)
        kept.append(job[1])
    if not frames:
        die(5, "could not extract any frames from the video.")
    sheets = make_sheets(thumbs, kept, cols, rows, sheets_dir)
    shutil.rmtree(thumbs_dir, ignore_errors=True)
    per = cols * rows
    sheet_index = []
    for si, sp in enumerate(sheets):
        cells = list(range(si * per, min(len(kept), (si + 1) * per)))
        if not cells:
            continue
        sheet_index.append({"file": f"sheets/{sp.name}", "from": kept[cells[0]], "to": kept[cells[-1]],
                            "cells": [{"n": c + 1, "t": round(kept[c], 2)} for c in cells]})
    frame_list = [{"n": i + 1, "t": round(t, 2), "file": f"frames/{f.name}"} for i, (t, f) in enumerate(zip(kept, frames))]
    return frame_list, sheet_index, step, (cols, rows)


# ----------------------------------------------------------------------------- report
def write_report(work: Path, source: str, video: Path, info: dict, meta: dict, asr: dict,
                 segs, frames, sheets, step, grid):
    lines = ["# WATCH REPORT", ""]
    title = meta.get("title") or video.stem
    lines += [f"- **Title:** {title}"]
    who = meta.get("uploader") or meta.get("channel")
    if who:
        lines.append(f"- **Creator:** {who}")
    lines.append(f"- **Source:** {meta.get('webpage_url') or source}")
    if meta.get("upload_date"):
        u = str(meta["upload_date"])
        lines.append(f"- **Published:** {u[:4]}-{u[4:6]}-{u[6:8]}")
    orient = "vertical" if info["height"] > info["width"] else "landscape" if info["width"] > info["height"] else "square"
    lines.append(f"- **Duration:** {fmt_t(info['duration'])}  |  **Video:** {info['width']}x{info['height']} ({orient})"
                 f"  |  **Audio:** {'yes' if info['has_audio'] else 'NO'}")
    if asr.get("backend"):
        lines.append(f"- **Transcript:** {asr['backend']}, language `{asr.get('language')}`, {len(segs)} segments")
    elif info["has_audio"]:
        lines.append("- **Transcript:** MISSING - no Whisper backend worked. Run `watch.py --doctor`, install one, rerun. "
                     + (f"(errors: {asr.get('error')})" if asr.get("error") else ""))
    else:
        lines.append("- **Transcript:** none (video has no audio) - the visuals are the whole lesson.")
    lines.append(f"- **Keyframes:** {len(frames)} (even grid every ~{step:.1f}s + every scene cut) "
                 f"in {len(sheets)} contact sheets ({grid[0]} per row, read left to right, top to bottom)")
    lines += ["", f"Work folder: `{work}`", ""]

    if meta.get("description"):
        d = meta["description"].strip()
        lines += ["## Description (from the platform)", "", d[:5000] + (" ..." if len(d) > 5000 else ""), ""]
    if meta.get("chapters"):
        lines += ["## Chapters", ""]
        lines += [f"- {fmt_t(c.get('start_time', 0))} {c.get('title', '')}" for c in meta["chapters"]]
        lines.append("")

    lines += ["## Contact sheets - view ALL of them, in order", ""]
    for s in sheets:
        cells = ", ".join(f"#{c['n']} {fmt_t(c['t'])}" for c in s["cells"])
        lines.append(f"- `{s['file']}`  {fmt_t(s['from'])} -> {fmt_t(s['to'])}  ({cells})")
    lines += ["", "Full-resolution frame for cell #N: `frames/fNNN_*.jpg`. Need a moment that has no keyframe? "
              f"`python3 \"{Path(__file__).resolve()}\" --grab \"{work}\" <seconds> ...`", ""]

    body = "\n".join(f"[{fmt_t(s)}] {t}" for s, e, t in segs)
    if segs:
        if len(body) <= 60000:
            lines += ["## Full transcript", "", body, ""]
        else:
            lines += ["## Full transcript", "", f"Long transcript ({len(body)} chars) - read `transcript.txt` "
                      "completely, in chunks, before writing anything.", ""]
    (work / "WATCH.md").write_text("\n".join(lines), encoding="utf-8")
    (work / "transcript.txt").write_text(body + ("\n" if body else ""), encoding="utf-8")
    (work / "transcript.json").write_text(json.dumps([{"start": round(s, 2), "end": round(e, 2), "text": t}
                                                      for s, e, t in segs], ensure_ascii=False, indent=1), encoding="utf-8")
    man = {"source": source, "video": str(video), "work": str(work), "watched_on": date.today().isoformat(),
           **info, "meta": {k: v for k, v in meta.items() if k != "description"},
           "transcript": asr, "frames": frames, "sheets": sheets}
    (work / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding="utf-8")


# ----------------------------------------------------------------------------- grab / doctor
def grab(workdir: str, times):
    work = Path(workdir).expanduser()
    man = json.loads((work / "manifest.json").read_text(encoding="utf-8"))
    src, out = man["video"], work / "grabs"
    out.mkdir(exist_ok=True)
    scale = "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))'"
    for t in times:
        p = out / f"g_{file_t(t)}.jpg"
        run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", src, "-frames:v", "1",
             "-vf", scale, "-q:v", "2", str(p)])
        print(p if p.exists() else f"FAILED at {t}s")


def doctor():
    sysname, arm = platform.system(), platform.machine() in ("arm64", "aarch64")
    ok = lambda b: "OK " if b else "-- "  # noqa: E731
    print(f"System: {sysname} {platform.machine()} | Python {platform.python_version()} ({sys.executable})\n")
    ff = bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))
    print(f"{ok(ff)}ffmpeg + ffprobe   (required)")
    yd = ytdlp_cmd()
    ver, old = "", False
    if yd:
        ver = run(yd + ["--version"]).stdout.strip()
        try:
            y, m, d = (int(x) for x in ver.split(".")[:3])
            old = (date.today() - date(y, m, d)).days > 60
        except Exception:
            pass
    print(f"{ok(bool(yd))}yt-dlp {ver}   (needed for links)" + ("   <- OLD, update it" if old else ""))
    js = shutil.which("deno") or shutil.which("node")
    print(f"{ok(bool(js))}deno/node   (yt-dlp uses it for YouTube)")
    bk = backends()
    print(f"{ok(bool(bk))}whisper backend: {', '.join(bk) if bk else 'none'}   (needed to hear speech)")
    pil = bool(importlib.util.find_spec("PIL"))
    print(f"{ok(pil)}Pillow   (optional: timestamp labels on contact sheets)")

    py = "python3" if sysname != "Windows" else "python"
    asr_pkg = "mlx-whisper" if (sysname == "Darwin" and arm) else "faster-whisper"
    fixes = []
    if sysname == "Darwin":
        if not ff:
            fixes.append("brew install ffmpeg            (no Homebrew? https://brew.sh)")
        if not yd:
            fixes.append("brew install yt-dlp")
        if not js:
            fixes.append("brew install deno")
    elif sysname == "Windows":
        if not ff:
            fixes.append("winget install --id Gyan.FFmpeg -e")
        if not yd:
            fixes.append("winget install --id yt-dlp.yt-dlp -e")
        if not js:
            fixes.append("winget install --id DenoLand.Deno -e")
    else:
        if not ff:
            fixes.append("sudo apt install ffmpeg        (or your distro's package manager)")
        if not yd:
            fixes.append(f"{py} -m pip install -U yt-dlp")
        if not js:
            fixes.append("curl -fsSL https://deno.land/install.sh | sh")
    if old:
        fixes.append(f"{py} -m pip install -U yt-dlp      (or: brew upgrade yt-dlp / yt-dlp -U)")
    if not bk:
        fixes.append(f"{py} -m pip install -U {asr_pkg}"
                     + ("      (pip refuses 'externally-managed'? use:  pipx install mlx-whisper)" if asr_pkg == "mlx-whisper" else ""))
    if not pil:
        fixes.append(f"{py} -m pip install -U pillow")
    print("\n" + ("READY" if ff and bk else "MISSING REQUIRED TOOLS") + ("" if not fixes else "\nTo install:\n  " + "\n  ".join(fixes)))


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description="Let Claude watch a whole video: transcript + keyframes + contact sheets.")
    ap.add_argument("source", nargs="?", help="video URL or local file path")
    ap.add_argument("--out", help="work folder (default: system temp / video-to-skill / <id>)")
    ap.add_argument("--lang", default="auto", help="speech language code (ar, en, ...) or auto")
    ap.add_argument("--max-frames", type=int, default=200)
    ap.add_argument("--model", help="override the Whisper model")
    ap.add_argument("--cookies-from-browser", dest="browser", help="chrome | safari | firefox | edge | brave ...")
    ap.add_argument("--force", action="store_true", help="redo the transcript even if one exists")
    ap.add_argument("--doctor", action="store_true", help="check installed tools and print install commands")
    ap.add_argument("--grab", nargs="+", metavar=("WORKDIR", "SECONDS"), help="extract extra frames")
    a = ap.parse_args()

    if a.doctor:
        return doctor()
    if a.grab:
        need("ffmpeg")
        return grab(a.grab[0], [float(x) for x in a.grab[1:]])
    if not a.source:
        ap.error("give a video URL or file path")
    need("ffmpeg")
    need("ffprobe")

    src = a.source.strip().strip("'\"")
    is_url = bool(URL_RE.match(src))
    if not is_url:
        p = Path(os.path.expanduser(src))
        if not p.exists():
            die(5, f"file not found: {p}")
        src = str(p.resolve())
    work = Path(a.out).expanduser() if a.out else Path(tempfile.gettempdir()) / "video-to-skill" / slug_for(src)
    work.mkdir(parents=True, exist_ok=True)

    if is_url:
        video = find_video(work) or download(src, work, a.browser)
        meta = read_info(work)
    else:
        video, meta = Path(src), {"title": Path(src).stem}
    info = probe(video)
    if not info["duration"]:
        log("warning: unknown duration")

    # 1) hear it: full transcript
    segs, asr = [], {}
    cached = work / "transcript.json"
    if cached.exists() and not a.force and (work / "manifest.json").exists():
        segs = [(s["start"], s["end"], s["text"]) for s in json.loads(cached.read_text(encoding="utf-8"))]
        asr = json.loads((work / "manifest.json").read_text(encoding="utf-8")).get("transcript", {})
        log("reusing existing transcript (use --force to redo)")
    elif info["has_audio"]:
        wav = extract_audio(video, work)
        backend, raw, lang_or_err = transcribe(wav, work, a.lang, a.model) if wav else (None, [], None)
        if backend:
            segs, asr = clean_segments(raw, info["duration"]), {"backend": backend, "language": lang_or_err}
        else:
            asr = {"error": lang_or_err or "no Whisper backend installed"}
            if is_url:
                log("no Whisper backend - trying the platform's subtitles instead ...")
                subs = fetch_subs(src, work, a.lang, a.browser)
                if subs:
                    segs, asr = clean_segments(subs, info["duration"]), {"backend": "platform subtitles", "language": a.lang}
        if wav and wav.exists():
            wav.unlink()

    # 2) see it: keyframes across the whole timeline + contact sheets
    frames, sheets, step, grid = ([], [], 0, (0, 0))
    if info["has_video"]:
        frames, sheets, step, grid = build_frames(video, info, work, max(12, a.max_frames))

    write_report(work, a.source, video, info, meta, asr, segs, frames, sheets, step, grid)
    print(f"WORKDIR: {work}")
    print(f"READ FIRST: {work / 'WATCH.md'}")
    print(f"duration {fmt_t(info['duration'])} | {info['width']}x{info['height']} | "
          f"transcript: {asr.get('backend') or 'MISSING'} ({len(segs)} segments) | "
          f"{len(frames)} keyframes | {len(sheets)} contact sheets")
    if info["has_audio"] and not segs:
        print("WARNING: no transcript. Run --doctor, install a Whisper backend, then rerun with --force.")


if __name__ == "__main__":
    main()
