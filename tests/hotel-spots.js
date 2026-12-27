// Nearby, per route city: "Your hotel" — from the guest's own hotel booking (My trip) (the host's stay on the itinerary
// is a Suggested row with Choose, Dylan 11/25), else one the guest sets (search + Find). It is a deep-blue bed pin with no text until hovered or
// tapped (popup with name + dates), highest on the map, with a key + a "Hotel" button that re-centers on it. Nearby searches start at the hotel and
// distances are measured from it. ☆ on any place saves it (plan item, synced like My trip), shows as a gold star pin,
// and is listed per city in My trip → Saved spots (☆ places only; the stay hotel is in Your itinerary) with Open in Google Maps, plus Save all to Google Maps (a KML file)
// with the My Maps note. 390 + 320.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/hotel-spots.js
//   SHOTS=/tmp/ep-shots node tests/hotel-spots.js
//
// Part 1 uses an in-page stand-in for Google Maps JS (markers recorded) and generated Places answers.
// Part 2 draws the OpenStreetMap map (no Google) with real tiles for a legibility screenshot.
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const SHOTS = process.env.SHOTS || '';
const pick = async (page, key, v, box = '[data-ccb="near"]') => { await page.click(`${box} [data-dd="${key}"] [data-dd-v="${v}"]`); }; // tap a city tab / category chip
const selLabel = (page, key, box = '[data-ccb="near"]') => page.$$eval(`${box} [data-dd="${key}"] [aria-selected="true"], ${box} [data-dd="${key}"] [aria-pressed="true"]`, bs => bs.map(b => (b.querySelector('span:not(.cci)') || b).textContent).join());
const cityOpts = (page) => page.$$eval('[data-ccb="near"] [data-dd="city"] [data-dd-v]', bs => bs.map(b => b.textContent));
const cityNow = (page) => page.$eval('[data-ccb="near"] [data-dd="city"] [data-dd-v][aria-selected="true"]', b => b.dataset.ddV);
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const overflow = (page) => page.evaluate(() => {
  const cw = document.documentElement.clientWidth;
  return [...document.querySelectorAll('body *')].filter(e => {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return false;
    const r = e.getBoundingClientRect(); return r.width && r.right > cw + 1;
  }).slice(0, 5).map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.'));
});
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
const P = (name, lat, lon, from, to) => ({ name, address: name + ', Japan', lat, lon, city: name, region: '', country: 'Japan', cc: 'jp', from, to });
const CFG = {
  v: 2, type: 'Trip', title: 'Japan in spring', start: '2027-04-01', end: '2027-04-10', tz: 'Asia/Tokyo',
  venue: { name: 'Tokyo', address: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503, city: 'Tokyo', country: 'Japan', cc: 'jp' },
  stops: [P('Tokyo', 35.6762, 139.6503, '2027-04-01', '2027-04-04'), P('Kyoto', 35.0116, 135.7681, '2027-04-04', '2027-04-07'), P('Osaka', 34.6937, 135.5023, '2027-04-07', '2027-04-10')],
  schedule: [{ date: '2027-04-04', time: '15:00', title: 'Check in: Ryokan Sakura', note: '' }, { date: '2027-04-05', time: '', title: 'Fushimi Inari', note: '' }],
  tools: { nearby: true, weather: false, travel: false, stay: false, tours: false, mytrip: true, packing: false },
};
const HOTELS = { 'park hotel tokyo': [35.6627, 139.7576], 'ryokan sakura': [35.0036, 135.7780], 'hotel osaka bay': [34.6650, 135.4320] };
const keyOf = (c) => Math.abs([...(c.title || '') + (c.start || '') + (c.venue ? c.venue.name : '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)).toString(36);

(async () => {
  const browser = await chromium.launch();
  const near = (a, b, e = 1e-3) => Math.abs(a - b) < e;

  // ---------- part 1: Google (stand-in) ----------
  for (const w of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(fakeGoogleMaps);
    const reqs = [];
    await page.route('https://places.googleapis.com/**', async (r) => {
      const b = JSON.parse(r.request().postData() || '{}'); reqs.push({ url: r.request().url(), b });
      if (/searchText/.test(r.request().url()) && b.textQuery) {
        const hit = Object.entries(HOTELS).find(([k]) => b.textQuery.toLowerCase().startsWith(k));
        if (hit) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ places: [{ id: 'h-' + hit[0].replace(/ /g, '-'), displayName: { text: hit[0].replace(/\b\w/g, c => c.toUpperCase()) }, formattedAddress: '1-1 Somewhere, Japan', location: { latitude: hit[1][0], longitude: hit[1][1] } }] }) });
      }
      const c = (b.locationRestriction || b.locationBias || {}).circle; const la = c ? c.center.latitude : 0, lo = c ? c.center.longitude : 0;
      const out = Array.from({ length: 4 }, (_, i) => ({ id: `p-${la.toFixed(3)}-${i}`, displayName: { text: `Cafe ${i} near ${la.toFixed(3)}` }, shortFormattedAddress: `${i} Main St`, location: { latitude: la + i * 0.0006, longitude: lo + i * 0.0004 }, rating: 4.2, userRatingCount: 80 }));
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ places: out }) });
    });
    await page.route(/overpass|maps\.mail\.ru|open-meteo|tile\.openstreetmap|timeapi|nominatim|photon/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep);
    const k = keyOf(CFG);
    await page.evaluate(([k]) => { localStorage.clear(); localStorage.setItem('ep:itin:' + k, JSON.stringify([{ id: 'bk1', kind: 'hotel', name: 'Park Hotel Tokyo', address: 'Shiodome, Tokyo', start: '2027-04-01T15:00', end: '2027-04-04T11:00', confNo: 'PH-1' }])); }, [k]);
    const packed = await page.evaluate((c) => window.__ep.packEvent(c), CFG);
    await page.goto(BASE + '#e=' + packed + '&t=nearby'); await page.waitForSelector('[data-gp-body] .place-row', { timeout: 15000 });
    await page.waitForFunction(() => /Park Hotel Tokyo/.test(document.querySelector('[data-slot="hotel"]').textContent) && !/Finding/.test(document.querySelector('[data-slot="hotel"]').textContent));
    await page.waitForTimeout(400);
    const bar = await page.textContent('[data-slot="hotel"]');
    ok(/Your hotel in Tokyo/.test(bar) && /From your bookings/.test(bar), `@${w} Tokyo hotel from the guest's booking: ${bar.replace(/\s+/g, ' ')}`);
    const hm = await page.evaluate(() => window.__markers.filter(m => m.on && m.o.zIndex === 5000).map(m => ({ lat: m.o.position.lat, lbl: m.tip, shown: m.o.label || null, url: (m.o.icon || {}).url || '', w: m.o.icon.scaledSize.w, z: m.o.zIndex })));
    const maxZ = await page.evaluate(() => Math.max(...window.__markers.filter(m => m.on).map(m => m.o.zIndex || 0)));
    hm.sort((a, b) => b.lat - a.lat); // other cities' hotels may already be found too
    ok(hm.length >= 1 && near(hm[0].lat, 35.6627) && /^Park Hotel Tokyo( · |$)/.test(hm[0].lbl) && hm.every(x => x.shown === null) && /fill="#F59E0B" stroke="#fff"/.test(decodeURIComponent(hm[0].url)) && /fill="#1E3A8A"/.test(decodeURIComponent(hm[0].url)) && hm[0].w === 58 && maxZ === 5000, `@${w} hotel marker: big amber pin (white outline, navy bed), no label until hover/tap, on top ${JSON.stringify(hm.map(x => ({ ...x, url: x.url.length })))}`);
    // the chosen hotel must not look like the other Hotels results (small deep-blue category circles)
    const other = await page.evaluate(() => { const c = window.__markers.find(m => m.on && m.o.zIndex !== 5000 && m.o.icon && m.o.icon.url && /fill="#1E3A8A" stroke/.test(decodeURIComponent(m.o.icon.url))); return c ? c.o.icon.scaledSize.w : null; });
    ok(other == null || hm[0].w >= other * 1.5, `@${w} the selected hotel is >=1.5x a regular hotel marker (${hm[0].w} vs ${other})`);
    const nb = [...reqs].reverse().find(x => /searchNearby/.test(x.url));
    ok(nb && near(nb.b.locationRestriction.circle.center.latitude, 35.6627) && near(nb.b.locationRestriction.circle.center.longitude, 139.7576), `@${w} Nearby searches start at the hotel`);
    ok(/Your hotel/.test(await page.textContent('[data-slot="map-key"]')) && !!(await page.$('[data-slot="map-key"] [data-hotel-go]')), `@${w} map key + Hotel button`);
    await page.evaluate(() => window.__gmap.setCenter({ lat: 35.70, lng: 139.70 })); await page.click('[data-hotel-go]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => Math.abs(window.__gmap.c.lat - 35.6627) < 1e-3 && window.__gmap.z === 16), `@${w} Hotel button re-centers on it`);
    if (SHOTS && w === 390) await page.locator('#sec-map').screenshot({ path: `${SHOTS}/hotel-bar-google-390.png` });

    // ☆ save a place
    const first = await page.$eval('[data-gp-body] .star-b', b => b.dataset.gpSave);
    await page.click(`[data-gp-save="${first}"]`); await page.waitForTimeout(200);
    ok(await page.$eval(`[data-gp-save="${first}"]`, b => b.classList.contains('on') && b.getAttribute('aria-pressed') === 'true'), `@${w} ☆ → ★ saved`);
    const stars = await page.evaluate(() => window.__markers.filter(m => m.on && m.o.zIndex === 4000).map(m => decodeURIComponent((m.o.icon || {}).url || '')));
    ok(stars.length === 1 && /E8A100/.test(stars[0]), `@${w} saved spot is a gold star marker`);
    ok(/Saved/.test(await page.textContent('[data-slot="map-key"]')), `@${w} key shows Saved`);

    // Kyoto: the host's stay on the itinerary
    await pick(page, 'city', '1');
    await page.waitForFunction(() => /Ryokan Sakura/i.test(document.querySelector('[data-slot="hotel"]').textContent) && !/Finding/.test(document.querySelector('[data-slot="hotel"]').textContent), null, { timeout: 8000 }).catch(() => {});
    const kb = await page.textContent('[data-slot="hotel"]');
    // invite link (Dylan 11/25): the host's stay is a suggestion until the guest chooses it
    ok(/Your hotel in Kyoto/.test(kb) && /No hotel yet/.test(kb) && /Ryokan Sakura/.test(kb) && /Suggested by the organizer/.test(kb), `@${w} Kyoto: the host's stay is suggested: ${kb.replace(/\s+/g, ' ')}`);
    await page.click('[data-slot="hotel"] .hb-sugs [data-hs-set]'); await page.waitForTimeout(400);
    ok(/Ryokan Sakura/.test(await page.textContent('[data-slot="hotel"] .hb-list')) && !/No hotel yet/.test(await page.textContent('[data-slot="hotel"]')), `@${w} Choose: the ryokan is their Kyoto hotel`);
    await page.waitForTimeout(400);
    const nb2 = [...reqs].reverse().find(x => /searchNearby/.test(x.url));
    ok(nb2 && near(nb2.b.locationRestriction.circle.center.latitude, 35.0036), `@${w} Kyoto searches start at the ryokan`);
    // Osaka: nothing known → "No hotel yet"; the search only behind Other hotel…
    await pick(page, 'city', '2'); await page.waitForTimeout(300);
    ok(/No hotel yet/.test(await page.textContent('[data-slot="hotel"]')) && !(await page.$('[data-hotel-q]')), `@${w} Osaka: No hotel yet, no search box until asked`);
    await page.click('[data-hotel-add]'); await page.waitForSelector('[data-hotel-q]');
    await page.fill('[data-hotel-q]', 'Hotel Osaka Bay'); await page.click('[data-hotel-find]');
    await page.waitForFunction(() => /Hotel Osaka Bay/i.test(document.querySelector('[data-slot="hotel"] .hb') ? document.querySelector('[data-slot="hotel"] .hb').textContent : ''));
    const plan = await page.evaluate((k) => JSON.parse(localStorage.getItem('ep:plan:' + k)), k);
    const itin = await page.evaluate((k) => JSON.parse(localStorage.getItem('ep:itin:' + k)), k);
    ok(itin.some(x => x.kind === 'hotel' && x.pin && /Osaka Bay/i.test(x.name) && x.start === '2027-04-07') && !plan.some(x => x.hotel) && plan.some(x => !x.hotel && x.ref === first), `@${w} set hotel = a hotel booking for the Osaka nights; saved spot a plan item`);
    ok(await page.evaluate(() => window.__markers.filter(m => m.on && m.o.zIndex === 5000).length) === 3, `@${w} a hotel pin per city`);
    const of = await overflow(page); ok(of.length === 0, `@${w} Nearby: no overflow ${of.join(' ')}`);

    // My trip → Saved spots
    await page.click('[data-tab-go="mytrip"]'); await page.click('[data-mt-open="spots"]'); await page.waitForSelector('#sec-spots'); // Saved places: a row that opens its sheet (12/26)
    const sp = await page.$$eval('#sec-spots .sp-h', hs => hs.map(h => h.textContent));
    ok(!sp.includes('Hotels') && sp.length >= 1, `@${w} saved spots grouped by category, no stay hotels ${sp}`);
    const rows = await page.$$eval('#sec-spots .spots li', ls => ls.map(li => ({ t: li.querySelector('b').textContent, m: li.querySelector('small').textContent, href: li.querySelector('a').href, a: li.querySelector('a').getAttribute('aria-label') })));
    const ph = rows.find(x => /Park Hotel Tokyo/.test(x.t)), ry = rows.find(x => /^Cafe 0 near/.test(x.t));
    ok(!ph && ry && rows.every(x => /^Open .+ in Google Maps$/.test(x.a) && x.href.startsWith('https://www.google.com/maps/search/?api=1&query=')) && /query_place_id=/.test(ry.href), `@${w} saved spot (not the stay hotel) with Google Maps links ${JSON.stringify(rows.slice(0, 3))}`);
    ok(/Import into Google My Maps — shows in the Google Maps app under Saved → Maps/.test(await page.textContent('#sec-spots')), `@${w} My Maps note`);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sec-spots [data-kml]')]);
    const kml = fs.readFileSync(await dl.path(), 'utf8');
    ok(/\.kml$/.test(dl.suggestedFilename()) && (kml.match(/<Folder>/g) || []).length === 3 && /<name>Your hotel: Park Hotel Tokyo<\/name>/.test(kml) && /139\.7576,35\.6627,0/.test(kml) && kml.includes(`<name>Cafe 0 near`), `@${w} KML: a folder per city, hotel + spots (${dl.suggestedFilename()})`);
    const of2 = await overflow(page); ok(of2.length === 0, `@${w} My trip: no overflow ${of2.join(' ')}`);
    if (SHOTS && w === 390) await page.locator('#sec-spots').screenshot({ path: `${SHOTS}/saved-spots-390.png` });
    ok(errors.length === 0, `@${w} no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- part 2: the drawn map (OpenStreetMap, real tiles) for a legibility check ----------
  for (const w of [390, 1280]) {
    const desk = w > 900;
    const ctx = await browser.newContext({ viewport: { width: w, height: desk ? 900 : 844 }, deviceScaleFactor: 2, isMobile: !desk, hasTouch: !desk, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.route('**/google-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.EP_GOOGLE = { key: "" };' }));
    await page.route(/overpass|maps\.mail\.ru|open-meteo|timeapi|nominatim|photon/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep);
    const one = { ...CFG, stops: [], schedule: [] }; const k = keyOf(one);
    await page.evaluate(([k]) => { localStorage.clear(); localStorage.setItem('ep:plan:' + k, JSON.stringify([
      { id: 'h1', src: 'osm', ref: '', name: 'Park Hotel Tokyo', lat: 35.6640, lon: 139.7570, addr: 'Shiodome', hotel: true, type: 'stay', day: '' },
      { id: 's1', src: 'osm', ref: 'n1', name: 'Tsukiji Outer Market', lat: 35.6655, lon: 139.7707, addr: '', type: 'food', day: '' },
      { id: 's2', src: 'osm', ref: 'n2', name: 'Hamarikyu Gardens', lat: 35.6600, lon: 139.7630, addr: '', type: 'activity', day: '' }])); }, [k]);
    const packed = await page.evaluate((c) => window.__ep.packEvent(c), { ...one, venue: { ...one.venue, lat: 35.6655, lon: 139.7620 } });
    await page.goto(BASE + '#e=' + packed + '&t=nearby'); await page.waitForSelector('.hpin', { timeout: 15000 }); await page.waitForTimeout(2500);
    const z = await page.evaluate(() => { const h = document.querySelector('.hpin'); const zs = [...document.querySelectorAll('.leaflet-marker-icon')].map(e => +e.style.zIndex); return { h: +h.style.zIndex, max: Math.max(...zs), lbl: h.textContent.trim() + document.querySelectorAll('#sec-map .map-lbl, #sec-map .leaflet-tooltip').length, stars: document.querySelectorAll('.spin img, .ccpin.sv img').length, cats: [...document.querySelectorAll('.ccpin.sv img')].map(i => /%23(E25A1C|0B7A8A)/i.test(i.src) && /E8A100/i.test(decodeURIComponent(i.src))) }; });
    const hs = await page.evaluate(() => { const i = document.querySelector('.hpin img'); const r = i.getBoundingClientRect(); return { w: r.width, amber: /fill="#F59E0B" stroke="#fff"/.test(decodeURIComponent(i.src)) }; });
    ok(hs.w >= 56 && hs.amber, `OSM @${w}: selected hotel is the big amber pin ${JSON.stringify(hs)}`);
    ok(z.h === z.max && z.lbl === '0' && z.stars === 2 && z.cats.length === 2 && z.cats.every(Boolean), `OSM @${w}: hotel pin on top, no text on the map, 2 saved pins (category icon + gold star) ${JSON.stringify(z)}`);
    const tipT = () => page.$$eval('#sec-map .leaflet-tooltip.map-tip.hotel', ts => ts.map(t => t.textContent).join());
    const popT = () => page.$$eval('#sec-map .leaflet-popup-content', ps => ps.map(p => p.textContent).join());
    if (desk) { await page.hover('.hpin'); await page.waitForTimeout(200); ok(/^Park Hotel Tokyo/.test(await tipT()), `OSM @${w}: hover shows the hotel tooltip (${await tipT()})`);
      if (SHOTS) await page.locator('#sec-map').screenshot({ path: `${SHOTS}/hotel-map-osm-${w}-hover.png` });
      await page.mouse.move(5, 5); await page.waitForTimeout(200); ok(await tipT() === '', `OSM @${w}: tooltip gone after hover`); }
    else { await page.hover('.hpin').catch(() => {}); ok(await tipT() === '', `OSM @${w}: no hover tooltip on a phone`); }
    const tapPin = () => page.locator('.hpin').dispatchEvent('click');
    await tapPin(); await page.waitForTimeout(300); const pt = await popT();
    ok(/^Park Hotel Tokyo/.test(pt) && await tipT() === (desk ? await tipT() : ''), `OSM @${w}: tap opens the popup (${pt})`);
    if (SHOTS) await page.locator('#sec-map').screenshot({ path: `${SHOTS}/hotel-map-osm-${w}-tap.png` });
    await tapPin(); await page.waitForTimeout(300); ok(await popT() === '', `OSM @${w}: tap again closes it`);
    await tapPin(); await page.waitForTimeout(300); const mb = await page.locator('[data-slot="map"]').boundingBox(); await page.mouse.click(mb.x + 15, mb.y + mb.height - 60); await page.waitForTimeout(300);
    ok(await popT() === '', `OSM @${w}: tapping the map closes it`);
    if (SHOTS) await page.locator('#sec-map').screenshot({ path: `${SHOTS}/hotel-map-osm-${w}.png` });
    ok(errors.length === 0, `OSM @${w}: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
