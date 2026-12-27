// A Trip's Event tab as a route (Dylan 12/26, approved mock): summary card (dates · nights · countdown · city route, Add to
// calendar, Share, no Directions), "Your route" (one row per stop with number, dates, nights and hotel; a connector with
// the leg's train / flight and its day between two stops; the flight out and home at either end), a city sheet per stop
// (hotel card, Booked when booked; day tabs with a dot on days with plans; that day's plans; "N open days"; Things to do /
// Weather in <city>; the next leg), and "At a glance" tiles (Fly into, Weather, Need to know, Hotels n of n booked, About).
// And the Japan-trip fixes for every Trip page:
//  - the page's one "venue" point (the first stop's) is not used for "hotels near the venue", stations or "N km from the
//    venue": no venue hotel list / parking / stations on Travel, airports "from Tokyo", no Access and arrival
//  - weather: every city, for its own dates
//  - Travel dates are the trip's own (no ±1 day buffer on a Trip; an event keeps it, labelled)
//  - hotels the page lists as booked ("Booked through …") are not "Suggested" on the Event tab nor "No hotel yet" in
//    Nearby; one written "not booked yet" stays a suggestion
// Fixture tests/fixtures/japan-trip.json (modelled on Dylan's Japan trip, opened as a guest from a link) and the site's
// "Japan in spring" example. Third-party APIs aborted; open-meteo answered with made-up data. 390 px.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/trip-route.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const FX = require('./fixtures/japan-trip.json');
const overflow = (page) => page.evaluate(() => { const cw = document.documentElement.clientWidth; return [...document.querySelectorAll('body *')].filter(e => { if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return false; const r = e.getBoundingClientRect(); return r.width && r.right > cw + 1 && e.getClientRects().length; }).map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.')).slice(0, 5); });
// open-meteo stand-in: 70°F highs, 50°F lows; remembers which point / dates were asked for
const wxCalls = [];
const meteo = (r) => { const u = new URL(r.request().url()); const a = u.searchParams.get('start_date'), b = u.searchParams.get('end_date');
  wxCalls.push({ lat: +u.searchParams.get('latitude'), start: a, end: b }); const days = []; for (let d = new Date(a + 'T12:00Z'); d <= new Date(b + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
  const n = days.length; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ timezone: 'Asia/Tokyo', daily: { time: days, temperature_2m_max: Array(n).fill(70), temperature_2m_min: Array(n).fill(50), precipitation_sum: Array(n).fill(0), weather_code: Array(n).fill(1), precipitation_probability_max: Array(n).fill(10) } }) }); };

