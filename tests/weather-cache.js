// Weather lookups are cached and gentle on Open-Meteo (Dylan 12/29: weather sometimes failed with HTTP 429).
//  1. A second render (reload) of the same place + dates doesn't refetch (localStorage, 2 h forecast TTL); identical
//     lookups at the same time share one request; a venue a few metres away (same 2-decimal place) shares the entry.
//  2. 429 with an expired cached copy: the page shows the stale weather, one request, no retry.
//  3. 429 with nothing cached: one retry after a short backoff, then the usual "Weather is unavailable right now", no
//     page errors.
//  4. Archive data (a past event) is kept 30 days: a 10-day-old copy is used without asking.
// Open-Meteo is a stand-in (page.route); nothing goes to the network.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/weather-cache.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };

const ymd = (d) => d.toISOString().slice(0, 10);
const inDays = (n) => ymd(new Date(Date.now() + n * 864e5));
const VENUE = { name: 'Hotel Esencia', address: 'Xpu-Ha, Quintana Roo', lat: 20.47012, lon: -87.26034, city: 'Xpu-Ha', country: 'Mexico', cc: 'mx' };
const EV = (over = {}) => ({ v: 2, type: 'Party', title: 'Beach party', start: inDays(3), end: inDays(4), venue: VENUE, tz: 'America/Cancun',
  tools: { weather: true, travel: false, stay: false, nearby: false, tours: false, mytrip: false, packing: false, shopping: false }, schedule: [], ...over });

// every day 68°F / 50°F; mode: 'ok' | '429'
function meteo(route, temp = 68) {
  const u = new URL(route.request().url()); const s = u.searchParams.get('start_date'), e = u.searchParams.get('end_date');
  const time = []; if (s && e) for (let d = new Date(s + 'T12:00:00Z'); d <= new Date(e + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) time.push(d.toISOString().slice(0, 10));
  const n = time.length || 1; const fill = (v) => Array(n).fill(v);
  return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ timezone: 'America/Cancun', daily: { time: time.length ? time : ['2026-01-01'], temperature_2m_max: fill(temp), temperature_2m_min: fill(50), weather_code: fill(1), precipitation_probability_max: fill(10), precipitation_sum: fill(0) } }) });
}
async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', serviceWorkers: 'block' });
  const st = { mode: 'ok', calls: [], temp: 68 };
  await ctx.route(/open-meteo/, r => { st.calls.push(r.request().url()); return st.mode === '429' ? r.fulfill({ status: 429, contentType: 'application/json', body: '{"error":true,"reason":"Too many requests"}' }) : meteo(r, st.temp); });
  await ctx.route(/overpass|nominatim|googleapis|gstatic|tile\.openstreetmap|timeapi|photon|maps\.mail\.ru|functions\/v1|supabase/, r => r.abort());
  const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e)));
  page._con = []; page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) page._con.push(m.text()); });
  await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.__ep.packEvent);
  return { ctx, page, st };
}
const show = async (page, cfg) => {
  const packed = await page.evaluate((c) => window.__ep.packEvent(window.__ep.normalize(c)), cfg);
  await page.goto(BASE + '#e=' + packed); await page.reload(); await page.waitForSelector('.ev');
};
const wxText = (page) => page.waitForFunction(() => { const s = document.querySelector('#sec-weather'); return s && (s.querySelector('.wx-t') || /unavailable|Offline/.test(s.textContent)) ? s.textContent.replace(/\s+/g, ' ') : null; }, null, { timeout: 20000 }).then(h => h.jsonValue());
const temps = (page) => page.$$eval('#sec-weather .wx-t', ts => ts.map(t => t.textContent.trim()));
const wxKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ep:wx:')));

