// Photo finishes. When a bird is sliding at somebody else's stop, its own flag rides along with its toes and a bracket
// between the two lines counts the gap down: 3.2 cm… 1.1 cm… 0.4 cm, then +0.6 cm as it edges past. Time slows as
// the gap closes, the camera drops side-on to frame both lines, and a very close result gets a photo-finish print.
// Nothing here changes where anybody stops: it only watches and shows it.
import { THREE } from './gfx.js';
import { makeFlag } from './duo.js';

/** How close counts as a photo finish, cm. */
export const PHOTO_CM = 2;
/** From this far away the bracket starts to show, cm. */
const SHOW_CM = 70;
/** Only a slide that ends this near a mark is worth slowing down for, cm. */
const TENSE_CM = 25;

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // overshoots a little, then settles

/* ---------- the sums: pure, and tested ---------- */

/** A gap between two lines, for reading out: 0.04, 0.6, 12. */
export const fmtGap = (cm) => { const a = Math.abs(cm); return a < 0.1 ? a.toFixed(2) : a < 10 ? a.toFixed(1) : String(Math.round(a)); };
/** How far behind a mark you still are, cm. Positive: further from the edge than it. Negative: past it. */
export const gapCm = (live, mark) => live - mark;
/**
 * The one mark that decides this go, so the header, the gauge and the result all name the same one: the friend's mark a
 * dare or a course is about (goal), or else the best of them (the leader in pass-the-phone, a race or a duel).
 */
export function targetOf(marks) {
  if (!marks?.length) return null;
  return marks.find((m) => m.goal) ?? marks.reduce((a, m) => (m.cm < a.cm ? m : a));
}
/**
 * The mark you are chasing, and how far off it you are. cms count from the edge, so smaller is better and a sliding
 * bird's number goes down. It is always the target, never whichever mark is nearest, so the gauge never changes its mind.
 * passed: how many marks you are already past. place: where you would finish if you stopped right now.
 */
export function chase(marks, live) {
  if (!marks.length) return null;
  const target = targetOf(marks), ahead = marks.filter((m) => m.cm < live);
  return { mark: target, gap: gapCm(live, target.cm), passed: marks.length - ahead.length, place: 1 + ahead.length, leader: target.cm === Math.min(...marks.map((m) => m.cm)) };
}
/**
 * How a stop went against the marks it was up against. final: cm from the edge, or null for a fall or a miss.
 * beat: closer than the best of them; short: not; level: to the hundredth of a cm. Null when there was nothing to beat.
 */
export function verdictOf(final, marks) {
  if (!marks.length || final == null || !Number.isFinite(final)) return null;
  const best = targetOf(marks), by = best.cm - final;
  const kind = Math.abs(by) < 0.005 ? 'level' : by > 0 ? 'beat' : 'short';
  const text = kind === 'level' ? 'Dead level!' : kind === 'beat' ? `By ${fmtGap(by)} cm!` : `${fmtGap(by)} cm short!`;
  return { kind, by: Math.abs(by), of: best, text, photo: Math.abs(by) < PHOTO_CM };
}
/** Does this result get its own big stamp (and so the game's own pop steps aside)? A long way short does not. */
export const stampsFor = (v) => !!v && (v.kind !== 'short' || v.by < TENSE_CM);
/** Everybody in order, closest to the edge first. Ties share a place. */
export function standingsOf(list) {
  const order = [...list].sort((a, b) => a.cm - b.cm);
  return order.map((e) => ({ ...e, place: 1 + order.filter((o) => o.cm < e.cm - 0.005).length }));
}
/** How much plank the finish gauge shows either side of the mark, cm: it zooms in a step at a time as the gap closes. */
export const RANGES = [100, 50, 20, 10, 5, 2, 1, 0.5];
export const rangeFor = (gap) => RANGES.reduce((a, r) => (r >= Math.abs(gap) * 1.3 ? r : a), RANGES[0]);
/** 0 far away, 1 with the lines touching. */
export const tensionOf = (gap) => clamp01(1 - Math.abs(gap) / 30) ** 1.6;
/**
 * The records a photo finish can break. Returns what is new: closest (the smallest winning margin yet) and the near misses
 * (losing by under a centimetre). Changes rec in place.
 */
