// Hold to talk: in an online game, hold the mic and say something (up to 8 seconds); let go and it plays on everyone
// else's phone in the room. A clip is recorded small (mono, ~16 kbit/s), cut into base64 pieces that fit the relay's
// batches, sent as ['vc', id, i, count, mime, data, lane], put back together on the other side, and played one at a time.
// The top half has no browser in it (so the tests run it in node); makeTalk() below wires up the mic, the speaker and the button.

export const TALK = {
  MAX_MS: 8000, // a clip stops by itself here
  MIN_MS: 400, // shorter than this was a slip of the thumb: nothing is sent
  CHUNK: 3400, // base64 characters in one message (a multiple of 4), so a message fits a relay batch of 4000
  MAX_BYTES: 200 * 1024,
  MAX_CHUNKS: 64,
  TIMEOUT: 15000, // a clip not complete this long after its first piece is dropped
  GAP: 1000, // between one clip of yours and the next
  PACE: 40, // ms between the pieces of a clip on the way out
};
/** The biggest clip that goes: 200 KB, or what fits in 64 pieces, whichever is less. 8 s at 16 kbit/s is about 16 KB. */
export const MOST = Math.min(TALK.MAX_BYTES, Math.floor((TALK.CHUNK * TALK.MAX_CHUNKS) / 4) * 3);
/** What the recorder may make, best first. */
export const MIMES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
/** A kind of sound we'll take from another phone. Anything else (or something long and odd) is refused. */
export const goodMime = (m) => typeof m === 'string' && m.length <= 60 && /^audio\/(webm|ogg|mp4|aac|mpeg|x-m4a)(;\s*codecs="?[a-z0-9.,\s-]{1,30}"?)?$/i.test(m);
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const goodId = (id) => typeof id === 'string' && /^[a-z0-9]{1,16}$/i.test(id);

