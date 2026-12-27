// Travel tab v2 (Dylan 12/26: "I love the changes, lets build it"; "I like the walkthrough style… doesn't overwhelm you").
//  - A new guest sees only step 1, "How are you getting there?": the mode tiles, no flights, airports or From.
//  - Subway / metro shows only with a station near the venue; otherwise one line says it is hidden.
//  - Each mode's state: Fly (airports, From, Find flights, More), Drive (Driving from, directions, rental, parking),
//    Train / bus (real stations from OpenStreetMap), Subway (nearest stops), Rideshare / taxi (a ride app, Lyft only in
//    the US/CA, Copy address), Getting a ride (map, the hosts' drop-off note, Send to my driver + its preview),
//    I'm local (directions, parking, stay folded to No, I'm set).
//  - Multi-leg in the order tapped (Fly → Rideshare); Change resets. Kept per page on this device (a reload keeps it).
//  - Step 2, "Need a place to stay?", comes once step 1 is answered; Yes / No; No folds to one line with Change.
//  - I booked it → My trip's prefilled form → the leg reads Booked.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/travel-modes.js
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const FX = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f));
const BLOCK = /googleapis|gstatic|nominatim|open-meteo|timeapi|photon|functions\/v1|auth\/v1|rest\/v1|anthropic|tile\.openstreetmap/;

async function open(browser, { ex = 'tulum-wedding', ls = {}, patch = null, lang = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...(lang ? { locale: lang } : {}) });
  await ctx.route(BLOCK, r => r.abort());
  await ctx.route(/overpass|maps\.mail\.ru|private\.coffee/, r => { const q = decodeURIComponent((r.request().postData() || '').replace(/\+/g, ' '));
    r.fulfill({ contentType: 'application/json', body: q.includes('bus_station') ? FX('osm-tulum-stations.json') : q.includes('apartment') ? FX('osm-tulum-stay.json') : '{"elements":[]}' }); });
  await ctx.addInitScript(({ ls, patch, ex, lang }) => { if (!sessionStorage.getItem('tm-init')) { sessionStorage.setItem('tm-init', '1'); Object.entries(ls).forEach(([k, v]) => localStorage.setItem('ep:' + k, JSON.stringify(v))); if (lang) { localStorage.setItem('ep:uiLang', JSON.stringify(lang)); localStorage.setItem('ep:lang', JSON.stringify(lang)); } }
    let e; Object.defineProperty(window, 'EXAMPLES', { configurable: true, set(v) { if (v && v[ex]) { delete v[ex].demoTrip; if (patch) { Object.assign(v[ex], patch.top || {}); if (patch.x) Object.assign(v[ex].x[v[ex].type] = v[ex].x[v[ex].type] || {}, patch.x); } } e = v; }, get() { return e; } }); }, { ls, patch, ex, lang });
  const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e)));
  await page.goto(BASE + `#ex=${ex}&t=travel`); await page.waitForSelector('[data-panel="travel"]:not([hidden]) [data-tv-go-b] button');
  await page.waitForTimeout(500);
  return { ctx, page };
}
const vis = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'), sel);
const goText = (page) => page.evaluate(() => document.querySelector('[data-tv-go]').innerText);
const pick = async (page, ...ks) => { for (const k of ks) await page.click(`[data-tv-mode="${k}"]`); if (ks[0] !== 'local') await page.click('[data-tv-done]'); await page.waitForTimeout(250); };