export function keepRecord(rec, v) {
  const out = { closest: false, nearMiss: false };
  if (!v) return out;
  if (v.photo) rec.photos = (rec.photos ?? 0) + 1;
  if (v.kind === 'beat' && (rec.closest == null || v.by < rec.closest)) { rec.closest = v.by; out.closest = true; }
  if (v.kind === 'short' && v.by < 1) { rec.near = (rec.near ?? 0) + 1; out.nearMiss = true; }
  return out;
}

/* ---------- what you see ---------- */

/**
 * g: { scene, sound, buzz, fx, record: { photos, closest, near } kept by the caller, save(), photo(a, b) → { img, at(cm) } or null,
 *      world(cm, z, v): sets v to that point on top of the plank, place(obj, cm, z): stands obj there, leaning with the boards }
 * Each frame: update(dt, { runners, marks, at, time, heel }).
 *   runners: [{ id, cm, final, moving, done, fell, color, name, z, heel }]  cm from the edge, live and where it will end
 *   marks:   [{ id, cm, color, name, z, g, goal }]  stops already planted (g: their flag), or none to plant our own
 *   at(cm, z): where that point on the plank is on the screen, in CSS pixels, or null
 *   heel: how far behind the toes the lines go, cm. A stop is measured at the toes, but a skidding bird's toes are up in
 *     the air and its heels are on the plank, so every line is drawn a foot's length back, under the heels. The same
 *     distance for every line, so the gaps you see are the gaps that count.
 */
