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
 * on: { code(code), open(who), message(list, who), lost(who), left(who, why), allow(who), end(why) }. It keeps trying to get back
 * to the other phone when the line drops. The host (the one who opened it) can take several guests at once: it talks to each,
 * and they only talk to it. who: which guest, on the host; nothing on a guest. Without on.left, a guest leaving ends the room,
 * and without on.allow, the host takes one guest at a time.
 * why: 'offline', 'nobody', 'full', 'strict' (their networks won't let them talk), 'left', 'gone'
 */
export function makeRoom({ code: joining = null, on }) {
  const host = !joining, me = random(12);
  let code = joining, peer = null, line = null, up = false, over = false, met = false, heard = 0, lostAt = 0, began = performance.now(), retry = 0, tries = 0, reached = false;
  let offset = 0, rtt = Infinity, samples = [], fresh = 0;
  let relayed = false, hostRelay = null; // the guest went the relay way; the host listening for guests who do
  let seats = 2; // the host: how many phones in all, its own included
  const guests = new Map(); // the host: who -> { who, line, up, met, heard, lostAt, rtt, samples, at }
  const mode = relayMode();

  const story = [], note = (s) => { story.push(`${Math.round(performance.now() - began)} ${s}`); if (story.length > 80) story.shift(); }; // what happened, for finding faults
  const end = (why) => { if (over) return; note(`end ${why}`); close(false); on.end(why); };
  const rawOn = (l, list) => { try { if (l?.open) l.send(list); } catch { /* it will reconnect */ } };
  const raw = (list) => rawOn(line, list);
  const valid = (m) => Array.isArray(m) && m.length < 12 && typeof m[0] === 'string';
  const upGuests = () => [...guests.values()].filter((x) => x.up);

  /* ----- the guest: one line, to the host ----- */
  function use(c) {
    line = c;
    c.on('open', () => { note('line open'); if (c === line) raw(['hi', me]); });
    c.on('data', (m) => { if (c === line && !over && valid(m)) hear(m); });
    c.on('close', () => { note('line closed'); if (c === line) drop(); });
    c.on('error', (e) => { note(`line error ${e?.type}`); if (c === line) drop(); });
    c.on('iceStateChanged', (s) => note(`ice ${s}`));
  }
  function hear(m) {
    heard = performance.now();
    if (m[0] === 'hi') {
      clearTimeout(retry);
      up = met = true; lostAt = 0; tries = 0; samples = [];
      for (let k = 0; k < 6; k++) setTimeout(ping, k * 60);
      on.open();
    } else if (m[0] === 'ping') raw(['pong', m[1], performance.now()]);
    else if (m[0] === 'pong') {
      const best = timing(samples, m);
      if (best) { rtt = best.trip; offset = best.off; }
    } else if (m[0] === 'full') end('full');
    else if (m[0] === 'bye') end('left');
    else if (up) on.message(m);
  }
  function drop() {
    if (over) return;
    line = null;
    if (up) { up = false; lostAt = performance.now(); on.lost(); }
    again();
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

  /** The quickest answer to a ping says the most about the clocks. */
  function timing(list, m) {
    if (!Number.isFinite(m[1]) || !Number.isFinite(m[2])) return null;
    const now = performance.now(), trip = now - m[1];
    if (trip < 0 || trip > 10000) return null;
    list.push({ trip, off: m[2] - (m[1] + trip / 2) });
    if (list.length > 20) list.shift();
    return list.reduce((a, b) => (b.trip < a.trip ? b : a));
  }

  /* ----- the host: a line to each guest ----- */
  /** Somebody wants in, straight or through the relay. who: their id, so a phone coming back is let back in. */
  function take(c, who) {
    let gu = guests.get(who);
    if (!gu) {
      const now = performance.now(), busy = upGuests().filter((x) => now - x.heard < QUIET);
      if (on.allow ? !on.allow(who) : busy.length) { note(`full for ${who}`); c.on('open', () => { try { c.send(['full']); } catch { /* gone */ } setTimeout(() => { try { c.close(); } catch { /* gone */ } }, 500); }); return; }
      if (!on.allow) for (const old of [...guests.values()]) forget(old.who); // one at a time: a new phone takes the place of one that went quiet
      gu = { who, line: null, up: false, met: false, heard: 0, lostAt: 0, rtt: Infinity, samples: [], at: now };
      guests.set(who, gu);
    }
    const old = gu.line;
    gu.line = null;
    try { old?.close(); } catch { /* gone already */ }
    if (gu.up) { gu.up = false; gu.lostAt = performance.now(); on.lost(who); }
    serve(gu, c);
  }
  function serve(gu, c) {
    gu.line = c;
    c.on('open', () => { note(`line open ${gu.who}`); if (c === gu.line) rawOn(c, ['hi', me]); });
    c.on('data', (m) => { if (c === gu.line && !over && valid(m)) hearGuest(gu, m); });
    c.on('close', () => { note(`line closed ${gu.who}`); if (c === gu.line) lose(gu); });
    c.on('error', (e) => { note(`line error ${gu.who} ${e?.type}`); if (c === gu.line) lose(gu); });
  }
  function hearGuest(gu, m) {
    gu.heard = performance.now();
    if (m[0] === 'hi') {
      gu.up = gu.met = true; gu.lostAt = 0; gu.samples = [];
      rawOn(gu.line, ['hi', me]);
      for (let k = 0; k < 6; k++) setTimeout(() => pingTo(gu), k * 60);
      on.open(gu.who);
    } else if (m[0] === 'ping') rawOn(gu.line, ['pong', m[1], performance.now()]);
    else if (m[0] === 'pong') { const best = timing(gu.samples, m); if (best) gu.rtt = best.trip; }
    else if (m[0] === 'bye') leave(gu, 'left');
    else if (m[0] !== 'full' && gu.up) on.message(m, gu.who);
  }
  function lose(gu) {
    if (over) return;
    gu.line = null;
    if (gu.up) { gu.up = false; gu.lostAt = performance.now(); on.lost(gu.who); }
    hostRelay?.refresh();
  }
  /** A guest is gone for good. */
  function leave(gu, why) {
    if (!guests.has(gu.who)) return;
    note(`${gu.who} ${why}`);
    forget(gu.who);
    if (on.left) on.left(gu.who, why); else end(why);
  }
  function forget(who) {
    const gu = guests.get(who);
    if (!gu) return;
    guests.delete(who);
    const l = gu.line;
    gu.line = null;
    gu.up = false;
    setTimeout(() => { try { l?.close(); } catch { /* gone */ } }, 300);
  }
  const pingTo = (gu) => rawOn(gu.line, ['ping', performance.now()]);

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
      if (!reached) afresh(); else if (p.destroyed && !(host ? upGuests().length : up)) { reached = !host && reached; afresh(); }
    });
  }
  const ping = () => raw(['ping', performance.now()]);
  const beat = setInterval(() => {
    const now = performance.now();
    if (host) {
      for (const gu of [...guests.values()]) {
        if (gu.up) { pingTo(gu); if (now - gu.heard > (gu.line?.relay ? QUIET * 2 : QUIET)) { note(`${gu.who} went quiet`); const c = gu.line; gu.line = null; try { c?.close(); } catch { /* gone */ } lose(gu); } } // the relay rides out a network hiccup of a few seconds
        else if (gu.met && now - gu.lostAt > GIVE_UP) leave(gu, 'gone');
        else if (gu.met && now - gu.lostAt > 3000) hostRelay?.refresh(); // lost them: they may come back by relay over a new network
        else if (!gu.met && now - gu.at > JOIN_WAIT) forget(gu.who); // a knock that never said hello
      }
      // While you wait, your place at the meeting point can vanish without a word (a new wifi, a tunnel). So take it again now and then.
      const ups = upGuests().length, lines = [...guests.values()].some((x) => x.line && !x.up);
      if (ups < seats - 1 && !lines && reached && peer?.open && now - fresh > (ups ? 20000 : 10000)) { fresh = now; peer.disconnect(); hostRelay?.refresh(); }
    } else {
      if (up) { ping(); if (now - heard > (line?.relay ? QUIET * 2 : QUIET)) { note('went quiet'); const c = line; line = null; try { c?.close(); } catch { /* gone */ } drop(); } }
      if (!up && !relayed && mode !== 'off' && now - began > 9000) viaRelay(); // the meeting point is slow or blocked: don't wait on it
      if (!up && met && now - lostAt > GIVE_UP) end('gone');
      if (!met && now - began > (mode === 'off' ? GIVE_UP : JOIN_WAIT)) end(!relayed && line && tries > 2 ? 'strict' : 'nobody');
    }
    if (!reached && !relayed && now - began > 20000) end('offline');
  }, 1000);
  /** Phones cut you off while you are in another app, like the one you send the link with. */
  const wake = () => {
    if (document.hidden || over || !peer) return;
    heard = performance.now();
    for (const gu of guests.values()) gu.heard = Math.max(gu.heard, heard - QUIET / 2);
    if (host && (upGuests().length < seats - 1 || [...guests.values()].some((x) => !x.up))) hostRelay?.refresh();
    if (peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch { /* retried */ }
    if (!host && !up) reach();
  };
  document.addEventListener('visibilitychange', wake);
  const leaving = () => close(true);
  addEventListener('pagehide', leaving);

  function close(say = true) {
    if (over) return;
    if (say) { raw(['bye']); for (const gu of guests.values()) rawOn(gu.line, ['bye']); }
    over = true; up = false;
    clearInterval(beat); clearTimeout(retry);
    document.removeEventListener('visibilitychange', wake);
    removeEventListener('pagehide', leaving);
    const p = peer, ls = [line, ...[...guests.values()].map((x) => x.line)];
    peer = null;
    guests.clear();
    const hr = hostRelay;
    hostRelay = null;
    setTimeout(() => { p?.destroy(); for (const l of ls) try { l?.close(); } catch { /* gone */ } hr?.stop(); }, say ? 300 : 0); // let the goodbye out first
  }
  begin();
  return {
    host, close,
    /** Close the room and say why, as if it had ended by itself. */
    finish: (why) => end(why),
    /** The host: to every guest. A guest: to the host. */
    send: (...m) => { if (host) { for (const gu of upGuests()) rawOn(gu.line, m); } else if (up) raw(m); },
    /** The host: to one guest, or to all but one. */
    sendTo: (who, ...m) => { const gu = guests.get(who); if (gu?.up) rawOn(gu.line, m); },
    sendExcept: (who, ...m) => { for (const gu of upGuests()) if (gu.who !== who) rawOn(gu.line, m); },
    /** The host: let a guest go. */
    drop(who, why = 'full') { const gu = guests.get(who); if (!gu) return; rawOn(gu.line, [why === 'left' ? 'bye' : 'full']); forget(who); },
    /** The host: one of these is a guest's phone that is with us right now. */
    isUp: (who) => !!guests.get(who)?.up,
    get guests() { return [...guests.keys()]; },
    get seats() { return seats; },
    set seats(n) { seats = Math.max(2, Math.min(4, n | 0)); },
    get up() { return host ? upGuests().length > 0 : up; },
    get story() { return story; },
    get code() { return code; },
    /** The slowest line there is, there and back. */
    get rtt() { return host ? upGuests().reduce((a, x) => (Number.isFinite(x.rtt) ? Math.max(a === Infinity ? 0 : a, x.rtt) : a), Infinity) : rtt; },
    get offset() { return offset; },
    /** The host's clock's time, on this phone's clock. */
    here: (ts) => ts - offset,
    /** Test helper: lose the line the way a tunnel would. On the host, to one guest or to all. */
    cut(who) {
      if (!host) { const c = line; line = null; try { c?.close(); } catch { /* gone */ } drop(); return; }
      for (const gu of [...guests.values()]) if (who == null || gu.who === who) { const c = gu.line; gu.line = null; try { c?.close(); } catch { /* gone */ } lose(gu); }
    },
  };
}
