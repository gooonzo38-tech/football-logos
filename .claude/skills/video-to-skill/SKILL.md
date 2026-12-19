---
name: video-to-skill
description: Watches a whole video, start to finish (full transcript plus keyframes across the entire timeline), from a YouTube, Instagram, TikTok, X or other link or a local video file, then turns what the video teaches into a ready-to-use Claude skill (a skill folder with SKILL.md, installed and zipped for sharing). Use whenever the user gives a video or video link and wants a skill made from it, e.g. «سولي مهارة من هالفيديو», «حوّل هالفيديو لسكل», «شوف الفيديو كامل وسوّ منه مهارة», «علّم كلود اللي بهالفيديو», "turn this video into a skill", "make a skill from this tutorial", "learn this video and make it a skill".
---

# Video → Skill

You get a video. You **watch all of it** (hear every word, see every part) and turn what it teaches into a Claude skill someone can install and use.

Speak to the user in their language and dialect. Keep progress messages to one short line.

## 1) Watch it — run the script

```bash
python3 "<this skill's folder>/scripts/watch.py" "<video URL or file path>"
```

Options: `--lang ar` (or `en`, … default `auto`) · `--max-frames 200` · `--cookies-from-browser chrome` · `--out <folder>` · `--force` (redo transcript).
On Windows use `python` instead of `python3`. Videos over ~15 min take a few minutes to transcribe — tell the user, and run it in the background if you can.

It prints `WORKDIR` and `READ FIRST: …/WATCH.md`. The work folder holds `WATCH.md`, `transcript.txt`, `sheets/` (contact sheets, each cell labelled `#N  mm:ss`), `frames/` (full-resolution keyframes, named by time) and `manifest.json`.

**If it fails** (exit code in the error):
- **2 — missing tool**: run `watch.py --doctor`. Tell the user what's missing and the install command it printed; install only after they agree.
- **3 — login / blocked** (Instagram, private videos, YouTube "not a bot"): tell the user in one line that you'll use the login from their own browser (cookies stay on their computer; macOS may ask for Keychain access — they press *Allow*). Rerun with `--cookies-from-browser chrome` (or the browser they use: safari, firefox, edge, brave; on Windows prefer firefox).
- **4 — download failed**: update yt-dlp (`--doctor` shows how), retry once. Still failing → ask the user to save the video and give you the file path (drag the file into the chat).
- **Transcript MISSING** in WATCH.md while the video has speech → offer to install a Whisper backend (`--doctor`), then rerun with `--force`. Don't build a skill from visuals alone when the lesson is spoken.

## 2) Watch it fully — no skipping, no guessing

The whole point is that the skill comes from the video itself, not from its title or from what you already know.

1. Read **WATCH.md completely**: metadata, platform description, chapters, the full transcript (or `transcript.txt` in chunks if it's long).
2. Open **every contact sheet, in order** (`sheets/sheet_01.jpg`, `02`, …). Do not skip any.
3. **Zoom in where detail matters.** Whenever the screen shows something that must be exact — prompts, code, commands, settings/menus and their values, numbers, file names, shortcuts, URLs, on-screen lists — open the full-res frame from `frames/` at that moment. No keyframe close enough? Grab one: `python3 "<skill folder>/scripts/watch.py" --grab "<WORKDIR>" 75.5 76 81.2`.
4. **Line up sound and picture.** When the speaker says "here / like this / this button / this setting", look at the frame at that timestamp.
5. No speech (music only)? The visuals are the lesson — grab extra frames in the busy parts.

Then write yourself a private timeline: each step / rule / claim with its timestamp, and whether you **heard** it or **saw** it. Every instruction in the skill must trace back to this timeline.

## 3) Decide what the skill is

| The video is… | The skill becomes… |
|---|---|
| A tutorial / how-to | an exact step-by-step procedure with the real values, tools and order |
| A style (edit style, design look, writing or hook formula, prompt style) | the rules that produce that style + a checklist + good/bad examples |
| Tips / strategy / a framework | decision rules Claude applies to the user's own case |
| A tool or prompt demo | ready-to-run commands, scripts or prompt templates |

- Several unrelated lessons in one video → ask the user which one, or make one skill with clear sections.
- Nothing actionable (vlog, news, opinion) → say so plainly and suggest the closest useful skill; don't invent a method.
- Ask the user something only if it truly blocks you. Otherwise decide and build.

## 4) Write the skill

Create `<skill-name>/SKILL.md` (+ `references/`, `scripts/`, `assets/` only when they earn their place). Start from `references/skill-template.md`.

- **name**: lowercase `a-z`, `0-9` and `-`, max 64 chars, specific (`capcut-speed-ramp-edit`, not `video-skill`). Folder name = name.
- **description** (max 1024 chars, no `<` or `>`): what it does **and when to use it**, with real trigger phrases in the user's language **and** English. This line is how Claude decides to use the skill — make it concrete.
- **Body = instructions for Claude**, in the imperative ("Do X, then Y"). Not a summary of the video. Claude must be able to *do* the thing with only this skill.
- **Keep the creator's specifics exact**: numbers, settings, durations, prompts, commands, order of steps, tools and versions. Copy on-screen prompts/commands exactly as seen in the frames.
- **Never pass off guesses as the creator's method.** Anything you add that the video didn't show gets marked `(added — not in the video)`. If the video skipped a step you can't infer, write it as an open point.
- Deterministic parts (a command, an ffmpeg recipe, a prompt template, a checklist) go in `scripts/`, `assets/` or `references/` and SKILL.md points to them.
- Keep SKILL.md under ~300 lines; move long libraries (prompt lists, examples) to `references/`.
- Finish with a **Source** section: video title, creator, link, the date you watched it. Credit the creator. Don't paste the transcript or long quotes — rewrite in your own words.
- Write the skill in the user's language unless they ask for another.

Before you finish, check: could someone who never saw the video get the same result by following this skill? Is every value traceable to a timestamp? Fix whatever isn't.

## 5) Install, package, hand over

1. Build the folder at `~/.claude/skills/<skill-name>/` so it works right away in Claude Code (or where the user asks).
2. Validate and zip it:
   ```bash
   python3 "<this skill's folder>/scripts/package_skill.py" ~/.claude/skills/<skill-name> --out .
   ```
   Fix anything it reports. The `.zip` is for sharing; in claude.ai it is uploaded from Settings → Capabilities → Skills.
3. Tell the user, briefly: the skill's name, what it does in one line, one example sentence that triggers it, where the folder and zip are, and that a new chat picks it up.
4. Offer to delete the work folder (it holds the downloaded video and frames).
