// رقم النسخة: زِده مع كل تعديل يغيّر الرسائل بين الأجهزة، فالجهاز القديم يتحدّث لحاله
const VER = 7;
const Fresh = {
  // نحدّث الصفحة مرة وحدة بس لكل نسخة، عشان ما تدخل في دوامة
  reload(v) {
    try { if (+sessionStorage.getItem('shabbah.ver') >= v) return false; sessionStorage.setItem('shabbah.ver', v); } catch { return false; }
    location.reload(); return true;
  },
  // شاشة العرض تسأل الموقع: فيه نسخة أجدد؟
  async check() {
    try { const v = +(await (await fetch('link.js', { cache: 'no-store' })).text()).match(/VER = (\d+)/)[1]; return v > VER ? v : 0; } catch { return 0; }
  }
};
// الربط بين شاشة العرض وشاشة المقدم وجوالات المتسابقين.
// stage/host: أجوبة وأوامر، ونقبلها فقط من نفس الحساب، فالمتسابق ما تظهر له ولا يقدر يتحكم.
// buzz: حالة الزر لكل الموجودين. press: ضغطة المتسابق (ترسل كـpresence لأنها متاحة لأي مشاهد).
// نافذتين على نفس الجهاز ترتبط عبر BroadcastChannel.
const Link = (() => {
  const subs = { stage: [], host: [], buzz: [], press: [], hi: [] }, seen = new Set();
  let room = null, bc = null, mine = {};
  const rx = (topic, m) => {
    if (!m || typeof m !== 'object' || !subs[topic] || seen.has(m.id)) return;
    seen.add(m.id); if (seen.size > 400) seen.delete(seen.values().next().value);
    subs[topic].forEach(f => f(m));
  };
  try { bc = new BroadcastChannel('shabbah'); bc.onmessage = e => rx(e.data?.topic, e.data?.m); } catch { /* غير مدعوم */ }
  window.claude?.use?.('room').then(r => {
    if (!r) return;
    room = r;
    const gone = () => { room = null; };
    for (const topic of ['stage', 'host']) r.on(topic, m => { if (m.isMe && !m.sameTab) rx(topic, m.data); }, gone);
    r.on('buzz', m => { if (!m.sameTab) rx('buzz', m.data); }, gone);
    r.onPeers(c => [...c.joined, ...c.updated].forEach(p => { if (!p.sameTab) for (const t of ['press', 'hi']) if (p.presence[t]) rx(t, p.presence[t]); }), gone);
    if (Object.keys(mine).length) r.presence(mine).catch(() => {});
  }).catch(() => {});
  Net.on(rx);
  return {
    on(topic, f) { subs[topic].push(f); },
    // مرتبط بغرفة الصفحة؟ اللي يدخل برابط عام ما تربطه المنصة
    get up() { return Net.solo ? Net.up : !!room && (room.connected?.() ?? true); },
    send(topic, data) {
      const m = { ...data, v: VER, id: Math.random().toString(36).slice(2) };
      bc?.postMessage({ topic, m }); Net.send(topic, m);
      if (topic === 'press' || topic === 'hi') { mine = { ...mine, [topic]: m }; room?.presence(mine).catch(() => {}); }
      else room?.emit(topic, m).catch(() => {});
    }
  };
})();

// صورة السؤال عنصر ثابت ننقله مع كل رسم، عشان ما ترمش وهي تنكشف قطعة قطعة
const Pic = () => {
  let el = null;
  return (s, place) => {
    if (!/^[a-z]\d$/.test(s?.p || '')) return;
    if (el?.dataset.p !== s.p) {
      el = document.createElement('div'); el.className = 'pic'; el.dataset.p = s.p;
      el.innerHTML = `<img src="art/${s.p}.jpg" alt="صورة السؤال">${s.m ? `<div class="tiles">${'<i></i>'.repeat(12)}</div>` : ''}`;
    }
    place?.(el);
    el.querySelectorAll('.tiles i').forEach((i, n) => { i.className = s.m?.[n] === '1' ? 'off' : ''; });
  };
};
