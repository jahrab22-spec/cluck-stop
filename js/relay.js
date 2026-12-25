// When two phones can't talk to each other directly (mobile data and many home routers block it), their messages go
// through the game's Firebase Realtime Database instead. Each side writes small batches into a ring of 64 slots under
// relay/<room code>/<g|h> and listens to the other side's ring as a stream. No library: the database's own web address
// does it. A line here looks like a PeerJS connection to net.js: on('open'|'data'|'close'|'error'), send(list), close().
import { relayAccess } from './cloud.js';

const SLOTS = 64, BATCH_MS = 30, GAP_MS = 1500;
const CLOSE = '~close'; // a line closing on purpose says so, as a PeerJS line does, so the other phone knows at once

function emitter() {
  const fns = {};
  return { on(ev, f) { (fns[ev] ??= []).push(f); }, emit(ev, ...a) { for (const f of fns[ev] ?? []) try { f(...a); } catch (e) { setTimeout(() => { throw e; }); } } };
}

/** Writes batches to one side's ring, in order, a few at a time. */
function writer(base, token, code, side, k, to) {
  let seq = 0, queue = [], timer = 0, dead = false;
  /** One batch, tried again a few times if the network stumbles. Only the very last words ride on "keepalive", which
   * lets them out as the page closes: its small allowance runs dry if ordinary messages use it while the network is
   * down, and then every send after that fails. */
  const put = (body, s, last, left = 3) => fetch(`${base}/relay/${code}/${side}/${s % SLOTS}.json?auth=${token}`, { method: 'PUT', body, keepalive: last })
    .then((r) => { if (!r.ok && r.status >= 500) throw new Error(r.status); })
    .catch(() => { if (left > 0 && !last) setTimeout(() => put(body, s, false, left - 1), 400); });
  const flush = (last = false) => {
    timer = 0;
    if (dead || !queue.length) return;
    const m = JSON.stringify(queue.splice(0, 40)), s = seq++;
    put(JSON.stringify({ k, t: to(), s, m }), s, last && m.length < 6000);
    if (queue.length && !last) timer = setTimeout(flush, BATCH_MS);
  };
  return {
    send(list) { if (dead) return; queue.push(list); timer ||= setTimeout(flush, BATCH_MS); },
    stop() { clearTimeout(timer); while (queue.length) flush(true); dead = true; }, // what was said last (a goodbye) still goes
  };
}

/** Reads the other side's ring as a stream, hands over each sender's batches in order. */
function reader(base, token, code, side, take, { onOpen, onFail }) {
  const es = new EventSource(`${base}/relay/${code}/${side}.json?auth=${token}`);
  const each = (slot, b) => { if (b && typeof b === 'object' && typeof b.k === 'string' && Number.isInteger(b.s) && typeof b.m === 'string') take(b); };
  const got = (e) => {
    let d; try { d = JSON.parse(e.data); } catch { return; }
    if (!d) return;
    if (d.path === '/') { if (d.data && typeof d.data === 'object') for (const [slot, b] of Object.entries(d.data)) each(slot, b); }
    else if (/^\/\d+$/.test(d.path)) each(d.path.slice(1), d.data);
    else if (/^\/\d+\/[kstm]$/.test(d.path)) { /* a part of a batch: the whole one follows as a put */ }
  };
  es.addEventListener('put', got);
  es.addEventListener('patch', (e) => { let d; try { d = JSON.parse(e.data); } catch { return; } if (d?.data && typeof d.data === 'object') for (const [slot, b] of Object.entries(d.data)) each(slot, b); });
  es.addEventListener('open', () => onOpen?.());
  for (const ev of ['cancel', 'auth_revoked']) es.addEventListener(ev, () => onFail?.(ev));
  es.onerror = () => { if (es.readyState === EventSource.CLOSED) onFail?.('closed'); };
  return { stop() { es.close(); } };
}

/** Puts one sender's batches back in order. A batch lost on the way is skipped after a moment rather than waited for. */
function sequencer(deliver) {
  let next = null, held = new Map(), since = 0;
  const run = () => {
    while (held.has(next)) { const m = held.get(next); held.delete(next); next++; for (const x of m) deliver(x); }
    if (held.size) {
      since ||= performance.now();
      if (performance.now() - since > GAP_MS) { next = Math.min(...held.keys()); since = 0; run(); }
    } else since = 0;
  };
  return (b) => {
    let m; try { m = JSON.parse(b.m); } catch { return; }
    if (!Array.isArray(m)) return;
    if (next === null) next = b.s;
    if (b.s < next || held.has(b.s)) return; // seen already (the ring comes round again on reconnect)
    held.set(b.s, m.filter((x) => Array.isArray(x)));
    run();
  };
}