(async () => {
  const browser = await chromium.launch();
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.route(/open-meteo/, meteo);
    // the OpenStreetMap places query (no Google here): remember where each search is centered, then refuse it
    const around = []; page._around = around;
    await page.route(/overpass|maps\.mail\.ru/, r => { const m = decodeURIComponent(r.request().postData() || '').match(/around:\d+,(-?[\d.]+),(-?[\d.]+)/); if (m) around.push([+m[1], +m[2]]); return r.abort(); });
    await page.route(/nominatim|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|photon|ai-import|supabase/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.EXAMPLES); await page.evaluate(() => localStorage.clear());
    return { ctx, page, errors };
  };
  const openCfg = async (page, cfg) => { const p = await page.evaluate((c) => window.__ep.packEvent(c), cfg); await page.goto(BASE + '#e=' + p); await page.waitForSelector('.ev-body'); await page.waitForTimeout(900); };
  const txt = (page, sel) => page.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');

  // ---------- the Japan trip, as a guest ----------
  {
    const { ctx, page, errors } = await mk();
    await openCfg(page, FX);
    ok(/Trip · 6 stops/i.test(await txt(page, '.ev-kicker')), `hero kicker "Trip · 6 stops" (${await txt(page, '.ev-kicker')})`);
    const stub = await txt(page, '.tr-stub');
    ok(/Apr 25 – Jun 2, 2027/.test(stub) && /37 nights/.test(stub), `summary: dates and 37 nights (${stub.slice(0, 80)})`);
    ok(/Tokyo → Kanazawa → Takayama → Kyoto → Osaka → Tokyo/.test(stub), 'summary: the city route');
    ok(/Add to calendar/.test(stub) && /Share/.test(stub) && !/Directions/.test(stub), 'summary: Add to calendar + Share, no Directions');
    const rows = await page.$$eval('.trr-stop', ls => ls.map(l => ({ n: l.querySelector('.trr-n').textContent, name: l.querySelector('.trr-h b').textContent, range: (l.querySelector('.trr-h small') || {}).textContent || '', sub: (l.querySelector('.trr-sub') || {}).textContent || '' })));
    ok(rows.map(r => r.name).join() === 'Tokyo,Kanazawa,Takayama,Kyoto,Osaka,Tokyo' && rows.map(r => r.n).join('') === '123456', `route rows: ${rows.map(r => r.n + r.name).join(' ')}`);
    ok(rows[3].range === 'May 10–22' && /^12 nights · Hyatt Place Kyoto$/.test(rows[3].sub), `Kyoto row: dates, nights, hotel (${rows[3].range} | ${rows[3].sub})`);
    ok(rows[0].sub === '6 nights · Hotel Metropolitan Tokyo Ikebukuro' && rows[5].sub === '5 nights · Hotel Toranomon Hills', `each Tokyo stay has its own hotel (${rows[0].sub} | ${rows[5].sub})`);
    const legs = await page.$$eval('.trr-leg:not(.trr-end)', ls => ls.map(l => l.textContent.replace(/\s+/g, ' ').trim()));
    ok(legs.length === 5 && legs[0] === 'Shinkansen Tokyo to Kanazawa · Sun, May 2' && legs[1] === 'To Takayama · Thu, May 6', `connectors between stops: ${JSON.stringify(legs.slice(0, 2))}`);
    const ends = await page.$$eval('.trr-end', ls => ls.map(l => l.textContent.replace(/\s+/g, ' ').trim()));
    ok(ends.length === 2 && /^Sun, Apr 25 · Fly out/.test(ends[0]) && /^Wed, Jun 2 · 10:45 PM · Depart Tokyo Haneda/.test(ends[1]), `flight out and home at the ends: ${JSON.stringify(ends)}`);
    ok(!(await page.$('#sec-access')) && !/Access and arrival/.test(await txt(page, '.ev-panel[data-panel="event"]')), 'no venue-derived Access and arrival');
    await page.waitForTimeout(600);
    const tiles = await page.$$eval('.tl-glance .tile', ts => ts.map(x => ({ k: (x.querySelector('.k') || {}).textContent, b: (x.querySelector('b') || {}).textContent, s: (x.querySelector('small') || {}).textContent || '' })));
    ok(tiles.slice(0, 4).map(x => x.k).join('|') === 'Weather|Need to know|Hotels|About', `tiles: ${tiles.map(x => x.k).join('|')}`);
    ok(!tiles.some(x => x.k === 'Fly into') && !(await page.$('.ev-panel[data-panel="event"] .tl-air, .tile[data-tile="fly"]')), 'no Fly into tile or airport summary on the Event tab (Travel has it)');
    const ht = tiles.find(x => x.k === 'Hotels') || {}; ok(ht.b === '6 of 6 booked', `Hotels tile: ${ht.b} / ${ht.s}`);
    // weather: every stop for its own dates
    const wt = tiles.find(x => x.k === 'Weather') || {}; ok(wt.b === '70°F' && /6 stops/.test(wt.s), `Weather tile covers the 6 stops (${wt.b} / ${wt.s})`);
    // beyond the forecast: the same dates in earlier years (typical weather), so the month-day is what counts
    const asked = (lat, d) => wxCalls.some(c => Math.abs(c.lat - lat) < 0.01 && c.start.slice(5) <= d.slice(5) && c.end.slice(5) >= d.slice(5));
    ok(FX.stops.every(s => asked(s.lat, s.from)), `weather asked for each city on its own dates ${JSON.stringify(wxCalls.slice(0, 8).map(c => [c.lat, c.start, c.end]))}`);
    ok(asked(35.01156, '2027-05-15') && asked(34.69525, '2027-05-25'), 'weather: Kyoto in mid-May, Osaka in late May');
    await page.click('.tile[data-tile="weather"]'); await page.waitForSelector('dialog.tsheet[open]');
    const wrows = await page.$$eval('dialog.tsheet[open] details.twx summary', ss => ss.map(s => s.innerText.replace(/\s+/g, ' ').trim()));
    ok(wrows.length === 6 && /^Kyoto May 10–22/.test(wrows[3]), `weather sheet: one row per stop ${JSON.stringify(wrows.slice(2, 4))}`);
    await page.click('dialog.tsheet[open] [data-tsh-close]'); await page.waitForTimeout(250);

    // the Kyoto sheet
    await page.click('.trr [data-trip-city="3"]'); await page.waitForSelector('dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-city');
    const sh = await page.$eval('dialog.tsheet[open] .tsh-pane:not([hidden])', p => ({
      h: p.querySelector('.trc-h').textContent.replace(/\s+/g, ' ').trim(), hotel: p.querySelector('.tr-hotel').textContent.replace(/\s+/g, ' ').trim(), booked: !!p.querySelector('.tr-hotel .tr-bk'), sug: !!p.querySelector('.sug-tag'),
      tabs: [...p.querySelectorAll('[data-trc-tab]')].map(b => b.dataset.trcTab), dots: [...p.querySelectorAll('[data-trc-tab].dot')].map(b => b.dataset.trcTab), on: (p.querySelector('[data-trc-tab].on') || {}).dataset?.trcTab,
      plans: [...p.querySelectorAll('.trc-day:not([hidden]) .trc-tx b')].map(b => b.textContent), open: (p.querySelector('.trc-open') || {}).textContent || '',
      btns: [...p.querySelectorAll('.trc-btns .btn')].map(b => b.textContent), next: (p.querySelector('.trc-next') || {}).textContent || '' }));
    ok(/^Kyoto May 10–22 · 12 nights$/.test(sh.h), `sheet title: ${sh.h}`);
    ok(/Hyatt Place Kyoto/.test(sh.hotel) && sh.booked && !sh.sug, `hotel card, Booked (${sh.hotel})`);
    ok(sh.tabs.length === 12 && sh.tabs[0] === '2027-05-10' && sh.tabs[11] === '2027-05-21', `12 day tabs, May 10–21 (${sh.tabs.length})`);
    ok(sh.dots.join() === '2027-05-10,2027-05-15', `dots on days with plans: ${sh.dots}`);
    ok(sh.on === '2027-05-15' && sh.plans.join() === 'Aoi Matsuri (Kyoto)', `opens on the festival day: ${sh.on} ${sh.plans}`);
    ok(/^10 open days in Kyoto\./.test(sh.open), `open days note: ${sh.open}`);
    ok(sh.btns.join('|') === 'Things to do in Kyoto|Weather in Kyoto', `buttons: ${sh.btns.join('|')}`);
    ok(/Next: Sat, May 22 · on to Osaka/.test(sh.next), `next leg: ${sh.next}`);
    await page.click('dialog.tsheet[open] .tsh-pane:not([hidden]) [data-trc-tab="2027-05-10"]');
    const p10 = await page.$$eval('dialog.tsheet[open] .tsh-pane:not([hidden]) .trc-day:not([hidden]) .trc-tx b', bs => bs.map(b => b.textContent));
    ok(p10.length === 1 && /Check in · Hyatt Place Kyoto/.test(p10[0]), `a day tab shows that day: ${p10}`);
    await page.click('dialog.tsheet[open] .tsh-pane:not([hidden]) [data-trip-wx="3"]'); await page.waitForTimeout(200);
    ok(await page.$eval('dialog.tsheet[open] details.twx[data-wx-stop="3"]', d => d.open && !d.closest('[hidden]')).catch(() => false), 'Weather in Kyoto opens Kyoto\'s weather');
    await page.click('dialog.tsheet[open] [data-tsh-close]'); await page.waitForTimeout(250);
    await page.click('[data-trip-city="3"]'); await page.waitForSelector('dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-city');
    await page.click('dialog.tsheet[open] .tsh-pane:not([hidden]) [data-route-stop="3"]'); await page.waitForTimeout(500);
    ok(await page.$eval('.ev-panel[data-panel="nearby"]', p => !p.hidden) && !(await page.$('dialog.tsheet[open]')), 'Things to do in Kyoto: sheet closes, Nearby opens');
    ok(await page.$eval('.ev-panel[data-panel="nearby"] [data-slot="hotel"]', e => e.textContent).then(x => !/No hotel yet/.test(x) && /Hyatt Place Kyoto/.test(x)).catch(() => false), 'Nearby: Kyoto\'s booked hotel is the hotel (not "No hotel yet")');
    ok(await page.$$eval('.ev-panel[data-panel="nearby"] [data-slot="hotel"] .hb-t b', bs => bs.map(b => b.textContent)).then(xs => xs.length && xs.every(x => !/\(Kyoto\)/.test(x))), 'Nearby hotel bar: no "(Kyoto)" after the name');
    await page.waitForTimeout(600);
    ok(await page.textContent('[data-sights-h]') === 'Sights near Kyoto', `Things to do: "${await page.textContent('[data-sights-h]')}"`);
    const kyotoAsk = page._around.some(([la, lo]) => Math.abs(la - 35.01156) < 0.08 && Math.abs(lo - 135.76815) < 0.08);
    ok(kyotoAsk, `sights searched around Kyoto, not the west-Tokyo venue point ${JSON.stringify(page._around.slice(-3))}`);
    // booked hotels are never "Suggested"
    ok((await page.$$('.ev-panel[data-panel="event"] .sug-tag, .ev-panel[data-panel="nearby"] .hb-sugs')).length === 0, 'no "Suggested" for the booked hotels (Event tab, Nearby)');
    await page.click('[data-tab-go="event"][role="tab"]'); await page.click('.tile[data-tile="schedule"]'); await page.waitForSelector('dialog.tsheet[open]');
    await page.evaluate(() => document.querySelectorAll('dialog.tsheet[open] [data-day-tog]').forEach(b => b.getAttribute('aria-expanded') === 'false' && b.click()));
    ok(!(await page.$('dialog.tsheet .sug-tag')) && /Check in · Hyatt Place Kyoto/.test(await txt(page, 'dialog.tsheet[open]')), 'Itinerary sheet: check-in rows without "Suggested"');
    await page.click('dialog.tsheet[open] [data-tsh-close]'); await page.waitForTimeout(250);
    ok((await overflow(page)).length === 0, `Event tab: no overflow ${await overflow(page)}`);

    // Travel: the trip's dates; nothing measured from the venue point
    await page.click('[data-tab-go="travel"][role="tab"]'); await page.waitForTimeout(500);
    const dates = await page.evaluate(() => [document.querySelector('#ep-arrive').value, document.querySelector('#ep-leave').value]);
    ok(dates.join() === '2027-04-25,2027-06-02', `Travel dates = the trip's (${dates})`);
    ok(!(await page.$('.ev-panel[data-panel="travel"] .tb-buf')), 'no "day before / after" note on a trip');
    const tr = await txt(page, '.ev-panel[data-panel="travel"]');
    ok(!(await page.$('.ev-panel[data-panel="travel"] [data-slot="hotels"]')) && !/Hotels near the venue/.test(tr), 'Travel: no "Hotels near the venue" on a trip');
    // Travel v2 (12/26): pick how you're getting there (Drive), then Need a place to stay? -> Yes
    await page.click('[data-tv-mode="drive"]'); await page.click('[data-tv-done]'); await page.click('[data-tv-stay="yes"]'); await page.waitForTimeout(300);
    ok(!(await page.$('.ev-panel[data-panel="travel"] [data-slot="transit"]')) && !/Parking near the venue/.test(await txt(page, '.ev-panel[data-panel="travel"]')), 'Travel: no stations / parking around the venue point');
    ok(/6 of 6 booked/.test(await txt(page, '[data-tv-staysec] .tv-st')) && (await page.$$('[data-tv-staysec] .tv-city.done')).length === 6, `Place to stay: the stops' booked hotels (${await txt(page, '[data-tv-staysec] .tv-hd')})`);
    await page.click('[data-tv-change]'); await page.click('[data-tv-mode="fly"]'); await page.click('[data-tv-done]'); await page.click('[data-tv-more-tog="fly"]'); await page.waitForTimeout(300);
    const apd = await page.$$eval('.ev-panel[data-panel="travel"] .ap-info span, .ev-panel[data-panel="travel"] [data-tv-ap] .tv-ct > span', ss => ss.map(s => s.textContent));
    ok(apd.length > 0 && apd.every(x => /from Tokyo/.test(x) && !/venue/.test(x)), `airports measured from Tokyo: ${apd.slice(0, 2)}`);
    ok(errors.length === 0, `Japan trip: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- a hotel written as not booked stays a suggestion ----------
  {
    const { ctx, page, errors } = await mk();
    const c = JSON.parse(JSON.stringify(FX)); const k = c.schedule.find(x => /Hyatt Place Kyoto/.test(x.title)); k.note = 'Kyoto stay May 10 to May 22. Not booked yet.';
    await openCfg(page, c);
    const sub = await page.$$eval('.trr-stop', ls => ls[3].querySelector('.trr-sub').textContent);
    ok(/Hyatt Place Kyoto/.test(sub), 'the unbooked hotel still shows on its row');
    await page.click('[data-trip-city="3"]'); await page.waitForSelector('dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-city');
    ok(await page.$eval('dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-hotel', h => !!h.querySelector('.sug-tag') && !h.querySelector('.tr-bk')), '"Not booked yet" → Suggested, not Booked');
    await page.click('dialog.tsheet[open] [data-tsh-close]'); await page.waitForTimeout(300);
    ok(/^5 of 6 booked$/.test(await page.$eval('.tile[data-tile="hotels"] b', b => b.textContent)), 'Hotels tile: 5 of 6 booked');
    ok(errors.length === 0, `not-booked variant: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- the "Japan in spring" example ----------
  {
    const { ctx, page, errors } = await mk();
    await page.goto(BASE + '?demo=japan'); await page.waitForSelector('.tr-route'); await page.waitForTimeout(800);
    const rows = await page.$$eval('.trr-stop .trr-h b', bs => bs.map(b => b.textContent));
    ok(rows.join() === 'Tokyo,Kyoto,Osaka,Tokyo', `example: route rows ${rows}`);
    ok(/ANA · Los Angeles → Tokyo Haneda/.test(await txt(page, '.trr-end.out')) && /ANA · Tokyo Haneda → Los Angeles/.test(await txt(page, '.trr-end.home')), 'example: the guest\'s own flights at the ends');
    ok(/4 of 4 booked/.test(await txt(page, '.tile[data-tile="hotels"]')), 'example: Hotels 4 of 4 booked');
    await page.click('[data-trip-city="1"]'); await page.waitForSelector('dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-city');
    ok(/Hotel Granvia Kyoto/.test(await txt(page, 'dialog.tsheet[open] .tsh-pane:not([hidden]) .tr-hotel')), 'example: Kyoto sheet hotel');
    ok((await overflow(page)).length === 0, `example: no overflow ${await overflow(page)}`);
    ok(errors.length === 0, `example: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  // ---------- an event keeps its arrive-the-day-before default, labelled ----------
  {
    const { ctx, page, errors } = await mk();
    await page.goto(BASE + '?demo=wedding'); await page.waitForSelector('.ev-body'); await page.waitForTimeout(500);
    ok(!(await page.$('.tr-route')) && !!(await page.$('.stub')), 'an event page has no route');
    await page.click('[data-tab-go="travel"][role="tab"]'); await page.waitForTimeout(300);
    const d = await page.evaluate(() => [document.querySelector('#ep-arrive').value, document.querySelector('#ep-leave').value]);
    const st = await page.evaluate(() => window.EXAMPLES['tulum-wedding'].start.slice(0, 10));
    ok(d[0] < st && !!(await page.$('.ev-panel[data-panel="travel"] .tb-buf')), `event: arrival the day before, with its note (${d} vs ${st})`);
    ok(errors.length === 0, `event: no page errors ${errors.join(' ')}`);
    await ctx.close();
  }

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})();
