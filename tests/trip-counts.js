// My trip's numbers are what it lists (Dylan 11/24: "It shows hotels 9, but then there are 3 in the itinerary": the
// organizer's own schedule — "Check in: …" / flight lines, shown on the Event tab — was counted on top of the guest's
// bookings and spots). My trip since 12/26: the guest's bookings grouped by type with a count each, city tabs, one Saved
// places row (places without a day). A hosted trip (Tokyo → Kanazawa → Kyoto) whose schedule has 3 "Check in:" lines + 2
// flight lines, and whose My trip has 2 hotel bookings, 1 flight, 3 saved restaurants (2 with a day) and 1 ☆ hotel.
// Checked for All and each city tab. Saved places lists only what the guest ☆-saved without a day: never the stays
// (bookings + organizer check-ins), nor a ☆ hotel that is one of those stays.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/trip-counts.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };

const stop = (id, name, lat, lon, from, to) => ({ cc: 'jp', id, name, city: name, lat, lon, from, to, address: name + ', Japan', country: 'Japan' });
const CFG = { v: 2, title: 'Count test trip', type: 'Trip', start: '2027-04-25', end: '2027-05-10', tz: 'Asia/Tokyo', ek: 'modes:cnt1',
  venue: { cc: 'jp', lat: 36.2, lon: 138.25, city: '', name: 'Japan', address: 'Japan', country: 'Japan' },
  tools: { stay: true, tours: true, mytrip: true, nearby: true, travel: true, packing: true, weather: true, shopping: true }, off: { rsvp: true },
  stops: [stop('stA', 'Tokyo', 35.676, 139.650, '2027-04-26', '2027-05-02'), stop('stB', 'Kanazawa', 36.560, 136.652, '2027-05-02', '2027-05-06'), stop('stC', 'Kyoto', 35.012, 135.768, '2027-05-06', '2027-05-10')],
  schedule: [
    { date: '2027-04-25', title: 'Fly out to Japan (land Haneda Apr 26)' },
    { date: '2027-04-26', title: 'Check in: Hotel Metropolitan Tokyo Ikebukuro (Tokyo)' },
    { date: '2027-05-02', title: 'Check in: Hyatt Centric Kanazawa (Kanazawa)' },
    { date: '2027-05-06', title: 'Check in: Hyatt Place Kyoto (Kyoto)' },
    { date: '2027-05-10', title: 'Depart Kyoto, fly home from KIX' }] };
const ITIN = [
  { id: 'bkA', kind: 'hotel', name: 'Hotel Metropolitan Tokyo Ikebukuro', start: '2027-04-26T15:00', end: '2027-05-02T12:00', confNo: '111' },
  { id: 'bkB', kind: 'hotel', name: 'Hyatt Centric Kanazawa', start: '2027-05-02T15:00', end: '2027-05-06T12:00', confNo: '222' },
  { id: 'bkF', kind: 'flight', name: 'UA 7909 JFK → HND', flight: 'UA 7909', from: 'JFK', to: 'HND', start: '2027-04-25T13:30', end: '2027-04-26T16:55' }];
const food = (id, name, lat, lon, day) => ({ id, src: 'g', ref: 'g' + id, name, lat, lon, type: 'food', day, time: '', note: '', addr: '', booked: false, conf: '' });
const PLAN = [food('pl1', 'Tsujita Ramen', 35.70, 139.75, '2027-04-27'), food('pl2', 'Kaiten Sushi', 36.57, 136.65, '2027-05-03'), food('pl3', 'Soba Yakko', 35.01, 135.77, ''),
  { ...food('pl4', 'Hotel Gracery Shinjuku', 35.695, 139.702, ''), type: 'stay' }];
const STAR_BOOKED = { ...food('pl5', 'Hyatt Centric Kanazawa', 36.571, 136.657, ''), type: 'stay' }; // ☆ on a hotel that is already booked

