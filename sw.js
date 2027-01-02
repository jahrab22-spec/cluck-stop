// Offline play. Serves the saved copy at once and refreshes it in the background.
const CACHE = 'cluck-stop-v40';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'fonts/titan-one.woff2', 'fonts/baloo-2-700.woff2', 'icons/icon-192.png',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/peerjs.min.js',
  ...['main', 'gfx', 'physics', 'levels', 'pieces', 'blend', 'stuntgear', 'tricks', 'trickgear', 'jumpgear', 'rng', 'world', 'gear', 'twists', 'twistgear', 'voyage', 'motion', 'mounts', 'landmarks', 'rules', 'prizes', 'powerups', 'bag', 'eggtap', 'glam', 'rasta', 'abdula', 'kungfu', 'madenglish', 'nanoo', 'kay', 'birds', 'courses', 'menus', 'duo', 'finish', 'lobby', 'pack', 'ghosts', 'reel', 'highlight', 'mp4', 'net', 'relay', 'voice', 'cloud', 'friends', 'dares', 'fx', 'audio', 'store', 'emotes', 'spectate', 'phrases', 'share', 'config', 'local'].map((n) => `js/${n}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { fresh.catch(() => {}); return hit; }
    return fresh;
  }));
});
