// Import progress sheet (Dylan 12/29: "we need some kind of load bar or something that lets you know when it's building
// out the website from a link. The words underneath are easy to miss"). ai-import is stubbed with a slow fake answer.
//  - a pasted link: the sheet opens on Fill in with the bar already moving (> 0), it creeps forward during the long AI
//    read and never goes backwards, the three steps tick off in order, the host name is shown, and the sheet is gone
//    once the builder opens
//  - a document from the clip: the document's steps and file name; gone once the builder opens
//  - an import error: the sheet closes and the existing inline error shows; signed out: no sheet, the sign-in prompt
//  - reduced motion: no creep (the bar only moves with the steps)
//  - nothing underneath moves (the box keeps its place), no page errors; 390 and 1400
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/import-progress.js
//   SHOTS=/tmp/shots node tests/import-progress.js   (mid-progress screenshots at 390 and 1400)
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const SHOTS = process.env.SHOTS || '';
const FIX = __dirname + '/fixtures/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const EVENT = { title: 'Acme Summit 2027', type: 'Conference', tagline: '', host: '', description: 'Our yearly summit.', start_date: '2027-05-04', start_time: '', end_date: '', end_time: '', venue_name: 'Moscone Center', venue_address: 'San Francisco', rsvp_url: '', rsvp_by: '', dress_code: '', schedule: [], hotel_blocks: [], faqs: [], links: [], details: {}, extras: [] };
const DOC = { ...EVENT, title: 'Ana & Leo', type: 'Party', venue_name: '', venue_address: '', start_date: '2027-09-18', stops: [], sections: [], bring: '', access: { dropoff: '', entrance: '', parking: '', restrooms: '', notes: '' } };

