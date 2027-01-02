// النار: كل لهب له لون فريقه. اللي متقدم ياخذ مساحة أكبر وتميل له.
const Fire = (() => {
  const cv = document.getElementById('fire'), c = cv.getContext('2d'), img = document.getElementById('camp');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HUES = [['#fff0c0', '#ff9a2e', '#e8321f'], ['#eafff6', '#27e0c8', '#087f95']];
  let S = 1, W = 0, H = 0, share = .5, goal = .5, power = .35, want = .35, puff = 0, parts = [], sparks = [], spot = { x: 0, y: 0 };

  const dot = color => {
    const k = document.createElement('canvas'); k.width = k.height = 64;
    const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, color); r.addColorStop(.5, color + 'd0'); r.addColorStop(1, color + '00');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k;
  };
  const SPR = HUES.map(h => h.map(dot));

  function fit() {
    const w = innerWidth, h = innerHeight;
    // على الجوال نوري المشهد كامل تحت ونكمّل السماء بلونها
    S = Math.max(w / 1280, Math.min(h / 720, w / 640));
    img.style.width = 1280 * S + 'px';
    img.style.left = (w - 1280 * S) / 2 + 'px';
    W = cv.width = Math.round(460 * S); H = cv.height = Math.round(760 * S);
    spot = { x: w / 2 + 1 * S, y: h - 104 * S };
    cv.style.left = spot.x - W / 2 + 'px'; cv.style.top = spot.y - H + 30 * S + 'px';
    if (still) frozen();
  }
  function step(dt) {
    share += (goal - share) * Math.min(1, dt * 2.2);
    power += (want + puff - power) * Math.min(1, dt * 4);
    puff *= Math.exp(-dt * 1.7);
    const lean = (.5 - share) * 2, n = 190 * power + 70;
    for (let i = n * dt + Math.random(); i >= 1; i--) {
      const u = Math.random(), x = (u - .5) * 150;
      parts.push({ x, y: 0, t: u < share ? 0 : 1, a: 0, l: .55 + Math.random() * .65, v: 190 + Math.random() * 230, r: 24 + Math.random() * 26, p: Math.random() * 7 });
    }
    if (Math.random() < dt * (3 + 22 * puff)) sparks.push({ x: (Math.random() - .5) * 110, y: -20, vx: (Math.random() - .5) * 90 + lean * 60, vy: -130 - Math.random() * 210, a: 0, l: 1 + Math.random(), t: Math.random() < share ? 0 : 1 });
    for (const p of parts) {
      p.a += dt / p.l;
      p.y -= p.v * dt * (.75 + power * .75);
      p.x += (-p.x * 1.5 + lean * 105 * p.a * 2 + Math.sin(p.a * 7 + p.p) * 42) * dt;
    }
    for (const p of sparks) { p.a += dt / p.l; p.x += p.vx * dt + Math.sin(p.a * 12) * .6; p.y += p.vy * dt; }
    parts = parts.filter(p => p.a < 1); sparks = sparks.filter(p => p.a < 1);
  }
  function draw() {
    c.clearRect(0, 0, W, H);
    const ox = W / 2, oy = H - 48 * S;
    // الخارج أول ثم القلب، عشان يبقى لون الفريق واضح
    for (const k of [2, 1, 0]) for (const p of parts) {
      if ((p.a < .16 ? 0 : p.a < .5 ? 1 : 2) !== k) continue;
      const r = p.r * (1 - p.a * .88) * S * (.72 + power * .55) * (k ? 1 : .62);
      c.globalAlpha = k ? Math.min(1, (1 - p.a) * 1.25) * .8 : .5;
      c.drawImage(SPR[p.t][k], ox + p.x * S - r, oy + p.y * S - r * 1.25, r * 2, r * 2.5);
    }
    for (const p of sparks) {
      c.globalAlpha = 1 - p.a; c.fillStyle = HUES[p.t][1];
      c.fillRect(ox + p.x * S, oy + p.y * S, 3 * S, 3 * S);
    }
    c.globalAlpha = 1;
  }
  function frozen() { share = goal; parts = []; sparks = []; for (let i = 0; i < 70; i++) step(.03); draw(); }

  let last = 0;
  function tick(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; step(dt); draw(); requestAnimationFrame(tick); }
  addEventListener('resize', fit);
  fit();
  if (!still) requestAnimationFrame(tick);

  return {
    // diff موجب = الفريق الأحمر متقدم
    set(diff, level) { goal = Math.max(.07, Math.min(.93, .5 + diff / 28)); want = level; if (still) frozen(); },
    puff(v) { puff = v; if (still) frozen(); },
    get spot() { return spot; }
  };
})();
