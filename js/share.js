// Dare links, share text and native bridges.
import { SHARE_URL } from './config.js';
import { MODES, modeByTag } from './rules.js';

const bridge = (plugin, method, options = {}) => window.Capacitor?.nativePromise?.(plugin, method, options);
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();

/**
 * A dare link: the same ledges and the number to beat. #jumps-… links count jumps. #duel-… links are from before,
 * when the number was points, and are still played for points so nobody's old link becomes impossible.
 */
export function parseDare(hash) {
  const m = /^#(duel|jumps)-([a-z0-9]{1,10})-(\d{1,5})(?:-([hrn]))?$/.exec(hash ?? '');
  return m ? { seed: m[2], target: Number(m[3]), style: modeByTag(m[4]), unit: m[1] === 'jumps' ? 'jumps' : 'points' } : null;
}
export function dareHash(seed, jumps, style = 'easy') { return `#jumps-${seed}-${jumps}${MODES[style].tag ? `-${MODES[style].tag}` : ''}`; }

export function gameUrl(hash = '') {
  // On a site of its own (or your home network) the link should lead back there.
  const own = !isNative() && location.protocol.startsWith('http') && window.top === window && !/^(localhost|127\.)/.test(location.hostname);
  return own ? location.origin + location.pathname + hash : SHARE_URL && SHARE_URL + hash;
}

export function buzz(kind) {
  if (isNative()) {
    const p = kind === 'heavy' ? bridge('Haptics', 'impact', { style: 'HEAVY' })
      : kind === 'light' ? bridge('Haptics', 'impact', { style: 'LIGHT' })
        : bridge('Haptics', 'notification', { type: kind === 'win' ? 'SUCCESS' : 'ERROR' });
    p?.catch?.(() => {});
    return;
  }
  try { navigator.vibrate?.({ light: 8, heavy: 30, win: [12, 40, 18], lose: [50, 40, 90] }[kind]); } catch { /* unsupported */ }
}

/** The right ending for a picture or a video. */
const fileFor = (blob) => { const kind = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/png': 'png' }[blob.type] ?? 'png'; return { kind, name: kind === 'png' ? 'photo-finish.png' : `close-call.${kind}` }; };
const base64 = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(blob); });

/** Saves a picture or a video to the phone or computer. Resolves to 'saved', 'shared', 'cancelled' or 'failed'. */
export async function saveFile(blob) {
  const { name } = fileFor(blob);
  if (isNative()) return shareText('', blob); // Android's share sheet has a way to save it
  if (window.claude?.use) { // inside a Claude artifact, saving goes through the page around it
    try { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: blob }); return 'saved'; } } catch { return 'cancelled'; }
  }
  try {
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'saved';
  } catch { return 'failed'; }
}

/** Resolves to 'shared', 'copied', 'cancelled' or 'failed'. imageBlob can be a video too. */
export async function shareText(text, imageBlob) {
  if (isNative()) {
    try {
      const options = { text, dialogTitle: 'Dare a friend' };
      if (imageBlob) {
        const data = await base64(imageBlob);
        const file = await bridge('Filesystem', 'writeFile', { path: fileFor(imageBlob).name, data, directory: 'CACHE' });
        if (file?.uri) options.files = [file.uri];
      }
      await bridge('Share', 'share', options);
      return 'shared';
    } catch (e) { if (/cancel/i.test(e?.message ?? '')) return 'cancelled'; }
  } else if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      const payload = { text };
      if (imageBlob) {
        const file = new File([imageBlob], fileFor(imageBlob).name, { type: imageBlob.type || 'image/png' });
        if (navigator.canShare?.({ files: [file], text })) payload.files = [file];
      }
      await navigator.share(payload);
      return 'shared';
    } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { /* try the old way */ }
  const box = document.createElement('textarea');
  box.value = text;
  box.style.cssText = 'position:fixed;opacity:0';
  document.body.append(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* give up */ }
  box.remove();
  return ok ? 'copied' : 'failed';
}