/** The guest's line: me is the guest's id. Each line gets its own name too, so the host can tell a fresh try from old news. */
export function relayLine(code, me) {
  const ev = emitter(), k = `${me}.${Math.random().toString(36).slice(2, 6)}`;
  let w = null, r = null, closed = false;
  const line = {
    open: false,
    on: ev.on,
    send(list) { w?.send(list); },
    close() { if (closed) return; closed = true; line.open = false; w?.send([CLOSE]); w?.stop(); r?.stop(); setTimeout(() => ev.emit('close')); },
  };
  relayAccess().then(({ url, token }) => {
    if (closed) return;
    w = writer(url, token, code, 'g', k, () => '');
    const order = sequencer((m) => { if (closed) return; if (m[0] === CLOSE) line.close(); else ev.emit('data', m); });
    r = reader(url, token, code, 'h', (b) => { if (b.t === k) order(b); }, {
      onOpen() { if (closed || line.open) return; line.open = true; ev.emit('open'); },
      onFail(why) { if (closed) return; ev.emit('error', { type: `relay-${why}` }); line.close(); },
    });
  }, () => { if (!closed) { ev.emit('error', { type: 'relay-unavailable' }); line.close(); } });
  return line;
}

/**
 * The host listens for guests coming the relay way. Each new guest id becomes a line handed to arrive(line, id).
 * Returns { stop() }. Clears the room's old messages first.
 */
export function relayHost(code, arrive, note = () => {}) {
  let r = null, stopped = false, auth = null, lastListen = 0;
  const lines = new Map(), known = new Set(); // known: every line name seen, so the ring's old batches never come back as a guest
  /** A stream can die without a word when the network changes, so it is opened afresh whenever the line drops or we wait. */
  const listen = () => {
    if (stopped || !auth) return;
    const { url, token } = auth;
    r?.stop();
    lastListen = performance.now();
    r = reader(url, token, code, 'g', (b) => {
      let l = lines.get(b.k);
      if (!l) {
        if (known.has(b.k) || lines.size > 8) return; // a finished line, or someone hammering a room
        known.add(b.k);
        l = guestLine(url, token, code, b.k, () => lines.delete(b.k));
        lines.set(b.k, l);
        arrive(l.line, b.k.split('.')[0]);
      }
      l.take(b);
    }, { onOpen() { note('relay listening'); }, onFail(why) { note(`relay stream ${why}`); } });
  };
  relayAccess().then(async ({ url, token }) => {
    if (stopped) return;
    await fetch(`${url}/relay/${code}.json?auth=${token}`, { method: 'DELETE' }).catch(() => {});
    auth = { url, token };
    listen();
  }, (e) => note(`relay unavailable ${e?.code ?? e?.message ?? ''}`));
  addEventListener('online', listen);
  return {
    /** Listen again, at most every few seconds. */
    refresh() { if (performance.now() - lastListen > 4000) listen(); },
    stop() {
      removeEventListener('online', listen);
      stopped = true; r?.stop();
      for (const l of lines.values()) l.line.close();
      if (auth) setTimeout(() => fetch(`${auth.url}/relay/${code}.json?auth=${auth.token}`, { method: 'DELETE', keepalive: true }).catch(() => {}), 1500); // after the goodbye lands
    },
  };
}

function guestLine(url, token, code, k, gone) {
  const ev = emitter(), w = writer(url, token, code, 'h', '', () => k);
  let closed = false, ready = false, early = [];
  const order = sequencer((m) => { if (closed) return; if (m[0] === CLOSE) line.close(); else if (ready) ev.emit('data', m); else early.push(m); });
  const line = {
    open: true,
    on(name, f) {
      ev.on(name, f);
      if (name === 'open') setTimeout(() => { if (!closed) f(); });
      if (name === 'data' && !ready) setTimeout(() => { ready = true; const q = early; early = []; for (const m of q) if (!closed) ev.emit('data', m); });
    },
    send(list) { if (!closed) w.send(list); },
    close() { if (closed) return; closed = true; line.open = false; w.send([CLOSE]); w.stop(); gone(); setTimeout(() => ev.emit('close')); },
  };
  return { line, take: order };
}
