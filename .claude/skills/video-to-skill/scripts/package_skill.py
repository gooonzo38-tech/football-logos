#!/usr/bin/env python3
"""
package_skill.py - validate a skill folder and zip it for sharing / claude.ai upload.

  python3 package_skill.py <skill-folder> [--out DIR]

Checks: SKILL.md exists, frontmatter has a valid `name` and `description`,
name matches the folder, description length and characters. Writes <name>.zip
(containing <name>/...) into --out (default: current folder).
"""
import argparse
import re
import sys
import zipfile
from pathlib import Path

SKIP = {".DS_Store", "__pycache__", ".git", "Thumbs.db"}


def frontmatter(text: str) -> dict:
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end < 0:
        return {}
    fm, key, out = text[3:end].strip("\n").splitlines(), None, {}
    for line in fm:
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            out[key] = "" if val in (">", "|", ">-", "|-") else val.strip("'\"")
        elif key and line.startswith((" ", "\t")):
            out[key] = (out[key] + " " + line.strip()).strip()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--out", default=".")
    a = ap.parse_args()
    folder = Path(a.folder).expanduser().resolve()
    errors, warns = [], []
    skill_md = folder / "SKILL.md"
    if not skill_md.exists():
        sys.exit(f"ERROR: {skill_md} not found")
    text = skill_md.read_text(encoding="utf-8")
    fm = frontmatter(text)
    name, desc = fm.get("name", ""), fm.get("description", "")
    if not fm:
        errors.append("SKILL.md must start with a --- frontmatter block (name, description)")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name or "") or len(name) > 64:
        errors.append(f"name '{name}' must be lowercase a-z, 0-9 and single hyphens, max 64 chars")
    if name in ("anthropic", "claude") or "anthropic" in name or "claude" in name.split("-"):
        warns.append("avoid 'claude' / 'anthropic' in the name - some places reject it")
    if not desc:
        errors.append("description is empty")
    if len(desc) > 1024:
        errors.append(f"description is {len(desc)} chars (max 1024)")
    if "<" in desc or ">" in desc:
        errors.append("description must not contain < or >")
    if name and folder.name != name:
        warns.append(f"folder is '{folder.name}' but name is '{name}' - the zip uses '{name}/'")
    body_lines = text.count("\n")
    if body_lines > 500:
        warns.append(f"SKILL.md is {body_lines} lines - move long parts into references/")
    for w in warns:
        print("WARN:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        sys.exit(1)

    out_dir = Path(a.out).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    zpath = out_dir / f"{name}.zip"
    n = 0
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(folder.rglob("*")):
            if p.is_dir() or any(part in SKIP for part in p.parts) or p.suffix == ".pyc":
                continue
            z.write(p, f"{name}/{p.relative_to(folder).as_posix()}")
            n += 1
    print(f"OK: {name} - {n} files -> {zpath}")


if __name__ == "__main__":
    main()
