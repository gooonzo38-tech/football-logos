// جوال المتسابق: زر واحد كبير. أول ضغطة توصل لشاشة العرض تقفل على الباقين.
const Buzzer = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ui = document.getElementById('ui'), key = Math.random().toString(36).slice(2);
  let on = false, me = null, st = null, at = 0, sent = '', sig = '', since = 0, leave = null;
  const load = () => { try { return JSON.parse(localStorage.getItem('shabbah.me')); } catch { return null; } };
  const save = () => { try { localStorage.setItem('shabbah.me', JSON.stringify(me)); } catch { /* بدون تخزين */ } };

  function open(back) { on = true; leave = back; me = null; sent = ''; document.body.dataset.view = 'phone'; draw(); }
  Link.on('buzz', m => { if (!on) return; const { id, ...rest } = m, s = JSON.stringify(me ? rest : m.names); st = m; at = Date.now(); if (s !== sig) { sig = s; draw(); } });
  setInterval(() => { if (on && st && Date.now() - at > 12000) { st = null; sig = ''; if (me) draw(); } }, 2000);

  // الصورة عنصر ثابت ننقله مع كل رسم، عشان ما ترمش وهي تنكشف
  let pic = null;
  function picture(s) {
    const box = ui.querySelector('.pq'); if (!box || !/^[a-z]\d$/.test(s?.p || '')) return;
    if (pic?.dataset.p !== s.p) {
      pic = document.createElement('div'); pic.className = 'pic'; pic.dataset.p = s.p;
      pic.innerHTML = `<img src="art/${s.p}.jpg" alt="صورة السؤال">${s.m ? `<div class="tiles">${'<i></i>'.repeat(12)}</div>` : ''}`;
    }
    box.querySelector('small').after(pic);
    pic.querySelectorAll('.tiles i').forEach((i, n) => { i.className = s.m?.[n] === '1' ? 'off' : ''; });
  }
  function draw() {
    const names = st?.names || ['الفريق الأحمر', 'الفريق الفيروزي'];
    if (!me) {
      const old = ui.querySelector('#who')?.value ?? load()?.name ?? '';
      ui.className = 'phone';
      ui.innerHTML = `<section class="card join"><h2>جوال المتسابق</h2>${Net.solo && !Net.code ? '<label>رقم اللعبة (مكتوب على الشاشة الكبيرة)<input id="code" inputmode="numeric" maxlength="6" autocomplete="off" dir="ltr"></label>' : ''}<label>اسمك<input id="who" maxlength="14" autocomplete="off" value="${esc(old)}" placeholder="مثلًا: فهد"></label><p class="ask">اختر فريقك</p><div class="two">${[1, 0].map(t => `<button class="big pick t${t}" data-t="${t}">${esc(names[t])}</button>`).join('')}</div><button class="aid" data-back>رجوع للعبة</button></section>`;
      return;
    }
    const q = st?.ask;
    if (q && !q.done[me.t] && q.k !== sent) {
      const old = ui.querySelector('#pnum'), same = old?.dataset.k === q.k, h = q.hint[me.t];
      ui.className = 'phone';
      ui.innerHTML = `<form class="card join" id="pn"><h2>${esc(q.q)}</h2><label>رقمكم (${esc(q.unit)})<input id="pnum" data-k="${esc(q.k)}" inputmode="numeric" maxlength="6" autocomplete="off" dir="ltr" value="${same ? esc(old.value) : ''}"></label><button class="big">ثبّت الرقم</button>${h ? `<p class="hint">${esc(h)}</p>` : '<button type="button" class="aid" data-hint>عطونا هنت<small> (الحطب للنص)</small></button>'}<p class="ask">رقم واحد للفريق، فاتفقوا عليه قبل ما تثبتونه.</p></form>`;
      if (same) ui.querySelector('#pnum').focus();
      return;
    }
    const w = st?.win, mineWin = w?.by === key, live = st?.open && st.k !== sent;
    const [cls, big, small] = !st ? (Link.up ? ['off', 'أنت معنا!', 'تأكد إن اسمك طلع على الشاشة الكبيرة، وانتظر البداية.']
      : Date.now() - since < 12000 ? ['off', 'نربط جوالك…', '']
      : ['off', 'جوالك ما ارتبط', Net.solo ? 'تأكد إن اللعبة مفتوحة على الشاشة الكبيرة ورقمها صحيح. نحاول من جديد…' : 'سجّل دخولك في Claude، واطلب من صاحب اللعبة يدعوك بإيميلك من زر المشاركة. الرابط العام يفتح اللعبة بس ما يربط الجوالات.'])
      : q ? ['off', 'شوفوا الشاشة', 'أرقامكم بتطلع على الشريط']
      : mineWin ? ['win', 'أنت الأول!', 'جاوب بسرعة'] : w ? ['off', w.t === me.t ? 'الدور على فريقكم' : 'الدور عليهم', w.name ? `${w.name} ضغط أول` : '']
      : live ? ['live', 'اضغط!', 'أول من يضغط يجاوب'] : st.open ? ['off', 'وصلت ضغطتك…', ''] : st.turn === me.t ? ['mine', 'دوركم!', 'شوفوا الشاشة وجاوبوا'] : st.turn != null ? ['off', `الدور على ${names[st.turn]}`, 'استنوا دوركم'] : ['off', 'استعد', 'الزر يشتغل مع السؤال في «سباق الزر»'];
    ui.className = 'phone';
    ui.innerHTML = `<div class="ph"><span class="tag t${me.t}">${esc(names[me.t])}</span><b>${esc(me.name)}</b><button class="aid" data-change>غيّر</button></div>${st?.see?.c ? `<section class="pq"><small>${esc(st.see.c)}</small>${st.see.q ? `<p>${esc(st.see.q)}</p>` : ''}${st.see.o?.length ? `<ul>${st.see.o.map(([x, off]) => `<li${off ? ' class="x"' : ''}>${esc(x)}</li>`).join('')}</ul>` : ''}</section>` : ''}
      <button class="dome t${me.t} ${cls}${st?.see?.p ? ' mini' : ''}" ${cls === 'live' ? '' : 'aria-disabled="true"'}><strong>${esc(big)}</strong><small>${esc(small)}</small></button>`;
    picture(st?.see);
  }
  Net.onChange(() => { if (on && me) { hi(); draw(); } });
  const hi = () => { if (on && me) Link.send('hi', { t: me.t, name: me.name, by: key }); if (on && me && !st) draw(); };
  setInterval(hi, 4000);
  function press() {
    if (!on || !me || !st?.open || st.k === sent) return;
    sent = st.k; Link.send('press', { k: st.k, t: me.t, name: me.name, by: key });
    navigator.vibrate?.(60); Sound.start(); Sound.play('buzz' + me.t); draw();
  }
  ui.addEventListener('pointerdown', e => { if (on && e.target.closest('.dome')) press(); });
  ui.addEventListener('click', e => {
    if (!on) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('.pick')) {
      const c = ui.querySelector('#code');
      if (c) { const v = c.value.replace(/[٠-٩]/g, x => x.charCodeAt(0) - 1632).replace(/\D/g, ''); if (v.length !== 6) return c.focus(); Net.join(v); } me = { name: ui.querySelector('#who').value.trim() || 'متسابق', t: +b.dataset.t }; save(); since = Date.now(); Sound.start(); draw(); hi(); }
    else if ('change' in b.dataset) { me = null; draw(); }
    else if ('hint' in b.dataset) { b.disabled = true; Link.send('press', { k: st.ask.k, t: me.t, hint: 1, by: key }); }
    else if ('back' in b.dataset) { on = false; leave(); }
    else if (b.matches('.dome')) press();
  });
  ui.addEventListener('input', e => { if (on && e.target.id === 'pnum' && st?.ask) Link.send('press', { k: st.ask.k, t: me.t, num: e.target.value, draft: 1, by: key }); });
  ui.addEventListener('submit', e => {
    if (!on) return;
    e.preventDefault();
    const v = ui.querySelector('#pnum')?.value.trim();
    if (!v || !st?.ask) return;
    sent = st.ask.k; Link.send('press', { k: sent, t: me.t, num: v, by: key }); draw();
  });
  return { open, get on() { return on; } };
})();
