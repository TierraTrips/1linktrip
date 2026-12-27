// Travel tab as a trip-plan checklist (Dylan 12/26, option B: "I like the 2nd option with the visible options, but I think
// the comments are a bit unnecessary. Can just post distance from the event").
//  - From · dates · guests: a new guest sees the From input; once it is filled it folds to one line with Edit.
//  - One "Your trip plan" card: Flight, Place to stay, Getting there, each with its pick and To do / Booked, "N of M done".
//  - Open, a row shows 2–3 choices as radio cards with only a name / code and a distance (no descriptions).
//  - Picking a choice changes the primary button (Find flights JFK → XXX / See prices at <hotel>).
//  - "I booked it" opens the prefilled booking form in My trip; saved, the row reads Booked.
//  - Every older link is still there, inside each row's More sites fold (other airports, Kayak, airlines, flight map,
//    all hotels, Google Hotels, Booking.com, Airbnb, rental cars, parking, transit).
//  - A host room block leads the stay choices, marked as such.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/travel-plan.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const BLOCK = /googleapis|gstatic|nominatim|maps\.mail\.ru|open-meteo|timeapi|photon|functions\/v1|auth\/v1|rest\/v1|anthropic/;
const DIST = /^\d+(\.\d+)? (km|m|mi|ft)$/;

async function openExample(browser, ls = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.route(BLOCK, r => r.abort());
  await ctx.addInitScript((ls) => { if (!sessionStorage.getItem('tp-init')) { sessionStorage.setItem('tp-init', '1'); Object.entries(ls).forEach(([k, v]) => localStorage.setItem('ep:' + k, JSON.stringify(v))); }
    let ex; Object.defineProperty(window, 'EXAMPLES', { configurable: true, set(v) { if (v && v['tulum-wedding']) delete v['tulum-wedding'].demoTrip; ex = v; }, get() { return ex; } }); }, ls);
  const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e)));
  await page.goto(BASE + '#ex=tulum-wedding&t=travel'); await page.waitForSelector('[data-panel="travel"]:not([hidden]) [data-tp]');
  await page.waitForTimeout(600);
  return { ctx, page };
}
const row = (page, k) => page.evaluate((k) => { const el = document.querySelector(`[data-tp-it="${k}"]`); if (!el) return null;
  return { open: el.classList.contains('open'), done: el.classList.contains('done'), sum: el.querySelector('[data-tp-sum]').textContent, st: el.querySelector('[data-tp-st]').textContent,
    choices: [...el.querySelectorAll('.tp-c')].map(c => ({ v: c.dataset.tpV, on: c.getAttribute('aria-checked') === 'true', name: c.querySelector('.tp-ct b').firstChild.textContent.trim(), tag: (c.querySelector('.tp-tag') || {}).textContent || '',
      dist: (c.querySelector('.tp-d') || {}).textContent || '', code: (c.querySelector('.tp-code') || {}).textContent || '', parts: [...c.querySelectorAll('.tp-ct > *')].map(x => x.className || x.tagName), text: c.textContent.replace(/\s+/g, ' ').trim() })),
    go: (() => { const a = el.querySelector('.tp-go'); return a ? { href: a.href, label: a.textContent.replace('↗', '').trim() } : null; })(),
    moreHidden: el.querySelector('.tp-more').hidden }; }, k);

