// كل الأصوات مولّدة بالكود (Web Audio)، بدون ملفات وبدون حقوق.
const Sound = (() => {
  let ctx, out, noise, muted = false, beatOn = false, beatRate = 1, beatT = 0, step = 0, loop;
  // مقام الحجاز على ري
  const HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16].map(n => 146.83 * 2 ** (n / 12));

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : .8;
    const limit = ctx.createDynamicsCompressor();
    out.connect(limit); limit.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    crackle();
    loop = setInterval(schedule, 60);
  }

  function env(t, peak, len, attack = .003) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + len);
    g.connect(out);
    return g;
  }
  function burst(t, peak, len, type, freq, q = 1, to) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    s.connect(f); f.connect(env(t, peak, len, to ? len * .4 : .003));
    s.start(t, Math.random()); s.stop(t + len + .05);
  }
  function tone(t, freq, peak, len, type = 'sine', to) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(env(t, peak, len)); o.start(t); o.stop(t + len + .05);
  }
  // وتر عود (Karplus–Strong)
  function pluck(t, freq, peak = .5, len = 1.1) {
    const sr = ctx.sampleRate, n = Math.floor(sr * len), p = Math.round(sr / freq);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i < p ? Math.random() * 2 - 1 : (d[i - p] + d[i - p + 1]) * .497;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.value = peak; s.connect(g); g.connect(out); s.start(t);
  }
  const dum = (t, v = .9) => { tone(t, 120, v, .32, 'sine', 52); burst(t, v * .25, .05, 'lowpass', 500); };
  const tak = (t, v = .3) => { burst(t, v, .06, 'bandpass', 2600, 1.2); tone(t, 420, v * .35, .06, 'triangle', 300); };
  const clap = (t, v = .3) => { for (const d of [0, .012, .025]) burst(t + d, v, .07, 'bandpass', 1500, .9); };

  function crackle() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 240; g.gain.value = .05;
    s.connect(f); f.connect(g); g.connect(out); s.start();
    (function pop() {
      if (ctx.state === 'running' && !muted) burst(ctx.currentTime, .03 + Math.random() * .1, .015 + Math.random() * .03, 'bandpass', 900 + Math.random() * 3500, 3);
      setTimeout(pop, 60 + Math.random() * 420);
    })();
  }

  // إيقاع خليجي 6/8 يتسارع مع ضيق الوقت
  function schedule() {
    if (!beatOn || ctx.state !== 'running') return;
    if (beatT < ctx.currentTime) beatT = ctx.currentTime + .05;
    while (beatT < ctx.currentTime + .16) {
      const s = step % 12;
      if (s === 0 || s === 7) dum(beatT, .42);
      if (s === 3 || s === 5 || s === 9 || s === 11) tak(beatT, .12);
      if (s === 4 || s === 10) clap(beatT, .1);
      step++; beatT += .135 / beatRate;
    }
  }

  const fx = {
    tap: t => tak(t, .25),
    tick: t => { tone(t, 1150, .16, .05, 'square'); },
    log: t => { tone(t, 190, .45, .12, 'triangle', 90); burst(t, .25, .07, 'bandpass', 700, 2); },
    whoosh: t => { burst(t, .5, .6, 'bandpass', 250, .8, 3200); dum(t + .42); dum(t + .6, .6); clap(t + .78, .4); },
    good: t => { [0, 2, 4, 7].forEach((n, i) => pluck(t + i * .085, HIJAZ[n], .55)); clap(t + .36, .4); clap(t + .52, .4); },
    bad: t => { pluck(t, HIJAZ[2] / 2, .6); pluck(t + .16, HIJAZ[1] / 2, .6); tone(t + .34, 98, .4, .55, 'sawtooth', 48); },
    flare: t => { burst(t, .65, 1.1, 'lowpass', 300, .7, 2600); dum(t + .05); },
    water: t => { burst(t, .5, 1.2, 'highpass', 5200, .7, 1400); tone(t, 700, .12, .25, 'sine', 180); },
    buzz0: t => { tone(t, 196, .3, .38, 'sawtooth'); tone(t, 294, .2, .38, 'square'); },
    buzz1: t => { tone(t, 330, .3, .38, 'sawtooth'); tone(t, 494, .2, .38, 'square'); },
    reveal: t => pluck(t, HIJAZ[Math.floor(Math.random() * 8)], .3, .6),
    wind: t => { burst(t, .5, 1.9, 'bandpass', 300, 4, 1100); burst(t + .5, .35, 1.6, 'bandpass', 900, 6, 400); },
    win: t => {
      [0, 2, 3, 4, 7, 4, 7, 9, 7].forEach((n, i) => pluck(t + i * .14, HIJAZ[n], .55, 1.4));
      for (let i = 0; i < 14; i++) { const u = t + i * .2; i % 2 ? clap(u, .35) : dum(u, .6); }
      burst(t, .5, 1.6, 'lowpass', 300, .7, 3000);
    }
  };
  return {
    start,
    get on() { return ctx?.state === 'running' && !muted; },
    play(name) { if (ctx && !muted) fx[name](ctx.currentTime + .01); },
    beat(on, rate = 1) { if (on && !beatOn) { step = 0; beatT = 0; } beatOn = on; beatRate = rate; },
    mute(v) { muted = v; if (out) out.gain.value = v ? 0 : .8; }
  };
})();
