// Two phones, one duel. They find each other with a short code through PeerJS's free meeting point, then talk straight
// to each other. Only what the duel needs is sent: which bird, when you hold and let go, which floor, and reactions.
// When their networks won't let them talk straight (mobile data, many routers), the same messages go through the game's
// Firebase relay instead (relay.js): a little slower, but it gets through.
import { relayLine, relayHost } from './relay.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing you could mix up
export const CODE_LENGTH = 6;
const PREFIX = 'cluck-stop-duel-';
const QUIET = 5000, GIVE_UP = 90000, JOIN_WAIT = 45000, RETRY = 2500;
const RELAY_AFTER = 2; // direct knocks that never open before the guest tries the relay
const relayMode = () => { try { return new URLSearchParams(location.search).get('relay'); } catch { return null; } }; // tests: 'only' or 'off'
/** What phones ask to learn their own public address, so they can reach each other. */
const CONFIG = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

const random = (n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => LETTERS[x % LETTERS.length]).join('');
/** Whatever somebody typed or a link held, as a code. Null if it can't be one. */
export function readCode(text) {
  const c = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === CODE_LENGTH && [...c].every((x) => LETTERS.includes(x)) ? c : null;
}
export const joinHash = (code) => `#join-${code}`;
export const parseJoin = (hash) => readCode(/^#join-([a-z0-9]{6})$/i.exec(hash ?? '')?.[1]);

let library = null;
/** Only fetched when somebody wants to play online. */
function loadPeer() {
  return library ??= window.Peer ? Promise.resolve(window.Peer) : new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/peerjs.min.js';
    s.onload = () => (window.Peer ? ok(window.Peer) : no(new Error('no library')));
    s.onerror = () => { library = null; no(new Error('no library')); };
    document.head.append(s);
  });
}

/** Somebody is thinking about it: get the slow first steps out of the way. */
export function warmUp() {
  loadPeer().catch(() => {});
  if (document.querySelector('link[rel=preconnect]')) return;
  const l = document.createElement('link');
  l.rel = 'preconnect'; l.href = 'https://0.peerjs.com'; l.crossOrigin = '';
  document.head.append(l);
}

/**
 * Opens a room, or joins one if you have a code.
 * on: { code(code), open(), message(list), lost(), end(why) }. It keeps trying to get back to the other phone when the line drops.
 * why: 'offline', 'nobody', 'full', 'strict' (their networks won't let them talk), 'left', 'gone'
 */
