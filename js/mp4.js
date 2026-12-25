// Browsers record MP4 in pieces, with no real length written down. Players and chat apps then cut the end off,
// or think the clip is empty. This lays the same pictures and sound out again as one ordinary MP4. Nothing is re-encoded.
const NAME = new TextDecoder('latin1');

function* boxes(d, from, to) {
  const v = new DataView(d.buffer, d.byteOffset);
  while (from + 8 <= to) {
    let size = v.getUint32(from), head = 8;
    if (size === 1) { size = Number(v.getBigUint64(from + 8)); head = 16; }
    if (size === 0) size = to - from;
    if (size < head || from + size > to) throw new Error('broken box');
    yield { type: NAME.decode(d.subarray(from + 4, from + 8)), at: from, body: from + head, end: from + size };
    from += size;
  }
}
const find = (d, box, ...path) => path.reduce((b, type) => { for (const c of b ? boxes(d, b.body, b.end) : []) if (c.type === type) return c; return null; }, box);

const be = (n, bytes = 4) => Array.from({ length: bytes }, (_, k) => Math.floor(n / 256 ** (bytes - 1 - k)) % 256);
const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const box = (type, ...parts) => { const body = join(parts); return join([be(body.length + 8), [...type].map((c) => c.charCodeAt(0)), body]); };
const u32s = (list) => { const out = new Uint8Array(list.length * 4), v = new DataView(out.buffer); list.forEach((n, k) => v.setUint32(k * 4, n)); return out; };
/** [count, value] pairs of equal neighbours. */
const runs = (list) => { const out = []; for (const n of list) if (out.length && out.at(-1)[1] === n) out.at(-1)[0]++; else out.push([1, n]); return out; };