(async () => {
  const browser = await chromium.launch();
  try {
    const load = async (plan) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const err = []; page.on('pageerror', e => err.push(String(e)));
    await page.route(/googleapis\.com\/(?!css)|overpass|tile\.openstreetmap|timeapi|nominatim|photon|functions\/v1/, r => r.abort());
    await page.route(/supabase\.co/, r => /rest\/v1\/events\?/.test(r.request().url())
      ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: '00000000-0000-4000-8000-00000000c0c1', slug: 'count-test-ab12c', config: CFG, updated_at: '2026-11-24T00:00:00Z' }]) }) : r.abort());
    await page.addInitScript(([i, p]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('ep:itin:cnt1', JSON.stringify(i)); localStorage.setItem('ep:plan:cnt1', JSON.stringify(p)); sessionStorage.setItem('seeded', '1'); } }, [ITIN, plan]);
    await page.goto(BASE + '?e=count-test-ab12c');
    await page.waitForSelector('[data-tab-go="mytrip"][role="tab"]'); await page.click('[data-tab-go="mytrip"][role="tab"]');
    await page.waitForSelector('#sec-itinerary'); await page.waitForTimeout(500);
    return { ctx, page, err }; };
    const spots = (page) => page.$$eval('#sec-spots .sp-g', gs => gs.map(g => ({ k: g.dataset.spotG, n: +g.querySelector('.sp-n').textContent, names: [...g.querySelectorAll('li b')].map(b => b.textContent) })));
    let { ctx, page, err } = await load(PLAN);
    const groups = () => page.$$eval('#sec-itinerary .mt-g', gs => Object.fromEntries(gs.map(g => [g.dataset.mtG, { n: g.querySelector('.mt-gh small').textContent, rows: g.querySelectorAll('.mt-row').length, names: [...g.querySelectorAll('.mt-row b')].map(b => b.firstChild.textContent.trim()) }])));
    const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(250); };
    let G = await groups();
    ok(G.stay && G.stay.rows === 2 && G.move && G.move.rows === 1 && G.move.n === '1', `all cities: 2 stays + 1 flight, not the organizer's 3 check-in + 2 flight lines on top ${JSON.stringify(G)}`);
    ok(/2 of 3 stops/.test(G.stay.n), `Stays: 2 of 3 stops have the guest's hotel (${G.stay.n})`);
    ok(!Object.values(G).some(g => g.names.some(nm => /Gracery|Tsujita|Soba/.test(nm))), 'saved places are not bookings');
    const savedN = async () => (await page.textContent('[data-mt-saved-n]')).trim();
    ok(await savedN() === '2 places', `Saved places row: the 2 without a day (${await savedN()})`);
    await page.click('[data-mt-open="spots"]'); await page.waitForSelector('#sec-spots');
    let S = await spots(page); let H = S.find(g => g.k === 'hotels');
    ok(H && H.n === 1 && H.names.join() === 'Hotel Gracery Shinjuku', `Saved places → Hotels: only the ☆ hotel (1), not the stays ${JSON.stringify(S)}`);
    ok(!S.some(g => g.names.some(nm => /Metropolitan|Hyatt|Tsujita|Kaiten/.test(nm))), 'Saved places: no booked or organizer hotel, nothing with a day');
    ok(S.every(g => g.n === g.names.length), `Saved places: each group's count = its rows ${JSON.stringify(S.map(g => g.k + ':' + g.n))}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    const cities = await page.$$eval('[data-mt-city]', bs => bs.map(b => b.dataset.mtCity).filter(v => v !== '-1'));
    ok(cities.length === 3, `three city tabs (${cities})`);
    const per = [];
    for (const c of cities) { await tap(`[data-mt-city="${c}"]`); G = await groups(); per.push(Object.values(G).reduce((a, g) => a + g.rows, 0));
      ok(Object.values(G).every(g => String(g.rows) === g.n || /of \d+ stops/.test(g.n)), `city ${c}: each group's number = its rows ${JSON.stringify(G)}`); }
    ok(per.join() === '2,1,0', `bookings per city tab: Tokyo 2 (hotel + the flight that lands there), Kanazawa 1, Kyoto 0 (${per})`);
    await tap('[data-mt-city="-1"]');
    ok(!err.length, `no page errors ${err.join(' | ')}`);
    await ctx.close();
    // ☆ on a hotel that is already booked: not listed again in Saved places
    ({ ctx, page, err } = await load(PLAN.concat([STAR_BOOKED])));
    S = await spots(page); H = S.find(g => g.k === 'hotels');
    ok(H && H.n === 1 && H.names.join() === 'Hotel Gracery Shinjuku', `☆ on a booked hotel: Saved places → Hotels still only Gracery ${JSON.stringify(H)}`);
    await ctx.close();
    // only stays, nothing ☆: no list at all, just the hint
    ({ ctx, page, err } = await load([]));
    ok((await spots(page)).length === 0 && /Tap ☆ on a place in Nearby/.test(await page.textContent('#sec-spots')) && /Tap ☆/.test(await page.textContent('[data-mt-saved-n]')), 'only stays, nothing ☆: Saved places has no hotel group, just the hint');
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})();
