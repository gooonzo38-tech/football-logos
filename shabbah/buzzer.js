// جوال المتسابق: زر واحد كبير. أول ضغطة توصل لشاشة العرض تقفل على الباقين.
const Buzzer = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ui = document.getElementById('ui'), key = Math.random().toString(36).slice(2);
  let on = false, me = null, st = null, at = 0, sent = '', sig = '', since = 0, leave = null;
  const load = () => { try { return JSON.parse(localStorage.getItem('shabbah.me')); } catch { return null; } };
  const save = () => { try { localStorage.setItem('shabbah.me', JSON.stringify(me)); } catch { /* بدون تخزين */ } };

  function open(back) { on = true; leave = back; me = null; sent = ''; document.body.dataset.view = 'phone';
    try { me = JSON.parse(sessionStorage.getItem('shabbah.again')); sessionStorage.removeItem('shabbah.again'); } catch { me = null; }
    draw(); }
  // الشاشة الكبيرة أجدد من هالجوال: نحدّثه ونرجّعه لفريقه بدون ما يسوي شي
  function renew(v) {
    if (!Net.solo || !Net.code || !(v > VER)) return;
    try { if (me) sessionStorage.setItem('shabbah.again', JSON.stringify(me)); } catch { return; }
    history.replaceState(null, '', '#join=' + Net.code);
    if (!Fresh.reload(v)) try { sessionStorage.removeItem('shabbah.again'); } catch { /* بدون تخزين */ }
  }
  let shown = { k: '', at: 0 };
  Link.on('buzz', m => { if (!on) return; if (!m.ask) renew(m.v);
    if (m.open && m.k !== shown.k) shown = { k: m.k, at: Date.now() };
    // صاحب الشاشة يلعب من جهازه بفريقه، فأنا الفريق الثاني
    if (me && m.me === me.t) { me.t = 1 - m.me; save(); setTimeout(hi, 0); }
    const { id, ...rest } = m, s = JSON.stringify(me ? { ...rest, see: m.see && { ...m.see, m: 0 } } : m.names); st = m; at = Date.now(); if (s !== sig) { sig = s; draw(); } else if (me) picture(m.see); });
  setInterval(() => { if (on && st && Date.now() - at > 12000) { st = null; sig = ''; if (me) draw(); } }, 2000);

  const picture = Pic();
  function draw() {
    const names = st?.names || ['الفريق الأحمر', 'الفريق الفيروزي'];
    if (!me) {
      const old = ui.querySelector('#who')?.value ?? load()?.name ?? '';
      ui.className = 'phone';
      ui.innerHTML = `<section class="card join"><h2>جوال المتسابق</h2>${Net.solo && !Net.up ? `<label>رقم الجلسة (مكتوب على الشاشة الكبيرة)<input id="code" class="codein" inputmode="numeric" maxlength="7" autocomplete="off" dir="ltr" placeholder="000 000" value="${esc(ui.querySelector('#code')?.value || Net.code)}"></label>` : ''}<label>اسمك<input id="who" maxlength="14" autocomplete="off" value="${esc(old)}" placeholder="مثلًا: فهد"></label><p class="ask">اختر فريقك</p><div class="two">${[1, 0].map(t => `<button class="big pick t${t}" data-t="${t}">${esc(names[t])}</button>`).join('')}</div>${Net.solo ? '<p class="ask">ما عندك رقم جلسة؟</p><button class="big alt" data-back>ابدأ لعبة جديدة<small>ويدخل معك صاحبك برقم</small></button><div class="roles"><button class="aid" data-host>أنا المقدم</button></div>' : '<button class="aid" data-back>رجوع للعبة</button>'}</section>`;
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
    const w = st?.win, mineWin = w?.by === key, live = st?.open && st.k !== sent, s = st?.see?.c ? st.see : null, a = s?.a || [], old = !!st && !(st.v >= VER);
    // شاشة قديمة ترسل [النص، مقفل] بدون رقم الزر: نعرض النص على الأقل
    const o = (s?.o || []).map(x => typeof x[0] === 'string' ? [0, x[0], x[1]] : x);
    const can = st?.turn === me.t && (!w?.by || mineWin), pickIt = o.some(x => x[0] && !x[2]);
    const [cls, big, small] = !st ? (Link.up ? ['off', 'أنت معنا!', 'تأكد إن اسمك طلع على الشاشة الكبيرة، وانتظر البداية.']
      : Net.missing ? ['off', 'ما لقينا الجلسة', `ما فيه جلسة شغّالة برقم ${Net.code}. اضغط «غيّر» وتأكد من الرقم على الشاشة الكبيرة.`]
      : Net.blocked ? ['off', 'تعذّر الربط', 'نحاول من جديد… إذا طوّل، بدّل بين الواي فاي وبيانات الجوال.']
      : Date.now() - since < 12000 ? ['off', 'نربط جوالك…', '']
      : ['off', 'جوالك ما ارتبط', Net.solo ? 'تأكد إن اللعبة مفتوحة على الشاشة الكبيرة ورقمها صحيح. نحاول من جديد…' : 'سجّل دخولك في Claude، واطلب من صاحب اللعبة يدعوك بإيميلك من زر المشاركة. الرابط العام يفتح اللعبة بس ما يربط الجوالات.'])
      : q ? ['off', 'شوفوا الشاشة', 'أرقامكم بتطلع على الشريط']
      : s?.r ? ['off', 'كمّلوا', 'الجولة الجاية بعد شوي']
      : mineWin ? ['win', 'أنت الأول!', pickIt ? 'اضغط جوابك بسرعة' : 'جاوب بسرعة'] : w ? ['off', w.t === me.t ? 'الدور على فريقكم' : 'الدور عليهم', w.name ? `${w.name} ضغط أول` : can && pickIt ? 'اضغطوا الجواب' : '']
      : live ? ['live', 'اضغط!', 'أول من يضغط يجاوب'] : st.open ? ['off', 'وصلت ضغطتك…', ''] : st.turn === me.t ? ['mine', 'دوركم!', pickIt ? 'أول ضغطة تنحسب' : a.length ? 'أول ضغطة تنحسب' : s?.p && !o.length ? 'قولوا الجواب بصوت عالي' : 'شوفوا الشاشة وجاوبوا'] : st.turn != null ? ['off', `الدور على ${names[st.turn]}`, 'استنوا دوركم'] : ['off', 'استعد', 'الزر يشتغل مع السؤال في «سباق الزر»'];
    ui.className = 'phone';
    ui.innerHTML = `<div class="ph"><span class="tag t${me.t}">${esc(names[me.t])}</span><b>${esc(me.name)}</b><button class="aid" data-change>غيّر</button></div>${st?.sc ? `<div class="sc"><span class="t${me.t}">نقاطكم <b>${+st.sc[me.t]}</b></span><span class="t${1 - me.t}">${esc(names[1 - me.t])} <b>${+st.sc[1 - me.t]}</b></span></div>` : ''}${old ? '<p class="warn">الشاشة الكبيرة على نسخة قديمة. حدّثوا صفحتها عشان تجاوبون من الجوال.</p>' : ''}<div class="pm">${s ? `<section class="pq"><small>${esc(s.c)}</small>${s.q ? `<p>${esc(s.q)}</p>` : ''}</section>` : ''}<section class="pc">
      <button class="dome t${me.t} ${cls}${s?.p || o.length || a.length ? ' mini' : ''}" ${cls === 'live' ? '' : 'aria-disabled="true"'}><strong>${esc(big)}</strong><small>${esc(small)}</small></button>
      ${a.length ? `<div class="pa${a.length > 3 ? ' many' : ''}">${a.map(([r, x, y, now]) => `<button class="big${now ? ' now' : ''}" data-r="${r}" ${can ? '' : 'disabled'}>${esc(x)}${y ? `<small>${esc(y)}</small>` : ''}</button>`).join('')}</div>` : ''}
      ${o.length ? `<div class="po${can ? '' : ' wait'}">${o.map(([r, x, k]) => `<button class="opt ${['', '', 'yes', 'no'][k] || ''}${k === 1 ? 'x' : ''}" data-r="${r}" ${can && r && !k ? '' : 'disabled'}><span>${esc(x)}</span></button>`).join('')}</div>` : ''}</section></div>`;
    picture(s, el => ui.querySelector('.pq small')?.after(el));
  }
  Net.onChange(() => { if (on && me) { hi(); draw(); } });
  const hi = () => { if (on && me) Link.send('hi', { t: me.t, name: me.name, by: key }); if (on && me && !st) draw(); };
  setInterval(hi, 4000);
  function press() {
    if (!on || !me || !st?.open || st.k === sent) return;
    sent = st.k; Link.send('press', { k: st.k, t: me.t, name: me.name, by: key, ms: Date.now() - shown.at });
    navigator.vibrate?.(60); Sound.start(); Sound.play('buzz' + me.t); draw();
  }
  // «وقّف» تنحسب مع أول لمسة، لأن الصورة تتغيّر بسرعة
  function choose(b) {
    if (b.disabled || b.dataset.hit) return;
    b.dataset.hit = 1; b.classList.add('hit'); setTimeout(() => { delete b.dataset.hit; b.classList.remove('hit'); }, 1500);
    Link.send('press', { r: +b.dataset.r, t: me.t, by: key }); navigator.vibrate?.(40); Sound.start(); Sound.play('tap');
  }
  let down = 0;
  ui.addEventListener('pointerdown', e => { if (!on) return; down = +e.target.closest('[data-r]')?.dataset.r || 0; if (e.target.closest('.dome')) press(); const b = me && e.target.closest('.now'); if (b) choose(b); });
  ui.addEventListener('click', e => {
    if (!on) return;
    const b = e.target.closest('button'); if (!b) return;
    if (me && b.dataset.r) return e.detail && +b.dataset.r !== down ? undefined : choose(b);
    if (b.matches('.pick')) {
      const c = ui.querySelector('#code');
      if (c) { const v = c.value.replace(/[٠-٩]/g, x => x.charCodeAt(0) - 1632).replace(/\D/g, ''); if (v.length !== 6) { c.classList.add('no'); return c.focus(); } if (v !== Net.code) Net.join(v); history.replaceState(null, '', '#join=' + v); } me = { name: ui.querySelector('#who').value.trim() || 'متسابق', t: +b.dataset.t }; save(); since = Date.now(); Sound.start(); draw(); hi(); }
    else if ('change' in b.dataset) { me = null; draw(); }
    else if ('hint' in b.dataset) { b.disabled = true; Link.send('press', { k: st.ask.k, t: me.t, hint: 1, by: key }); }
    else if ('host' in b.dataset) {
      const num = ui.querySelector('#code')?.value || Net.code || '';
      ui.innerHTML = `<form class="card join" id="hostin"><h2>دخول المقدم</h2><p class="ask">اضغطوا «جهاز المقدم» على الشاشة الكبيرة، ويطلع لك الرقمين.</p><label>رقم الجلسة<input id="code" class="codein" inputmode="numeric" maxlength="7" autocomplete="off" dir="ltr" placeholder="000 000" value="${esc(num)}"></label><label>رقم المقدم<input id="pin" class="codein" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr" placeholder="0000"></label><button class="big">ادخل</button><button type="button" class="aid" data-change>رجوع</button></form>`;
    }
    else if ('back' in b.dataset) { on = false; leave(); }
    else if (b.matches('.dome')) press();
  });
  ui.addEventListener('input', e => { if (on && e.target.id === 'pnum' && st?.ask) Link.send('press', { k: st.ask.k, t: me.t, num: e.target.value, draft: 1, by: key }); });
  ui.addEventListener('submit', e => {
    if (!on) return;
    e.preventDefault();
    if (e.target.id === 'hostin') {
      const d = id => ui.querySelector(id).value.replace(/[٠-٩]/g, x => x.charCodeAt(0) - 1632).replace(/\D/g, ''), c = d('#code'), k = d('#pin');
      if (c.length !== 6) return ui.querySelector('#code').focus();
      if (k.length !== 4) return ui.querySelector('#pin').focus();
      history.replaceState(null, '', `#host=${c}.${k}`); return location.reload();
    }
    const v = ui.querySelector('#pnum')?.value.trim();
    if (!v || !st?.ask) return;
    sent = st.ask.k; Link.send('press', { k: sent, t: me.t, num: v, by: key }); draw();
  });
  return { open, get on() { return on; } };
})();
