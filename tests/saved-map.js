// Nearby map: the "Saved" chip (Dylan 12/23: "it needs to be able to filter the saved for later on the map"). First in the category
// row under the map, only while the guest has saved places (count = saved places with a position, saved for later or on a day).
// On: the map shows only the saved places (+ the venue), fitted to them, and the list under the map lists them; the other
// category pins, hotels and the layer chips are hidden. Off: everything and the earlier view come back. Unsaving the last
// one hides the chip and turns it off. Google (stand-in) and OpenStreetMap (Leaflet). 390.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/saved-map.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
function fakeGoogleMaps() {
  const ls = (o) => { o._l = o._l || {}; return o; };
  class LatLng { constructor(a, b) { this._a = a; this._b = b; } lat() { return this._a; } lng() { return this._b; } }
  class LatLngBounds { constructor() { this.s = 90; this.n = -90; this.w = 180; this.e = -180; } extend(p) { this.s = Math.min(this.s, p.lat); this.n = Math.max(this.n, p.lat); this.w = Math.min(this.w, p.lng); this.e = Math.max(this.e, p.lng); return this; }
    getCenter() { return new LatLng((this.s + this.n) / 2, (this.w + this.e) / 2); } getNorthEast() { return new LatLng(this.n, this.e); } }
  const fire = (o, ev, arg) => ((o._l || {})[ev] || []).slice().forEach(f => f(arg));
  const on = (o, ev, f) => { ls(o); (o._l[ev] = o._l[ev] || []).push(f); return { remove() { o._l[ev] = o._l[ev].filter(x => x !== f); } }; };
  class Map {
    constructor(el, o) { this.el = el; this.c = o.center; this.z = o.zoom; window.__gmap = this; setTimeout(() => this._idle(), 30); }
    _idle() { clearTimeout(this._t); this._t = setTimeout(() => fire(this, 'idle'), 20); }
    addListener(ev, f) { return on(this, ev, f); }
    setCenter(c) { this.c = c; this._idle(); } setZoom(z) { this.z = z; this._idle(); } getZoom() { return this.z; } getCenter() { return new LatLng(this.c.lat, this.c.lng); }
    fitBounds(b) { const c = b.getCenter(); this.c = { lat: c.lat(), lng: c.lng() }; this._idle(); }
    getBounds() { const h = 0.006 * Math.pow(2, 15 - this.z), w = h * 0.6; const b = new LatLngBounds(); b.extend({ lat: this.c.lat - h, lng: this.c.lng - w }); b.extend({ lat: this.c.lat + h, lng: this.c.lng + w }); return b; }
    setOptions() {}
  }
  window.__markers = [];
  class Marker { constructor(o) { this.o = o; this.on = !!o.map; window.__markers.push(this); } setMap(m) { this.on = !!m; } setLabel(l) { this.o.label = l; } addListener(ev, f) { return on(this, ev, f); } }
  class InfoWindow { constructor() { window.__info = this; this.at = null; this.html = ''; } setContent(h) { this.html = h; } open(o) { this.at = o.anchor; } close() { this.at = null; } addListener(ev, f) { return on(this, ev, f); } }
  window.__fire = fire;
  class Point { constructor(x, y) { this.x = x; this.y = y; } }
  class Size { constructor(w, h) { this.w = w; this.h = h; } }
  window.google = { maps: { Map, Marker, InfoWindow, LatLngBounds, LatLng, Point, Size, SymbolPath: { CIRCLE: 0 }, event: { trigger() {}, addListenerOnce: (o, ev, f) => { const h = on(o, ev, (a) => { h.remove(); f(a); }); return h; } } } };
}
const CFG = {
  v: 2, type: 'Trip', title: 'Lisbon weekend', start: '2027-05-07', end: '2027-05-09', tz: 'Europe/Lisbon',
  venue: { name: 'Praça do Comércio', address: 'Praça do Comércio, Lisbon', lat: 38.7075, lon: -9.1365, city: 'Lisbon', country: 'Portugal', cc: 'pt' },
  schedule: [], tools: { nearby: true, weather: false, travel: false, stay: false, tours: false, mytrip: true, packing: false },
};
const chip = (page) => page.evaluate(() => { const b = document.querySelector('[data-ccb="near"] [data-sv-chip]'); return b ? { n: b.querySelector('small').textContent, on: b.getAttribute('aria-pressed') === 'true', first: b.parentElement.firstElementChild === b } : null; });
const planChanged = (page, src) => page.evaluate((src) => { const el = [...document.querySelectorAll('article')].find(e => e._planChanged); const k = Object.keys(localStorage).find(k => k.startsWith('ep:plan:')); localStorage.setItem(k, JSON.stringify((0, eval)(src)(JSON.parse(localStorage.getItem(k))))); el._planChanged(); }, src);

