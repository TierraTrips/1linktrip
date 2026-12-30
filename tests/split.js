// Split loading (speed, Dylan 12/30): app.js and i18n.js are the sources; tools/split.mjs makes js/core.js (the home, setup's
// first step, sign-in and My pages), js/<chunk>.js for the other screens and i18n/<lang>.js. Covers:
//  - js/ and i18n/ are what app.js + i18n.js generate (run node tools/split.mjs after editing them);
//  - app.js's top-level names don't shadow the browser's own globals (they are globals now);
//  - the home and setup's first step load js/core.js only: no chunk, data file, Leaflet, lz-string or language table;
//  - each screen loads its chunks before it draws (no synchronous first-use load: window.__EP.sync stays empty):
//    a page and its tabs, an example in Spanish, the editor, My pages, the examples, the organizer demo;
//  - a Spanish browser gets the Spanish table before the home draws; English loads no table;
//  - offline after one online visit (the service worker keeps every chunk): the home, a page seen before and the editor.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/split.js
const { chromium } = require(process.env.PW || 'playwright');
const { execFileSync } = require('child_process'); const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const ROOT = path.join(__dirname, '..');
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const BLOCK = /open-meteo|overpass|nominatim|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|photon|maps\.mail\.ru|supabase\.co|functions\/v1/;

(async () => {
  // ---- generated output is fresh ----
  let fresh = true; try { execFileSync(process.execPath, [path.join(ROOT, 'tools', 'split.mjs'), '--check'], { stdio: 'pipe' }); } catch (e) { fresh = false; console.log(String(e.stderr || e)); }
  ok(fresh, 'js/ and i18n/ are up to date with app.js and i18n.js (node tools/split.mjs)');

  const browser = await chromium.launch();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: opts.sw ? 'allow' : 'block', locale: opts.locale || 'en-US' });
    await ctx.route(BLOCK, r => r.abort());
    const page = await ctx.newPage(); page._err = []; page._js = [];
    page.on('pageerror', e => page._err.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && /^split:/.test(m.text())) page._err.push(m.text()); });
    page.on('request', r => { const u = r.url(); if (/\.js(\?|$)/.test(u)) page._js.push(u.replace(BASE, '')); });
    return { ctx, page };
  };
  const sync = (page) => page.evaluate(() => window.__EP.sync.slice());
  const settle = (page, ms = 1500) => page.waitForTimeout(ms);

  // ---- no app.js name shadows a browser global ----
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + 'manifest.webmanifest');
    const wins = await page.evaluate(() => { const s = new Set(); let o = window; while (o) { Object.getOwnPropertyNames(o).forEach(n => s.add(n)); o = Object.getPrototypeOf(o); } return [...s]; });
    const { parseApp } = await import(path.join(ROOT, 'tools', 'split.mjs'));
    const names = parseApp(require('fs').readFileSync(path.join(ROOT, 'app.js'), 'utf8')).flatMap(s => s.names);
    const hit = names.filter(n => wins.includes(n));
    ok(!hit.length, `app.js top-level names are not browser globals ${hit.join(' ')}`);
    await ctx.close();
  }

  // ---- the home and setup's first step: js/core.js only ----
  for (const [url, label, w] of [['', 'home', 390], ['', 'home @1400', 1400], ['#setup', 'setup step 1', 390], ['#mine', 'My pages (sign in)', 390]]) {
    const { ctx, page } = await mk();
    // setup loads the editor's code in the background once its first step is drawn (its next steps need it): hold that back here
    if (url === '#setup') await ctx.route(/\/js\/(?!core\.js)|airports\.js|airlines\.js|examples\.js|lz-string/, r => r.abort());
    if (w !== 390) await page.setViewportSize({ width: w, height: 900 });
    await page.goto(BASE + url); await settle(page);
    const extra = page._js.filter(u => !/^(js\/core\.js|supabase-config\.js|google-config\.js)$/.test(u) && !/supabase-js/.test(u));
    ok(url === '#setup' ? await page.$('.setup') && !page._err.length : !extra.length, `${label}: only js/core.js and the configs load ${extra.join(' ')}`);
    ok(!(await sync(page)).length, `${label}: nothing loaded on first use`);
    ok(!page._err.length, `${label}: no page errors ${page._err.join(' | ')}`);
    await ctx.close();
  }

  // ---- screens load their code before drawing ----
  const flows = [
    ['#ex=tulum-wedding', '.ev-hero', async (p) => { for (const k of ['travel', 'nearby', 'mytrip', 'event']) { await p.click(`[data-tab-go="${k}"]`); await p.waitForTimeout(400); } }],
    ['?demo=japan&lang=es', '.ev-hero', null],
    ['#edit-ex=japan-trip', '#preview .ev-hero, .builder', null],
    ['#examples', '.ex-grid', null],
    ['?demo=wedding&view=organizer', '.gl, .mine', null],
  ];
  for (const [url, sel, act] of flows) {
    const { ctx, page } = await mk();
    await page.goto(BASE + url); await page.waitForSelector(sel, { timeout: 20000 }).catch(() => {});
    ok(!!(await page.$(sel)), `${url}: drawn (${sel})`);
    if (act) await act(page).catch(e => page._err.push(String(e)));
    await settle(page, 800);
    const s = await sync(page);
    ok(!s.length, `${url}: its chunks, data and language loaded before drawing ${s.join(' ')}`);
    ok(!page._err.length, `${url}: no page errors ${page._err.join(' | ')}`);
    await ctx.close();
  }

  // ---- languages: Spanish table before the home draws, none for English ----
  {
    const { ctx, page } = await mk({ locale: 'es-ES' });
    await page.goto(BASE); await settle(page);
    ok(page._js.some(u => /^i18n\/es\.js\?v=/.test(u)), 'es browser: i18n/es.js loaded');
    ok(!(await sync(page)).length && /Iniciar sesión|Entrar/.test(await page.textContent('#app')), `es browser: home in Spanish, table loaded before drawing ${await sync(page)}`);
    await ctx.close();
    const en = await mk();
    await en.page.goto(BASE); await settle(en.page);
    ok(!en.page._js.some(u => /^i18n\//.test(u)), 'en browser: no language table');
    await en.ctx.close();
  }

  // ---- offline after one online visit ----
  {
    const { ctx, page } = await mk({ sw: true });
    await page.goto(BASE + '#ex=tulum-wedding'); await page.waitForSelector('.ev-hero');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.goto(BASE); await page.waitForSelector('.land');
    // the page sends the files of screens not opened yet to the service worker once it settles
    const allKept = () => page.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find(k => k !== 'ep-data')); const us = (await c.keys()).map(r => r.url); return window.__EP.warmList().every(u => us.includes(u)); });
    let kept = false; for (let i = 0; i < 60 && !kept; i++) { kept = await allKept(); if (!kept) await page.waitForTimeout(500); }
    ok(kept, 'service worker keeps every chunk and data file after the first visit');
    await ctx.setOffline(true);
    for (const [url, sel] of [['', '.land'], ['#ex=tulum-wedding', '.ev-hero'], ['#edit-ex=tulum-wedding', '#preview .ev-hero, .builder']]) {
      await page.goto(BASE + url).catch(() => {}); if (url) await page.reload().catch(() => {});
      ok(await page.waitForSelector(sel, { timeout: 15000 }).then(() => true).catch(() => false), `offline: ${url || 'home'} opens`);
    }
    ok(!page._err.filter(e => !/Failed to fetch|NetworkError|net::/.test(e)).length, `offline: no page errors ${page._err.join(' | ')}`);
    await ctx.close();
  }

  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
