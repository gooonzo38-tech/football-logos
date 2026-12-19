# Skill template

Copy this into `<skill-name>/SKILL.md` and fill it from your watch timeline. Delete sections that don't apply. Write it in the user's language.

```markdown
---
name: <specific-kebab-case-name>
description: <What it does, in one sentence.> Use when <the situations / requests>, e.g. «<trigger phrase in the user's language>», «<another>», "<English trigger>", "<another>".
---

# <Readable title>

<One or two sentences: what result this skill produces and the core idea behind the method.>

## What you need
- <tools / apps / accounts / files, with versions or plans if the video named them>

## Steps
1. <Imperative instruction with the exact value from the video> (video 01:12)
2. <...>
   - <the setting / number / prompt exactly as shown on screen>

## Rules that make it work
- <the principle the creator stressed, and why>
- <...>

## Templates / prompts
<Exact prompts, commands or text formulas seen in the video, in code blocks. Long libraries go in references/.>

## Common mistakes
- <mistake the video warned about> → <fix>

## Done when
- <how to tell the result is right: a checklist the user or Claude can verify>

## Open points
- <anything the video skipped that you could not confirm; or "(added — not in the video)" notes>

## Source
Learned from "<video title>" by <creator> — <link> — watched <YYYY-MM-DD>.
```

Notes
- Timestamps like `(video 01:12)` are optional in the final skill but help the user check you.
- If the skill needs a script (ffmpeg command, file converter, batch job), put it in `scripts/` and tell Claude exactly how to run it.
- If it needs example files (a LUT, a preset, a prompt sheet), put them in `assets/` or `references/`.