(async () => {
  const browser = await chromium.launch();
  // ---------- Google (stand-in) ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(fakeGoogleMaps);
    await page.route('https://places.googleapis.com/**', (r) => {
      const b = JSON.parse(r.request().postData() || '{}'); const c = (b.locationRestriction || b.locationBias || {}).circle; const la = c ? c.center.latitude : 0, lo = c ? c.center.longitude : 0;
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ places: Array.from({ length: 5 }, (_, i) => ({ id: `p-${i}`, displayName: { text: `Tasca ${i}` }, shortFormattedAddress: `${i} Rua Augusta`, location: { latitude: la + 0.002 + i * 0.001, longitude: lo + i * 0.0008 }, rating: 4.3, userRatingCount: 50, primaryType: 'restaurant', types: ['restaurant'] })) }) });
    });
    await page.route(/overpass|maps\.mail\.ru|open-meteo|tile\.openstreetmap|timeapi|nominatim|photon/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep); await page.evaluate(() => localStorage.clear());
    const packed = await page.evaluate((c) => window.__ep.packEvent(c), CFG);
    await page.goto(BASE + '#e=' + packed + '&t=nearby'); await page.waitForSelector('[data-gp-body] .place-row', { timeout: 15000 }); await page.waitForTimeout(300);
    ok(await chip(page) === null, 'google: nothing saved → no Saved chip');
    const on = () => page.evaluate(() => window.__markers.filter(m => m.on).map(m => m.o.zIndex || 0));
    await page.click('[data-gp-save="p-1"]'); await page.waitForTimeout(200);
    await page.click('[data-gp-save="p-3"]'); await page.waitForTimeout(200);
    let c = await chip(page); ok(c && c.n === '2' && !c.on && c.first, `google: two ☆ → "Saved 2" chip, first in the category row (${JSON.stringify(c)})`);
    const all = await on(); ok(all.filter(z => z === 500).length >= 5 && all.filter(z => z === 4000).length === 2, `google: normal view has the category pins and 2 saved (${all.join()})`);
    const c0 = await page.evaluate(() => ({ ...window.__gmap.c, z: window.__gmap.z }));
    await page.click('[data-sv-chip]'); await page.waitForTimeout(300);
    const only = await on(); c = await chip(page);
    ok(c.on && only.filter(z => z === 4000).length === 2 && only.filter(z => z === 1000).length === 1 && !only.some(z => z === 500 || z === 5000 || z === 4500), `google: Saved on → only the 2 saved pins + the venue (${only.join()})`);
    const g1 = await page.evaluate(() => window.__gmap.c);
    ok(Math.abs(g1.lat - (38.7075 + 0.003 + 0.002)) < 2e-3, `google: map fitted to the saved places (${g1.lat.toFixed(4)})`);
    const list = await page.evaluate(() => ({ food: document.querySelector('[data-slot="food"]').hidden, rows: [...document.querySelectorAll('[data-sv-list] .place-row b')].map(b => b.textContent), head: document.querySelector('[data-sv-list] .pf-count').textContent, search: getComputedStyle(document.querySelector('[data-ccb="near"] .ccb-row2')).display }));
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('[data-slot="map-key"]')).display === 'none'), 'google: the map key (Your hotel / Hotel) is hidden while Saved is on');
    ok(list.food && list.rows.join() === 'Tasca 1,Tasca 3' && /2 saved places/.test(list.head) && list.search === 'none', `google: list under the map = the saved places (${JSON.stringify(list)})`);
    await page.click('[data-sv-chip]'); await page.waitForTimeout(300);
    const back = await on(); const c2 = await page.evaluate(() => ({ ...window.__gmap.c, z: window.__gmap.z }));
    ok(!(await chip(page)).on && back.filter(z => z === 500).length === all.filter(z => z === 500).length && Math.abs(c2.lat - c0.lat) < 1e-6 && c2.z === c0.z && !(await page.evaluate(() => document.querySelector('[data-slot="food"]').hidden)), 'google: off → the category pins, the list and the earlier view come back');
    // a category tap while on: Saved off, the category stays picked
    await page.click('[data-sv-chip]'); await page.waitForTimeout(200);
    const cur = await page.$eval('[data-ccb="near"] [data-dd="cat"] [data-dd-v][aria-pressed="true"]', b => b.dataset.ddV);
    await page.click(`[data-ccb="near"] [data-dd="cat"] [data-dd-v="${cur}"]`); await page.waitForTimeout(400);
    const cur2 = await page.$eval('[data-ccb="near"] [data-dd="cat"] [data-dd-v][aria-pressed="true"]', b => b.dataset.ddV).catch(() => '');
    ok(!(await chip(page)).on && cur2 === cur, `google: tapping the current category turns Saved off and keeps ${cur}`);
    // unsave while on
    await page.click('[data-sv-chip]'); await page.waitForTimeout(200);
    await planChanged(page, '(xs) => xs.slice(0, 1)'); await page.waitForTimeout(200);
    c = await chip(page); ok(c && c.n === '1' && c.on && (await page.$$('[data-sv-list] .place-row')).length === 1, 'google: unsaving one keeps Saved on with 1');
    await planChanged(page, '(xs) => []'); await page.waitForTimeout(200);
    ok(await chip(page) === null && (await on()).some(z => z === 500) && !(await page.$('[data-sv-list]')), 'google: unsaving the last one removes the chip and brings everything back');
    ok(!errors.length, 'google: no page errors ' + errors.join(' | '));
    await ctx.close();
  }
  // ---------- OpenStreetMap (Leaflet): the Japan demo, Google refused ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.route('https://places.googleapis.com/**', r => r.fulfill({ status: 403, contentType: 'application/json', body: '{}' })); // the key refused, as on a host it isn't locked to
    await page.route(/maps\.googleapis|gstatic|open-meteo|tile\.openstreetmap|timeapi|nominatim|photon/, r => r.abort());
    await page.goto(BASE + '?demo=japan'); await page.waitForSelector('[data-tab-go="nearby"][role="tab"]');
    await page.click('[data-tab-go="nearby"][role="tab"]'); await page.waitForSelector('[data-slot="map"][data-engine="leaflet"] .leaflet-marker-icon.ccpin:not(.sv)', { timeout: 20000, state: 'attached' }); await page.waitForTimeout(800);
    const pins = () => page.evaluate(() => ({ cat: document.querySelectorAll('.leaflet-marker-icon.ccpin:not(.sv)').length, dots: document.querySelectorAll('path.leaflet-interactive').length, sv: document.querySelectorAll('.leaflet-marker-icon.ccpin.sv, .leaflet-marker-icon.spin').length, venue: document.querySelectorAll('.leaflet-marker-icon.pin').length, layers: !document.querySelector('[data-slot="legend"]').hidden }));
    const c = await chip(page); const p0 = await pins();
    ok(c && +c.n === p0.sv && p0.sv > 0 && p0.cat > 0, `osm: demo plan → "Saved ${c && c.n}" chip; normal view ${JSON.stringify(p0)}`);
    await page.click('[data-sv-chip]'); await page.waitForTimeout(500); const p1 = await pins();
    ok(p1.cat === 0 && p1.dots === 0 && p1.sv === p0.sv && p1.venue === 1 && !p1.layers, `osm: Saved on → only saved pins + venue ${JSON.stringify(p1)}`);
    await page.click('[data-sv-chip]'); await page.waitForTimeout(500); const p2 = await pins();
    ok(p2.cat === p0.cat && p2.dots === p0.dots && p2.layers, `osm: off → back ${JSON.stringify(p2)}`);
    ok(!errors.length, 'osm: no page errors ' + errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