(async () => {
  const browser = await chromium.launch();
  try {
    // ---------- 1. second render doesn't refetch; dedupe; rounding ----------
    {
      const { ctx, page, st } = await open(browser);
      await show(page, EV()); await wxText(page);
      const n1 = st.calls.length; const t1 = await temps(page);
      ok(n1 === 1 && t1.length && t1.every(x => x === '68°50°F'), `first render: one forecast request, shown (${n1} · ${t1[0]})`);
      ok(/latitude=20\.47&/.test(st.calls[0]) && /longitude=-87\.26&/.test(st.calls[0]), `asked for the rounded place (2 decimals): ${st.calls[0].split('?')[1].slice(0, 120)}`);
      const keys = await wxKeys(page); ok(keys.length === 1, `one localStorage entry ${JSON.stringify(keys)}`);
      await page.reload(); await page.waitForSelector('.ev'); await wxText(page);
      ok(st.calls.length === n1 && (await temps(page)).every(x => x === '68°50°F'), `reload: no refetch, same weather (${st.calls.length} requests)`);
      await show(page, EV({ title: 'Beach party 2', venue: { ...VENUE, lat: 20.4699, lon: -87.2598 } })); await wxText(page);
      ok(st.calls.length === n1, `a venue a few metres away (same rounded place, dates): no refetch (${st.calls.length})`);
      const r = await page.evaluate(async ([s, e]) => { const c = { venue: { lat: 20.47, lon: -87.26 }, tz: 'America/Cancun', start: s, end: e }; const [a, b] = await Promise.all([window.__ep.weatherFor(c), window.__ep.weatherFor(c)]); return [a.days.length, b.days.length]; }, [inDays(6), inDays(7)]);
      ok(st.calls.length === n1 + 1 && r[0] === 2 && r[1] === 2, `two identical lookups at once: one request (${st.calls.length - n1})`);
      const r2 = await page.evaluate(async ([s, e]) => (await window.__ep.weatherFor({ venue: { lat: 20.47, lon: -87.26 }, tz: 'America/Cancun', start: s, end: e })).days.length, [inDays(9), inDays(9)]);
      ok(st.calls.length === n1 + 2 && r2 === 1, 'other dates: a new request');
      ok(!page._err.length, 'no page errors ' + page._err.join(' | '));
      await ctx.close();
    }
    // ---------- 2. 429 with an expired copy: stale weather ----------
    {
      const { ctx, page, st } = await open(browser);
      st.temp = 71; await show(page, EV()); await wxText(page); const n1 = st.calls.length;
      await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ep:wx:')).forEach(k => { const v = JSON.parse(localStorage.getItem(k)); v.t = Date.now() - 5 * 3600e3; localStorage.setItem(k, JSON.stringify(v)); })); // 5 h old: past the forecast TTL
      st.mode = '429'; await page.reload(); await page.waitForSelector('.ev'); const txt = await wxText(page);
      const t2 = await temps(page);
      ok(t2.length && t2.every(x => x === '71°50°F') && !/unavailable/.test(txt), `429 + expired copy: the stale weather shows (${t2[0]})`);
      ok(st.calls.length === n1 + 1, `asked once, no retry when a copy exists (${st.calls.length - n1})`);
      ok(!page._err.length && !page._con.length, 'no page errors / console errors ' + page._err.concat(page._con).join(' | '));
      await ctx.close();
    }
    // ---------- 3. 429 with nothing cached: one retry, then the graceful fallback ----------
    {
      const { ctx, page, st } = await open(browser); st.mode = '429';
      const t0 = Date.now(); await show(page, EV()); const txt = await wxText(page);
      ok(/Weather is unavailable right now/.test(txt) && !(await page.$('#sec-weather .wx-t')), `429, no copy: "${txt.trim().slice(0, 80)}"`);
      ok(st.calls.length === 2, `one retry after a short backoff (${st.calls.length} requests, ${Date.now() - t0} ms)`);
      ok(!(await wxKeys(page)).length, 'nothing cached from a 429');
      // a later lookup during the cool-down doesn't hit the provider again
      const n = st.calls.length; const e = await page.evaluate(async (s) => { try { await window.__ep.weatherFor({ venue: { lat: 10, lon: 10 }, tz: 'UTC', start: s, end: s }); return ''; } catch (x) { return x.message; } }, inDays(2));
      ok(/429/.test(e) && st.calls.length === n, `after repeated 429s new lookups wait out the cool-down (${e}, ${st.calls.length - n} requests)`);
      ok(!page._err.length && !page._con.length, 'no page errors / console errors ' + page._err.concat(page._con).join(' | '));
      await ctx.close();
    }
    // ---------- 4. archive data kept 30 days ----------
    {
      const { ctx, page, st } = await open(browser);
      const past = EV({ start: inDays(-200), end: inDays(-199) });
      await show(page, past); await wxText(page); const n1 = st.calls.length;
      ok(n1 === 1 && /archive-api/.test(st.calls[0]), `past event: one archive request (${n1})`);
      await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ep:wx:')).forEach(k => { const v = JSON.parse(localStorage.getItem(k)); v.t = Date.now() - 10 * 864e5; localStorage.setItem(k, JSON.stringify(v)); }));
      await page.reload(); await page.waitForSelector('.ev'); await wxText(page);
      ok(st.calls.length === n1, `a 10-day-old archive copy is used, no request (${st.calls.length - n1})`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} failed` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})();
