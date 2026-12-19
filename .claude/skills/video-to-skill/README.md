<div dir="rtl">

# video-to-skill · فيديو ← مهارة 🎬

تعطي Claude رابط أي فيديو تعليمي (يوتيوب، انستقرام، تيك توك، X…) أو ملف فيديو من جهازك،
وهو يشوفه كامل: يسمع كل كلمة، ويطلّع لقطات من أوله لآخره،
وبعدين يسوي لك منه **مهارة (Skill) جاهزة** لـ Claude، يثبتها لك، ويعطيك ملف zip تشاركه مع ربعك.

- اذا بالفيديو برومبت أو إعدادات أو أرقام، يكبّرها ويقراها مثل ما هي، بدون ما يألف من عنده.
- حتى لو الفيديو ساعة كاملة يشوفه كله، ولو ما فيه ولا كلمة يتعلم من اللي صاير بالشاشة.
- آخر المهارة يكتب اسم صاحب الفيديو والرابط.

## شنو تحتاج
- **Claude Code**: من تطبيق Claude افتح تبويب **Code**، أو من الترمنال.

## التثبيت (دقيقة وحدة)
**الطريقة الأسهل:** افتح Claude Code واكتب له:

```
ثبّت هالمهارة في ~/.claude/skills: https://github.com/saoudphotos/video-to-skill
```

**أو بنفسك من الترمنال:**

```bash
git clone https://github.com/saoudphotos/video-to-skill ~/.claude/skills/video-to-skill
```

وبعدها افتح محادثة جديدة.

## أول مرة بس
اكتب له: «شيّك على أدوات مهارة الفيديو»
بيشيك على الأدوات اللي تحتاجها (ffmpeg و yt-dlp و Whisper للصوت)، واذا شي ناقص بيقول لك ويثبته بعد ما توافق.

## طريقة الاستخدام
```
سولي مهارة من هالفيديو: [حط الرابط هنا]
```
وخلاص 👌 بيشوف الفيديو كامل، ويسوي المهارة، ويثبتها لك، ويعطيك ملف zip.

## ملاحظات
- انستقرام أحياناً يطلب تسجيل دخول: Claude يستخدم تسجيل دخولك من المتصفح (يظل بجهازك). اذا طلع لك طلب سماح من الماك، اضغط **Allow**.
- الفيديوهات الطويلة (أكثر من ربع ساعة) تاخذ كم دقيقة لين يتفرغ الصوت.
- اذا الرابط ما اشتغل، نزّل الفيديو بنفسك واسحب الملف للمحادثة.

</div>

---

## English
A Claude Code skill: give it any video link (YouTube, Instagram, TikTok, X…) or a local video file. It watches the **whole** video (full Whisper transcript + keyframes across the entire timeline), reads on-screen prompts/settings/numbers exactly, then writes a ready-to-use skill (`SKILL.md` + scripts), installs it and zips it for sharing. Credits the video's creator and link at the end.

**Install**
```bash
git clone https://github.com/saoudphotos/video-to-skill ~/.claude/skills/video-to-skill
```
Then start a new Claude Code session and say: "make a skill from this video: <link>".

Requires `ffmpeg`, `yt-dlp` and a Whisper backend (mlx-whisper, faster-whisper or openai-whisper). Run `python3 scripts/watch.py --doctor` to check.

Made by [@saoudalajme](https://instagram.com/saoudalajme) · MIT License
