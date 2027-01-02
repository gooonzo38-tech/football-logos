// الربط المباشر للنسخة المستقلة (خارج Claude): باركود، بدون حساب ولا إيميل.
// شاشة العرض هي المركز، وكل جهاز يتصل فيها عبر WebRTC (مكتبة PeerJS).
// المتسابق يرسل ضغطته ورقمه فقط. الأجوبة تنرسل لجهاز المقدم وحده، وما يدخل إلا برابط فيه مفتاح سري.
const Net = (() => {
  const solo = !window.claude && window.top === window, PRE = 'shabbah-ksa-';
  const hash = new URLSearchParams(location.hash.slice(1));
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 10)).join('');
  const mem = (k, make) => { try { return sessionStorage.getItem('shabbah.' + k) || (sessionStorage.setItem('shabbah.' + k, make), make); } catch { return make; } };
  let peer = null, code = '', key = '', pin = '', bad = 0, missing = false, blocked = false, owner = '', hub = null, up = false, tries = 0, rx = () => {}, change = () => {};
  const conns = new Set();

  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const opts = () => window.SHABBAH_PEER || {};
  const url = h => location.origin + location.pathname + '#' + h;

  /* شاشة العرض */
  async function stage() {
    if (!solo || peer) return;
    peer = { open: false }; code = mem('code', rand(6)); key = mem('key', rand(16)); pin = mem('pin', rand(4));
    // شبكة ضعيفة: نعيد طلب الملفات لين توصل
    for (;;) { try { if (!window.Peer) await script('vendor/peerjs.min.js'); if (!window.qrcode) await script('vendor/qrcode.js'); break; } catch { await new Promise(r => setTimeout(r, 2000)); } }
    listen();
  }
  function listen() {
    peer = new Peer(PRE + code, opts());
    peer.on('open', () => { up = true; tries = 0; change(); });
    peer.on('disconnected', () => { up = false; change(); if (!peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch { /* يعيد المحاولة لاحقًا */ } }, 2000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { // غالبًا تحديث للصفحة والرقم القديم ما تحرر بعد
        peer.destroy(); if (++tries > 8) { code = rand(6); tries = 0; try { sessionStorage.setItem('shabbah.code', code); } catch { /* بدون تخزين */ } }
        setTimeout(listen, 1500);
      } else if (!peer.open) {
        up = false; change();
        // فشل أول اتصال يقفل الـpeer نهائيًا، فلازم واحد جديد وإلا ما يطلع رقم أبدًا
        setTimeout(() => { if (peer.destroyed) listen(); }, 2500);
      }
    });
    peer.on('connection', c => {
      const m = c.metadata || {}, host = m.role === 'host';
      c.on('open', () => {
        // المقدم: بالرابط السري، أو برقم المقدم القصير (يتقفل بعد 8 محاولات غلط). أول جهاز يدخل يملكها.
        const ok = owner ? owner === m.me : m.key === key || (pin && m.key === pin);
        if (host && !ok) { if (!owner && ++bad >= 8) pin = ''; c.send({ topic: 'no' }); return setTimeout(() => c.close(), 500); }
        if (host) { owner = m.me; change(); }
        c.host = host; conns.add(c);
      });
      c.on('data', d => { if (conns.has(c) && d && (c.host ? d.topic === 'host' : d.topic === 'press' || d.topic === 'hi')) rx(d.topic, d.m); });
      c.on('close', () => conns.delete(c)); c.on('error', () => conns.delete(c));
    });
  }
  // رابط مقدم جديد يلغي القديم
  function newHost() {
    key = rand(16); pin = rand(4); bad = 0; owner = ''; try { sessionStorage.setItem('shabbah.key', key); sessionStorage.setItem('shabbah.pin', pin); } catch { /* بدون تخزين */ }
    conns.forEach(c => { if (c.host) c.close(); });
    return url(`host=${code}.${key}`);
  }

  /* جوال المتسابق أو جهاز المقدم */
  async function join(to, k) {
    if (!solo) return;
    code = String(to).replace(/\D/g, ''); key = k || ''; up = false; hub = null; missing = blocked = false; Net.denied = false;
    while (!window.Peer) { try { await script('vendor/peerjs.min.js'); } catch { await new Promise(r => setTimeout(r, 2000)); } }
    const old = peer; peer = null; old?.destroy?.();
    dial();
  }
  function dial() {
    const me = mem('me', rand(16)); let dead = false;
    const p = peer = new Peer(opts());
    const again = () => { if (dead) return; dead = true; clearTimeout(late); p.destroy(); if (p !== peer) return; up = false; hub = null; change(); setTimeout(() => { if (p === peer) dial(); }, 2000); };
    let ringing = false; const late = setTimeout(() => { blocked = ringing; again(); }, 15000);
    p.on('open', () => {
      ringing = true;
      const c = p.connect(PRE + code, { serialization: 'json', reliable: true, metadata: key ? { role: 'host', key, me } : { role: 'play' } });
      c.on('open', () => { clearTimeout(late); hub = c; up = true; missing = blocked = false; change(); });
      c.on('data', d => { if (d?.topic === 'no') { dead = true; up = false; hub = null; Net.denied = true; change(); p.destroy(); } else if (d && (d.topic === 'buzz' || d.topic === 'stage')) rx(d.topic, d.m); });
      c.on('close', again); c.on('error', again);
    });
    p.on('error', e => { clearTimeout(late); missing = e.type === 'peer-unavailable'; again(); });
  }
  // الجوال يقطع الاتصال لما تنطفي شاشته: نرجع نتصل أول ما يفتح
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub && !hub.open) { const old = peer; peer = null; hub = null; old.destroy(); dial(); } });

  return {
    solo, hash, stage, join, newHost, denied: false,
    get up() { return up; }, get code() { return code; }, get hosted() { return !!owner; },
    get pin() { return pin; }, get missing() { return missing; }, get blocked() { return blocked; }, site: location.host + location.pathname.replace(/(index\.html)?$/, '').replace(/\/$/, ''),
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
