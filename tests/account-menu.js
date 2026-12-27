// Sign in / Sign out where people look for it (12/24, "I can't sign in or out easily"):
//   home header      signed out: Sign in → the sign-in screen;  signed in: My pages + an account button (who, Sign out)
//   owner's More (⋯) signed out: Sign in → the sign-in screen;  signed in: "Signed in as <email>" + Sign out
//   My pages         signed in: the email and a Sign out button
// Sign out (from any of them) ends the session, clears the flag and lands on the home page, signed out, no reload.
// New page always starts clean (12/24, "It's opening up as Maya and Theo wedding when I try to create new event"):
// a left-over draft, an old untimed or expired pending import / publish never reopens or re-imports a past page; a
// fresh pending import resumes only right after the sign-in it asked for; the old page stays in My pages.
// The Supabase client is a stand-in (session kept in localStorage 'fake-session'); nothing goes to the network. 390px.
//
//   python3 -m http.server 8782 --bind 127.0.0.1 &  BASE=http://127.0.0.1:8782/ node tests/account-menu.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8782/';
const SHOTS = process.env.SHOTS || '';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const EMAIL = 'host@example.com';
function fakeSupabase(email) {
  window.__signOuts = 0;
  const user = { id: 'u0000000-0000-4000-8000-000000000001', email };
  const res = { data: [], error: null };
  const chain = () => { let single = false; const q = new Proxy({}, { get: (_, k) => k === 'then' ? (ok, ko) => Promise.resolve(single ? { data: null, error: null } : res).then(ok, ko) : (...a) => { if (/single/i.test(String(k))) single = true; return q; } }); return q; };
  const client = {
    from: () => chain(), rpc: () => Promise.resolve(res), channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
    storage: { from: () => ({ upload: async () => res, getPublicUrl: () => ({ data: { publicUrl: '' } }), remove: async () => res }) },
    functions: { invoke: async () => ({ data: null, error: { message: 'offline' } }) },
    auth: {
      getSession: async () => ({ data: { session: localStorage.getItem('fake-session') ? { user, access_token: 'a.b.c' } : null } }),
      getUser: async () => ({ data: { user: localStorage.getItem('fake-session') ? user : null } }),
      signOut: async () => { window.__signOuts++; localStorage.removeItem('fake-session'); return { error: null }; },
      signInWithOtp: async () => ({ error: null }), signInWithOAuth: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
  window.supabase = { createClient: () => client };
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(fakeSupabase, EMAIL);
  await ctx.route(/open-meteo|overpass|nominatim|googleapis|tile\.openstreetmap|timeapi|photon|maps\.mail\.ru|functions\/v1|supabase\.co/, r => r.abort());
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(String(e)));
  const vis = (sel) => p.$eval(sel, el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden'; }).catch(() => false);
  const signIn = () => p.evaluate(() => { localStorage.setItem('fake-session', '1'); localStorage.setItem('ep:signedIn', 'true'); });
  const signedOutState = () => p.evaluate(() => ({ flag: localStorage.getItem('ep:signedIn'), sess: localStorage.getItem('fake-session') }));
  const openMore = async () => { await p.click('.b-top [data-pf-menu]'); await p.waitForSelector('#pf-menu:not([hidden]) .pf-acct :is(.acct-in, .acct-row)'); await p.waitForTimeout(200); };
  let loads = 0; p.on('load', () => loads++);

  // ---- signed out ----
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.goto(BASE + '#'); await p.waitForSelector('.hm-nav [data-hm-acct]');
  ok(/Sign in/.test(await p.textContent('[data-hm-acct]')), 'home, signed out: Sign in in the header');
  ok(await p.getAttribute('[data-hm-acct] a.hm-pill', 'href') === '#mine', 'home, signed out: Sign in goes to the sign-in screen');
  ok(!(await p.$('[data-hm-acct-b]')), 'home, signed out: no account button');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-home-signedout-390.png` });
  await p.goto(BASE + '#edit-ex=japan-trip'); await p.waitForSelector('.builder .b-top'); await openMore();
  ok(await vis('.pf-acct .acct-in'), 'More menu, signed out: Sign in is shown');
  ok(!(await p.$('.pf-acct [data-acct-out]')), 'More menu, signed out: no Sign out');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-more-signedout-390.png` });
  await p.click('.pf-acct .acct-in'); await p.waitForSelector('#si-email');
  ok(/#mine$/.test(p.url()), 'More menu Sign in → the sign-in screen (#mine, email field)');

  // ---- signed in ----
  await signIn(); await p.goto(BASE + '#'); await p.reload(); await p.waitForSelector('[data-hm-acct-b]');
  ok(!(await p.$('[data-hm-acct] a.hm-pill')) && !(await p.$('#share-app')), 'home, signed in: only the profile icon (no pill, no share)');
  ok(!/Sign in/.test(await p.textContent('.hm-nav')), 'home, signed in: no Sign in in the header');
  await p.click('[data-hm-acct-b]'); await p.waitForSelector('#hm-acct-m:not([hidden]) .acct-who b');
  ok((await p.textContent('#hm-acct-m .acct-who')).includes(EMAIL), 'home account menu: Signed in as <email>');
  ok(await vis('#hm-acct-m [data-acct-out]'), 'home account menu: Sign out button visible');
  ok(await vis('#hm-acct-m a.hm-acct-mp[href="#mine"]'), 'home account menu: My pages link');
  ok(await p.getAttribute('[data-hm-acct-b]', 'aria-expanded') === 'true', 'home account button: aria-expanded');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-home-signedin-390.png` });
  await p.click('.hm-main h2, .hm-or'); await p.waitForTimeout(150);
  ok(await p.$eval('#hm-acct-m', m => m.hidden), 'home account menu: a tap outside closes it');

  await p.goto(BASE + '#edit-ex=japan-trip'); await p.waitForSelector('.builder .b-top'); await openMore();
  await p.waitForSelector('.pf-acct .acct-who b');
  ok((await p.textContent('.pf-acct .acct-who')).includes(EMAIL), 'More menu, signed in: Signed in as <email>');
  ok(await vis('.pf-acct [data-acct-out]'), 'More menu, signed in: Sign out visible');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-more-signedin-390.png` });

  // Sign out from the More menu → home, signed out, no reload
  const before = loads; await p.click('.pf-acct [data-acct-out]'); await p.waitForSelector('.hm-nav [data-hm-acct] a.hm-pill');
  ok(new URL(p.url()).hash === '' || new URL(p.url()).hash === '#', 'More menu Sign out → the home page');
  ok(/Sign in/.test(await p.textContent('[data-hm-acct]')) && !(await p.$('[data-hm-acct-b]')), 'after sign out: the header shows Sign in');
  let st = await signedOutState(); ok(!st.flag && !st.sess, 'after sign out: flag and session cleared');
  ok(await p.evaluate(() => window.__signOuts) === 1, 'signOut called once');
  ok(loads === before, 'no page reload');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-after-signout-390.png` });

  // My pages: the email and a proper Sign out button; Sign out → home
  await signIn(); await p.goto(BASE + '#mine'); await p.waitForSelector('.mine-acct [data-acct-out]');
  ok((await p.textContent('.mine-acct')).includes(EMAIL), 'My pages: shows the email');
  ok(await p.$eval('.mine-acct [data-acct-out]', b => b.classList.contains('btn') && b.getBoundingClientRect().height >= 28), 'My pages: Sign out is a real button');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/acct-mine-signedin-390.png` });
  await p.click('.mine-acct [data-acct-out]'); await p.waitForSelector('.hm-nav [data-hm-acct] a.hm-pill');
  st = await signedOutState(); ok(!st.flag && !st.sess && /Sign in/.test(await p.textContent('[data-hm-acct]')), 'My pages Sign out → home, signed out');

  // home account menu Sign out
  await signIn(); await p.goto(BASE + '#mine'); await p.waitForSelector('.mine-acct'); await p.goto(BASE + '#'); await p.waitForSelector('[data-hm-acct-b]');
  await p.click('[data-hm-acct-b]'); await p.waitForSelector('#hm-acct-m [data-acct-out]'); await p.click('#hm-acct-m [data-acct-out]');
  await p.waitForFunction(() => !document.querySelector('[data-hm-acct-b]') && /Sign in/.test(document.querySelector('[data-hm-acct]')?.textContent || ''));
  st = await signedOutState(); ok(!st.flag && !st.sess, 'home Sign out: signed out, header back to Sign in');

  // a stale flag (session ended elsewhere): the header corrects itself to Sign in
  await p.evaluate(() => localStorage.setItem('ep:signedIn', 'true')); await p.reload();
  await p.waitForFunction(() => /Sign in/.test(document.querySelector('[data-hm-acct]')?.textContent || ''));
  ok(!(await signedOutState()).flag, 'stale flag: cleared, header shows Sign in');

  // ---- New page starts clean, whatever this device has left over ----
  const imports = []; await p.route('**/functions/v1/ai-import', r => { if (r.request().method() === 'POST') imports.push(r.request().postData() || ''); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'test stub' }) }); });
  const MAYA = { type: 'Wedding', title: 'Maya & Theo', start: '2027-06-12', end: '2027-06-13', site: 'https://mayaandtheo.example' };
  const leftovers = (extra) => p.evaluate(([cfg, extra]) => {
    localStorage.clear(); const S = (k, v) => localStorage.setItem('ep:' + k, JSON.stringify(v));
    localStorage.setItem('fake-session', '1'); S('signedIn', true); S('aiReady', { t: Date.now(), ok: true });
    S('pages', [{ pid: 'pmaya', cfg, url: '', hosted: null, updated: Date.now() }]); S('draft', cfg); S('draftId', 'pmaya'); S('draftHosted', { id: 'x', slug: 'maya-theo', owner: 'u', pub: false });
    Object.entries(extra).forEach(([k, v]) => S(k, v));
  }, [MAYA, extra]);
  const setupClean = async (label) => {
    await p.waitForSelector('.setup .su-main'); await p.waitForTimeout(700);
    const st = await p.evaluate(() => { const g = (k) => JSON.parse(localStorage.getItem('ep:' + k) || 'null'); return { draft: g('draft'), id: g('draftId'), hosted: g('draftHosted'), pages: g('pages') || [], pu: g('pendingAiUrl'), pt: g('pendingAiType'), title: document.querySelector('#su-title')?.value || '' }; });
    ok(!st.draft || !/Maya/.test(st.draft.title || ''), `${label}: the setup draft is not Maya & Theo`);
    ok(st.id && st.id !== 'pmaya' && !st.hosted, `${label}: a new page id, not the old page's (${st.id})`);
    ok(st.pages.some(x => x.pid === 'pmaya' && /Maya/.test(x.cfg.title)), `${label}: the old page is still in My pages`);
    ok(!/Maya/.test(st.title) && !(await p.$('.builder')), `${label}: setup, not the old page's builder`);
    return st;
  };
  // 1. My pages → New page, with a left-over draft + an old untimed pending import and afterSignIn from a failed sign-in
  await leftovers({ pendingAiUrl: 'https://mayaandtheo.example', pendingAiType: 'Wedding', afterSignIn: '#setup' });
  await p.goto(BASE + '#mine'); await p.waitForSelector('.mine-nav a[href="#setup"]'); await p.click('.mine-nav a[href="#setup"]');
  let s1 = await setupClean('My pages → New page'); ok(!s1.pu && !s1.pt, 'old untimed pending import dropped');
  ok(imports.length === 0, 'no import ran (old pending import not resumed)');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/new-page-clean-390.png` });
  // 2. home: pick a type, Next → setup step 1 with an empty name
  await leftovers({}); await p.goto(BASE + '#'); await p.waitForSelector('[data-hm-type]'); await p.click('[data-hm-type="Wedding"]'); await p.click('[data-hm-next]');
  await setupClean('home → type → Next'); ok(await p.$eval('#su-title', i => i.value === ''), 'home Next: the name starts empty');
  // 3. an expired timed pending import, opening #setup directly
  await leftovers({ pendingAiUrl: { url: 'https://mayaandtheo.example', type: 'Wedding', at: Date.now() - 2 * 3600e3 } }); await p.goto(BASE + '#setup'); await p.reload();
  await setupClean('expired pending import'); ok(imports.length === 0, 'expired pending import: no import');
  // 4. a fresh pending import but no sign-in just happened: not resumed
  await leftovers({ pendingAiUrl: { url: 'https://mayaandtheo.example', type: 'Wedding', at: Date.now() } }); await p.goto(BASE + '#setup'); await p.reload();
  await setupClean('fresh pending, no sign-in'); ok(imports.length === 0, 'fresh pending import without its sign-in: no import');
  // 5. a stale sign-in return: old pending import / publish, then the user signs in from elsewhere → no Maya
  await leftovers({ pendingAiUrl: 'https://mayaandtheo.example', afterSignIn: '#setup', pendingPublish: { cfg: MAYA, hosted: null } });
  await p.goto(BASE + '#access_token=x&type=magiclink'); await p.waitForSelector('.setup .su-main, .mine-h, .mine-in'); await p.waitForTimeout(800);
  ok(!(await p.$('.builder')) && imports.length === 0, 'sign-in return with an old pending publish / import: no Maya page, no import');
  ok(!(await p.evaluate(() => localStorage.getItem('ep:pendingPublish'))), 'old pending publish dropped');
  // 6. the import that asked for the sign-in, back within 30 minutes: resumes
  await leftovers({ pendingAiUrl: { url: 'https://new-event.example', type: 'Party', at: Date.now() - 60e3 }, afterSignIn: '#setup' });
  await p.goto(BASE + '#access_token=x&type=magiclink'); await p.waitForSelector('.setup .su-main');
  await p.waitForFunction(() => document.querySelector('#su-ai-url')?.value === 'https://new-event.example', null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(800);
  ok(imports.length === 1 && imports[0].includes('new-event.example'), `fresh import right after its sign-in: resumed (${imports.length})`);

  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
