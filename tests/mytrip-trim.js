// My trip, trimmed (Dylan 12/26, approved mock 3): one list of the guest's bookings grouped by type (Stays · Flights &
// trains · Other bookings), every booking ONCE (no separate "Your itinerary" + "Your bookings"); a row opens its sheet with
// the confirmation, Manage booking, Edit and Remove. No "Flying into" picker (the Travel tab has it). City tabs only on a
// trip with several cities (no search box, filter sheet or category chips); an event page has none. Saved places: one row
// that opens the places without a day. Packing and Shopping: two tiles that open their lists. One action row (+ Add a
// booking, Add to calendar, Google Maps), and Save for offline as one line at the bottom.
// The site's "Japan in spring" example, the Tulum wedding example and the Japan-trip fixture. 390 px.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/mytrip-trim.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const FX = require('./fixtures/japan-trip.json');
const overflow = (page) => page.evaluate(() => { const cw = document.documentElement.clientWidth; return [...document.querySelectorAll('body *')].filter(e => { if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return false; const r = e.getBoundingClientRect(); return r.width && r.right > cw + 1 && e.getClientRects().length; }).map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.')).slice(0, 5); });

(async () => {
  const browser = await chromium.launch();
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.route(/open-meteo|overpass|nominatim|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|photon|ai-import|supabase/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.EXAMPLES); await page.evaluate(() => localStorage.clear());
    return { ctx, page, errors };
  };
  const P = '.ev-panel[data-panel="mytrip"]';
  const tab = async (page) => { await page.click('[data-tab-go="mytrip"][role="tab"]'); await page.waitForTimeout(400); };
  const rows = (page) => page.$$eval(`${P} .mt-g`, gs => gs.map(g => ({ g: g.querySelector('h3').textContent, n: g.querySelector('.mt-gh small').textContent, xs: [...g.querySelectorAll('.mt-row b')].map(b => b.firstChild.textContent.trim()) })));

  // ---------- Japan in spring (the example's own bookings and saved places) ----------
  {
    const { ctx, page, errors } = await mk();
    await page.goto(BASE + '?demo=japan'); await page.waitForSelector('.ev-body'); await tab(page);
    const ex = await page.evaluate(() => window.EXAMPLES['japan-trip'].demoTrip);
    const G = await rows(page);
    ok(G.map(g => g.g).join('|') === 'Stays|Flights & trains|Other bookings', `grouped by type: ${G.map(g => g.g + ' ' + g.n).join(' | ')}`);
    const all = G.flatMap(g => g.xs);
    ok(all.length === ex.itin.length, `every booking listed (${all.length} of ${ex.itin.length})`);
    ok(new Set(all).size === all.length || ex.itin.filter(b => all.filter(x => x.includes(b.name.split(' · ')[0])).length > 1).length === 0, 'no booking listed twice');
    ok(all.filter(x => x === 'Park Hotel Tokyo').length === 1 && (await page.$$(`${P} [data-ds="bk:dm2"]`)).length === 1, 'Park Hotel Tokyo appears once');
    ok(!(await page.$(`${P} #sec-plan`)) && !/Your itinerary/.test(await page.textContent(P)), 'no separate "Your itinerary"');
    ok(G[0].xs.join() === 'Park Hotel Tokyo,Hotel Granvia Kyoto,Cross Hotel Osaka,Hotel Gracery Shinjuku', `Stays by date: ${G[0].xs}`);
    ok(G[1].xs.length === 4 && /Los Angeles → Tokyo Haneda/.test(G[1].xs[0]), `Flights & trains: ${G[1].xs}`);
    // trimmed: no Flying into, no filter bar
    ok(!(await page.$(`${P} [data-slot="ap-mine"], ${P} .ap-mine`)) && !/Flying into/i.test(await page.textContent(P)), 'no Flying-into dropdown in My trip');
    ok(!(await page.$(`${P} .ccb, ${P} [data-cct-q], ${P} [data-ccb], ${P} .cc-chip, ${P} input[type="search"]`)), 'no search box, filter sheet or category chips');
    const ct = await page.$$eval(`${P} [data-mt-city]`, bs => bs.map(b => b.textContent));
    ok(ct.join() === 'All,Tokyo,Kyoto,Osaka', `city tabs: ${ct}`);
    await page.click(`${P} [data-mt-city="1"]`); await page.waitForTimeout(200);
    const K = await rows(page);
    const kx = K.flatMap(g => g.xs); // the train to Kyoto is Kyoto's (where it arrives)
    ok(kx.includes('Hotel Granvia Kyoto') && !kx.some(x => /Park Hotel|Cross Hotel|Gracery/.test(x)) && kx.length < all.length, `Kyoto tab: only Kyoto's bookings (${kx})`);
    ok(await page.$eval(`${P} [data-mt-city="1"]`, b => b.getAttribute('aria-selected')) === 'true', 'Kyoto tab selected');
    await page.click(`${P} [data-mt-city="-1"]`); await page.waitForTimeout(200);
    // a row opens its sheet: confirmation, Manage, Edit, Remove
    await page.click(`${P} [data-ds="bk:dm2"]`); await page.waitForSelector('dialog.ds-sheet[open]');
    const sh = await page.$eval('dialog.ds-sheet[open]', d => d.textContent);
    ok(/SAMPLE2/.test(sh) && /Manage booking/.test(sh) && /Edit/.test(sh) && /Remove/.test(sh), 'booking sheet: confirmation, Manage booking, Edit, Remove');
    await page.click('dialog.ds-sheet[open] [data-ds-edit]'); await page.waitForTimeout(400);
    ok(!!(await page.$(`${P} #sec-itinerary .itin-form`)) && await page.$eval(`${P} #it-name`, i => i.value) === 'Park Hotel Tokyo', 'Edit from the sheet opens that booking\'s form');
    await page.click(`${P} [data-itin-cancel]`).catch(() => {}); await page.waitForTimeout(200);
    // saved places: one row; only places without a day
    const undated = ex.plan.filter(x => !x.day && x.lat != null).length;
    ok(new RegExp(`^${undated} places$`).test(await page.textContent(`${P} [data-mt-saved-n]`)), `Saved places row: ${await page.textContent(`${P} [data-mt-saved-n]`)} (${undated} without a day)`);
    await page.click(`${P} [data-mt-open="spots"]`); await page.waitForSelector(`${P} dialog.tsheet[open]`);
    const sp = await page.$$eval(`${P} dialog.tsheet[open] .sp-row b`, bs => bs.map(b => b.textContent));
    const dated = ex.plan.filter(x => x.day).map(x => x.name);
    ok(sp.length === undated && !sp.some(n => dated.includes(n)), `spots sheet lists only places without a day (${sp.join(', ')}; dated: ${dated.join(', ')})`);
    await page.click(`${P} dialog.tsheet[open] [data-tsh-close]`); await page.waitForTimeout(250);
    // packing + shopping tiles
    const tl = await page.$$eval(`${P} .mt-tiles .tile`, ts => ts.map(t => t.textContent.replace(/\s+/g, ' ').trim()));
    ok(tl.length === 2 && /Packing.*of \d+ packed/.test(tl[0]) && /Shopping.*of \d+ bought/.test(tl[1]), `Packing and Shopping tiles: ${JSON.stringify(tl)}`);
    ok(await page.$eval(`${P} .mt-tiles`, e => getComputedStyle(e).gridTemplateColumns.split(' ').length === 2), 'the two tiles side by side');
    await page.click(`${P} [data-mt-open="packing"]`); await page.waitForSelector(`${P} dialog.tsheet[open] #sec-packing`);
    const before = await page.textContent(`${P} [data-mt-pack]`);
    await page.click(`${P} dialog.tsheet[open] #sec-packing input[type="checkbox"]`); await page.waitForTimeout(200);
    ok(await page.textContent(`${P} [data-mt-pack]`) !== before, `ticking an item updates the tile (${before} → ${await page.textContent(`${P} [data-mt-pack]`)})`);
    await page.click(`${P} dialog.tsheet[open] [data-tsh-close]`); await page.waitForTimeout(250);
    await page.click(`${P} [data-mt-open="shop"]`); await page.waitForSelector(`${P} dialog.tsheet[open] #sec-shop`);
    ok((await page.$$(`${P} dialog.tsheet[open] #sec-shop [data-shop]`)).length > 0, 'Shopping tile opens the list');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    ok(!(await page.$(`${P} dialog.tsheet[open]`)), 'Esc closes the sheet');
    // one action row, offline one line at the bottom
    const acts = await page.$$eval(`${P} .mt-acts .btn`, bs => bs.map(b => b.textContent.trim()));
    ok(acts.join('|') === '+ Add a booking|Add to calendar|Google Maps', `action row: ${acts.join('|')}`);
    ok(await page.$eval(`${P} .ev-body`, b => { const kids = [...b.children].filter(x => x.tagName !== 'DIALOG'); return kids[kids.length - 1].matches('.off-row'); }), 'Save for offline is the last line');
    await page.click(`${P} .mt-acts [data-itin-add]`); await page.waitForTimeout(300);
    ok(!!(await page.$(`${P} #sec-itinerary [data-slot="itin-form"] [data-itin-mode]`)), '+ Add a booking opens the chooser');
    ok((await overflow(page)).length === 0, `no overflow ${await overflow(page)}`);
    ok(errors.length === 0, `example: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- an event page: same list, no city tabs ----------
  {
    const { ctx, page, errors } = await mk();
    await page.goto(BASE + '?demo=wedding'); await page.waitForSelector('.ev-body'); await tab(page);
    ok(!(await page.$(`${P} [data-mt-city]`)), 'event page: no city tabs');
    ok(!!(await page.$(`${P} #sec-itinerary`)) && !(await page.$(`${P} .ap-mine`)), 'event page: bookings list, no Flying into');
    const G = await rows(page); const n = await page.evaluate(() => ((window.EXAMPLES['tulum-wedding'].demoTrip || {}).itin || []).length);
    ok(G.flatMap(g => g.xs).length === n, `event page: each booking once (${G.flatMap(g => g.xs).length} of ${n})`);
    ok((await overflow(page)).length === 0, `event page: no overflow ${await overflow(page)}`);
    ok(errors.length === 0, `event page: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- the Japan-trip fixture as a guest with no bookings yet ----------
  {
    const { ctx, page, errors } = await mk();
    const p = await page.evaluate((c) => window.__ep.packEvent(c), FX); await page.goto(BASE + '#e=' + p); await page.waitForSelector('.ev-body'); await tab(page);
    ok(/No bookings yet/.test(await page.textContent(`${P} #sec-itinerary`)), 'no bookings: one plain line');
    ok((await page.$$eval(`${P} [data-mt-city]`, bs => bs.map(b => b.textContent))).join() === 'All,Tokyo,Kanazawa,Takayama,Kyoto,Osaka', 'city tabs: each city once (Tokyo twice on the route)');
    ok(!/Flying into/i.test(await page.textContent(P)), 'fixture: no Flying into');
    ok(errors.length === 0, `fixture: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})();