function fakeSupabase(user) {
  window.supabase = { createClient: () => ({ storage: { from: () => ({}) }, from: () => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, then: (f, r) => Promise.resolve({ data: [], error: null }).then(f, r) }; return q; },
    auth: { getSession: async () => ({ data: { session: user ? { user, access_token: 'a.b.c' } : null } }), getUser: async () => ({ data: { user } }), signInWithOtp: async () => ({ error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };
}
// every change of the sheet is logged in the page: bar value, ticked steps, the current step, its labels
function watchSheet() {
  window.__ip = []; const snap = () => { const el = document.querySelector('.ip'); if (!el) { window.__ip.push({ gone: true, t: Date.now() }); return; }
    const li = [...el.querySelectorAll('[data-ip-step]')];
    window.__ip.push({ t: Date.now(), v: +el.querySelector('.ip-bar').getAttribute('aria-valuenow'), done: li.filter(x => x.classList.contains('done')).length,
      on: li.findIndex(x => x.classList.contains('on')), labels: li.map(x => x.textContent.trim()), src: (el.querySelector('.ip-src') || {}).textContent || '', kind: el.dataset.importProgress }); };
  new MutationObserver(snap).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-valuenow', 'class'] });
}
(async () => {
  const browser = await chromium.launch();
  const USER = { id: 'u0000000-0000-4000-8000-0000000000c1', email: 'host@example.com' };
  const mk = async ({ w = 390, user = USER, delay = 3500, fail = false, reduce = false } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, deviceScaleFactor: 2, isMobile: w <= 600, hasTouch: w <= 600, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e)));
    await page.addInitScript(fakeSupabase, user);
    await page.route(/open-meteo|overpass|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|acme\.example/, r => r.abort());
    // the venue lookup (OpenStreetMap fallback) answers slowly and finds nothing, so "Finding the venue" is on screen a while
    await page.route(/nominatim|photon/, async r => { await new Promise(f => setTimeout(f, 700)); r.fulfill({ status: 200, contentType: 'application/json', body: /photon/.test(r.request().url()) ? '{"features":[]}' : '[]' }); });
    await page.route('**/functions/v1/ai-import', async (r) => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ready: true, modes: ['url', 'doc', 'file'] }) });
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, body: 'ok' });
      const body = JSON.parse(r.request().postData() || '{}');
      await new Promise(f => setTimeout(f, delay));
      if (fail) return r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'Couldn’t reach that site.' }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, kind: 'event', data: body.mode === 'doc' ? DOC : EVENT }) });
    }).catch(() => {});
    await page.route(/supabase\.co\/rest\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto(BASE); await page.waitForFunction(() => window.__ep);
    await page.evaluate((u) => { localStorage.clear(); if (u) localStorage.setItem('ep:signedIn', 'true'); }, !!user);
    await page.goto(BASE + '#'); await page.reload(); await page.waitForSelector('[data-hm-url-form]');
    await page.evaluate(watchSheet);
    return { ctx, page };
  };
  const box = (page) => page.$eval('.hm-paste', e => { const r = e.getBoundingClientRect(); return Math.round(r.top) + ',' + Math.round(r.left) + ',' + Math.round(r.width); });
  const bar = (page) => page.$eval('.ip .ip-bar', e => +e.getAttribute('aria-valuenow')).catch(() => -1);

  // ---- a pasted link, phone and desktop ----
  for (const w of [390, 1400]) {
    const { ctx, page } = await mk({ w, delay: 3500 });
    const b0 = await box(page);
    await page.fill('#hm-url', 'acme.example/summit'); await page.click('[data-hm-go]');
    await page.waitForSelector('.ip', { timeout: 3000 }); await page.waitForTimeout(400);
    const v1 = await bar(page);
    const card = await page.$eval('.ip-card', e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, op: getComputedStyle(e.parentElement).opacity }; });
    ok(v1 > 0 && v1 < 60, `@${w} link: the sheet opens on Fill in, bar already moving (${v1}%)`);
    ok(card.l >= 0 && card.r <= w && card.t >= 0 && card.b <= (w > 600 ? 900 : 844), `@${w} link: the card fits the screen (${Math.round(card.l)}–${Math.round(card.r)}, ${Math.round(card.t)}–${Math.round(card.b)})`);
    const txt = await page.$eval('.ip', e => e.innerText);
    ok(/Creating your page/.test(txt) && /acme\.example/.test(txt) && /Reading the site[\s\S]*Finding the venue[\s\S]*Placing it on the map/.test(txt), `@${w} link: title, host and the three steps (${txt.replace(/\s+/g, ' ').slice(0, 120)})`);
    ok(await page.$eval('.ip [data-ip-step="0"]', e => e.classList.contains('on') && e.getAttribute('aria-current') === 'step'), `@${w} link: Reading the site is the current step`);
    ok(await page.$eval('.ip [role="status"]', e => e.getAttribute('aria-live') === 'polite' && /Reading the site/.test(e.textContent)), `@${w} link: a polite status line says the step`);
    await page.waitForTimeout(1500); const v2 = await bar(page);
    ok(v2 > v1 && v2 < 60, `@${w} link: the bar creeps during the AI read, short of the next milestone (${v1} → ${v2})`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/progress-${w}.png` });
    ok(await box(page) === b0, `@${w} link: nothing underneath moved`);
    await page.waitForSelector('.builder', { timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('.ip'), null, { timeout: 3000 }).catch(() => {});
    ok(!(await page.$('.ip')), `@${w} link: the sheet is gone once the builder is open`);
    const log = await page.evaluate(() => window.__ip.filter(x => !x.gone));
    const vals = log.map(x => x.v); const back = vals.some((v, i) => i && v < vals[i - 1]);
    ok(!back, `@${w} link: the bar never goes backwards (${vals.length} updates, ${vals[0]} … ${vals[vals.length - 1]})`);
    const dones = [...new Set(log.map(x => x.done))];
    ok(JSON.stringify(dones) === '[0,1,2,3]', `@${w} link: the steps tick off in order (${dones})`);
    ok(log.some(x => x.on === 1 && x.v >= 60 && x.v < 75) && log.some(x => x.on === 2 && x.v >= 75 && x.v < 90) && log.some(x => x.done === 3 && x.v === 100), `@${w} link: milestones 60 / 75 / 100 with the steps`);
    ok(!page._err.length, `@${w} link: no page errors ${page._err.join(' | ')}`);
    await ctx.close();
  }

  // ---- a document from the clip ----
  {
    const { ctx, page } = await mk({ delay: 1800 });
    await page.setInputFiles('#hm-doc-file', FIX + 'brand-screenshot.png');
    await page.waitForSelector('.ip', { timeout: 3000 }); await page.waitForTimeout(300);
    const txt = await page.$eval('.ip', e => e.innerText);
    ok(/brand-screenshot\.png/.test(txt) && /Reading your document[\s\S]*Finding the places[\s\S]*Building your page/.test(txt) && await bar(page) > 0, `doc: the document's steps and file name (${txt.replace(/\s+/g, ' ').slice(0, 120)})`);
    await page.waitForSelector('.builder', { timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('.ip'), null, { timeout: 3000 }).catch(() => {});
    const log = await page.evaluate(() => window.__ip.filter(x => !x.gone));
    ok(!(await page.$('.ip')) && log.some(x => x.done === 3 && x.v === 100), 'doc: every step ticked, gone once the builder is open');
    ok(!page._err.length, 'doc: no page errors ' + page._err.join(' | '));
    await ctx.close();
  }

  // ---- an import error: the sheet closes, the existing inline error shows ----
  {
    const { ctx, page } = await mk({ delay: 1200, fail: true });
    await page.fill('#hm-url', 'acme.example'); await page.click('[data-hm-go]');
    await page.waitForSelector('.ip', { timeout: 3000 });
    await page.waitForFunction(() => !document.querySelector('.ip'), null, { timeout: 8000 }).catch(() => {});
    ok(!(await page.$('.ip')), 'error: the sheet closes');
    const m = await page.textContent('[data-hm-ai-msg]');
    ok(/Couldn’t reach that site\./.test(m) && !(await page.$('.builder')), `error: the inline error shows, still on the home (${m})`);
    ok(await page.$eval('[data-hm-go]', b => !b.disabled), 'error: Fill in works again');
    ok(!page._err.length, 'error: no page errors ' + page._err.join(' | '));
    await ctx.close();
  }

  // ---- signed out: no sheet, the sign-in prompt ----
  {
    const { ctx, page } = await mk({ user: null, delay: 200 });
    await page.fill('#hm-url', 'acme.example'); await page.click('[data-hm-go]');
    await page.waitForFunction(() => /Sign in first/.test((document.querySelector('[data-hm-ai-msg]') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    ok(/Sign in first/.test(await page.textContent('[data-hm-ai-msg]')), 'signed out: the sign-in prompt');
    ok(!(await page.evaluate(() => window.__ip.some(x => !x.gone))) && !(await page.$('.ip')), 'signed out: the sheet never opened');
    await ctx.close();
  }

  // ---- reduced motion: no creep ----
  {
    const { ctx, page } = await mk({ reduce: true, delay: 2500 });
    await page.fill('#hm-url', 'acme.example'); await page.click('[data-hm-go]');
    await page.waitForSelector('.ip', { timeout: 3000 }); await page.waitForTimeout(300); const a = await bar(page);
    await page.waitForTimeout(1200); const b = await bar(page);
    ok(a > 0 && a === b, `reduced motion: the bar holds between steps (${a} → ${b})`);
    await page.waitForSelector('.builder', { timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('.ip'), null, { timeout: 3000 }).catch(() => {});
    ok(!(await page.$('.ip')), 'reduced motion: gone once the builder is open');
    await ctx.close();
  }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
