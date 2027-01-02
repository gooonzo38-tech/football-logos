// الربط المباشر للنسخة المستقلة (خارج Claude): باركود، بدون حساب ولا إيميل.
// شاشة العرض هي المركز، وكل جهاز يتصل فيها عبر WebRTC (مكتبة PeerJS).
// المتسابق يرسل ضغطته ورقمه فقط. الأجوبة تنرسل لجهاز المقدم وحده، وما يدخل إلا برابط فيه مفتاح سري.
const Net = (() => {
  const solo = !window.claude && window.top === window, PRE = 'shabbah-ksa-';
  const hash = new URLSearchParams(location.hash.slice(1));
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 10)).join('');
  const mem = (k, make) => { try { return sessionStorage.getItem('shabbah.' + k) || (sessionStorage.setItem('shabbah.' + k, make), make); } catch { return make; } };
  let peer = null, code = '', key = '', owner = '', hub = null, up = false, tries = 0, rx = () => {}, change = () => {};
  const conns = new Set();

  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const opts = () => window.SHABBAH_PEER || {};
  const url = h => location.origin + location.pathname + '#' + h;

  /* شاشة العرض */
  async function stage() {
    if (!solo || peer) return;
    await script('vendor/peerjs.min.js'); await script('vendor/qrcode.js');
    code = mem('code', rand(6)); key = mem('key', rand(16));
    listen();
  }
  function listen() {
    peer = new Peer(PRE + code, opts());
    peer.on('open', () => { up = true; tries = 0; change(); });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch { /* يعيد المحاولة لاحقًا */ } }, 2000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { // غالبًا تحديث للصفحة والرقم القديم ما تحرر بعد
        peer.destroy(); if (++tries > 4) { code = rand(6); tries = 0; try { sessionStorage.setItem('shabbah.code', code); } catch { /* بدون تخزين */ } }
        setTimeout(listen, 1500);
      } else if (!peer.open) { up = false; change(); }
    });
    peer.on('connection', c => {
      const m = c.metadata || {}, host = m.role === 'host';
      c.on('open', () => {
        if (host && (m.key !== key || (owner && owner !== m.me))) { c.send({ topic: 'no' }); return setTimeout(() => c.close(), 500); }
        if (host) { owner = m.me; change(); }
        c.host = host; conns.add(c);
      });
      c.on('data', d => { if (conns.has(c) && d && (c.host ? d.topic === 'host' : d.topic === 'press' || d.topic === 'hi')) rx(d.topic, d.m); });
      c.on('close', () => conns.delete(c)); c.on('error', () => conns.delete(c));
    });
  }
  // رابط مقدم جديد يلغي القديم
  function newHost() {
    key = rand(16); owner = ''; try { sessionStorage.setItem('shabbah.key', key); } catch { /* بدون تخزين */ }
    conns.forEach(c => { if (c.host) c.close(); });
    return url(`host=${code}.${key}`);
  }

  /* جوال المتسابق أو جهاز المقدم */
  async function join(to, k) {
    if (!solo) return;
    code = String(to).replace(/\D/g, ''); key = k || '';
    if (!window.Peer) await script('vendor/peerjs.min.js');
    if (peer) peer.destroy();
    dial();
  }
  function dial() {
    const me = mem('me', rand(16)); let dead = false;
    const p = peer = new Peer(opts());
    const again = () => { if (dead) return; dead = true; up = false; hub = null; p.destroy(); change(); if (p === peer) setTimeout(dial, 2000); };
    const late = setTimeout(again, 15000);
    p.on('open', () => {
      const c = p.connect(PRE + code, { serialization: 'json', reliable: true, metadata: key ? { role: 'host', key, me } : { role: 'play' } });
      c.on('open', () => { clearTimeout(late); hub = c; up = true; change(); });
      c.on('data', d => { if (d?.topic === 'no') { dead = true; up = false; hub = null; Net.denied = true; change(); p.destroy(); } else if (d && (d.topic === 'buzz' || d.topic === 'stage')) rx(d.topic, d.m); });
      c.on('close', again); c.on('error', again);
    });
    p.on('error', () => { clearTimeout(late); again(); });
  }
  // الجوال يقطع الاتصال لما تنطفي شاشته: نرجع نتصل أول ما يفتح
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub && !hub.open) { hub = null; peer.destroy(); dial(); } });

  return {
    solo, hash, stage, join, newHost, denied: false,
    get up() { return up; }, get code() { return code; }, get hosted() { return !!owner; },
    joinUrl: () => url('join=' + code),
    on(r, c) { rx = r; if (c) change = c; },
    onChange(c) { change = c; },
    send(topic, m) {
      const d = { topic, m };
      if (hub) { if (hub.open && topic !== 'buzz' && topic !== 'stage') hub.send(d); return; }
      conns.forEach(c => { if (c.open && (topic === 'buzz' || (topic === 'stage' && c.host))) c.send(d); });
    },
    qr(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }
  };
})();
