// شاشة المقدم: الأجوبة والتحكم. ما تشغّل اللعبة بنفسها، بس تعرض حالة شاشة العرض وترسل لها أوامر.
const Host = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ui = document.getElementById('ui');
  let on = false, st = null, sig = '', at = 0, sure = 0, leave = null;
  const picture = Pic();
  const send = d => Link.send('host', { ...d, sid: st?.sid });
  const vals = () => Object.fromEntries([...ui.querySelectorAll('[data-in]')].map(i => [i.dataset.in, i.value]));

  function open(back) {
    on = true; st = null; sig = ''; leave = back;
    document.body.dataset.view = 'host'; ui.className = 'host'; draw(); if (Net.solo) Net.onChange(() => on && !st && draw()); Link.send('host', { do: 'hi' });
  }
  function close() { on = false; Link.send('host', { do: 'bye', sid: st?.sid }); leave(); }

  Link.on('stage', m => {
    if (!on) return;
    if (st && m.sid !== st.sid && Date.now() - at < 9000 && (st.score || !m.score)) return; // نفضّل الشاشة اللي فيها لعبة شغّالة
    if (Net.solo && m.v > VER && Fresh.reload(m.v)) return;
    const fresh = !st; st = m; at = Date.now();
    const { time, id, inp, see, ...rest } = m, s = JSON.stringify([rest, see?.p, inp?.map(i => i.r), !!time, time?.p]);
    if (fresh || s !== sig) { sig = s; draw(); }
    picture(see);
    // اللي يكتبه الفريق يوصل للمقدم أول بأول
    inp?.forEach(i => { const el = ui.querySelector(`[data-in="${i.r}"]`); if (el && el !== document.activeElement) el.value = i.v; });
    clock();
  });
  setInterval(() => {
    if (!on) return;
    Link.send('host', { do: 'hi' });
    if (st && Date.now() - at > 12000) { st = null; sig = ''; draw(); }
  }, 3000);
  setInterval(() => on && clock(), 200);
  function clock() {
    const e = ui.querySelector('#htime'); if (!e || !st?.time) return;
    const left = Math.max(0, Math.ceil(st.time.left - (st.time.p ? 0 : (Date.now() - at) / 1000)));
    e.textContent = left; e.classList.toggle('hot', left <= 5);
  }

  function draw() {
    if (!st) {
      ui.innerHTML = `<section class="card wait"><h2>شاشة المقدم</h2><p class="ask wide">${Net.denied ? 'هذا الرابط مستخدم على جهاز ثاني أو انتهى، أو رقم المقدم غلط. اضغط «جهاز المقدم» على الشاشة الكبيرة وخذ الرقم الجديد.' : Net.solo ? 'نربطك بالشاشة الكبيرة. خل اللعبة مفتوحة عليها.' : 'افتح نفس رابط اللعبة على الشاشة الكبيرة، بنفس حسابك. أول ما تفتح هناك ترتبط هنا لحالها.'}</p><p class="q">ننتظر شاشة العرض…</p><div class="two one"><button class="big alt" data-go="close">رجوع لشاشة العرض</button></div></section>`;
      return;
    }
    const { x = {}, btn = [], inp = [], names, score, time } = st;
    const opts = btn.filter(b => b.k === 'opt'), rest = btn.filter(b => b.k !== 'opt');
    const sheet = x.a || x.q || x.hint || x.cue || x.bad;
    ui.innerHTML = `
      <div class="hbar"><div><h2>${esc(st.title)}</h2><p>${score ? `الجولة ${Math.min(st.n + 1, st.total)} من ${st.total}` : 'قبل البداية'}${st.t != null ? `، الدور على <b class="tag t${st.t}">${esc(names[st.t])}</b>` : ''}</p></div>
        ${time ? `<div class="hclock"><output id="htime"></output><button class="aid" data-go="pause">${time.p ? 'كمّل الوقت' : 'وقّف الوقت'}</button><button class="aid" data-go="more">+10 ثواني</button><button class="aid" data-go="out">انتهى الوقت</button></div>` : ''}</div>
      ${st.v >= VER ? '' : '<p class="warn">الشاشة الكبيرة على نسخة قديمة. حدّث صفحتها.</p>'}
      ${st.snd ? '' : '<p class="warn">الصوت مقفل على شاشة العرض. اضغط عليها مرة وحدة عشان يشتغل.</p>'}
      <div class="hmain ${sheet ? '' : 'solo'}">
        ${sheet ? `<section class="secret">${x.a != null ? `<p>الجواب</p><strong>${esc(x.a)}</strong>` : ''}${x.bad ? `<p>ممنوع يقول</p><ul>${x.bad.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
          <dl>${[['السؤال', x.q], ['الهنت', x.hint], ['معلومة', x.note], ['دورك الحين', x.cue]].filter(r => r[1]).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl></section>` : ''}
        <section class="hctl">
          ${inp.map(i => `<label>${esc(i.l)}<input data-in="${i.r}" id="in${i.r}" value="${esc(i.v)}" ${i.num ? 'inputmode="numeric" maxlength="6" dir="ltr" autocomplete="off"' : 'maxlength="60" autocomplete="off"'}></label>`).join('')}
          ${opts.length ? `<div class="hopts">${opts.map((b, i) => `<button class="opt ${b.l === x.a ? 'yes' : ''}" data-r="${b.r}" ${b.off ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(b.l)}</span>${b.l === x.a ? '<em>الصح</em>' : ''}</button>`).join('')}</div>` : ''}
          <div class="hbtns">${rest.map(b => `<button class="${b.k === 'aid' ? 'aid' : 'big ' + esc(b.k)}" data-r="${b.r}" ${b.off ? 'disabled' : ''}>${esc(b.l)}</button>`).join('')}</div>
          ${btn.length ? '' : '<p class="ask">لحظة، الشاشة الكبيرة تعرض النتيجة…</p>'}
        </section></div>
      <div class="hfoot">${score ? [1, 0].map(t => `<div class="team t${t}"><span>${esc(names[t])}</span><button data-t="${t}" data-d="-1" aria-label="أنقص حطبة من ${esc(names[t])}">−</button><b>${score[t]}</b><button data-t="${t}" data-d="1" aria-label="زد حطبة لـ${esc(names[t])}">+</button></div>`).join('') : ''}
        <button class="aid" data-go="${score ? 'quit' : 'close'}">${!score ? 'رجوع لشاشة العرض' : Date.now() - sure < 3000 ? 'متأكد؟ اضغط مرة ثانية' : 'إنهاء اللعبة'}</button></div>`;
    picture(st.see, el => ui.querySelector('.secret')?.prepend(el));
    clock();
  }

  ui.addEventListener('click', e => {
    if (!on) return;
    const b = e.target.closest('button'); if (!b) return;
    const { r, go, t, d } = b.dataset;
    if (r) send({ do: 'click', r: +r, vals: vals() });
    else if (t) send({ do: 'score', t: +t, d: +d });
    else if (go === 'close') close();
    else if (go === 'quit') { if (sure && Date.now() - sure < 3000) { sure = 0; send({ do: 'quit' }); } else { sure = Date.now(); draw(); setTimeout(() => on && draw(), 3050); } }
    else if (go) send({ do: go });
  });
  ui.addEventListener('input', e => { if (on && e.target.dataset.in) send({ do: 'set', vals: vals() }); });
  ui.addEventListener('submit', e => { if (on) e.preventDefault(); });
  addEventListener('keydown', e => {
    if (!on || e.repeat || /INPUT|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); if (st?.time) send({ do: 'pause' }); }
    const o = ui.querySelectorAll('.hopts .opt')[+e.key - 1]; if (o && !o.disabled) o.click();
  });
  return { open, get on() { return on; } };
})();
