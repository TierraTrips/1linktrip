// 1LinkTrip service worker: app shell offline. Same-origin files are network-first, so deploys show up on the next open.
// Bump VERSION on every deploy anyway: it clears old caches and triggers the in-page 'Updated' prompt.
const VERSION = 'ep-2026-12-30a';
const SHELL = ['./', './index.html', './app.js', './styles.css', './home.css', './airports.js', './airlines.js', './examples.js', './osm-snapshots.js', './qrcode.js', './i18n.js', './supabase-config.js', './google-config.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './icon.svg',
  // setup step 0 (Spotlight) pill icons (-t) and the home type cards' larger icons (-m). The big header photos (<type>.webp,
  // phones <type>-p.webp) are not precached (speed, Dylan 12/29: ~1.5 MB on every install): each is cached the first time it is
  // shown (the img/types rule below), and the ones the first visit showed before this worker took over are sent by the page ('warm')
  ...['wedding', 'trip', 'race', 'conference', 'music', 'gameday', 'performance', 'celebration', 'party'].flatMap(n => [`./img/types/${n}-t.webp`, `./img/types/${n}-m.webp`]),
  // the home's What your guests get cards
  './img/home/hotels.webp', './img/home/food.webp', './img/home/todo.webp'];
// The page's own data kept for offline (config, updates, documents, photos): written by the page, kept across versions.
const DATA = 'ep-data';
// Static third-party libraries and fonts the page needs to render. Data APIs (weather, Overpass, geocoding, map tiles) are never cached here.
const STATIC_HOSTS = [/^https:\/\/unpkg\.com\/leaflet@/, /^https:\/\/cdn\.jsdelivr\.net\/npm\/lz-string@/, /^https:\/\/fonts\.googleapis\.com\//, /^https:\/\/fonts\.gstatic\.com\//];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
// the page lists the header photos it showed before this worker controlled it; keep them (mostly from the HTTP cache) for offline
self.addEventListener('message', (e) => {
  const d = e.data || {}; if (d.type !== 'warm' || !Array.isArray(d.urls)) return;
  const scope = new URL('./', self.registration.scope);
  const urls = d.urls.map(u => { try { return new URL(u, scope); } catch { return null; } })
    .filter(u => u && u.origin === scope.origin && /\/img\/types\/[a-z]+(-[a-z])?\.webp$/.test(u.pathname)).slice(0, 12);
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(urls.map(u => c.match(u.href).then(hit => hit || c.add(u.href).catch(() => {}))))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const networkFirst = async (req) => {
  const c = await caches.open(VERSION);
  // no-cache: revalidate with the server (cheap 304s) instead of trusting the browser's HTTP cache
  try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) c.put(req, r.clone()); return r; }
  catch { return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('./index.html') : null) || Response.error(); }
};
const staleWhileRevalidate = async (req, ev) => {
  const c = await caches.open(VERSION); const hit = await c.match(req);
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
  if (hit) { ev.waitUntil(net.catch(() => {})); return hit; }
  return net;
};
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && /\/(proposal|supabase|google|ai|setup|domain|resend|brand)\//.test(url.pathname)) return; // proposal, brand and setup pages are not part of the app: never cached
  const same = url.origin === self.location.origin && url.pathname.startsWith(new URL('./', self.registration.scope).pathname);
  if (req.mode === 'navigate' || (same && /\/$|\.html$/.test(url.pathname))) { e.respondWith(networkFirst(req)); return; }
  // setup photos only change with a deploy (which clears this cache): cache first, no round trip per tap
  if (same && /\/img\/types\//.test(url.pathname)) { e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })))); return; }
  // our own files: network first so a new deploy shows up on the next open; the cache is the offline fallback
  if (same) { e.respondWith(networkFirst(req)); return; }
  if (STATIC_HOSTS.some(re => re.test(req.url))) { e.respondWith(staleWhileRevalidate(req, e)); return; }
  // a trip's documents and photos (Supabase Storage): the network, else the copy saved for offline
  if (/\/storage\/v1\/object\/public\//.test(url.pathname)) { e.respondWith(fetch(req).catch(async () => (await (await caches.open(DATA)).match(req.url, { ignoreSearch: true })) || Response.error())); return; }
  // everything else (weather, Overpass, Nominatim, map tiles — never cached here): straight to the network. The page keeps
  // its own weather cache (app.js wxGet: TTLs, stale copy on a 429), so caching here too would only serve stale data twice.
});
