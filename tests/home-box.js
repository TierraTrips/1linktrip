// The home's one box (Dylan 12/26: "combine the search bar into one link where you can add a website, document, pdf"):
// a pasted link goes to the website import (ai-import url + brand), a file from the clip, dropped or pasted on the box goes
// to the document import (ai-import doc). No "Use the site's colors" / "Just for travel" switches on the home: the page
// opens in the site's / document's colors and logo, with a chip on the page to turn that off (and the same switch in
// Settings → Match your brand). Off takes effect at once and stays off after a reload. ai-import is stubbed (no AI calls).
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/home-box.js
const { chromium } = require(process.env.PW || 'playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const SHOTS = process.env.SHOTS || '';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const FIX = __dirname + '/fixtures/';
const SITE = { url: 'https://acme.example/', themeColor: '', vars: [{ name: '--brand-primary', hex: '#5b2a86' }], colors: [{ hex: '#ffffff', n: 40, bg: 20, fg: 4 }, { hex: '#111111', n: 30, bg: 2, fg: 20 }, { hex: '#5b2a86', n: 18, bg: 6, fg: 2 }],
  background: '#ffffff', text: '#111111', fonts: ['Playfair Display', 'Inter'], logo: 'https://acme.example/logo.svg', icon: '', image: '' };
const EVENT = { title: 'Acme Summit 2027', type: 'Conference', tagline: '', host: '', description: 'Our yearly summit.', start_date: '2027-05-04', start_time: '', end_date: '', end_time: '', venue_name: '', venue_address: '', rsvp_url: '', rsvp_by: '', dress_code: '', schedule: [], hotel_blocks: [], faqs: [], links: [], details: {}, extras: [] };
const DOC = { ...EVENT, title: 'Ana & Leo', type: 'Party', description: 'Join us.', start_date: '2027-09-18', start_time: '16:00', stops: [], sections: [], bring: '', access: { dropoff: '', entrance: '', parking: '', restrooms: '', notes: '' } };

function fakeSupabase(user) {
  window.supabase = { createClient: () => ({ storage: { from: () => ({}) }, from: () => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, then: (f, r) => Promise.resolve({ data: [], error: null }).then(f, r) }; return q; },
    auth: { getSession: async () => ({ data: { session: user ? { user, access_token: 'a.b.c' } : null } }), getUser: async () => ({ data: { user } }), signInWithOtp: async () => ({ error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };
}
(async () => {
  const browser = await chromium.launch();
  const USER = { id: 'u0000000-0000-4000-8000-0000000000c1', email: 'host@example.com' };
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e))); page._ai = [];
    await page.addInitScript(fakeSupabase, USER);
    await page.route(/open-meteo|overpass|nominatim|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|photon/, r => r.abort());
    await page.route(/acme\.example/, r => r.fulfill({ contentType: 'image/png', body: fs.readFileSync(FIX + 'brand-logo.png') }));
    await page.route('**/functions/v1/ai-import', async (r) => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ready: true, modes: ['url', 'text', 'edit', 'translate', 'file', 'doc', 'brand'] }) });
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, body: 'ok' });
      const body = JSON.parse(r.request().postData() || '{}'); page._ai.push({ mode: body.mode || (body.url ? 'url' : ''), url: body.url, files: (body.files || []).map(f => f.media_type) });
      if (body.mode === 'brand') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, kind: 'brand', data: SITE }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, kind: 'event', data: body.mode === 'doc' ? DOC : EVENT }) });
    });
    await page.route(/supabase\.co\/rest\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto(BASE); await page.waitForFunction(() => window.__ep);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('ep:signedIn', 'true'); localStorage.setItem('ep:aiBrand', 'false'); }); // an old "off" from the removed home switch doesn't stop the new default
    await page.goto(BASE + '#'); await page.reload(); await page.waitForSelector('[data-hm-url-form]');
    return { ctx, page };
  };
  const draft = async (page) => { await page.waitForTimeout(450); return page.evaluate(() => JSON.parse(localStorage.getItem('ep:draft'))); };
  const vis = (page, sel) => page.$eval(sel, el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; }).catch(() => false);

  // ---- the home: one box, no switches ----
  {
    const { ctx, page } = await mk();
    ok((await page.$$('[data-hm-url-form]')).length === 1 && !!(await page.$('[data-hm-url-form] #hm-doc-file')), 'home: one box, with the file picker inside it');
    ok(!(await page.$('[data-hm-brand]')) && !(await page.$('[data-hm-tonly]')) && !(await page.$('[data-su-tonly]')), 'home: no colors-and-logo or Just for travel switches');
    ok(!/Use the site’s colors|Just for travel|Upload a document/.test(await page.textContent('.hm-start')), 'home: no switch or Upload a document text');
    ok(await page.getAttribute('#hm-url', 'placeholder') === 'Paste a link or add a file', 'home: "Paste a link or add a file"');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'home @390: no sideways scroll');
    const b = await page.$eval('.hm-start', e => e.getBoundingClientRect().height); ok(b < 110, `home @390: the box is compact (${Math.round(b)}px)`);
    // a short photo header (Dylan 12/27); since 12/29 the nine cards show round photo crops again (files keep the -m name): in a 3x3 grid, Next on the first screen; picking fills the card and swaps the photo
    const g = await page.evaluate(() => { const c = [...document.querySelectorAll('.hm-chip')].map(x => x.getBoundingClientRect()); const n = document.querySelector('[data-hm-next]').getBoundingClientRect();
      return { photo: (document.querySelector('.hm-ph') || {}).getAttribute?.('src') || '', hero: Math.round((document.querySelector('.hm-hero') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height), n: c.length, cols: new Set(c.map(r => Math.round(r.top))).size, icons: [...document.querySelectorAll('.hm-chip img')].every(i => /-m\.webp$/.test(i.getAttribute('src'))),
        next: Math.round(n.bottom), vh: innerHeight, theme: document.querySelector('meta[name=theme-color]').content }; });
    ok(/trip\.webp$/.test(g.photo) && g.hero > 0 && g.hero <= 360 && g.n === 9 && g.cols === 3 && g.icons, `home @390: photo header down to "or pick a type" (Dylan 12/29), nine icon cards in three rows (${JSON.stringify(g)})`);
    ok(g.next <= g.vh && g.theme === '#16323B', `home @390: Next on the first screen (${g.next}/${g.vh}), status bar dark over the photo (${g.theme})`);
    await page.click('[data-hm-type="Wedding"]'); ok(await page.$eval('[data-hm-type="Wedding"]', e => e.classList.contains('on') && e.getAttribute('aria-pressed') === 'true') && /wedding\.webp$/.test(await page.$eval('.hm-ph', i => i.getAttribute('src'))), 'home: Wedding picked → its card fills, the photo swaps');
    await page.click('[data-hm-type="Wedding"]'); ok(await page.$eval('[data-hm-next]', e => e.disabled), 'home: tap again → unpicked, Next off');
    // not a link → says so, nothing sent
    await page.fill('#hm-url', 'our wedding'); await page.click('[data-hm-go]'); await page.waitForTimeout(200);
    ok(/doesn’t look like a website link/.test(await page.textContent('[data-hm-ai-msg]')) && !page._ai.some(x => x.mode !== undefined && x.mode !== ''), 'text that isn’t a link → message, no import');
    await page.fill('#hm-url', ''); await page.click('[data-hm-go]'); await page.waitForTimeout(100);
    ok(/add a PDF or photo/.test(await page.textContent('[data-hm-ai-msg]')), 'empty box → says what it takes');

    // ---- a link → the website import, in the site's colors and logo ----
    page._ai = []; await page.fill('#hm-url', 'acme.example'); await page.click('[data-hm-go]');
    await page.waitForSelector('.builder', { timeout: 20000 });
    let c = await draft(page);
    ok(page._ai.some(x => x.mode === 'url' && x.url === 'https://acme.example/') && page._ai.some(x => x.mode === 'brand') && !page._ai.some(x => x.mode === 'doc'), `link → url import + brand (${JSON.stringify(page._ai.map(x => x.mode))})`);
    ok(c.title === 'Acme Summit 2027' && c.theme.accent === '#5b2a86' && c.logo === 'https://acme.example/logo.svg', `brand on by default ${JSON.stringify(c.theme)} ${c.logo}`);
    ok(!c.travelOnly, 'new page: full page (not just for travel)');
    await page.waitForSelector('.ab-chip'); ok(await vis(page, '.ab-chip'), 'brand chip on screen');
    ok(/Using acme\.example’s colors and logo/.test(await page.textContent('.ab-chip')), 'chip: Using acme.example’s colors and logo');
    const cb = await page.$eval('.ab-chip', e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; }); ok(cb.l >= 0 && cb.r <= 390, `chip fits @390 (${Math.round(cb.l)}–${Math.round(cb.r)})`);
    ok(!(await page.$('.ab-chip .ab-off')) === false, 'chip has Turn off');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/brand-chip-390.png` });
    // Turn off: at once, persisted
    const th0 = await page.evaluate(() => window.__ep.freshEvent('Conference').theme);
    await page.click('.ab-chip .ab-off'); c = await draft(page);
    ok(c.theme.accent !== '#5b2a86' && c.theme.accent === th0.accent && !c.logo, `Turn off → standard colors, no logo (${c.theme.accent})`);
    ok(await page.$eval('#preview .ev', (e) => !(e.getAttribute('style') || '').toLowerCase().includes('#5b2a86')).catch(() => false) && !(await page.$('#preview .ev-logo')), 'Turn off: the page itself changes at once');
    ok(!(await page.$('.ab-chip')), 'Turn off: chip gone');
    ok(/Back to the standard colors/.test(await page.textContent('#toast')), 'Turn off: toast with Undo');
    await page.reload(); await page.waitForSelector('.builder'); c = await draft(page);
    ok(c.theme.accent !== '#5b2a86' && !c.logo && !(await page.$('.ab-chip')), 'after reload: still off, no chip');
    // Settings → Match your brand: the same switch, off; on again
    await page.click('.b-top [data-act="settings"]'); await page.evaluate(() => { const d = document.querySelector('[data-acc="design"]'); if (d) d.open = true; });
    await page.waitForSelector('[data-ab-tg]', { state: 'attached' });
    ok(!(await page.$eval('[data-ab-tg]', i => i.checked)) && /Using acme\.example’s colors and logo/.test(await page.textContent('.ab-tg')), 'Settings: the switch, off');
    await page.$eval('[data-ab-tg]', i => { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); }); c = await draft(page);
    ok(c.theme.accent === '#5b2a86' && c.logo === 'https://acme.example/logo.svg', 'Settings switch on → brand back');
    await page.$eval('[data-ab-tg]', i => { i.checked = false; i.dispatchEvent(new Event('change', { bubbles: true })); }); c = await draft(page);
    ok(c.theme.accent !== '#5b2a86' && !c.logo, 'Settings switch off → brand off');
    ok(!page._err.length, 'no page errors ' + page._err.join(' | '));
    await ctx.close();
  }
  // ---- dismiss (×) keeps the brand and hides the chip for good ----
  {
    const { ctx, page } = await mk();
    await page.fill('#hm-url', 'https://acme.example/summit'); await page.press('#hm-url', 'Enter'); await page.waitForSelector('.ab-chip', { timeout: 20000 });
    await page.click('.ab-chip .ab-x'); let c = await draft(page);
    ok(!(await page.$('.ab-chip')) && c.theme.accent === '#5b2a86', 'dismiss: chip gone, brand kept');
    await page.reload(); await page.waitForSelector('.builder'); await page.waitForTimeout(300); ok(!(await page.$('.ab-chip')), 'dismiss: stays gone after reload');
    await ctx.close();
  }
  // ---- a file from the clip → the document import, in the document's colors ----
  {
    const { ctx, page } = await mk();
    await page.setInputFiles('#hm-doc-file', FIX + 'brand-screenshot.png');
    await page.waitForSelector('.builder', { timeout: 20000 }); const c = await draft(page);
    ok(page._ai.length === 1 && page._ai[0].mode === 'doc' && page._ai[0].files[0] && /^image\//.test(page._ai[0].files[0]), `file → doc import only (${JSON.stringify(page._ai)})`);
    ok(c.title === 'Ana & Leo', 'doc filled the page: ' + c.title);
    const fresh = await page.evaluate(() => window.__ep.freshEvent('Party').theme.accent);
    ok(c.theme.accent !== fresh, `the document's colors applied (${c.theme.accent} vs standard ${fresh})`);
    await page.waitForSelector('.ab-chip'); ok(/Using brand-screenshot’s colors/.test(await page.textContent('.ab-chip')), 'chip: Using brand-screenshot’s colors');
    await page.click('.ab-chip .ab-off'); ok((await draft(page)).theme.accent === fresh, 'doc: Turn off → standard colors');
    ok(!page._err.length, 'no page errors ' + page._err.join(' | '));
    await ctx.close();
  }
  // ---- a file dropped on the box → the document import ----
  {
    const { ctx, page } = await mk();
    await page.evaluate(() => { const f = new File([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, ...new Array(3000).fill(32)])], 'invite.pdf', { type: 'application/pdf' });
      const dt = new DataTransfer(); dt.items.add(f); const box = document.querySelector('[data-hm-drop]');
      box.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); box.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); });
    await page.waitForSelector('.builder', { timeout: 20000 });
    ok(page._ai.length === 1 && page._ai[0].mode === 'doc' && page._ai[0].files[0] === 'application/pdf', `drop a PDF → doc import (${JSON.stringify(page._ai)})`);
    ok(!page._err.length, 'no page errors ' + page._err.join(' | '));
    await ctx.close();
  }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