(async () => {
  const browser = await chromium.launch();
  try {
    // ---- a new guest: From first, then the one line ----
    { const { ctx, page } = await openExample(browser);
      ok(await page.isVisible('#ep-origin'), 'new guest: the From input is showing');
      ok(!(await page.isVisible('[data-tripline]')), 'new guest: no folded trip line yet');
      await page.fill('#ep-origin', 'JFK'); await page.waitForSelector('.ac-list:not([hidden]) button'); await page.click('.ac-list button');
      await page.waitForTimeout(300);
      ok(await page.isVisible('[data-tripline]') && !(await page.isVisible('#ep-origin')), 'From picked: folds to the trip line');
      const line = await page.textContent('[data-tripline] .tl-t'); ok(/^From JFK · Mar \d+.\d+ · 2 guests$/.test(line.trim()), `trip line reads From · dates · guests (${line.trim()})`);
      await page.click('[data-tl-edit]'); ok(await page.isVisible('#ep-arrive') && await page.isVisible('#ep-guests'), 'Edit opens the dates and guests');
      await page.fill('#ep-guests', '3'); await page.dispatchEvent('#ep-guests', 'change'); await page.click('[data-tl-done]');
      ok(/3 guests/.test(await page.textContent('[data-tripline]')), 'Done folds again with the new guest count');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | ')); await ctx.close(); }

    // ---- the plan card ----
    const { ctx, page } = await openExample(browser, { origin: 'JFK' });
    ok(await page.isVisible('[data-tripline]'), 'with a From saved: the trip line shows, inputs folded');
    const ks = await page.$$eval('[data-tp-it]', els => els.map(e => e.dataset.tpIt)); ok(ks.join() === 'fly,stay,go', `three rows: ${ks}`);
    ok((await page.textContent('[data-tp-n]')).trim() === '0 of 3 done', 'progress: 0 of 3 done');
    let f = await row(page, 'fly');
    ok(f.open && f.st === 'To do' && /\(TQO\) · \d+ km$/.test(f.sum), `Flight row: open first, To do, pick + distance (${f.sum})`);
    ok(f.choices.length === 3 && f.choices[0].on && f.choices[0].tag === 'Closest', `3 airport choices, the closest marked and picked (${f.choices.map(c => c.code + ' ' + c.tag).join(', ')})`);
    ok(f.choices.every(c => DIST.test(c.dist) && /^[A-Z]{3}$/.test(c.code) && c.parts.length === 2 && c.text === `${c.name}${c.tag ? ' ' + c.tag : ''}${c.dist}${c.code}`), 'each airport card: name, code and distance only — ' + f.choices.map(c => c.text).join(' | '));
    ok(!/ferry|more flights|min|beach/i.test(f.choices.map(c => c.text).join(' ')), 'no descriptive comments on the choices');
    ok(f.go && f.go.label === 'Find flights JFK → TQO' && /google\.com\/travel\/flights/.test(f.go.href) && /TQO/.test(decodeURIComponent(f.go.href)), `primary: ${f.go && f.go.label}`);
    // pick another airport
    const other = f.choices.find(c => !c.on).code;
    await page.click(`[data-tp-pick="fly"][data-tp-v="${other}"]`); await page.waitForTimeout(200);
    f = await row(page, 'fly');
    ok(f.choices.find(c => c.code === other).on && f.go.label === `Find flights JFK → ${other}` && decodeURIComponent(f.go.href).includes(other), `picking ${other} updates the button (${f.go.label})`);
    ok(f.sum.includes(`(${other})`), 'and the row summary');
    // More sites: the old flight links
    ok(f.moreHidden, 'More sites starts folded');
    await page.click('[data-tp-more="fly"]'); await page.waitForTimeout(200); f = await row(page, 'fly');
    const flyMore = await page.evaluate(() => { const m = document.querySelector('#tp-m-fly'); return { hrefs: [...m.querySelectorAll('a')].map(a => a.href), airports: m.querySelectorAll('.airports li').length, airlines: !!m.querySelector('.airline-pick'), map: !!m.querySelector('.fm'), transfer: !!m.querySelector('.ap-transfer') }; });
    ok(!f.moreHidden && flyMore.hrefs.some(h => /kayak\.com\/flights/.test(h)) && flyMore.hrefs.some(h => /google\.com\/travel\/flights/.test(h)), 'Flight More sites: Kayak and Google Flights');
    await page.click('#tp-m-fly [data-ap-change]'); await page.waitForTimeout(200);
    ok(await page.$$eval('#tp-m-fly .airports li', ls => ls.length) === 3, 'Flight More sites: Change lists the other airports');
    ok(flyMore.airports >= 1 && flyMore.airlines && flyMore.map && flyMore.transfer, `Flight More sites: airport list, airlines, flight map, airport → venue (${JSON.stringify(flyMore)})`);
    // the stay row
    await page.click('[data-tp-tog="stay"]'); await page.waitForTimeout(200);
    let s = await row(page, 'stay'); f = await row(page, 'fly');
    ok(s.open && !f.open, 'opening Place to stay folds Flight');
    await page.waitForFunction(() => document.querySelectorAll('[data-tp-it="stay"] .tp-c').length >= 2, null, { timeout: 15000 }).catch(() => {});
    s = await row(page, 'stay');
    ok(s.choices.length >= 2 && s.choices.length <= 3 && s.choices.every(c => DIST.test(c.dist) && c.parts.length === 2), `hotel choices with a distance only (${s.choices.map(c => c.text).join(' | ')})`);
    ok(s.go && s.go.label.startsWith(`See prices at ${s.choices[0].name},`) && /google\.com\/travel\/hotels/.test(s.go.href), `hotel primary: ${s.go && s.go.label}`);
    const h2 = s.choices[1]; await page.click(`[data-tp-pick="stay"][data-tp-v="${h2.v.replace(/"/g, '\\"')}"]`); await page.waitForTimeout(150); s = await row(page, 'stay');
    ok(s.choices[1].on && s.go.label.startsWith(`See prices at ${h2.name},`) && s.sum.startsWith(h2.name), `picking ${h2.name} updates the button and summary`);
    await page.click('[data-tp-more="stay"]'); await page.waitForTimeout(150);
    const stayMore = await page.evaluate(() => { const m = document.querySelector('#tp-m-stay'); return { hrefs: [...m.querySelectorAll('a')].map(a => a.href), hotels: m.querySelectorAll('.hcard').length, label: document.querySelector('[data-tp-more="stay"]').textContent.trim() }; });
    ok(stayMore.hotels >= 3 && ['google.com/travel/hotels', 'booking.com', 'airbnb.com'].every(d => stayMore.hrefs.some(h => h.includes(d))), `Stay More sites: all hotels, Google Hotels, Booking.com, Airbnb (${stayMore.hotels} hotels; "${stayMore.label}")`);
    ok(/^All \d+ hotels, Airbnb/.test(stayMore.label), 'Stay fold says All N hotels');
    // getting there
    await page.click('[data-tp-tog="go"]'); await page.waitForTimeout(150); let g = await row(page, 'go');
    ok(g.choices.map(c => c.v).join() === 'taxi,car' && /^Directions from [A-Z]{3}$/.test(g.go.label), `Getting there: taxi / rental, ${g.go.label}`);
    await page.click('[data-tp-pick="go"][data-tp-v="car"]'); await page.waitForTimeout(150); g = await row(page, 'go');
    ok(/^Rental cars at [A-Z]{3}$/.test(g.go.label) && /kayak\.com\/cars/.test(g.go.href), `rental pick: ${g.go.label}`);
    await page.click('[data-tp-more="go"]'); await page.waitForTimeout(150);
    const goMore = await page.evaluate(() => { const m = document.querySelector('#tp-m-go'); return { hrefs: [...m.querySelectorAll('a')].map(a => a.href), transit: !!m.querySelector('[data-slot="transit"]'), rental: !!m.querySelector('[data-slot="rental"] .sub-h') }; });
    ok(goMore.rental && goMore.transit && goMore.hrefs.some(h => /kayak\.com\/cars/.test(h)) && goMore.hrefs.some(h => /parking/.test(decodeURIComponent(h))), 'Getting there More sites: rental cars, parking, transit');
    // I booked it → My trip form → Booked
    await page.click('[data-tp-tog="fly"]'); await page.waitForTimeout(150);
    await page.click('[data-tp-it="fly"] [data-addtrip]'); await page.waitForTimeout(300);
    ok(await page.isVisible('[data-panel="mytrip"]') && (await page.inputValue('#it-name')) === `Flight to ${other}`, 'I booked it: My trip opens with the flight form prefilled');
    await page.fill('#it-start', '2027-03-12T09:00'); await page.click('[data-itin-save]'); await page.waitForTimeout(400);
    await page.click('[data-tab-go="travel"][role="tab"]'); await page.waitForTimeout(300);
    f = await row(page, 'fly');
    ok(f.done && f.st === '✓ Booked' && (await page.textContent('[data-tp-n]')).trim() === '1 of 3 done', `after saving: Flight Booked, 1 of 3 done (${f.st}; ${f.sum})`);
    ok(await page.$('[data-tp-it="fly"] [data-tab-go="mytrip"]'), 'a booked row offers See my booking');
    ok(await page.$('[data-addbooking]'), 'Add a booking is still on the tab');
    ok(!page._err.length, 'no page errors ' + page._err.join(' | '));
    await ctx.close();

    // ---- a host room block leads the stay choices ----
    { const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await c2.route(BLOCK, r => r.abort()); const p2 = await c2.newPage();
      await p2.goto(BASE); await p2.waitForFunction(() => window.__ep && window.AIRPORTS);
      const cfg = { v: 2, type: 'Wedding', title: 'Block test', start: '2027-06-05', end: '2027-06-05', venue: { name: 'Hotel Esencia', lat: 20.48195, lon: -87.25616, city: 'Xpu Há', country: 'Mexico', cc: 'mx' },
        x: { Wedding: { blockHotel: 'Hotel Esencia', blockUrl: 'https://example.com/block', blockCode: 'MAYA27' } }, tools: { weather: false, travel: true, stay: true, nearby: false, tours: false, mytrip: true, packing: false, shopping: false } };
      const packed = await p2.evaluate((c) => window.__ep.packEvent(window.__ep.normalize(c)), cfg);
      await p2.goto(BASE + '#e=' + packed + '&t=travel'); await p2.reload(); await p2.waitForSelector('[data-tp]'); await p2.click('[data-tp-tog="stay"]'); await p2.waitForTimeout(300);
      const s2 = await row(p2, 'stay');
      ok(s2 && s2.choices[0] && s2.choices[0].v === 'block' && s2.choices[0].tag === 'Room block' && s2.choices[0].on, `room block first and marked (${s2 && s2.choices.map(c => c.text).join(' | ')})`);
      ok(s2.go && s2.go.label === 'Book the room block' && s2.go.href === 'https://example.com/block', 'room block primary: Book the room block');
      ok(/Code MAYA27/.test(await p2.textContent('[data-tp-it="stay"] .tp-note')), 'the block code shows under the button');
      await c2.close(); }
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