export function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromBase64(s) {
  const b = atob(s), out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
/** A clip as the pieces it travels in. */
export function chunkClip(b64, size = TALK.CHUNK) {
  const out = [];
  for (let i = 0; i < b64.length; i += size) out.push(b64.slice(i, i + size));
  return out;
}
export const newId = () => Math.floor(Math.random() * 2 ** 40).toString(36);

/**
 * Puts clips back together, per sender. take() says whether that piece was new and good (the host passes only those on),
 * and hands back the whole clip once the last piece is in: { from, id, mime, bytes }.
 * Refused: a bad piece, a clip that grows too big or has too many pieces, pieces that disagree, one that never completes.
 */
export function makeAssembler({ now = () => Date.now(), timeout = TALK.TIMEOUT, maxBytes = TALK.MAX_BYTES, maxChunks = TALK.MAX_CHUNKS, chunk = TALK.CHUNK } = {}) {
  const open = new Map(), done = new Map(); // done: clips finished or refused, so late copies of their pieces are ignored
  const maxChars = Math.ceil(maxBytes / 3) * 4;
  const shut = (key, t) => { open.delete(key); done.set(key, t); };
  function sweep(t = now()) {
    for (const [k, c] of open) if (t - c.at > timeout) shut(k, t);
    for (const [k, at] of done) if (t - at > timeout * 4) done.delete(k);
  }
  function take(from, id, i, count, mime, data) {
    const t = now();
    sweep(t);
    if (!goodId(id) || !Number.isInteger(count) || count < 1 || count > maxChunks || !Number.isInteger(i) || i < 0 || i >= count) return { fresh: false, why: 'bad' };
    if (!goodMime(mime)) return { fresh: false, why: 'mime' };
    if (typeof data !== 'string' || !data.length || data.length > chunk || !B64.test(data)) return { fresh: false, why: 'bad' };
    const key = `${from}|${id}`;
    if (done.has(key)) return { fresh: false, why: 'old' };
    let c = open.get(key);
    if (!c) {
      const mine = [...open.values()].filter((q) => q.from === from).sort((a, b) => a.at - b.at);
      while (mine.length >= 2) shut(`${from}|${mine.shift().id}`, t); // nobody needs three clips on the way at once
      c = { from, id, count, mime, parts: new Array(count), got: 0, chars: 0, at: t };
      open.set(key, c);
    }
    if (c.count !== count || c.mime !== mime) { shut(key, t); return { fresh: false, why: 'bad' }; }
    if (c.parts[i] != null) return { fresh: false, why: 'dup' };
    c.chars += data.length;
    if (c.chars > maxChars) { shut(key, t); return { fresh: false, why: 'big' }; }
    c.parts[i] = data;
    c.got++;
    if (c.got < count) return { fresh: true, clip: null };
    shut(key, t);
    let bytes;
    try { bytes = fromBase64(c.parts.join('')); } catch { return { fresh: true, clip: null, why: 'bad' }; }
    if (bytes.length > maxBytes || !bytes.length) return { fresh: true, clip: null, why: 'big' };
    return { fresh: true, clip: { from, id, mime, bytes } };
  }
  return { take, sweep, get pending() { return open.size; } };
}

/**
 * What the mic asks the phone for. Echo cancelling off: on Android it is what puts the phone into a voice call, where its
 * own sound (the music) goes thin and mono and comes through with your voice. Nothing plays while you hold the mic anyway
 * (the music is faded right out, and other people's clips wait), so there is nothing to cancel.
 */
export const MIC = { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true };

/* "Somebody is recording": a 🎙️ over their bird (or by their name in the room) on everybody else's phone, from the moment
   they start holding the mic until they let go. It travels as ['vm', 'm', 1 or 0, lane] (a string in the second place, so an
   older game's duo.hear() ignores it), and the host passes it on with the sender's lane, like 'e' and 'vc'. A mark that never
   hears its "stopped" (a lost message, a phone that went away) goes by itself after MARK_MS. */
export const MARK_MS = 10000;
/** A 'vm' message, after its kind: ['m', on, lane]. Returns { on, lane } (lane may be missing: the host knows who sent it), or null. */
export function readMark(x) {
  if (!Array.isArray(x) || x[0] !== 'm' || (x[1] !== 0 && x[1] !== 1)) return null;
  const lane = x[2];
  if (lane != null && (!Number.isInteger(lane) || lane < 0 || lane > 7)) return null;
  return { on: x[1] === 1, lane: lane ?? null };
}
/** Who is recording right now, lane by lane. set() says whether that changed anything (the host passes on only changes). */
export function makeMarks({ now = () => Date.now(), ms = MARK_MS, lanes = 4 } = {}) {
  const at = new Array(lanes).fill(0); // when their mark went on, or 0
  const sweep = (t = now()) => { for (let k = 0; k < lanes; k++) if (at[k] && t - at[k] > ms) at[k] = 0; };
  return {
    set(k, on) {
      if (!Number.isInteger(k) || k < 0 || k >= lanes) return false;
      const t = now();
      sweep(t);
      const was = !!at[k];
      at[k] = on ? t : 0; // on again: the clock starts over
      return was !== on;
    },
    on(k) { sweep(); return !!at[k]; },
    /** The lanes with a mark showing. */
    list() { sweep(); return at.map((t, k) => (t ? k : -1)).filter((k) => k >= 0); },
    clear() { at.fill(0); },
    sweep,
  };
}

/* ---------- the browser side ---------- */

/** A WAV of a few silent samples: played once inside a tap, it lets iOS play the voice element later without one. */
function silence() {
  const n = 64, b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, k) => b.setUint8(o + k, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}

/**
 * The mic button, the recorder and the speaker.
 * o: { button, hush, hint, send(id, i, count, mime, data), speak(lane | null), toast(text), pip(kind), duck(on), wake(), fallback(bytes, mime), store, save,
 *   hushMic(on): the music right out while the mic is open; mark(on): tell the others you are recording, or have stopped;
 *   media, Recorder: stand-ins for navigator.mediaDevices and MediaRecorder (the tests) }
 * fallback: plays bytes some other way (Web Audio) when the voice element can't play that kind of sound; resolves to
 * { stop(), done: Promise } or null.
 */
export function makeTalk(o) {
  const { button, hush, hint } = o, box = button.parentElement;
  const parts = makeAssembler();
  const log = []; // for the checks in tools/: what was heard and played
  let shown = false, denied = false, rec = null, startAt = 0, down = null, away = false, sendAt = -1e9, asking = false, frame = 0;
  let queue = [], playing = null, el = null, unlocked = false;
  const media = () => o.media ?? (typeof navigator !== 'undefined' ? navigator.mediaDevices : null);
  const Rec = () => o.Recorder ?? (typeof MediaRecorder !== 'undefined' ? MediaRecorder : null);
  const supported = () => !!media()?.getUserMedia && !!Rec();
  const mimeOf = () => MIMES.find((m) => { try { return Rec().isTypeSupported(m); } catch { return false; } }) ?? '';

  /* ----- the speaker ----- */
  const player = () => {
    if (el) return el;
    el = new Audio();
    el.setAttribute('playsinline', '');
    el.preload = 'auto';
    return el;
  };
  const unlock = () => {
    if (unlocked || playing) return;
    unlocked = true;
    const a = player(), url = silence();
    a.src = url;
    a.play().then(() => { if (!playing) a.pause(); }, () => { unlocked = false; }).finally(() => URL.revokeObjectURL(url));
  };
  for (const ev of ['touchend', 'pointerup', 'click']) addEventListener(ev, unlock, { capture: true, passive: true });

  const muted = () => !!o.store.voiceMute;
  function next() {
    if (playing || !queue.length || rec || asking) return; // not while you are talking yourself: it waits
    const clip = queue.shift();
    let url = null, timer = 0, over = false, stopOther = null;
    const end = (how) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
      if (playing?.clip === clip) playing = null;
      log.push({ from: clip.from, id: clip.id, how });
      o.duck(false);
      o.speak(null);
      setTimeout(next, 150);
    };
    playing = { clip, stop: () => { try { el?.pause(); } catch { /* gone */ } stopOther?.(); end('stopped'); } };
    o.duck(true);
    o.speak(clip.from);
    timer = setTimeout(() => playing?.clip === clip && playing.stop(), TALK.MAX_MS + 3000); // a clip that never says it ended
    const other = () => {
      if (over) return;
      Promise.resolve(o.fallback?.(clip.bytes, clip.mime)).then((h) => {
        if (over) { h?.stop?.(); return; }
        if (!h) { end('failed'); return; }
        stopOther = h.stop;
        log.push({ from: clip.from, id: clip.id, how: 'playing', by: 'webaudio' });
        h.done.then(() => end('ended'), () => end('failed'));
      }, () => end('failed'));
    };
    const a = player();
    if (!a.canPlayType(clip.mime.split(';')[0])) { other(); return; }
    url = URL.createObjectURL(new Blob([clip.bytes], { type: clip.mime }));
    a.onended = () => end('ended');
    a.onerror = () => { if (!over) other(); };
    a.onplaying = () => { if (!over) log.push({ from: clip.from, id: clip.id, how: 'playing', by: 'element', bytes: clip.bytes.length }); };
    a.src = url;
    a.play().catch(() => other());
  }
  /** A piece from another phone. True if it was new and good, so the host passes it on. */
  function hear(from, id, i, count, mime, data) {
    const r = parts.take(from, id, i, count, mime, data);
    if (r.clip) {
      log.push({ from, id, how: 'heard', bytes: r.clip.bytes.length, mime });
      if (!muted() && queue.length < 4) { queue.push(r.clip); next(); }
    }
    return r.fresh;
  }

  /* ----- the mic -----
     Open only while you hold the button: asked for on the press, every track stopped the moment the recording is done (and
     on every other way out: let go while the phone asks, slid off, an error, the screen going away, the app going to the
     background). While it is open the music is right out (hushMic), and other people's clips wait their turn. */
  const live = new Set(); // streams open right now: one, or none
  let hushing = false;
  const quiet = (on) => { if (on === hushing) return; hushing = on; o.hushMic?.(on); };
  /** Shut a stream: the phone's mic light goes off. With nothing open or being asked for, the music comes back. */
  const release = (s) => {
    if (s) { live.delete(s); try { s.getTracks().forEach((t) => { try { t.stop(); } catch { /* gone */ } }); } catch { /* not a stream */ } }
    settle();
  };
  function settle() {
    if (asking || rec || live.size) return;
    quiet(false);
    o.wake?.();
    setTimeout(next, 300); // anything that came in while you talked
  }
  const paint = () => {
    box.classList.toggle('rec', !!rec);
    box.classList.toggle('away', !!rec && away);
    box.classList.toggle('off', denied);
    if (hint && rec) { hint.textContent = away ? 'Let go to cancel' : 'Slide off to cancel'; hint.classList.add('show'); }
  };
  const ring = () => {
    cancelAnimationFrame(frame);
    if (!rec) { button.style.setProperty('--p', 0); return; }
    button.style.setProperty('--p', Math.min(1, (performance.now() - startAt) / TALK.MAX_MS).toFixed(3));
    frame = requestAnimationFrame(ring);
  };
  function refuse(e) {
    const why = e?.name;
    if (why === 'NotAllowedError' || why === 'SecurityError' || why === 'PermissionDeniedError') {
      denied = true;
      o.toast(window.Capacitor ? 'The mic is off for Cluck Stop. Allow it in your phone’s Settings, Apps, then hold again' : 'The mic is blocked. Tap the lock by the web address, allow the microphone, then hold again');
    } else if (why === 'NotFoundError' || why === 'OverconstrainedError') o.toast('No mic found on this phone');
    else o.toast('Couldn’t start the mic. Try again');
    paint();
  }
  async function begin() {
    if (rec || asking || !shown) return;
    if (!supported()) { o.toast(location.protocol === 'http:' && !/^(localhost|127\.)/.test(location.hostname) ? 'Talking needs the game’s https site or the app' : 'This browser can’t record. Try Chrome or Safari'); return; }
    if (performance.now() - sendAt < TALK.GAP) return;
    asking = true;
    quiet(true); // the music goes before the mic opens, so none of it is in the clip (or on the call line)
    const t0 = performance.now();
    let s;
    try {
      s = await media().getUserMedia({ audio: { ...MIC } });
    } catch (e) { asking = false; refuse(e); settle(); return; }
    asking = false;
    live.add(s);
    if (denied) { denied = false; paint(); }
    if (!down || !shown) { // let go while the phone asked about the mic: now it's allowed, hold again to talk
      release(s);
      if (performance.now() - t0 > 600) o.toast('Mic ready. Hold to talk');
      return;
    }
    const mime = mimeOf(), R = Rec();
    let r;
    try {
      r = new R(s, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 16000 });
    } catch { try { r = new R(s); } catch (e) { release(s); refuse(e); return; } }
    const bits = [];
    r.s = s;
    r.ondataavailable = (e) => { if (e.data?.size) bits.push(e.data); };
    r.onerror = () => { if (rec === r) finish(false); else { clearTimeout(r.guard); release(s); } };
    r.onstop = () => {
      clearTimeout(r.guard);
      const ms = performance.now() - r.at, keep = r.keep;
      release(s);
      if (!keep) return;
      if (ms < TALK.MIN_MS) return;
      const type = (r.mimeType || mime || 'audio/webm').replace(/\s+/g, ''), blob = new Blob(bits, { type });
      if (!blob.size || blob.size > MOST) { if (blob.size) o.toast('That one was too long to send'); return; }
      blob.arrayBuffer().then((buf) => ship(new Uint8Array(buf), type));
    };
    away = false;
    startAt = r.at = performance.now();
    rec = r;
    o.pip('start');
    try { r.start(); } catch (e) { rec = null; release(s); refuse(e); return; }
    o.mark?.(true);
    r.cap = setTimeout(() => { if (rec === r) finish(true); }, TALK.MAX_MS);
    paint(); ring();
  }
  function finish(keep) {
    const r = rec;
    if (hint) hint.classList.remove('show');
    if (!r) return;
    rec = null;
    clearTimeout(r.cap);
    o.mark?.(false);
    const long = performance.now() - r.at >= TALK.MIN_MS;
    r.keep = keep && long;
    if (keep && !long) o.toast('Hold the mic while you talk');
    else if (!keep && long) o.pip('cancel');
    r.guard = setTimeout(() => release(r.s), 1500); // a recorder that never says it stopped still lets go of the mic
    try { if (r.state !== 'inactive') r.stop(); else { clearTimeout(r.guard); release(r.s); } } catch { clearTimeout(r.guard); release(r.s); }
    if (r.keep) { sendAt = performance.now(); if (!o.store.talked) { o.store.talked = true; o.save(); } }
    paint(); ring();
  }
  // The app goes to the background, or the page goes away: drop what was being said, and shut the mic.
  const leave = () => { if (typeof document !== 'undefined' && document.hidden === false) return; down = null; finish(false); };
  if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', leave);
  addEventListener('pagehide', () => { down = null; finish(false); });
  function ship(bytes, mime) {
    if (!goodMime(mime)) mime = 'audio/webm';
    const id = newId(), list = chunkClip(toBase64(bytes));
    if (list.length > TALK.MAX_CHUNKS) return;
    o.pip('send');
    log.push({ from: 'me', id, how: 'sent', bytes: bytes.length, mime, chunks: list.length });
    list.forEach((data, i) => setTimeout(() => o.send(id, i, list.length, mime, data), i * TALK.PACE)); // a few at a time, so no relay batch gets too big
  }

  /* ----- the button ----- */
  button.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || down) return;
    e.preventDefault();
    e.stopPropagation();
    down = { id: e.pointerId };
    try { button.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    begin();
  });
  button.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id || !rec) return;
    const b = button.getBoundingClientRect(), far = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) > b.width / 2 + 44;
    if (far !== away) { away = far; paint(); }
  });
  const up = (e, cancel) => {
    if (!down || e.pointerId !== down.id) return;
    down = null;
    try { button.releasePointerCapture(e.pointerId); } catch { /* gone */ }
    finish(!cancel && !away);
  };
  button.addEventListener('pointerup', (e) => up(e, false));
  button.addEventListener('pointercancel', (e) => up(e, true));
  button.addEventListener('lostpointercapture', (e) => up(e, false));
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  const paintHush = () => { hush?.classList.toggle('on', muted()); hush?.setAttribute('aria-label', muted() ? 'Voices off. Tap to hear them' : 'Voices on. Tap to mute them'); };
  hush?.addEventListener('click', (e) => {
    e.stopPropagation();
    o.store.voiceMute = !muted();
    o.save();
    if (muted()) { queue = []; playing?.stop(); }
    paintHush();
    o.toast(muted() ? 'Voices muted' : 'Voices on');
  });
  paintHush();
  // Already blocked? Grey the button from the start (where the browser can say).
  navigator.permissions?.query?.({ name: 'microphone' }).then((p) => { denied = p.state === 'denied'; paint(); p.onchange = () => { denied = p.state === 'denied'; paint(); }; }, () => {});

  return {
    hear,
    /** On the play screen of an online game, or not. Hiding it drops a clip half said. teach: say what it is, by the button. */
    show(on, teach = false) {
      if (on === shown) return;
      shown = on;
      box.classList.toggle('show', on);
      if (!on) { down = null; finish(false); }
      if (on && teach && hint) {
        hint.textContent = 'Hold to talk';
        hint.classList.add('show');
        setTimeout(() => { if (!rec) hint.classList.remove('show'); }, 5000);
      }
    },
    /** Out of the room: nothing more to say or hear. */
    reset() { this.show(false); queue = []; playing?.stop(); },
    get shown() { return shown; },
    get state() { return { shown, recording: !!rec, asking, mic: live.size > 0, hushing, denied, playing: playing?.clip.from ?? null, queue: queue.length, pending: parts.pending, muted: muted(), log: log.slice(-30) }; },
  };
}