(async () => {
  const browser = await chromium.launch();
  try {
    // ---- a brand-new guest ----
    { const { ctx, page } = await open(browser);
      const tiles = await page.$$eval('[data-tv-mode]', bs => bs.map(b => b.dataset.tvMode));
      ok(tiles.join() === 'fly,drive,train,ride,lift,local', `mode tiles, no subway at Tulum: ${tiles}`);
      ok(/No subway or metro station near the venue/.test(await goText(page)), 'one line says the subway option is hidden');
      ok(!(await vis(page, '[data-tv-ap], #ep-origin, [data-tripline], .tv-from, [data-slot="flights"] *')), 'new guest: no airports, no From, no trip line, no flights');
      ok(!/airport|Find flights|Fly into/i.test(await page.evaluate(() => { const p = document.querySelector('[data-panel="travel"]').cloneNode(true); p.querySelectorAll('.tv-modes').forEach(m => m.remove()); document.body.appendChild(p); const x = p.innerText; p.remove(); return x; })), 'new guest: no flight wording on the tab (outside the Fly tile)');
      ok(!(await vis(page, '[data-tv-staysec]')), 'walkthrough: step 2 (stay) waits until step 1 is answered');
      ok(/Step 1 of 2/i.test(await goText(page)), 'step 1 is labelled');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- Fly, then Rideshare: multi-leg in order; Change resets; kept on reload ----
    { const { ctx, page } = await open(browser, { ls: { origin: 'JFK' } });
      await page.click('[data-tv-mode="fly"]'); await page.click('[data-tv-mode="ride"]');
      ok(await page.$eval('[data-tv-mode="fly"]', b => b.dataset.n) === '1' && await page.$eval('[data-tv-mode="ride"]', b => b.dataset.n) === '2', 'tiles numbered in the order tapped');
      ok(/Fly → Rideshare \/ taxi/.test(await page.textContent('.tv-pickf')), 'the pick reads Fly → Rideshare / taxi');
      await page.click('[data-tv-done]'); await page.waitForTimeout(200);
      ok((await page.$$eval('.tv-strip .tv-chip', cs => cs.map(c => c.textContent.trim()))).join('|') === 'Fly|Rideshare / taxi', 'folded to the strip with Change');
      const legs = await page.$$eval('[data-tv-leg]', ls => ls.map(l => [l.dataset.tvLeg, l.classList.contains('open'), l.querySelector('.tv-n').textContent]));
      ok(JSON.stringify(legs) === JSON.stringify([['fly', true, '1'], ['ride', false, '2']]), `two legs, the first open: ${JSON.stringify(legs)}`);
      // Fly essentials
      const fly = await page.evaluate(() => { const l = document.querySelector('[data-tv-leg="fly"]'); return { aps: [...l.querySelectorAll('[data-tv-ap]')].map(b => [b.dataset.tvAp, b.getAttribute('aria-checked'), (b.querySelector('.tv-tag') || {}).textContent || '']), from: l.querySelector('.tv-from').textContent, go: l.querySelector('a.tv-go') && [l.querySelector('a.tv-go').textContent, l.querySelector('a.tv-go').href], title: l.querySelector('.tv-lt b').textContent, more: l.querySelector('.tv-more').hidden }; });
      ok(fly.aps.length === 3 && fly.aps[0][1] === 'true' && fly.aps[0][2] === 'Closest', `Fly: 3 airports, the closest picked (${JSON.stringify(fly.aps)})`);
      ok(/New York \(JFK\)/.test(fly.from) && /Find flights JFK → TQO, Mar \d+.\d+/.test(fly.go[0]) && /google\.com\/travel\/flights/.test(fly.go[1]), `Fly: From and Find flights (${fly.go[0]})`);
      ok(fly.title === 'Fly into Tulum' && fly.more, 'Fly: title names the city; More starts folded');
      await page.click('[data-tv-ap="CUN"]'); await page.waitForTimeout(200);
      ok(/JFK → CUN/.test(await page.textContent('[data-tv-leg="fly"] a.tv-go')), 'picking another airport updates Find flights');
      await page.click('[data-tv-more-tog="fly"]'); await page.waitForTimeout(200);
      const more = await page.evaluate(() => { const m = document.querySelector('#tv-m-fly'); return { hrefs: [...m.querySelectorAll('a')].map(a => a.href), airlines: !!m.querySelector('.airline-pick'), map: !!m.querySelector('.fm') }; });
      ok(more.hrefs.some(h => /kayak\.com\/flights/.test(h)) && more.airlines && more.map, 'Fly More: Kayak, airlines, the flight map');
      ok(await vis(page, '[data-tripline]') && /From JFK · Mar/.test(await page.textContent('[data-tripline]')), 'Fly shows the From · dates · guests line');
      // Rideshare essentials (Mexico: no Lyft)
      await page.click('[data-tv-tog="ride"]'); await page.waitForTimeout(150);
      const ride = await page.evaluate(() => { const l = document.querySelector('[data-tv-leg="ride"]'); return { go: l.querySelector('a.tv-go').textContent.trim(), href: l.querySelector('a.tv-go').href, lyft: [...l.querySelectorAll('a')].some(a => /lyft/.test(a.href)), copy: !!l.querySelector('[data-tv-copy]'), sum: l.querySelector('.tv-lt span').textContent }; });
      ok(/^Ride app to Playa Paraíso/.test(ride.go) && !/uber/i.test(ride.go) && /m\.uber\.com/.test(ride.href), `Rideshare: a generic ride-app button (${ride.go})`);
      ok(!ride.lyft && ride.copy, 'Rideshare in Mexico: no Lyft; Copy address');
      ok(/^CUN → venue · ≈/.test(ride.sum), `Rideshare follows the flight: ${ride.sum}`);
      // kept per page
      await page.reload(); await page.waitForSelector('[data-tv-leg]'); await page.waitForTimeout(300);
      ok((await page.$$eval('[data-tv-leg]', ls => ls.map(l => l.dataset.tvLeg))).join() === 'fly,ride', 'a reload keeps Fly → Rideshare');
      // Change resets
      await page.click('[data-tv-change]'); await page.waitForTimeout(200);
      ok(!(await page.$('[data-tv-leg]')) && !(await page.$('.tv-md.on')), 'Change resets the pick');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- Drive ----
    { const { ctx, page } = await open(browser, { ls: { origin: 'JFK' } }); await pick(page, 'drive');
      const d = await page.evaluate(() => { const l = document.querySelector('[data-tv-leg="drive"]'); return { chips: [...l.querySelectorAll('[data-tv-drv]')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')), go: l.querySelector('a.tv-go').href, rows: [...l.querySelectorAll('.tv-lrow b')].map(b => b.textContent) }; });
      ok(d.chips.join('|') === 'My location*|New York (JFK)|Other…', `Drive: Driving from chips (${d.chips.join('|')})`);
      ok(/travelmode=driving/.test(d.go) && !/origin=/.test(d.go), 'Drive from my location: directions start where the guest is');
      ok(d.rows.join('|') === 'Rental cars near the venue|Parking near the venue', `Drive: rental and parking (${d.rows})`);
      await page.click('[data-tv-drv="from"]'); await page.waitForTimeout(150);
      ok(/≈ \d/.test(await page.textContent('[data-tv-leg="drive"] .tv-route')) && /origin=40\./.test(await page.getAttribute('[data-tv-leg="drive"] a.tv-go', 'href')), 'Drive from JFK: a distance and directions from there');
      ok(!/Fly into|Find flights/.test(await goText(page)), 'Drive alone: no flight search');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- Train / bus: real stations ----
    { const { ctx, page } = await open(browser); await pick(page, 'train');
      await page.waitForSelector('[data-tv-leg="train"] .tv-srow', { timeout: 10000 }).catch(() => {});
      const tr = await page.evaluate(() => { const l = document.querySelector('[data-tv-leg="train"]'); return { grps: [...l.querySelectorAll('.tv-grp')].map(g => g.textContent), names: [...l.querySelectorAll('.tv-srow b')].map(b => b.textContent), go: l.querySelector('a.tv-go').href }; });
      ok(tr.grps.includes('Bus stations') && tr.grps.includes('Train stations') && tr.names.includes('Terminal ADO Tulum Ruinas') && tr.names.includes('Estación Tulum'), `Train / bus: mapped stations (${tr.names.join(', ')})`);
      ok(tr.grps.includes('Colectivo (shared van)'), 'Mexico: shared vans are listed as colectivos');
      ok(/travelmode=transit/.test(tr.go), 'Transit directions to the venue');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- Getting a ride: the hosts' note, Send to my driver and its preview ----
    { const { ctx, page } = await open(browser, { patch: { top: { dropoff: 'Drop-off at the beach club gate.' } } }); await pick(page, 'lift');
      const l = await page.evaluate(() => { const l = document.querySelector('[data-tv-leg="lift"]'); return { map: !!l.querySelector('.tv-map'), host: (l.querySelector('.tv-host') || {}).textContent, share: !!l.querySelector('[data-tv-share]'), copy: !!l.querySelector('[data-tv-copy]'), maps: [...l.querySelectorAll('a')].some(a => /maps\.google\.com\/\?q=20\./.test(a.href)), msg: l.querySelector('[data-tv-msg]').textContent }; });
      ok(l.map && /From the hosts: Drop-off at the beach club gate\./.test(l.host), 'Getting a ride: venue map and the hosts\' drop-off note');
      ok(l.share && l.copy && l.maps, 'Send to my driver, Copy address, Open in Maps');
      ok(/^Pick me up \/ drop me at Playa Paraíso, .*Drop-off at the beach club gate\. Map: https:\/\/maps\.google\.com\/\?q=20\.20404,-87\.43127$/.test(l.msg), `the message preview: ${l.msg}`);
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
      await page.evaluate(() => { delete navigator.share; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
      await page.click('[data-tv-share]'); await page.waitForTimeout(300);
      ok(/Message copied/.test(await page.textContent('#toast')), 'no Web Share: the message is copied instead');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- I'm local: directions, parking, stay folded ----
    { const { ctx, page } = await open(browser); await pick(page, 'local');
      const lo = await page.evaluate(() => ({ dirs: [...document.querySelectorAll('.tv-dirs a b')].map(b => b.textContent), park: [...document.querySelectorAll('[data-tv-leg="local"] .tv-lrow b')].map(b => b.textContent), stay: document.querySelector('[data-tv-stay-b]').innerText }));
      ok(lo.dirs.join('|') === 'Walk|Drive|Transit|Ride app', `I'm local: ${lo.dirs.join(', ')}`);
      ok(lo.park.includes('Parking near the venue'), 'I\'m local: parking');
      ok(/Place to stay\s*·\s*No, I’m set/.test(lo.stay) && /Change/.test(lo.stay), 'I\'m local: stay folded to No, I\'m set');
      ok(!/airport|Find flights/i.test(await goText(page)), 'I\'m local: no flights or airports');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- stay Yes / No (step 2) ----
    { const { ctx, page } = await open(browser, { patch: { x: { blockHotel: 'Nomade Tulum', blockCode: 'MAYATHEO', blockUrl: 'https://example.com/block' } } }); await pick(page, 'ride');
      ok(await vis(page, '[data-tv-staysec]') && /Step 2 of 2/i.test(await page.textContent('[data-tv-staysec]')), 'step 2 shows once step 1 is answered');
      ok(/The hosts have a room block at Nomade Tulum/.test(await page.textContent('[data-tv-staysec]')), 'the ask names the hosts\' room block');
      await page.click('[data-tv-stay="no"]'); await page.waitForTimeout(150);
      ok(/No, I’m set/.test(await page.textContent('.tv-sfold')) && !(await page.$('[data-ss-open]')), 'No folds to one line');
      await page.click('.tv-sfold [data-tv-stay=""]'); await page.waitForTimeout(150);
      await page.click('[data-tv-stay="yes"]'); await page.waitForTimeout(600);
      const y = await page.evaluate(() => { const s = document.querySelector('[data-tv-stay-b]'); return { block: (s.querySelector('.tv-block') || {}).innerText || '', browse: (s.querySelector('[data-ss-open]') || {}).innerText || '', out: [...s.querySelectorAll('.tv-out a')].map(a => a.href) }; });
      ok(/Hosts’ room block[\s\S]*Nomade Tulum[\s\S]*Code MAYATHEO[\s\S]*Book the block[\s\S]*I booked it/i.test(y.block), 'Yes: the room block card with Book the block and I booked it');
      ok(/^Browse all \d+ places to stay/.test(y.browse), `Yes: ${y.browse.split('\n')[0]}`);
      ok(y.out.some(h => /booking\.com.*checkin=2027-03-1\d/.test(h)) && y.out.some(h => /airbnb\.com.*checkin=/.test(h)) && y.out.some(h => /google\.com\/travel\/hotels/.test(h)), 'Booking.com, Airbnb and Google Hotels with the dates');
      // I booked it (flight) → Booked
      await page.click('[data-tv-change]'); await pick(page, 'fly');
      await page.click('[data-tv-leg="fly"] [data-addtrip]'); await page.waitForTimeout(300);
      ok(await vis(page, '[data-panel="mytrip"]') && /^Flight to [A-Z]{3}$/.test(await page.inputValue('#it-name')), 'I booked it: My trip opens with the flight form prefilled');
      await page.fill('#it-start', '2027-03-12T09:00'); await page.click('[data-itin-save]'); await page.waitForTimeout(400);
      await page.click('[data-tab-go="travel"][role="tab"]'); await page.waitForTimeout(300);
      await page.click('[data-tv-change]'); await pick(page, 'fly', 'ride');
      ok(/Booked/.test(await page.textContent('[data-tv-leg="fly"] .tv-st')) && /To do/.test(await page.textContent('[data-tv-leg="ride"] .tv-st')), 'a booked flight reads Booked; the next leg To do');
      ok(await page.evaluate(() => document.querySelector('[data-tv-leg="ride"]').classList.contains('open')), 'the first leg still to do opens');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- Subway (a venue with a station: the New York example) and Lyft in the US ----
    { const { ctx, page } = await open(browser, { ex: 'nyc-conference' });
      ok(await page.$('[data-tv-mode="subway"]') && !/subway or metro station near/.test(await goText(page)), 'NYC: the Subway / metro tile shows');
      await pick(page, 'subway'); await page.waitForTimeout(300);
      const sb = await page.evaluate(() => [...document.querySelectorAll('[data-tv-leg="subway"] .tv-srow b')].map(b => b.textContent));
      ok(sb.length >= 1, `Subway: nearest stops (${sb.join(', ')})`);
      await page.click('[data-tv-change]'); await pick(page, 'ride');
      ok(await page.evaluate(() => [...document.querySelectorAll('[data-tv-leg="ride"] a')].some(a => /lyft\.com/.test(a.href) && a.textContent.trim() === 'Lyft')), 'US venue: Lyft shows too');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- another language: the tiles and steps are translated ----
    { const { ctx, page } = await open(browser, { lang: 'es' });
      const tx = await goText(page); ok(/Avión/.test(tx) && /Paso 1 de 2/i.test(tx) && !/Getting a ride|Pick one or more/.test(tx), 'es: tiles and the hint are translated');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- the organizer's drop-off note is kept with the page ----
    { const c = await browser.newContext(); const p = await c.newPage(); await p.route(BLOCK, r => r.abort()); await p.goto(BASE); await p.waitForFunction(() => window.__ep);
      const n = await p.evaluate(() => { const N = window.__ep.normalize; return [N({ v: 2, type: 'Party', title: 'x', dropoff: '  Gate B  ' }).dropoff, 'dropoff' in N({ v: 2, type: 'Party', title: 'x', dropoff: '   ' })]; });
      ok(n[0] === 'Gate B' && n[1] === false, `normalize keeps a drop-off note, drops an empty one (${JSON.stringify(n)})`);
      await c.close(); }
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
