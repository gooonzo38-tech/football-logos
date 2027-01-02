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

  /* الطريق الاحتياطي (netlify/edge-functions/relay.js): يشتغل بس للجهاز اللي شبكته تمنع الاتصال المباشر.
     الجهاز يولّد معرّف سري ويوصله للشاشة مع طلب الاتصال نفسه. */
  const TICK = 1300, hex = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const mail = async b => { const r = await fetch('/api/relay', { method: 'POST', body: JSON.stringify(b) }); if (!r.ok) throw 0; return r.json(); };
  // يكرر العمل كل TICK، وkick يستعجله بدون ما يتداخل طلبين
  const loop = work => {
    let t = 0, busy = false, more = false, on = true;
    const run = async () => {
      clearTimeout(t); if (!on) return; if (busy) { more = true; return; }
      busy = true; more = false; try { await work(); } catch { /* نعيد بالدورة الجاية */ } busy = false;
      if (on) t = setTimeout(run, more ? 60 : TICK);
    };
    run();
    return { kick() { if (!on) return; if (busy) more = true; else { clearTimeout(t); t = setTimeout(run, 60); } }, stop() { on = false; clearTimeout(t); } };
  };
  const relays = new Map(); let post = null;
  function addRelay(id, m) {
    if (relays.has(id) || relays.size >= 16) return;
    const r = { m, last: 0, seen: Date.now(), n: 0, down: {}, dirty: false, c: null };
    r.c = { open: true, send(d) { r.down[d.topic] = d.m ?? 1; r.down.n = ++r.n; r.dirty = true; post?.kick(); }, close() { this.open = false; conns.delete(this); r.bye = Date.now(); } };
    relays.set(id, r); post ||= loop(sortMail);
  }
  async function sortMail() {
    const ch = {};
    relays.forEach((r, id) => {
      if (!r.bye && Date.now() - r.seen > 30000) r.c.close();
      if (r.bye && !r.dirty && Date.now() - r.bye > 6000) { ch[id] = 0; relays.delete(id); } else { ch[id] = r.dirty ? r.down : null; r.dirty = false; }
    });
    if (!Object.keys(ch).length) { post.stop(); post = null; return; }
    let got; try { got = await mail({ ch }); } catch (e) { relays.forEach((r, id) => { if (ch[id]) r.dirty = true; }); throw e; }
    relays.forEach((r, id) => {
      const up = got[id]; if (!up || !(up.n > r.last) || !Array.isArray(up.q)) return;
      const first = !r.last, from = r.last; r.last = up.n; r.seen = Date.now();
      if (first && admit(r.c, r.m)) r.c.send({ topic: 'ok' });
      up.q.forEach(([n, d]) => { if (n > from) take(r.c, d); });
    });
  }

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
      const m = c.metadata || {};
      c.on('open', () => admit(c, m));
      c.on('data', d => take(c, d));
      c.on('close', () => conns.delete(c)); c.on('error', () => conns.delete(c));
      if (/^[0-9a-f]{32}$/.test(m.via)) setTimeout(() => { if (!c.open) addRelay(m.via, m); }, 5000);
    });
  }
  const take = (c, d) => { if (conns.has(c) && d && (c.host ? d.topic === 'host' : d.topic === 'press' || d.topic === 'hi')) rx(d.topic, d.m); };
  function admit(c, m) {
    const host = m.role === 'host';
    // المقدم: بالرابط السري، أو برقم المقدم القصير (يتقفل بعد 8 محاولات غلط). أول جهاز يدخل يملكها.
    const ok = owner ? owner === m.me : m.key === key || (pin && m.key === pin);
    if (host && !ok) { if (!owner && ++bad >= 8) pin = ''; c.send({ topic: 'no' }); setTimeout(() => c.close(), 500); return false; }
    if (host) { owner = m.me; change(); }
    c.host = host; conns.add(c); return true;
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
    const me = mem('me', rand(16)), via = hex(), who = key ? { role: 'host', key, me, via } : { role: 'play', via };
    let dead = false, relay = null, c = null;
    const p = peer = new Peer(opts());
    const end = () => { dead = true; clearTimeout(late); relay?.stop(); p.destroy(); };
    const again = () => { if (dead) return; end(); if (p !== peer) return; up = false; hub = null; change(); setTimeout(() => { if (p === peer) dial(); }, 2000); };
    const late = setTimeout(again, 15000);
    const ready = h => { clearTimeout(late); hub = h; up = true; missing = blocked = false; change(); };
    const got = d => { if (d?.topic === 'no') { end(); up = false; hub = null; Net.denied = true; change(); } else if (d && (d.topic === 'buzz' || d.topic === 'stage')) rx(d.topic, d.m); };
    // ما فتح الاتصال المباشر: نكمل من صندوق البريد
    function detour() {
      if (dead || relay || hub || p !== peer) return;
      clearTimeout(late);
      let n = Date.now(), q = [], dirty = true, last = 0, heard = Date.now(), beat = Date.now();
      const push = d => { q.push([++n, d]); q = q.slice(-12); dirty = true; };
      relay = loop(async () => {
        if (dead || p !== peer) return end();
        if (Date.now() - heard > (hub ? 20000 : 18000)) { blocked = !hub; return again(); }
        if (Date.now() - beat > 6000) { beat = Date.now(); n++; dirty = true; }
        const up = dirty ? { n, q } : undefined; dirty = false;
        let d; try { d = await mail({ id: via, up }); } catch (e) { if (up) dirty = true; throw e; }
        if (dead || !d || !(d.n > last)) return;
        last = d.n; heard = Date.now();
        if (d.no) return got({ topic: 'no' });
        if (!hub) ready({ open: true, send(x) { push(x); relay.kick(); } });
        for (const topic of ['buzz', 'stage']) if (d[topic]) got({ topic, m: d[topic] });
      });
    }
    p.on('open', () => {
      if (c) return;
      c = p.connect(PRE + code, { serialization: 'json', reliable: true, metadata: who });
      c.on('open', () => { if (relay) c.close(); else if (!dead) ready(c); });
      c.on('data', d => { if (!relay && !dead) got(d); });
      const lost = () => { if (!relay && hub === c) again(); };
      c.on('close', lost); c.on('error', lost);
      setTimeout(detour, 6000);
    });
    p.on('error', e => {
      if (relay || e.type === 'negotiation-failed') return;
      missing = e.type === 'peer-unavailable'; again();
    });
  }
  // الجوال يقطع الاتصال لما تنطفي شاشته: نرجع نتصل أول ما يفتح
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub && !hub.open) { const old = peer; peer = null; hub = null; old.destroy(); dial(); } });

  return {
    solo, hash, stage, join, newHost, denied: false,
    get up() { return up; }, get code() { return code; }, get hosted() { return !!owner; },
    get pin() { return pin; }, get slow() { return relays.size > 0; }, get missing() { return missing; }, get blocked() { return blocked; }, site: location.host + location.pathname.replace(/(index\.html)?$/, '').replace(/\/$/, ''),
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
