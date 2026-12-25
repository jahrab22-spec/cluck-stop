// The replay film: draws what the camera sees with titles, a ruler and a photo finish, and records it as a video to share.
import { audioFeed } from './audio.js';

const W = 720, H = 1280;
const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // overshoots a little, then settles

export function makeReel(canvas) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false });
  let rec = null, bits = [], tracks = [], crop = [0, 0, 1, 1];

  const text = (s, x, y, size, { color = '#fff', align = 'center', font = '"Titan One"', line = size * 0.2 } = {}) => {
    g.font = `${size}px ${font}, sans-serif`;
    g.textAlign = align;
    g.lineJoin = 'round';
    if (line) { g.strokeStyle = '#2a1a3a'; g.lineWidth = line; g.strokeText(s, x, y); }
    g.fillStyle = color;
    g.fillText(s, x, y);
  };

  return {
    canvas,
    /** Starts recording, if this phone can. Without it you still get the replay and the photo. */
    start() {
      bits = [];
      rec = null;
      if (!canvas.captureStream || !window.MediaRecorder) return;
      try {
        const stream = canvas.captureStream(30), sound = audioFeed();
        for (const t of sound?.getAudioTracks() ?? []) stream.addTrack(t);
        tracks = stream.getVideoTracks();
        const mimeType = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
        rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6e6 });
        rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
        rec.start(500);
      } catch { rec = null; }
    },
    /** Resolves to the finished video, or null. */
    stop(keep = true) {
      const r = rec;
      rec = null;
      if (!r || r.state === 'inactive') return Promise.resolve(null);
      return new Promise((done) => {
        const end = () => { tracks.forEach((t) => t.stop()); done(keep && bits.length ? new Blob(bits, { type: (r.mimeType || 'video/webm').split(';')[0] }) : null); };
        r.onstop = end;
        r.onerror = end;
        try { r.stop(); } catch { end(); }
      });
    },
    /**
     * One frame. game: the canvas the scene was just drawn on. at(ndc) puts a projected point on the film.
     * shot: { title, slow, tip, toes (both as projected points), cm, big, best, flash, photo, out }
     */
    draw(game, shot) {
      const gw = game.width, gh = game.height, cw = Math.min(gw, (gh * W) / H), ch = Math.min(gh, (gw * H) / W);
      crop = [(gw - cw) / 2, (gh - ch) / 2, cw, ch];
      g.drawImage(game, ...crop, 0, 0, W, H);
      const place = (p) => [(((p.x * 0.5 + 0.5) * gw - crop[0]) / cw) * W, (((-p.y * 0.5 + 0.5) * gh - crop[1]) / ch) * H];
      // Darker edges, like film.
      const v = g.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.62);
      v.addColorStop(0, 'rgba(20,10,40,0)'); v.addColorStop(1, 'rgba(20,10,40,.42)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);

      g.fillStyle = '#ef2f2a';
      if (shot.time % 1 < 0.62) { g.beginPath(); g.arc(58, 77, 15, 0, 7); g.fill(); }
      text('REPLAY', 86, 91, 38, { align: 'left', line: 8 });
      if (shot.slow) text('SLOW-MO', W - 40, 91, 34, { align: 'right', color: '#8fe3ff', line: 8 });
      text(shot.title, W / 2, 178, Math.min(62, 1050 / Math.max(8, shot.title.length)), { line: 12 });

      if (shot.toes && shot.cm != null) { // the ruler, from the toes to the edge
        const [ax, ay] = place(shot.toes), [bx, by] = place(shot.tip), y = Math.max(ay, by) + 46;
        g.lineCap = 'round';
        for (const [c, w] of [['#2a1a3a', 17], ['#ffcf1f', 9]]) {
          g.strokeStyle = c; g.lineWidth = w;
          g.beginPath(); g.moveTo(ax, ay + 12); g.lineTo(ax, y + 22); g.moveTo(bx, by + 12); g.lineTo(bx, y + 22); g.moveTo(ax, y); g.lineTo(bx, y); g.stroke();
        }
        if (!shot.big) text(`${shot.cm} cm`, Math.max(130, Math.min(W - 130, (ax + bx) / 2)), y + 92, 56, { color: '#ffcf1f' });
      }
      if (shot.big) {
        const k = back(clamp01(shot.big / 0.3));
        g.save(); g.translate(W / 2, 1052); g.scale(k, k);
        text(shot.word ?? `${shot.cm} cm`, 0, 0, shot.word ? 92 : 132, { color: '#ffcf1f' });
        text(shot.line, 0, 82, 50);
        g.restore();
      }
      text('CLUCK STOP', W / 2, H - 44, 34, { line: 8 });
      if (shot.flash > 0) { g.fillStyle = `rgba(255,255,255,${shot.flash})`; g.fillRect(0, 0, W, H); }
      if (shot.photo) { // the print drops in
        const k = back(clamp01(shot.out / 0.42)), pw = 560, ph = (pw * shot.photo.height) / shot.photo.width;
        g.fillStyle = `rgba(20,10,40,${0.5 * clamp01(shot.out / 0.3)})`; g.fillRect(0, 0, W, H);
        g.save(); g.translate(W / 2, 640 - (1 - k) * 1100); g.rotate(-0.06 + (1 - k) * 0.5);
        g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 36; g.shadowOffsetY = 16;
        g.drawImage(shot.photo, -pw / 2, -ph / 2, pw, ph);
        g.restore();
        text(shot.title, W / 2, 178, Math.min(62, 1050 / Math.max(8, shot.title.length)), { line: 12 });
        text(shot.line, W / 2, 1090, 58, { color: '#ffcf1f' });
        text('CLUCK STOP', W / 2, H - 44, 34, { line: 8 });
      }
    },
  };
}