/** Takes the bytes of a recorded MP4 and returns an ordinary one, or null if there is nothing to mend. */
export function flatten(d) {
  const v = new DataView(d.buffer, d.byteOffset), top = [...boxes(d, 0, d.length)], moov = top.find((b) => b.type === 'moov');
  if (!moov || !top.some((b) => b.type === 'moof')) return null;
  const tracks = new Map(), defaults = new Map();
  for (const b of boxes(d, moov.body, moov.end)) {
    if (b.type === 'mvex') for (const x of boxes(d, b.body, b.end)) if (x.type === 'trex') defaults.set(v.getUint32(x.body + 4), { dur: v.getUint32(x.body + 12), size: v.getUint32(x.body + 16), flags: v.getUint32(x.body + 20) });
    if (b.type !== 'trak') continue;
    const tkhd = find(d, b, 'tkhd'), mdhd = find(d, b, 'mdia', 'mdhd'), minf = find(d, b, 'mdia', 'minf'), wide = d[tkhd.body] === 1, long = d[mdhd.body] === 1;
    const copy = (x) => (x ? d.subarray(x.at, x.end) : []);
    tracks.set(v.getUint32(tkhd.body + (wide ? 20 : 12)), {
      look: d.subarray(tkhd.body + (wide ? 36 : 24), tkhd.end), scale: v.getUint32(mdhd.body + (long ? 20 : 12)), lang: d.subarray(mdhd.end - 4, mdhd.end),
      hdlr: copy(find(d, b, 'mdia', 'hdlr')), kind: copy(find(d, minf, 'vmhd') ?? find(d, minf, 'smhd')), dinf: copy(find(d, minf, 'dinf')), stsd: copy(find(d, minf, 'stbl', 'stsd')), samples: [],
    });
  }
  for (const moof of top) {
    if (moof.type !== 'moof') continue;
    for (const traf of boxes(d, moof.body, moof.end)) {
      if (traf.type !== 'traf') continue;
      const h = find(d, traf, 'tfhd'), flags = v.getUint32(h.body) & 0xffffff, id = v.getUint32(h.body + 4), tr = tracks.get(id), def = { dur: 0, size: 0, flags: 0, ...defaults.get(id) };
      if (!tr) throw new Error('unknown track');
      let p = h.body + 8, base = moof.at;
      if (flags & 1) { base = Number(v.getBigUint64(p)); p += 8; }
      if (flags & 2) p += 4;
      if (flags & 8) { def.dur = v.getUint32(p); p += 4; }
      if (flags & 16) { def.size = v.getUint32(p); p += 4; }
      if (flags & 32) def.flags = v.getUint32(p);
      const tfdt = find(d, traf, 'tfdt'), last = tr.samples.at(-1);
      let t = tfdt ? (d[tfdt.body] === 1 ? Number(v.getBigUint64(tfdt.body + 4)) : v.getUint32(tfdt.body + 4)) : last ? last.t + last.dur : 0, at = base;
      for (const trun of boxes(d, traf.body, traf.end)) {
        if (trun.type !== 'trun') continue;
        const f = v.getUint32(trun.body) & 0xffffff, n = v.getUint32(trun.body + 4);
        let q = trun.body + 8, first = null;
        const take = () => { q += 4; return v.getUint32(q - 4); };
        if (f & 1) at = base + (take() | 0);
        if (f & 4) first = take();
        for (let k = 0; k < n; k++) {
          const dur = f & 0x100 ? take() : def.dur, size = f & 0x200 ? take() : def.size, own = f & 0x400 ? take() : k === 0 && first != null ? first : def.flags, shift = f & 0x800 ? take() | 0 : 0;
          if (at + size > d.length) throw new Error('cut short');
          tr.samples.push({ t, dur, size, at, shift, key: !(own & 0x10000) });
          t += dur; at += size;
        }
      }
    }
  }
  const all = [...tracks.values()].filter((tr) => tr.samples.length);
  if (!all.length) return null;
  const zero = Math.min(...all.map((tr) => tr.samples[0].t / tr.scale)), MS = 1000;
  // Each track in half-second chunks, taking turns, so it plays while it is still loading.
  const chunks = [];
  for (const tr of all) {
    const s = tr.samples;
    for (let k = 0; k + 1 < s.length; k++) s[k].dur = Math.max(1, s[k + 1].t - s[k].t); // no holes
    tr.late = s[0].t / tr.scale - zero;
    tr.length = s.reduce((n, x) => n + x.dur, 0);
    tr.chunks = [];
    for (const x of s) {
      const sec = x.t / tr.scale;
      if (!tr.chunks.length || sec - tr.chunks.at(-1).sec >= 0.5) { const c = { sec, list: [], pos: 0 }; tr.chunks.push(c); chunks.push(c); }
      tr.chunks.at(-1).list.push(x);
    }
  }
  chunks.sort((a, b) => a.sec - b.sec);
  const whole = Math.max(...all.map((tr) => tr.late + tr.length / tr.scale));
  const header = () => box('moov',
    box('mvhd', be(0), be(0), be(0), be(MS), be(Math.round(whole * MS)), be(0x10000), be(0x100), be(0, 10), u32s([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000]), be(0, 24), be(all.length + 1)),
    ...all.map((tr, k) => {
      const s = tr.samples, long = Math.round((tr.length / tr.scale) * MS), late = Math.round(tr.late * MS), pairs = (type, list) => { const r = runs(list); return box(type, be(0), be(r.length), u32s(r.flat())); };
      const keys = s.flatMap((x, n) => (x.key ? [n + 1] : [])), sizes = runs(tr.chunks.map((c) => c.list.length));
      let first = 1;
      const stsc = sizes.flatMap(([n, per]) => { const row = [first, per, 1]; first += n; return row; });
      return box('trak',
        box('tkhd', be(3), be(0), be(0), be(k + 1), be(0), be(long + late), tr.look),
        ...(late > 0 ? [box('edts', box('elst', be(0), be(2), be(late), u32s([0xffffffff]), be(0x10000), be(long), be(0), be(0x10000)))] : []),
        box('mdia', box('mdhd', be(0), be(0), be(0), be(tr.scale), be(tr.length), tr.lang), tr.hdlr,
          box('minf', tr.kind, tr.dinf, box('stbl', tr.stsd,
            pairs('stts', s.map((x) => x.dur)),
            ...(s.some((x) => x.shift) ? [pairs('ctts', s.map((x) => x.shift >>> 0))] : []),
            ...(keys.length < s.length ? [box('stss', be(0), be(keys.length), u32s(keys))] : []),
            box('stsc', be(0), be(sizes.length), u32s(stsc)),
            box('stsz', be(0), be(0), be(s.length), u32s(s.map((x) => x.size))),
            box('stco', be(0), be(tr.chunks.length), u32s(tr.chunks.map((c) => c.pos)))))));
    }));
  const ftyp = box('ftyp', [...'isom'].map((c) => c.charCodeAt(0)), be(0x200), [...'isomiso2avc1mp41'].map((c) => c.charCodeAt(0)));
  const size = chunks.reduce((n, c) => n + c.list.reduce((m, x) => m + x.size, 0), 0);
  let pos = ftyp.length + header().length + 8;
  for (const c of chunks) { c.pos = pos; for (const x of c.list) pos += x.size; }
  const out = new Uint8Array(pos), put = [ftyp, header(), Uint8Array.from([...be(size + 8), 109, 100, 97, 116])];
  let at = 0;
  for (const p of put) { out.set(p, at); at += p.length; }
  for (const c of chunks) for (const x of c.list) { out.set(d.subarray(x.at, x.at + x.size), at); at += x.size; }
  return out;
}

/** The same for a recorded file. Anything it can't read comes back as it was. */
export async function mend(blob) {
  if (blob.type !== 'video/mp4') return blob;
  try { const out = flatten(new Uint8Array(await blob.arrayBuffer())); return out ? new Blob([out], { type: blob.type }) : blob; } catch { return blob; }
}
