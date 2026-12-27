// The stay search (Travel → Need a place to stay? → Yes → Browse all N places to stay), Dylan 12/26: "That needs to open
// up into a full search… that doesn't mean removing all ability to filter, customize, or make good decisions."
//  - Every named place OpenStreetMap has around the venue (no 30 cap): hotels, hostels, guest houses, motels and rentals
//    (tourism=apartment / chalet), the same place listed once; the list renders 40 at a time as it scrolls.
//  - The hosts' room block pinned at the top (and not again in the list).
//  - Search by name; filters: Type (with real counts, Rental / Airbnb one of them), Distance, Price (Google's price level,
//    only when present), Rating (only when the data has ratings: hidden on the OpenStreetMap-only path); Sort.
//  - Rental / Airbnb: the rentals, with Airbnb for these dates first.
//  - List | Map: the same places on the map; a pin opens its card.
//  - With a Google key: Google's lodging pages merged in (matching places get rating / price, new ones are added once).
//  - Cards: the place's photo or one neutral tile (the same for every card); See prices and Details.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/stay-search.js
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const FX = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f));
const V = { name: 'Devossion by Live Aqua', address: '1a Avenida Norte & Calle 26, Centro, Playa del Carmen', lat: 20.6305394, lon: -87.0671336, city: 'Playa del Carmen', country: 'Mexico', cc: 'mx' };
const CFG = { v: 2, type: 'Wedding', title: 'Sofía & Daniel', start: '2027-03-13T17:00', end: '2027-03-13T23:00', venue: V,
  x: { Wedding: { blockHotel: 'Hyatt Centric Playa del Carmen', blockCode: 'SOFIADANIEL', blockUrl: 'https://example.com/block', blockBy: '2027-01-15' } },
  tools: { weather: false, travel: true, stay: true, nearby: true, tours: false, mytrip: true, packing: false, shopping: false } };

// what the fixture should give: named lodging, the same name within 300 m once
const dm = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180; const x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return R * Math.hypot(x, y); };
const norm = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const ELS = JSON.parse(FX('osm-playa-stay.json')).elements;
const EXP = []; for (const e of ELS) { const t = e.tags; const la = e.lat ?? e.center.lat, lo = e.lon ?? e.center.lon; if (!t.name) continue;
  const kind = t.tourism === 'apartment' || t.tourism === 'chalet' ? 'rental' : t.tourism === 'guest_house' ? 'guest house' : t.tourism;
  if (!EXP.some(x => norm(x.name) === norm(t.name) && dm(x.lat, x.lon, la, lo) < 300)) EXP.push({ name: t.name, lat: la, lon: lo, kind }); }
const KC = {}; EXP.forEach(x => { KC[x.kind] = (KC[x.kind] || 0) + 1; });