export function makeFinish(g) {
  const cv = document.createElement('canvas');
  cv.id = 'finish';
  document.body.append(cv);
  const c = cv.getContext('2d');
  const card = document.createElement('div');
  card.id = 'pf';
  card.innerHTML = '<b>PHOTO FINISH</b><canvas width="600" height="560"></canvas><p></p><small></small>';
  document.body.append(card);
  let w = 0, h = 0, dpr = 1, drawn = false;
  const live = new Map(); // id → what we know about a runner
  const flags = new Map(); // id → its flag, riding with its toes
  const own = new Map(); // marks we planted ourselves, by key
  let G = null; // what the gauge is showing
  let H = 0, note = ''; // how far back the lines go (cm), and a line for the next result to carry
  let pending = null, roundSaid = false, printing = true;
  let flash = 0, punch = 0, hold = 0, beat = 0, cardT = 0, busy = 0, strip = 0, lastPhoto = null;
  const cam = { k: 0, cm: 0, span: 2, up: 0, punch: 0 };
  const shown = []; // stamps on screen

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    if (W === w && H === h) return;
    w = W; h = H; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  const text = (s, x, y, px, color = '#fff', { align = 'center', font = 'titan', line = px * 0.2, alpha = 1 } = {}) => {
    c.globalAlpha = alpha;
    c.font = font === 'baloo' ? `700 ${px}px "Baloo 2", sans-serif` : `${px}px "Titan One", sans-serif`; c.textAlign = align; c.lineJoin = 'round';
    if (line) { c.strokeStyle = '#2a1a3a'; c.lineWidth = line; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
    c.globalAlpha = 1;
  };
  const pill = (x, y, wd, ht, fill, stroke = '#2a1a3a', lw = 3) => {
    c.beginPath(); c.roundRect(x, y, wd, ht, ht / 2); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke();
  };

  function riding(r) {
    let f = flags.get(r.id);
    if (!f) { f = makeFlag(r.color); f.scale.set(0.9, 0.9, r.lane ? 0.3 : 1); g.scene.add(f); flags.set(r.id, f); }
    g.place(f, r.cm + (r.heel ?? H), r.lane ? r.z : 0); // a full-width line sits across the middle of the plank, a lane's across its lane
    f.visible = true;
    return f;
  }
  function plantOwn(list) {
    const keep = new Set();
    for (const m of list) {
      if (!m.g) {
        const key = `${m.id}/${m.cm}`;
        keep.add(key);
        let f = own.get(key);
        if (!f) { f = makeFlag(m.color); if (m.lane) f.scale.z = 0.3; g.scene.add(f); own.set(key, f); }
        m.g = f;
      }
      g.place(m.g, m.cm + H, m.lane ? m.z ?? 0 : 0); // every frame: the plank under it bends and tips
    }
    for (const [key, f] of own) if (!keep.has(key)) { g.scene.remove(f); f.userData.free(); own.delete(key); }
  }
  function dropFlags(keep = null) {
    for (const [id, f] of flags) if (!keep?.has(id)) { g.scene.remove(f); f.userData.free(); flags.delete(id); }
  }

  /** The moment you edge past somebody. Bigger for the leader. */
  function passing(r, m, lead, many) {
    const p = g.world(m.cm + H, r.z, new THREE.Vector3());
    if (lead) {
      flash = 0.42; punch = 1; hold = 0.26; beat = 1;
      g.sound.saved?.(); g.buzz?.('win');
      g.fx?.confetti(p.x, p.y + 0.2, r.z, 16);
    } else {
      punch = Math.max(punch, 0.4); beat = 1;
      g.sound.ding?.(); g.buzz?.('light');
    }
    for (let i = shown.length - 1; i >= 0; i--) if (shown[i].small) shown.splice(i, 1); // the newest pass replaces the last, never on top of it
    shown.push({ t: 0, text: lead && !m.goal && many ? 'Past the leader!' : `Past ${m.name}!`, color: lead ? '#58e05a' : '#fff', id: r.id, small: true });
  }
  const said = []; // the last few results, for tests
  function finished(r, v, duel = false) {
    said.push({ id: r.id, kind: v?.kind ?? null, by: v?.by ?? null, of: v?.of.id ?? null, at: performance.now() }); if (said.length > 12) said.shift();
    if (!v) return;
    const rec = keepRecord(g.record, v);
    g.save?.();
    const near = v.by < 0.5;
    if (v.kind === 'beat') { if (v.photo) { flash = Math.max(flash, 0.3); punch = 1; } }
    else if (v.kind === 'short') { if (v.by < TENSE_CM) g.sound.flop?.(); }
    else g.sound.clunk?.();
    const extra = note; note = '';
    const say = stampsFor(v) && (!duel || v.photo && v.kind === 'beat'); // a duel's own banner already says who won, or that it is level: only a photo-finish win adds to it
    if (say) shown.length = 0; // one message at a time: this one says it all
    if (say) shown.push(duel && v.kind === 'beat' ? { t: 0, text: `${r.name === 'you' ? 'YOU WIN' : r.name.toUpperCase()} BY ${fmtGap(v.by)} CM!`, color: r.color, id: r.id, sub: near ? 'Unreal!' : '' } :{ t: 0, text: v.text.toUpperCase(), color: v.kind === 'beat' ? '#ffcf1f' : v.kind === 'level' ? '#fff' : '#ff8a7a', id: r.id, sub: v.kind === 'beat' ? (near ? 'Unreal!' : `Ahead of ${v.of.name}`) : v.kind === 'short' ? (near ? 'Ohhh! So close' : `Behind ${v.of.name}`) : '', note: duel ? '' : extra });
    if (v.photo && printing) { busy = 2.9; pending = { r, v, rec, t: 0.38, H: r.heel ?? H }; } // not in a race: the next ledge is coming
  }
  /** The print: both lines, side on, and the gap between them. */
  function print(r, v, rec, back = 0) {
    const shot = g.photo?.({ cm: r.final, z: r.z, color: r.color }, { cm: v.of.cm, z: v.of.z ?? r.z, color: v.of.color });
    const out = card.querySelector('canvas'), q = out.getContext('2d');
    q.fillStyle = '#fff'; q.fillRect(0, 0, 600, 560);
    if (shot) {
      q.drawImage(shot.img, 20, 20, 560, 520);
      const [ax, ay] = shot.at(r.final + back), [bx, by] = shot.at(v.of.cm + back);
      const lines = [[ax, ay, r.color], [bx, by, v.of.color]];
      q.lineCap = 'round';
      for (const [x, y, col] of lines) {
        for (const [s, lw] of [['#2a1a3a', 9], [col, 5]]) { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(x, 40); q.lineTo(x, y + 70); q.stroke(); }
      }
      const yb = Math.max(ay, by) + 58, col = v.kind === 'beat' ? '#58e05a' : v.kind === 'level' ? '#ffffff' : '#ff8a7a';
      for (const [s, lw] of [['#2a1a3a', 11], [col, 6]]) { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(ax, yb); q.lineTo(bx, yb); q.moveTo(ax, yb - 12); q.lineTo(ax, yb + 12); q.moveTo(bx, yb - 12); q.lineTo(bx, yb + 12); q.stroke(); }
      q.font = '34px "Titan One", sans-serif'; q.textAlign = 'center'; q.lineJoin = 'round'; q.lineWidth = 8; q.strokeStyle = '#2a1a3a'; q.fillStyle = col;
      const label = v.kind === 'level' ? 'level' : `${fmtGap(v.by)} cm`, lx = Math.max(90, Math.min(510, (ax + bx) / 2));
      q.strokeText(label, lx, yb + 48); q.fillText(label, lx, yb + 48);
    }
    const p = card.querySelector('p'), s = card.querySelector('small');
    const said = v.kind === 'level' ? `${r.name} and ${v.of.name}: dead level` : v.kind === 'beat' ? `${r.name} by ${fmtGap(v.by)} cm` : `${v.of.name} by ${fmtGap(v.by)} cm`;
    p.textContent = said[0].toUpperCase() + said.slice(1);
    p.style.color = v.kind === 'short' ? v.of.color : r.color;
    s.textContent = rec.closest ? 'Closest finish ever!' : rec.nearMiss ? `Near misses: ${g.record.near}` : `Photo finishes: ${g.record.photos}`;
    lastPhoto = keepable(out, p.textContent);
    card.classList.remove('on'); void card.offsetWidth; card.classList.add('on');
    cardT = 2.4;
    g.sound.shutter?.();
  }
  /** A copy fit for sharing: the print with a caption, 600 × 740 like the other photos. */
  function keepable(img, line) {
    const out = document.createElement('canvas');
    out.width = 600; out.height = 740;
    const q = out.getContext('2d');
    q.fillStyle = '#fff'; q.fillRect(0, 0, 600, 740);
    q.drawImage(img, 0, 0);
    q.fillStyle = '#2a1a3a'; q.textAlign = 'center';
    q.font = '50px "Titan One", sans-serif'; q.fillText('PHOTO FINISH', 300, 624);
    q.font = '700 30px "Baloo 2", sans-serif'; q.fillText(`${line}  ·  Cluck Stop`, 300, 690);
    return out;
  }

  /** On the plank, at the near end of the two lines: a bar between them with a tick at each end, the little H, lying on the boards. */
  function bracket(r, ch, at, k, pulse) {
    const near = r.lane ? r.z : 0.9; // the end of the lines nearest you: the middle of the lane is under the bird
    const m = ch.mark, A = at(r.cm + (r.heel ?? H), near), B = at(m.cm + H, near);
    if (!A || !B) return;
    const [lx, ly] = A, [mx, my] = B, ahead = ch.gap < 0;
    const col = ahead ? '#58e05a' : '#ffffff', lw = 3 + 2 * pulse, tick = 7 + 2 * pulse;
    c.globalAlpha = k;
    c.lineCap = 'round';
    for (const [s, wd] of [['#2a1a3a', lw + 4], [col, lw]]) { c.strokeStyle = s; c.lineWidth = wd; c.beginPath(); c.moveTo(lx, ly); c.lineTo(mx, my); c.stroke(); }
    for (const [x, y, colr] of [[mx, my, m.color], [lx, ly, r.color]]) {
      for (const [s, wd] of [['#2a1a3a', 7], [colr, 3.5]]) { c.strokeStyle = s; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y - tick); c.lineTo(x, y + tick); c.stroke(); }
    }
    c.globalAlpha = 1;
  }
  /**
   * The finish gauge: a magnified strip with the mark to beat fixed in the middle and the sliding bird's line coming in
   * from the left. It zooms in a step at a time as the gap closes, so even half a centimetre is a clear gap on a phone.
   */
  function gauge(G, k, pulse) {
    const { r, ch, others } = G, m = ch.mark, gap = ch.gap, ahead = gap < 0, level = Math.abs(gap) < 0.005;
    const y = G.y, x0 = 16, x1 = w - 16, wd = x1 - x0, cx = x0 + wd * 0.5, ppc = (wd * 0.42) / G.range;
    const xl = Math.max(x0 + 10, Math.min(x1 - 10, cx - gap * ppc)), col = level ? '#ffffff' : ahead ? '#58e05a' : '#ffffff', base = y + 50;
    c.globalAlpha = k;
    pill(x0, y, wd, 66, 'rgba(42,26,58,.8)', '#2a1a3a', 3);
    c.save(); c.beginPath(); c.roundRect(x0, y, wd, 66, 33); c.clip();
    // Ticks, a fixed number of centimetres apart, counted from the mark.
    const step = G.range / 5;
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2;
    for (let i = -7; i <= 7; i++) { const x = cx + i * step * ppc; c.beginPath(); c.moveTo(x, base + (i % 5 ? 4 : 0)); c.lineTo(x, base + 12); c.stroke(); }
    const xe = cx + m.cm * ppc; // the edge of the plank, and the drop past it
    if (xe < x1) { c.fillStyle = 'rgba(255,70,60,.35)'; c.fillRect(xe, y, x1 - xe, 66); c.strokeStyle = '#ff6a5a'; c.lineWidth = 3; c.beginPath(); c.moveTo(xe, y); c.lineTo(xe, y + 66); c.stroke(); }
    for (const o of others) { const x = cx - (o.cm - m.cm) * ppc; if (x > x0 && x < x1) { c.strokeStyle = o.color; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 12); c.lineTo(x, base + 10); c.stroke(); } }
    const line = (x, colr, top) => {
      for (const [s, lw] of [['#2a1a3a', 8], [colr, 4.5]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); c.moveTo(x, top); c.lineTo(x, base + 12); c.stroke(); }
      c.beginPath(); c.moveTo(x, top - 1); c.lineTo(x - 15, top + 6); c.lineTo(x, top + 13); c.closePath(); c.fillStyle = colr; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2a1a3a'; c.stroke();
    };
    line(cx, m.color, y + 8);
    line(xl, r.color, y + 8);
    // The H between them.
    const lw = 4 + 3 * pulse;
    for (const [s, l] of [['#2a1a3a', lw + 4], [col, lw]]) { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); c.moveTo(xl, base - 8); c.lineTo(cx, base - 8); c.stroke(); }
    c.restore();
    const rng = rangeFor(gap);
    text(`±${rng} cm`, x1 - 34, y + 26, 12, 'rgba(255,255,255,.7)', { font: 'baloo', line: 0, alpha: k });
    const t = tensionOf(gap), px = 30 + 16 * t + 6 * pulse;
    if (G.r.moving) text(level ? 'LEVEL!' : `${ahead ? '+' : ''}${fmtGap(gap)} cm`, w / 2, y - 12, px, col, { alpha: k }); // once it stops, the result says it
    text(level ? `with ${m.name}` : ahead ? `ahead of ${m.name}` : `to beat ${m.name}`, w / 2, y + 88, 18, ahead ? '#58e05a' : '#fff', { font: 'baloo', line: 5, alpha: k });
    c.globalAlpha = 1;
  }
  /** Who is where, right now: the sliding bird's place changes as it goes past people. */
  function ladder(list, top, k) {
    const rows = standingsOf(list);
    const cw = Math.min(92, (w - 24) / rows.length - 6), x0 = (w - rows.length * (cw + 6) + 6) / 2;
    rows.forEach((e, i) => {
      const x = x0 + i * (cw + 6), y = top;
      c.globalAlpha = k;
      pill(x, y, cw, 30, e.live ? '#ffffff' : 'rgba(255,255,255,.82)', e.color, e.live ? 4 : 3);
      c.beginPath(); c.arc(x + 15, y + 15, 11, 0, 7); c.fillStyle = e.color; c.fill();
      text(String(e.place), x + 15, y + 21, 15, '#fff', { line: 3.5, alpha: k });
      text(`${fmtGap(e.cm)}`, x + 15 + (cw - 15) / 2 + 1, y + 21, 15, '#2a1a3a', { line: 0, alpha: k });
      c.globalAlpha = 1;
    });
  }

  return {
    /** How much to slow the clock while somebody slides at a mark: 1 for not at all. */
    pace: 1,
    /** Where the camera wants to be: k how much, cm what to look at, span how much plank to fit, up how high. */
    cam,
    /** Seconds the finish still needs on screen before the game moves on. */
    get busy() { return busy; },
    /** Is the heartbeat ours just now? */
    beating: false,
    /** The latest photo-finish print, for sharing. */
    get photo() { return lastPhoto; },
    forget() { lastPhoto = null; },
    get said() { return said; },
    /** Test helper: where each riding line is in the world, by runner. */
    get lines() { return Object.fromEntries([...flags].filter(([, f]) => f.visible).map(([id, f]) => [id, f.position.toArray()])); },
    /** A line for the next result to carry under it (how far from the edge, corn), so the game need not pop up its own on top. */
    note(text) { note = text ?? ''; },
    update(dt, { runners = [], marks = [], at, time = 0, prints = true, heel = 0, top = 0 }) {
      printing = prints; H = heel;
      const rowY = top || Math.max(118, h * 0.16); // the standings, just under the header
      size();
      flash = Math.max(0, flash - dt * 2.6); punch = Math.max(0, punch - dt * 3); hold = Math.max(0, hold - dt); beat = Math.max(0, beat - dt * 3.2);
      busy = Math.max(0, busy - dt); cardT = Math.max(0, cardT - dt);
      if (!cardT && card.classList.contains('on')) card.classList.remove('on');
      plantOwn(marks);
      if (pending && (pending.t -= dt) <= 0) { const p = pending; pending = null; print(p.r, p.v, p.rec, p.H); } // inside the frame, so the picture never flashes up
      let best = null, pace = 1, beating = false;
      const seen = new Set();
      // Several birds sliding at once (a duel): each one is up against where the others are right now, never where they will end up.
      const multi = runners.length > 1;
      const standing = (q) => ({ id: q.id, cm: q.moving ? q.cm : q.final, color: q.color, name: q.name, z: q.z, lane: q.lane, moving: q.moving });
      const against = (r) => (multi ? runners.filter((q) => q.id !== r.id && !q.fell && (q.moving || (q.done && q.final != null))).map(standing) : marks.filter((m) => m.id !== r.id));
      for (const r of runners) {
        seen.add(r.id);
        const rivals = against(r);
        let s = live.get(r.id);
        if (!s) { s = { gap: null, passed: new Set(), done: false, k: 0, beatAt: 0 }; live.set(r.id, s); }
        if (r.moving && rivals.length) {
          const ch = chase(rivals, r.cm);
          // Edging past a mark, this frame.
          for (const m of rivals) if (!m.moving && !s.passed.has(m.id) && r.cm < m.cm && s.gap != null && s.last > m.cm) { s.passed.add(m.id); passing(r, m, m === ch.mark, rivals.length > 1); }
          s.last = r.cm; s.gap = ch.gap;
          const fin = r.final, worth = multi ? runners.some((q) => q.id !== r.id && q.final != null && fin != null && Math.abs(q.final - fin) < TENSE_CM) : fin != null && rivals.some((m) => Math.abs(fin - m.cm) < TENSE_CM);
          const left = fin == null ? 0 : Math.max(0, r.cm - fin), ending = clamp01(1 - left / 90); // how near the end of the slide
          const t = worth ? tensionOf(ch.gap) * (multi ? ending : 0.35 + 0.65 * ending) : 0;
          s.k = damp(s.k, Math.abs(ch.gap) < SHOW_CM && (!multi || ending > 0) ? 1 : 0, 10, dt);
          s.ch = ch;
          if (worth && Math.abs(ch.gap) < 40 && t > 0.01) {
            pace = Math.min(pace, lerp(0.55, 0.16, t));
            beating = true;
            s.beatAt -= dt;
            if (s.beatAt <= 0) { g.sound.tension?.(0.6 + 0.4 * t); s.beatAt = lerp(0.5, 0.2, t); beat = 1; }
            const rank = (b) => (b.ch.gap >= 0 ? 0 : 1000) + Math.abs(b.ch.gap); // whoever is behind and closest: the one with something to beat
            if (!best || rank({ ch }) < rank(best)) best = { r, ch, t };
          }
        } else if (!r.moving) s.k = damp(s.k, 0, 3, dt);
        if (r.moving) riding(r); else if (flags.has(r.id)) { if (r.done && !r.fell) riding({ ...r, cm: r.final }); else flags.get(r.id).visible = false; }
        if (!s.done && (r.done || r.fell)) {
          s.done = true;
          if (!multi && (s.gap != null || rivals.length)) finished(r, r.fell ? null : verdictOf(r.final, rivals));
        }
      }
      // A duel is decided once everybody has stopped: the winner, against whoever came closest.
      if (multi && !roundSaid && runners.every((q) => q.done || q.fell) && runners.some((q) => q.moving === false)) {
        roundSaid = true;
        const order = runners.filter((q) => q.done && q.final != null).sort((a, b) => a.final - b.final);
        if (order.length > 1) finished(order[0], verdictOf(order[0].final, [standing(order[1])]), true);
      }
      if (runners.some((q) => q.moving) || !runners.length) roundSaid = false;
      // The gauge follows whoever is closest to a mark, and stays on their result for a moment after.
      const focus = best ?? (G && runners.find((q) => q.id === G.r.id && !q.moving && !q.fell) ? null : undefined);
      if (best) {
        const rivals = against(best.r);
        G = { r: best.r, ch: best.ch, others: rivals.filter((m) => m !== best.ch.mark), range: G?.r.id === best.r.id ? G.range : rangeFor(best.ch.gap), k: G?.k ?? 0, t: 1.8, y: G?.y ?? (multi ? h * 0.63 : h * 0.73), multi };
      } else if (G && focus === null) {
        const q = runners.find((x) => x.id === G.r.id);
        const m = multi ? against(q).find((x) => x.id === G.ch.mark.id) ?? G.ch.mark : G.ch.mark;
        G.r = q; G.ch = { ...G.ch, mark: m, gap: gapCm(q.final, m.cm) }; G.t -= dt;
      } else if (G) G.t = Math.min(G.t, 0.3) - dt;
      if (G) {
        G.range = damp(G.range, rangeFor(G.ch.gap), 7, dt);
        G.k = damp(G.k, G.t > 0.3 && !(cardT > 0 && G.multi) ? 1 : 0, 9, dt); // in a duel the print goes where the gauge was
        if (G.t <= 0 && G.k < 0.02) G = null;
      }
      for (const id of [...live.keys()]) if (!seen.has(id)) live.delete(id);
      if (!runners.length) dropFlags(); else dropFlags(seen);
      if (hold > 0) pace = Math.min(pace, 0.05);
      this.pace = pace;
      this.beating = beating;
      // The camera: side on and low, framing both lines.
      const want = best ? clamp01(best.t * 1.6 + 0.25) : 0;
      cam.k = damp(cam.k, want, want > cam.k ? 5 : 1.6, dt);
      if (best) { const a = best.r.cm, b = best.ch.mark.cm, mid = (a + b) / 2 + H * 0.5; cam.cm = damp(cam.cm || mid, mid, 8, dt); cam.span = damp(cam.span, Math.max(5, Math.abs(a - b) / 50 + 4), 6, dt); cam.up = best.r.z ? 1 : 0; }
      cam.punch = punch;
      // Flags flutter harder as it gets tense.
      const shiver = best ? best.t : 0;
      for (const m of marks) if (m.g) m.g.children[1].rotation.y = Math.sin(time * (8 + 10 * shiver) + m.cm) * (0.08 + 0.4 * shiver);

      // The overlay.
      const anything = [...live.values()].some((s) => s.k > 0.02) || flash > 0 || shown.length || G;
      strip = damp(strip, runners.some((r) => r.moving) && (marks.length || multi) && [...live.values()].some((s) => s.k > 0.3) ? 1 : 0, 6, dt);
      if (!anything && strip < 0.02) { if (drawn) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); drawn = false; } return; }
      drawn = true;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const r of runners) {
        const s = live.get(r.id);
        if (!multi && s?.ch && s.k > 0.02 && (r.moving || s.k > 0.05)) bracket({ ...r, cm: r.moving ? r.cm : r.final ?? r.cm }, r.moving ? s.ch : { ...s.ch, gap: gapCm(r.final ?? r.cm, s.ch.mark.cm) }, at, s.k, beat);
      }
      if (strip > 0.02) {
        const list = multi ? runners.filter((q) => !q.fell && (q.moving || q.final != null)).map((q) => ({ cm: Math.max(0, q.moving ? q.cm : q.final), color: q.color, live: q.moving }))
          : [...marks.map((m) => ({ cm: m.cm, color: m.color, live: false })), ...runners.filter((r) => r.moving).map((r) => ({ cm: Math.max(0, r.cm), color: r.color, live: true }))];
        ladder(list, rowY, strip);
      }
      if (G) gauge(G, G.k, beat);
      for (let i = shown.length - 1; i >= 0; i--) {
        const st = shown[i];
        st.t += dt;
        const life = st.small ? 0.9 : 1.9;
        if (st.t > life) { shown.splice(i, 1); continue; }
        const r = runners.find((q) => q.id === st.id), p = r && at(r.moving ? r.cm : r.final ?? r.cm, r.z);
        const k = back(clamp01(st.t / 0.28)), fade = clamp01((life - st.t) / 0.3), y = st.small ? Math.max(rowY + 64, h * 0.25) : G?.multi ? h * 0.3 : (G?.y ?? h * 0.73) - 56 - (st.note ? 26 : 0);
        c.save(); c.translate(w / 2, y); c.scale(k, k);
        text(st.text, 0, 0, st.small ? 26 : Math.min(54, (w - 30) / Math.max(6, st.text.length) * 1.75), st.color, { alpha: fade });
        if (st.sub) text(st.sub, 0, 34, 21, '#fff', { font: 'baloo', line: 5, alpha: fade });
        if (st.note) text(st.note, 0, st.sub ? 60 : 34, 18, '#ffcf1f', { font: 'baloo', line: 5, alpha: fade });
        c.restore();
      }
      if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash})`; c.fillRect(0, 0, w, h); }
    },
    /** Everything off: a new run, or leaving. */
    clear() {
      live.clear(); shown.length = 0; G = null; pending = null; note = ''; roundSaid = false; dropFlags(); plantOwn([]);
      flash = punch = hold = beat = busy = 0; cam.k = 0; this.pace = 1; this.beating = false;
      cardT = 0; card.classList.remove('on');
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); drawn = false;
    },
  };
}
