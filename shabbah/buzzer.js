// جوال المتسابق: زر واحد كبير. أول ضغطة توصل لشاشة العرض تقفل على الباقين.
const Buzzer = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ui = document.getElementById('ui'), key = Math.random().toString(36).slice(2);
  let on = false, me = null, st = null, at = 0, sent = '', leave = null;
  const load = () => { try { return JSON.parse(localStorage.getItem('shabbah.me')); } catch { return null; } };
  const save = () => { try { localStorage.setItem('shabbah.me', JSON.stringify(me)); } catch { /* بدون تخزين */ } };

  function open(back) { on = true; leave = back; me = null; sent = ''; document.body.dataset.view = 'phone'; draw(); }
  Link.on('buzz', m => { if (!on) return; const names = JSON.stringify(st?.names); st = m; at = Date.now(); if (me) draw(); else if (JSON.stringify(m.names) !== names) draw(); });
  setInterval(() => { if (on && st && Date.now() - at > 12000) { st = null; if (me) draw(); } }, 2000);

  function draw() {
    const names = st?.names || ['الفريق الأحمر', 'الفريق الفيروزي'];
    if (!me) {
      const old = ui.querySelector('#who')?.value ?? load()?.name ?? '';
      ui.className = 'phone';
      ui.innerHTML = `<section class="card join"><h2>جوال المتسابق</h2><label>اسمك<input id="who" maxlength="14" autocomplete="off" value="${esc(old)}" placeholder="مثلًا: فهد"></label><p class="ask">اختر فريقك</p><div class="two">${[1, 0].map(t => `<button class="big pick t${t}" data-t="${t}">${esc(names[t])}</button>`).join('')}</div><button class="aid" data-back>رجوع للعبة</button></section>`;
      return;
    }
    const w = st?.win, mineWin = w?.by === key, live = st?.open && st.k !== sent;
    const [cls, big, small] = !st ? ['off', 'ننتظر البداية…', 'الزر يجهز أول ما تبدأ اللعبة على الشاشة الكبيرة. لازم تكون داخل بحسابك في Claude.']
      : mineWin ? ['win', 'أنت الأول!', 'جاوب بسرعة'] : w ? ['off', w.t === me.t ? 'الدور على فريقكم' : 'الدور عليهم', w.name ? `${w.name} ضغط أول` : '']
      : live ? ['live', 'اضغط!', 'أول من يضغط يجاوب'] : st.open ? ['off', 'وصلت ضغطتك…', ''] : ['off', 'استعد', 'الزر يشتغل مع السؤال في «سباق الزر»'];
    ui.className = 'phone';
    ui.innerHTML = `<div class="ph"><span class="tag t${me.t}">${esc(names[me.t])}</span><b>${esc(me.name)}</b><button class="aid" data-change>غيّر</button></div>
      <button class="dome t${me.t} ${cls}" ${cls === 'live' ? '' : 'aria-disabled="true"'}><strong>${esc(big)}</strong><small>${esc(small)}</small></button>`;
  }
  function press() {
    if (!on || !me || !st?.open || st.k === sent) return;
    sent = st.k; Link.send('press', { k: st.k, t: me.t, name: me.name, by: key });
    navigator.vibrate?.(60); Sound.start(); Sound.play('buzz' + me.t); draw();
  }
  ui.addEventListener('pointerdown', e => { if (on && e.target.closest('.dome')) press(); });
  ui.addEventListener('click', e => {
    if (!on) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('.pick')) { me = { name: ui.querySelector('#who').value.trim() || 'متسابق', t: +b.dataset.t }; save(); Sound.start(); draw(); }
    else if ('change' in b.dataset) { me = null; draw(); }
    else if ('back' in b.dataset) { on = false; leave(); }
    else if (b.matches('.dome')) press();
  });
  return { open, get on() { return on; } };
})();