async function open(browser, { google = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.route(/nominatim|open-meteo|timeapi|photon|functions\/v1|auth\/v1|rest\/v1|anthropic|tile\.openstreetmap|gstatic|maps\.googleapis/, r => r.abort());
  await ctx.route(/overpass|maps\.mail\.ru|private\.coffee/, r => { const q = decodeURIComponent((r.request().postData() || '').replace(/\+/g, ' '));
    r.fulfill({ contentType: 'application/json', body: q.includes('bus_station') ? FX('osm-playa-stations.json') : q.includes('apartment') ? FX('osm-playa-stay.json') : '{"elements":[]}' }); });
  const gCalls = [];
  await ctx.route('https://places.googleapis.com/**', (r) => { if (!google) return r.abort(); const u = r.request().url(); const b = JSON.parse(r.request().postData() || '{}'); gCalls.push([u, b]);
    if (/searchText/.test(u) && b.includedType === 'lodging') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(b.pageToken ? google.p2 : google.p1) });
    r.fulfill({ contentType: 'application/json', body: '{"places":[]}' }); });
  const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e))); page._g = gCalls;
  await page.goto(BASE); await page.waitForFunction(() => window.__ep);
  const packed = await page.evaluate((c) => window.__ep.packEvent(window.__ep.normalize(c)), CFG);
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '#e=' + packed + '&t=travel'); await page.reload(); await page.waitForSelector('[data-tv-mode]');
  await page.click('[data-tv-mode="fly"]'); await page.click('[data-tv-done]'); await page.click('[data-tv-stay="yes"]');
  await page.waitForFunction(() => /Browse all \d+/.test((document.querySelector('[data-ss-open]') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  return { ctx, page };
}
const dlg = 'dialog[data-ss]';
const cards = (page) => page.$$eval(`${dlg} [data-ss-list] .ss-c:not(.ss-pin)`, cs => cs.map(c => ({ name: c.querySelector('.ss-nm').textContent, d: +c.dataset.d, kind: c.dataset.kind, r: +(c.dataset.r || 0), p: c.dataset.p || '', ph: c.querySelector('.ss-ph').className, bg: getComputedStyle(c.querySelector('.ss-ph')).backgroundColor })));
const count = async (page) => +(await page.textContent(`${dlg} .ss-cnt b`)).replace(/\D/g, '');
const all = async (page) => { for (let i = 0; i < 20 && await page.$(`${dlg} [data-ss-more]`); i++) { await page.click(`${dlg} [data-ss-more]`); await page.waitForTimeout(80); } return cards(page); };
const sheet = async (page, g = '') => { await page.click(`${dlg} [data-ss-sh="${g}"]`); await page.waitForSelector(`${dlg} [data-ss-sheet][open]`); };
const sheetClose = (page) => page.click(`${dlg} [data-ss-sheet] .cc-foot [data-cc-close]`);

(async () => {
  const browser = await chromium.launch();
  try {
    // ---------- OpenStreetMap only ----------
    { const { ctx, page } = await open(browser);
      const n0 = EXP.length; ok(n0 > 200, `fixture: ${n0} distinct places around the Playa del Carmen venue (${JSON.stringify(KC)})`);
      ok(new RegExp(`^Browse all ${n0} places to stay`).test((await page.textContent('[data-ss-open]')).trim()), `Travel tab: Browse all ${n0} places to stay`);
      await page.click('[data-ss-open]'); await page.waitForSelector(`${dlg}[open] .ss-cnt`); await page.waitForTimeout(300);
      ok(await count(page) === n0, `all places listed, no 30 cap (${await count(page)})`);
      ok(/within 2\.5 km/.test(await page.textContent(`${dlg} .ss-cnt`)), 'the count says the radius');
      let cs = await cards(page); ok(cs.length === 40, `lazy: the first 40 cards render (${cs.length})`);
      // room block pinned, once
      const pin = await page.evaluate((d) => { const p = document.querySelector(`${d} [data-ss-list] .ss-c`); return { pin: p.classList.contains('ss-pin'), t: p.innerText }; }, dlg);
      ok(pin.pin && /Hosts’ room block/i.test(pin.t) && /Hyatt Centric Playa del Carmen/.test(pin.t) && /Code SOFIADANIEL/.test(pin.t) && /Book the block/.test(pin.t), 'the hosts\' room block is pinned first');
      cs = await all(page);
      ok(cs.length + 1 === n0, `scrolling on renders every place (${cs.length} + the block)`);
      ok(!cs.some(c => /Hyatt Centric Playa del Carmen/.test(c.name)), 'dedupe: the room block hotel (mapped twice in OSM) is not listed again');
      const names = cs.map(c => norm(c.name)); ok(names.length === new Set(names.map((x, i) => x + Math.round(cs[i].d / 400))).size, 'no place twice');
      ok(cs.every((c, i) => !i || cs[i - 1].d <= c.d), 'nearest first');
      ok(new Set(cs.map(c => c.bg)).size === 1 && cs.every(c => !/has/.test(c.ph)), 'no photo on the OSM path: the same neutral tile on every card');
      // OSM only: no price, no rating
      ok(!(await page.$(`${dlg} [data-ss-sh="price"]`)) && !(await page.$(`${dlg} [data-ss-sh="rate"]`)), 'OSM only: no Price or Rating chips');
      await sheet(page);
      const groups = await page.$$eval(`${dlg} [data-ss-sheet] [data-ss-g]`, gs => gs.map(g => g.dataset.ssG)); ok(groups.join() === 'type,dist,sort', `OSM only: sheet groups ${groups}`);
      const tc = await page.$$eval(`${dlg} [data-ss-sheet] [data-ss-f^="type:"]`, bs => bs.map(b => [b.dataset.ssF.slice(5), +b.querySelector('small').textContent, b.firstChild.textContent.trim()]));
      ok(tc.every(([k, n]) => KC[k] === n) && tc.length === Object.keys(KC).length, `Type counts are real: ${tc.map(x => x[2] + ' ' + x[1]).join(', ')}`);
      ok(tc.some(x => x[2] === 'Rental / Airbnb'), 'Rental / Airbnb is a Type');
      const sorts = await page.$$eval(`${dlg} [data-ss-sheet] [data-ss-f^="sort:"]`, bs => bs.map(b => b.dataset.ssF.slice(5))); ok(sorts.join() === 'dist,name', `OSM only: sorts ${sorts}`);
      // type: hotel
      await page.click(`${dlg} [data-ss-f="type:hotel"]`); await page.waitForTimeout(150);
      ok(/Show \d+ places/.test(await page.textContent(`${dlg} [data-ss-sheet] .cc-foot .primary`)), 'the sheet button shows the live count');
      await sheetClose(page); await page.waitForTimeout(150);
      ok(await count(page) === KC.hotel, `Hotel: ${await count(page)} = ${KC.hotel}`);
      cs = await all(page); ok(cs.every(c => c.kind === 'hotel'), 'Hotel: only hotels');
      ok(/Hotel\s*×/.test(await page.textContent(`${dlg} [data-ss-clr="type"]`)) && /1/.test(await page.textContent(`${dlg} [data-ss-sh=""] .ss-n`)), 'the chip row shows Hotel × and Filters 1');
      // distance
      await sheet(page, 'dist'); await page.click(`${dlg} [data-ss-f="dist:1000"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await all(page); ok(cs.length > 0 && cs.every(c => c.d <= 1000 && c.kind === 'hotel') && await count(page) === EXP.filter(x => x.kind === 'hotel' && dm(V.lat, V.lon, x.lat, x.lon) <= 1000).length, `Hotel within 1 km: ${await count(page)}`);
      // clear one chip, then sort by name
      await page.click(`${dlg} [data-ss-clr="type"]`); await page.click(`${dlg} [data-ss-clr="dist"]`); await page.waitForTimeout(100);
      ok(await count(page) === n0, 'removing the chips brings every place back');
      await sheet(page, 'sort'); await page.click(`${dlg} [data-ss-f="sort:name"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await all(page); ok(cs.every((c, i) => !i || cs[i - 1].name.localeCompare(c.name, 'en', { sensitivity: 'base', numeric: true }) <= 0), 'Sort: Name');
      ok(/Sort: Name/.test(await page.textContent(`${dlg} [data-ss-sh="sort"]`)), 'the sort chip says Name');
      // search by name
      await page.fill(`${dlg} [data-ss-q]`, 'hyatt'); await page.waitForTimeout(150);
      ok(await page.$(`${dlg} .ss-pin`) && (await cards(page)).every(c => /hyatt/i.test(c.name)), 'Search by name: hyatt');
      await page.fill(`${dlg} [data-ss-q]`, ''); await page.click(`${dlg} [data-ss-sh=""]`); await page.click(`${dlg} [data-ss-clear]`); await page.waitForTimeout(100); await page.keyboard.press('Escape').catch(() => {});
      // rentals
      if (await page.$(`${dlg} [data-ss-sheet][open]`)) await sheetClose(page);
      await sheet(page, 'type'); await page.click(`${dlg} [data-ss-f="type:rental"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await all(page); ok(cs.length === KC.rental && cs.every(c => c.kind === 'rental'), `Rental / Airbnb: the ${KC.rental} mapped rentals`);
      const rent = await page.evaluate((d) => { const o = document.querySelector(`${d} .ss-out.rent`); const l = document.querySelector(`${d} [data-ss-list]`); return { first: l.firstElementChild.nextElementSibling === o || l.children[1] === o, h: o && o.querySelector('h3').textContent, a: o && o.querySelector('a').href }; }, dlg);
      ok(rent.h === 'Search Airbnb for these dates' && /airbnb\.com\/s\/.*checkin=2027-03-12&checkout=2027-03-14&adults=2/.test(rent.a) && rent.first, `Rental: Search Airbnb for these dates, first (${rent.a})`);
      ok(!(await page.$(`${dlg} .ss-pin`)), 'the room block (a hotel) steps aside while only rentals are shown');
      // map
      await page.click(`${dlg} [data-ss-view="map"]`); await page.waitForTimeout(1500);
      const mp = await page.evaluate((d) => { const m = document.querySelector(`${d} [data-ss-map]`); return { list: document.querySelector(`${d} [data-ss-list]`).hidden, eng: m.dataset.engine, dots: m.querySelectorAll('path.leaflet-interactive').length, n: document.querySelector(`${d} [data-ss-mapn]`).textContent }; }, dlg);
      ok(mp.list && mp.eng === 'leaflet' && mp.dots === KC.rental && mp.n === `${KC.rental} places`, `Map: the same ${KC.rental} places as dots (${JSON.stringify(mp)})`);
      await page.evaluate((d) => { const p = document.querySelector(`${d} [data-ss-map] path.leaflet-interactive`); p.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, dlg); await page.waitForTimeout(200);
      ok(await page.isVisible(`${dlg} [data-ss-mcard] .ss-c`), 'tapping a dot opens its card');
      await page.click(`${dlg} [data-ss-view="list"]`); await page.waitForTimeout(150);
      ok(!(await page.isHidden(`${dlg} [data-ss-list]`)), 'List comes back');
      // details + See prices
      await page.click(`${dlg} [data-ss-list] .ss-c:not(.ss-pin) [data-ss-det]`); await page.waitForTimeout(250);
      ok(await page.evaluate(() => { const d = document.getElementById('placedlg'); return !!d && d.open && /Rental|apartment/i.test(d.innerText); }), 'Details opens the place\'s sheet');
      await page.evaluate(() => document.getElementById('placedlg').close());
      const sp = await page.$$eval(`${dlg} [data-ss-list] .ss-c:not(.ss-pin) .sp-menu a`, as => as.map(a => a.href)); ok(sp.some(h => /google\.com\/travel\/hotels/.test(h)) && sp.some(h => /booking\.com.*checkin=2027-03-12/.test(h)), 'See prices: Google / Booking.com with the dates');
      await page.click(`${dlg} [data-ss-close]`); await page.waitForTimeout(150);
      ok(!(await page.evaluate((d) => document.querySelector(d).open, dlg)) && !(await page.evaluate(() => document.documentElement.classList.contains('ss-lock'))), 'Back closes the search');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---------- with Google: ratings, price levels, photos merged; new places added once ----------
    { const pick = EXP.slice(0, 18).filter(x => !/Hyatt/.test(x.name));
      const gp = (x, i, extra = {}) => ({ id: 'g' + i, displayName: { text: x.name }, location: { latitude: x.lat + 0.0003, longitude: x.lon }, types: ['lodging', 'hotel'], rating: [4.7, 4.2, 3.9, 4.5][i % 4], userRatingCount: 100 + i, priceLevel: ['PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE', 'PRICE_LEVEL_INEXPENSIVE'][i % 3], photos: [{ name: `places/g${i}/photos/p`, authorAttributions: [{ displayName: 'A' }] }], ...extra });
      const NEW = [{ name: 'Casa Nueva Test Suites', lat: V.lat + 0.004, lon: V.lon }, { name: 'Villa Google Only', lat: V.lat - 0.005, lon: V.lon }];
      const google = { p1: { places: pick.map((x, i) => gp(x, i)).concat(gp(NEW[0], 90, { types: ['lodging', 'hotel'] })), nextPageToken: 'p2' }, p2: { places: [gp(NEW[1], 91, { types: ['lodging', 'cottage'] }), gp(pick[0], 92)] } };
      const { ctx, page } = await open(browser, { google });
      await page.click('[data-ss-open]'); await page.waitForSelector(`${dlg}[open] .ss-cnt`);
      await page.waitForFunction((d) => !document.querySelector(`${d} .ss-load`), dlg, { timeout: 15000 }).catch(() => {});
      ok(page._g.filter(([u, b]) => /searchText/.test(u) && b.includedType === 'lodging').length === 2, 'Google lodging search: two pages');
      ok(await count(page) === EXP.length + 2, `merged: ${EXP.length} mapped + 2 only on Google = ${await count(page)}`);
      let cs = await all(page);
      ok(cs.filter(c => c.name === pick[0].name).length === 1, 'the same place from OSM and twice from Google is listed once');
      ok(cs.filter(c => c.r).length === pick.length + 2, `ratings attached to the ${pick.length} matches and the 2 new places`);
      ok(cs.find(c => c.name === 'Villa Google Only').kind === 'rental', 'a Google cottage is a Rental');
      const withPh = cs.filter(c => /has|ss-ph/.test(c.ph) && c.r).length; ok(withPh > 0, 'cards with a Google photo get it');
      ok(await page.$(`${dlg} [data-ss-sh="price"]`) && await page.$(`${dlg} [data-ss-sh="rate"]`), 'with ratings and price levels: Price and Rating chips');
      await sheet(page, 'price');
      ok(/Google’s price level/.test(await page.textContent(`${dlg} [data-ss-g="price"]`)), 'Price is labelled as Google\'s price level');
      await page.click(`${dlg} [data-ss-f="price:$$"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await all(page); ok(cs.length > 0 && cs.every(c => c.p === '$$'), `Price $$: ${cs.length}`);
      await page.click(`${dlg} [data-ss-clr="price"]`); await sheet(page, 'rate'); await page.click(`${dlg} [data-ss-f="rate:4.5"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await all(page); ok(cs.length > 0 && cs.every(c => c.r >= 4.5), `Rating 4.5+: ${cs.length}`);
      await page.click(`${dlg} [data-ss-clr="rate"]`); await sheet(page, 'sort'); await page.click(`${dlg} [data-ss-f="sort:rating"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await cards(page); ok(cs.slice(0, 5).every((c, i) => !i || cs[i - 1].r >= c.r) && cs[0].r === 4.7, 'Sort: Rating, best first');
      await sheet(page, 'sort'); await page.click(`${dlg} [data-ss-f="sort:price"]`); await sheetClose(page); await page.waitForTimeout(150);
      cs = await cards(page); ok(cs[0].p === '$', 'Sort: Price level, $ first');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
