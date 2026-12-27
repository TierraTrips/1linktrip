// The way out of a page (12/24, "hard to navigate out of a trip"): every page has a one-tap exit at the top left, and it
// works with no in-app history (a shared link, the installed iPhone app, which has no browser back button).
//   owner's page (builder)  → ‹ My pages (no account: this device's list on the home page, #my-pages; signed in: #mine)
//   guest page, has pages   → ‹ My pages        guest page, no pages → ‹ logo, home        example → ‹ Examples
// plus the sub-views inside a page: detail sheets (Close, browser back), Settings (Done), the place card (Close).
// 390px, standalone display mode emulated.
//
//   python3 -m http.server 8781 --bind 127.0.0.1 &  BASE=http://127.0.0.1:8781/ node tests/back-nav.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8781/';
const SHOTS = process.env.SHOTS || '';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const STANDALONE = () => { // the installed app: display-mode standalone, navigator.standalone (iOS)
  const mm = window.matchMedia.bind(window);
  window.matchMedia = (q) => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q);
  try { Object.defineProperty(navigator, 'standalone', { get: () => true }); } catch { /* fine */ }
};
(async () => {
  const browser = await chromium.launch();
  const newCtx = async (w = 390) => { const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await ctx.addInitScript(STANDALONE); return ctx; };
  const prep = async (ctx) => { const p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(String(e)));
    await p.route(/open-meteo|overpass|nominatim|googleapis|tile\.openstreetmap|timeapi|photon|maps\.mail\.ru|functions\/v1|supabase\.co/, r => r.abort()); return p; };
  const vis = (p, sel) => p.$eval(sel, el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && +cs.opacity > .5 && cs.pointerEvents !== 'none'; }).catch(() => false);
  const box = (p, sel) => p.$eval(sel, el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }).catch(() => null);
  const overlap = (a, b) => a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;

  // ---- the owner, no account: the page → ‹ My pages → the list → the page → ‹ My pages ----
  const ctx = await newCtx(); const p = await prep(ctx);
  await p.goto(BASE + '#edit-ex=japan-trip'); await p.waitForSelector('.builder .pf-back');
  ok(await p.evaluate(() => matchMedia('(display-mode: standalone)').matches), 'standalone display mode emulated');
  ok(await vis(p, '.pf-back'), 'owner page: ‹ My pages is on screen');
  const bb = await box(p, '.pf-back'); ok(bb && bb.x < 40 && bb.y < 60, `owner page: it sits at the top left (${bb && Math.round(bb.x)},${bb && Math.round(bb.y)})`);
  ok(!overlap(bb, await box(p, '.b-top')), 'owner page: it doesn’t overlap Share / Settings / More');
  ok(/My pages/.test(await p.textContent('.pf-back')), 'owner page: labelled My pages');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/backnav-owner-390.png` });
  // tucks away scrolling down with the corner controls, back on scrolling up
  await p.waitForFunction(() => document.documentElement.scrollHeight > 1700); await p.waitForTimeout(300); // a trip page is its route now (12/26): shorter
  await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(120); await p.evaluate(() => window.scrollTo(0, 800)); await p.waitForTimeout(400);
  ok(!(await vis(p, '.pf-back')), 'owner page: scrolled down, it tucks away with the corner controls');
  await p.evaluate(() => window.scrollTo(0, 500)); await p.waitForTimeout(400);
  ok(await vis(p, '.pf-back'), 'owner page: scrolling up brings it back');
  // Settings (full screen on phones): Done is the way back; the exit stays reachable
  await p.click('.b-top [data-act="settings"]'); await p.waitForTimeout(300);
  ok(await p.getAttribute('.builder', 'data-set') === '1', 'Settings opens');
  ok(await vis(p, '.pf-back'), 'Settings open: ‹ My pages still on screen');
  ok(!overlap(await box(p, '.pf-back'), await box(p, '.b-set-h button[data-act="settings"]')), 'Settings open: it doesn’t cover Done');
  await p.click('.b-set-h [data-act="settings"]'); await p.waitForTimeout(300);
  ok(await p.getAttribute('.builder', 'data-set') === '0', 'Settings: Done closes it');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.click('.pf-back'); await p.waitForSelector('#my-pages'); await p.waitForTimeout(400);
  ok(/#my-pages$/.test(p.url()), 'tap → the home page’s My pages (no account)');
  ok(await vis(p, '#my-pages h2'), 'My pages list is scrolled into view');
  ok(await p.$$eval('#my-pages .mp-list li', xs => xs.length) >= 1, 'the page is in the list');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/backnav-mypages-390.png` });
  await p.click('#my-pages .mp-list li a[href^="#page="]'); await p.waitForSelector('.builder .pf-back');
  ok(/#page=/.test(p.url()), 'Open → back into the page');
  await p.click('.pf-back'); await p.waitForSelector('#my-pages');
  ok(/#my-pages$/.test(p.url()), 'and ‹ My pages again');
  ok(p.errors.length === 0, 'owner: no page errors ' + p.errors.join(' '));

  // ---- a guest page (long #e= link) opened cold, someone with pages on this device: ‹ My pages ----
  const packed = await p.evaluate(() => window.LZString.compressToEncodedURIComponent(JSON.stringify(window.EXAMPLES['tulum-wedding'])));
  const p2 = await prep(ctx); await p2.goto(BASE + '#e=' + packed); await p2.waitForSelector('.vbar .vbar-back');
  ok(/My pages/.test(await p2.textContent('.vbar .vbar-back')), 'guest page, pages on this device: ‹ My pages');
  ok(await vis(p2, '.vbar .vbar-back'), 'guest page: it is on screen');
  await p2.click('.vbar .vbar-back'); await p2.waitForSelector('#my-pages');
  ok(new URL(p2.url()).origin === new URL(BASE).origin && /#my-pages$/.test(p2.url()), 'tap → My pages, still on the site');
  // signed in: the account's list
  await p2.evaluate(() => localStorage.setItem('ep:signedIn', 'true'));
  await p2.goto(BASE + '#e=' + packed); await p2.waitForSelector('.vbar .vbar-back');
  ok(/#mine$/.test(await p2.getAttribute('.vbar .vbar-back', 'href')), 'signed in: ‹ My pages goes to #mine');
  ok(!(await p2.$('.vbar .vbar-mine')), 'signed in: no second My pages button on the right');
  await p2.evaluate(() => localStorage.removeItem('ep:signedIn'));
  await ctx.close();

  // ---- a guest with nothing on this device, cold on a shared link (standalone, no history): ‹ logo → home ----
  for (const w of [390, 320]) {
    const c3 = await newCtx(w); const g = await prep(c3);
    await g.goto(BASE + '#e=' + packed); await g.waitForSelector('.vbar .vbar-home');
    ok(await g.evaluate(() => history.length <= 2 && !document.referrer), `@${w} guest: opened cold (no in-app history, no referrer)`);
    ok(await vis(g, '.vbar .vbar-home .bk-ic'), `@${w} guest: the back chevron + logo is on screen`);
    ok(await g.getAttribute('.vbar .vbar-home', 'aria-label') === 'Home', `@${w} guest: labelled Home for screen readers`);
    const kids = await g.$$eval('.vbar > *', xs => xs.filter(x => x.offsetParent && getComputedStyle(x).display !== 'none').map(x => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }));
    let clash = false; for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) if (overlap(kids[i], kids[j])) clash = true;
    ok(!clash && kids.every(k => k.x >= 0 && k.r <= w), `@${w} guest: the top bar’s pieces fit without overlapping`);
    if (SHOTS && w === 390) await g.screenshot({ path: `${SHOTS}/backnav-guest-390.png` });
    await g.click('.vbar .vbar-home'); await g.waitForSelector('main.hm');
    ok(new URL(g.url()).origin === new URL(BASE).origin, `@${w} guest: tap → the 1LinkTrip home page, not off the site`);
    ok(g.errors.length === 0, `@${w} guest: no page errors ` + g.errors.join(' '));
    await c3.close();
  }

  // ---- an example: ‹ Examples ----
  const c4 = await newCtx(); const e = await prep(c4);
  await e.goto(BASE + '#ex=japan-trip'); await e.waitForSelector('.vbar .vbar-back');
  ok(/Examples/.test(await e.textContent('.vbar .vbar-back')), 'example: ‹ Examples');
  // sub-views: detail sheet → Close; again → browser back; a sheet's own child → ‹ Back
  const opener = await e.$('.ev [data-ds] >> visible=true');
  if (opener) {
    await opener.click(); await e.waitForSelector('dialog.ds-sheet[open]');
    ok(/[?&]d=/.test(e.url()), 'detail sheet: opens with its own address');
    ok(await vis(e, 'dialog.ds-sheet[open] [data-ds-close]'), 'detail sheet: Close is on screen');
    if (SHOTS) await e.screenshot({ path: `${SHOTS}/backnav-sheet-390.png` });
    await e.click('dialog.ds-sheet[open] [data-ds-close]'); await e.waitForTimeout(300);
    ok(!(await e.$('dialog.ds-sheet[open]')) && !/[?&]d=/.test(e.url()), 'detail sheet: Close shuts it and clears the address');
    await (await e.$('.ev [data-ds] >> visible=true')).click(); await e.waitForSelector('dialog.ds-sheet[open]');
    const child = await e.$('dialog.ds-sheet[open] [data-ds] >> visible=true');
    if (child) { await child.click(); await e.waitForTimeout(300); ok(await vis(e, 'dialog.ds-sheet[open] [data-ds-back]'), 'detail sheet → linked sheet: ‹ Back is on screen');
      await e.click('dialog.ds-sheet[open] [data-ds-back]'); await e.waitForTimeout(300); ok(!!(await e.$('dialog.ds-sheet[open]')), '‹ Back returns to the first sheet'); }
    await e.goBack(); await e.waitForTimeout(400);
    ok(!(await e.$('dialog.ds-sheet[open]')) && /#ex=japan-trip/.test(e.url()), 'detail sheet: browser/edge-swipe back closes it and stays on the page');
  } else ok(false, 'detail sheet: no opener found');
  await e.click('.vbar .vbar-back'); await e.waitForSelector('#samples');
  ok(/#examples$/.test(e.url()), 'example: tap → the examples');
  ok(e.errors.length === 0, 'example: no page errors ' + e.errors.join(' '));
  await c4.close();

  await browser.close();
  console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
