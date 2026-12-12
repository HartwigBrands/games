// Friend rooms, free: phones talk straight to each other (WebRTC). PeerJS's free public
// broker only introduces them; game data never touches a server we pay for.
// ?net=local swaps in a same-browser channel so we can test two tabs without the internet.
const PREFIX = 'hb-isiege-';
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
const LOCAL = /[?&]net=local/.test(location.search);
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[(Math.random() * LETTERS.length) | 0]).join('');

let peerLib = null;
function loadPeer() {
  if (peerLib) return peerLib;
  peerLib = new Promise((ok, bad) => {
    if (window.peerjs) return ok(window.peerjs);
    const s = document.createElement('script'); s.src = 'lib/peerjs.min.js';
    s.onload = () => ok(window.peerjs); s.onerror = () => { peerLib = null; bad(new Error('Could not load the friends module')); };
    document.head.appendChild(s);
  });
  return peerLib;
}
function wrap(send, close) {
  const w = { onmsg: null, onclose: null, send, close, open: true };
  return w;
}

// Host: calls onConn(conn) for each friend who joins. Resolves with {code, close}.
export async function host(onConn, tries = 0) {
  const code = newCode();
  if (LOCAL) {
    const bc = new BroadcastChannel(PREFIX + code), conns = {};
    bc.onmessage = (e) => {
      const m = e.data; if (m.to !== 'host') return;
      if (m.hello) {
        const c = wrap((o) => bc.postMessage({ to: m.from, d: o }), () => { bc.postMessage({ to: m.from, bye: 1 }); delete conns[m.from]; });
        conns[m.from] = c; bc.postMessage({ to: m.from, ok: 1 }); onConn(c); return;
      }
      const c = conns[m.from]; if (!c) return;
      if (m.bye) { c.open = false; delete conns[m.from]; c.onclose && c.onclose(); return; }
      c.onmsg && c.onmsg(m.d);
    };
    return { code, close: () => { Object.values(conns).forEach((c) => c.close()); bc.close(); } };
  }
  const P = await loadPeer();
  return new Promise((ok, bad) => {
    const peer = new P.Peer(PREFIX + code, { config: ICE, debug: 0 });
    let opened = false;
    peer.on('open', () => { opened = true; ok({ code, close: () => peer.destroy() }); });
    peer.on('connection', (dc) => {
      const c = wrap((o) => { try { dc.open && dc.send(o); } catch (e) {} }, () => dc.close());
      dc.on('open', () => onConn(c));
      dc.on('data', (d) => c.onmsg && c.onmsg(d));
      const gone = () => { if (!c.open) return; c.open = false; c.onclose && c.onclose(); };
      dc.on('close', gone); dc.on('error', gone);
    });
    peer.on('error', (e) => {
      if (!opened && e.type === 'unavailable-id' && tries < 4) { peer.destroy(); host(onConn, tries + 1).then(ok, bad); }
      else if (!opened) bad(e);
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
  });
}

// Friend: join a room code. Resolves with a connection.
export async function join(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (LOCAL) {
    const bc = new BroadcastChannel(PREFIX + code), me = 'c' + Math.random().toString(36).slice(2, 8);
    return new Promise((ok, bad) => {
      const c = wrap((o) => bc.postMessage({ to: 'host', from: me, d: o }), () => { bc.postMessage({ to: 'host', from: me, bye: 1 }); bc.close(); });
      const t = setTimeout(() => bad(new Error('No room with that code')), 2500);
      bc.onmessage = (e) => {
        const m = e.data; if (m.to !== me) return;
        if (m.ok) { clearTimeout(t); ok(c); return; }
        if (m.bye) { c.open = false; c.onclose && c.onclose(); bc.close(); return; }
        c.onmsg && c.onmsg(m.d);
      };
      bc.postMessage({ to: 'host', from: me, hello: 1 });
    });
  }
  const P = await loadPeer();
  return new Promise((ok, bad) => {
    const peer = new P.Peer({ config: ICE, debug: 0 });
    const t = setTimeout(() => { bad(new Error('Could not reach that room. Check the code, or try again on Wi-Fi.')); peer.destroy(); }, 15000);
    peer.on('open', () => {
      const dc = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      const c = wrap((o) => { try { dc.open && dc.send(o); } catch (e) {} }, () => peer.destroy());
      dc.on('open', () => { clearTimeout(t); ok(c); });
      dc.on('data', (d) => c.onmsg && c.onmsg(d));
      const gone = () => { if (!c.open) return; c.open = false; c.onclose && c.onclose(); };
      dc.on('close', gone); dc.on('error', gone);
    });
    peer.on('error', (e) => { clearTimeout(t); bad(new Error(e.type === 'peer-unavailable' ? 'No room with that code (it may have closed).' : 'Could not connect: ' + (e.type || e.message))); peer.destroy(); });
  });
}
