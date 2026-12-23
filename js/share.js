// Dare links, share text and native bridges.
import { SHARE_URL } from './config.js';
import { MODES, modeByTag } from './rules.js';

const bridge = (plugin, method, options = {}) => window.Capacitor?.nativePromise?.(plugin, method, options);
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();

export function parseDare(hash) {
  const m = /^#duel-([a-z0-9]{1,10})-(\d{1,5})(?:-([hr]))?$/.exec(hash ?? '');
  return m ? { seed: m[1], target: Number(m[2]), style: modeByTag(m[3]) } : null;
}
export function dareHash(seed, score, style = 'easy') { return `#duel-${seed}-${score}${MODES[style].tag ? `-${MODES[style].tag}` : ''}`; }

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

/** Resolves to 'shared', 'copied', 'cancelled' or 'failed'. */
export async function shareText(text, imageBlob) {
  if (isNative()) {
    try {
      const options = { text, dialogTitle: 'Dare a friend' };
      if (imageBlob) {
        const data = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(imageBlob); });
        const file = await bridge('Filesystem', 'writeFile', { path: 'photo-finish.png', data, directory: 'CACHE' });
        if (file?.uri) options.files = [file.uri];
      }
      await bridge('Share', 'share', options);
      return 'shared';
    } catch (e) { if (/cancel/i.test(e?.message ?? '')) return 'cancelled'; }
  } else if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      const payload = { text };
      if (imageBlob) {
        const file = new File([imageBlob], 'photo-finish.png', { type: 'image/png' });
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