export function makeRoom({ code: joining = null, on }) {
  const host = !joining, me = random(12);
  let code = joining, peer = null, line = null, up = false, over = false, met = false, heard = 0, lostAt = 0, began = performance.now(), retry = 0, tries = 0, reached = false;
  let offset = 0, rtt = Infinity, samples = [], fresh = 0;
  let relayed = false, hostRelay = null; // the guest went the relay way; the host listening for guests who do
  const mode = relayMode();

  const story = [], note = (s) => { story.push(`${Math.round(performance.now() - began)} ${s}`); if (story.length > 60) story.shift(); }; // what happened, for finding faults
  const end = (why) => { if (over) return; note(`end ${why}`); close(false); on.end(why); };
  const raw = (list) => { try { if (line?.open) line.send(list); } catch { /* it will reconnect */ } };

  function use(c) {
    line = c;
    c.on('open', () => { note('line open'); if (c === line) raw(['hi', me]); });
    c.on('data', (m) => { if (c === line && !over && Array.isArray(m) && m.length < 12 && typeof m[0] === 'string') hear(m); });
    c.on('close', () => { note('line closed'); if (c === line) drop(); });
    c.on('error', (e) => { note(`line error ${e?.type}`); if (c === line) drop(); });
    c.on('iceStateChanged', (s) => note(`ice ${s}`));
  }
  function hear(m) {
    heard = performance.now();
    if (m[0] === 'hi') {
      if (host) friend = String(m[1]).slice(0, 20);
      clearTimeout(retry);
      up = met = true; lostAt = 0; tries = 0; samples = [];
      if (host) raw(['hi', me]);
      for (let k = 0; k < 6; k++) setTimeout(ping, k * 60);
      on.open();
    } else if (m[0] === 'ping') raw(['pong', m[1], performance.now()]);
    else if (m[0] === 'pong') {
      if (!Number.isFinite(m[1]) || !Number.isFinite(m[2])) return;
      const now = performance.now(), trip = now - m[1];
      if (trip < 0 || trip > 10000) return;
      samples.push({ trip, off: m[2] - (m[1] + trip / 2) });
      if (samples.length > 20) samples.shift();
      const best = samples.reduce((a, b) => (b.trip < a.trip ? b : a)); // the quickest answer says the most about the clocks
      rtt = best.trip; offset = best.off;
    } else if (m[0] === 'full') end('full');
    else if (m[0] === 'bye') end('left');
    else if (up) on.message(m);
  }
  let friend = null;
  function drop() {
    if (over) return;
    line = null;
    if (up) { up = false; lostAt = performance.now(); on.lost(); }
    if (!host) again(); else hostRelay?.refresh();
  }
  function again() { clearTimeout(retry); if (!over) retry = setTimeout(reach, RETRY); }
  /** The guest knocks until somebody answers. */
  function reach() {
    clearTimeout(retry);
    if (over || up || host) return;
    if (mode !== 'off' && (relayed || mode === 'only' || tries >= RELAY_AFTER)) { viaRelay(); return; }
    if (!peer) return;
    if (peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch { /* next time */ } again(); return; }
    if (!peer.open) { again(); return; }
    const old = line;
    line = null;
    try { old?.close(); } catch { /* gone already */ }
    tries++;
    note('knock');
    use(peer.connect(PREFIX + code, { serialization: 'json', reliable: true, metadata: { me } }));
    clearTimeout(retry);
    retry = setTimeout(() => { if (up) return; if (tries % 2) reach(); else afresh(); }, Math.min(7000, 3500 + tries * 500)); // a line that never opens. Every other time, start from scratch
  }

  /** Straight to the other phone didn't work: knock through the relay instead, and keep knocking there. */
  function viaRelay() {
    clearTimeout(retry);
    if (over || up || host) return;
    const old = line;
    line = null;
    try { old?.close(); } catch { /* gone already */ }
    if (!relayed) note('trying the relay');
    relayed = true;
    tries++;
    use(relayLine(code, me));
    retry = setTimeout(() => { if (!up) viaRelay(); }, 9000); // a relay hello takes a second or two; give it room before starting over
  }
  /** Somebody wants in, straight or through the relay. who: their id, so a phone coming back is let back in. */
  function take(c, who) {
    if (up && who !== friend && performance.now() - heard < QUIET) { c.on('open', () => { c.send(['full']); setTimeout(() => c.close(), 500); }); return; }
    const old = line;
    line = null;
    try { old?.close(); } catch { /* gone already */ }
    if (up) { up = false; lostAt = performance.now(); on.lost(); }
    use(c);
  }

  /** The internet stumbled before we got anywhere: start over, for a while. */
  function afresh() { const p = peer; peer = null; p?.destroy(); setTimeout(() => { if (!over && !peer) begin(); }, 1200); }
  async function begin() {
    let Peer;
    try { Peer = await loadPeer(); } catch { afresh(); return; }
    if (over) return;
    if (host) code = random(CODE_LENGTH);
    const p = peer = host ? new Peer(PREFIX + code, { config: CONFIG, debug: 0 }) : new Peer({ config: CONFIG, debug: 0 });
    p.on('open', () => { note('meeting point open'); if (p !== peer || over) return; const first = !reached; reached = true; fresh = performance.now(); if (host) { if (first) { on.code(code); if (mode !== 'off') hostRelay = relayHost(code, (c, who) => { note('somebody comes by relay'); if (!over) take(c, String(who).slice(0, 20)); }, note); } } else reach(); });
    p.on('connection', (c) => {
      note('somebody knocks');
      if (!host) { c.close(); return; }
      take(c, String(c.metadata?.me ?? '').slice(0, 20));
    });
    p.on('disconnected', () => { note('meeting point lost'); if (!over && !p.destroyed) setTimeout(() => { if (!over && p.disconnected && !p.destroyed) try { p.reconnect(); } catch { /* the next wake tries again */ } }, 300); });
    p.on('error', (e) => {
      note(`meeting point: ${e.type}`);
      if (over || p !== peer) return;
      if (e.type === 'peer-unavailable') { again(); return; } // they may be busy sending you the link
      if (e.type === 'unavailable-id' && !reached) { p.destroy(); begin(); return; }
      if (e.type === 'browser-incompatible') { end('offline'); return; }
      if (!reached) afresh(); else if (p.destroyed && !up) { reached = !host && reached; afresh(); }
    });
  }
  const ping = () => raw(['ping', performance.now()]);
  const beat = setInterval(() => {
    const now = performance.now();
    // While you wait, your place at the meeting point can vanish without a word (a new wifi, a tunnel). So take it again now and then.
    if (host && !up && !line && reached && peer?.open && now - fresh > 10000) { fresh = now; peer.disconnect(); hostRelay?.refresh(); }
    if (host && !up && met && now - lostAt > 3000) hostRelay?.refresh(); // lost them: they may come back by relay over a new network
    if (up) { ping(); if (now - heard > (line?.relay ? QUIET * 2 : QUIET)) { /* the relay rides out a network hiccup of a few seconds */ note('went quiet'); const c = line; line = null; try { c?.close(); } catch { /* gone */ } drop(); } }
    if (!host && !up && !relayed && mode !== 'off' && now - began > 9000) viaRelay(); // the meeting point is slow or blocked: don't wait on it
    if (!reached && !relayed && now - began > 20000) end('offline');
    if (!up && met && now - lostAt > GIVE_UP) end('gone');
    if (!host && !met && now - began > (mode === 'off' ? GIVE_UP : JOIN_WAIT)) end(!relayed && line && tries > 2 ? 'strict' : 'nobody');
  }, 1000);
  /** Phones cut you off while you are in another app, like the one you send the link with. */
  const wake = () => { if (document.hidden || over || !peer) return; heard = performance.now(); if (host && !up) hostRelay?.refresh(); if (peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch { /* retried */ } if (!host && !up) reach(); };
  document.addEventListener('visibilitychange', wake);
  const leaving = () => close(true);
  addEventListener('pagehide', leaving);

  function close(say = true) {
    if (over) return;
    if (say) raw(['bye']);
    over = true; up = false;
    clearInterval(beat); clearTimeout(retry);
    document.removeEventListener('visibilitychange', wake);
    removeEventListener('pagehide', leaving);
    const p = peer, l = line;
    peer = null;
    const hr = hostRelay;
    hostRelay = null;
    setTimeout(() => { p?.destroy(); try { l?.close(); } catch { /* gone */ } hr?.stop(); }, say ? 300 : 0); // let the goodbye out first
  }
  begin();
  return {
    host, close,
    send: (...m) => { if (up) raw(m); },
    get up() { return up; },
    get story() { return story; },
    get code() { return code; },
    get rtt() { return rtt; },
    get offset() { return offset; },
    /** Their clock's time, on this phone's clock. */
    here: (ts) => ts - offset,
    /** Test helper: lose the line the way a tunnel would. */
    cut() { const c = line; line = null; try { c?.close(); } catch { /* gone */ } drop(); },
  };
}
