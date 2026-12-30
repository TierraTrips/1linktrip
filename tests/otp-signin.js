// Sign-in by a 6-digit email code typed in the app (Dylan 12/23 "login should default to the app, not the browser";
// shipped 12/29 with Resend SMTP). An emailed link opens Safari on an iPhone, not the installed app, so the code is typed
// in the app instead; the same email still carries the link.
//   My pages: Continue with Google, then email → Send code → the code step (numeric, one-time-code, Verify, Send a new
//   code, Use a different email). Wrong code: a clear message, still on the code step. A pasted "Your 1LinkTrip code:
//   123456" or "123 456" becomes 123456 and checks itself. Signed in → My pages shows the account, no reload, no browser.
//   A reload while the user was in Mail reopens on the code step. Installed on an iPhone: email first, Google second.
//   Sign-in dialog (Save a long link to My pages) and the home import gate use the same code step; the import that asked
//   for the sign-in resumes on #setup after the code.
// The Supabase client is a stand-in (code 123456 is right; session kept in localStorage 'fake-session'). 390px.
//
//   python3 -m http.server 8735 --bind 127.0.0.1 &  BASE=http://127.0.0.1:8735/ node tests/otp-signin.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8735/';
const SHOTS = process.env.SHOTS || '';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const EMAIL = 'host@example.com';
function fakeSupabase(email) {
  const user = { id: 'u0000000-0000-4000-8000-000000000001', email };
  const res = { data: [], error: null };
  const calls = () => JSON.parse(sessionStorage.getItem('calls') || '[]'); const log = (c) => sessionStorage.setItem('calls', JSON.stringify([...calls(), c]));
  window.__calls = calls;
  const chain = () => { let single = false; const q = new Proxy({}, { get: (_, k) => k === 'then' ? (ok, ko) => Promise.resolve(single ? { data: null, error: null } : res).then(ok, ko) : (...a) => { if (/single/i.test(String(k))) single = true; return q; } }); return q; };
  const client = {
    from: () => chain(), rpc: () => Promise.resolve(res), channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
    storage: { from: () => ({ upload: async () => res, getPublicUrl: () => ({ data: { publicUrl: '' } }), remove: async () => res }) },
    functions: { invoke: async () => ({ data: null, error: { message: 'offline' } }) },
    auth: {
      getSession: async () => ({ data: { session: localStorage.getItem('fake-session') ? { user, access_token: 'a.b.c' } : null } }),
      getUser: async () => ({ data: { user: localStorage.getItem('fake-session') ? user : null } }),
      signOut: async () => { localStorage.removeItem('fake-session'); return { error: null }; },
      signInWithOtp: async (a) => { log({ fn: 'otp', email: a.email }); return { error: null }; },
      verifyOtp: async (a) => { log({ fn: 'verify', email: a.email, token: a.token, type: a.type });
        if (a.token === '123456' && a.type === 'email') { localStorage.setItem('fake-session', '1'); return { data: { session: { user } }, error: null }; }
        return { data: {}, error: { message: 'Token has expired or is invalid' } }; },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
  window.supabase = { createClient: () => client };
}
(async () => {
  const browser = await chromium.launch();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...opts });
    await ctx.addInitScript(fakeSupabase, EMAIL);
    await ctx.route(/open-meteo|overpass|nominatim|googleapis|tile\.openstreetmap|timeapi|photon|maps\.mail\.ru|supabase\.co\/rest/, r => r.abort());
    const p = await ctx.newPage(); p._err = []; p.on('pageerror', e => p._err.push(String(e)));
    await p.goto(BASE); await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    return { ctx, p };
  };
  const errors = [];

  // ---- My pages: email → code → signed in ----
  {
    const { ctx, p } = await mk(); let loads = 0; p.on('load', () => loads++); let loadsAtReload = -1;
    await p.goto(BASE + '#mine'); await p.waitForSelector('#si-email');
    const order = await p.evaluate(() => [...document.querySelectorAll('.signin .oauth, .signin .field')].map(e => e.className));
    ok(order[0] === 'oauth' && /field/.test(order[1]), 'browser: Continue with Google first, then email');
    ok(await p.textContent('[data-si="send"]') === 'Send code', 'email step: Send code');
    ok(/6-digit code/.test(await p.textContent('.signin .hint')), 'email step: says a 6-digit code comes by email');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-email-390.png` });
    await p.fill('#si-email', EMAIL); await p.press('#si-email', 'Enter'); await p.waitForSelector('.signin.sent #si-code');
    ok((await p.evaluate(() => window.__calls())).some(c => c.fn === 'otp' && c.email === EMAIL), 'Send code: signInWithOtp with the email');
    const a = await p.$eval('#si-code', i => ({ im: i.inputMode, ac: i.autocomplete, focus: document.activeElement === i }));
    ok(a.im === 'numeric' && a.ac === 'one-time-code', 'code field: numeric keypad, one-time-code autofill');
    ok(a.focus, 'code field: focused');
    ok((await p.textContent('.signin.sent')).includes(EMAIL), 'code step: names the email it went to');
    ok(!!(await p.$('[data-si="resend"]')) && !!(await p.$('.signin.sent [data-si="retry"]')), 'code step: Send a new code and Use a different email');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'code step @390: no sideways scroll');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-code-390.png` });

    // wrong code
    await p.type('#si-code', '000000'); await p.waitForFunction(() => /wrong or has expired/.test(document.querySelector('.signin .hint').textContent));
    ok(true, 'wrong code: "That code is wrong or has expired…"');
    ok(!!(await p.$('.signin.sent #si-code')) && !(await p.evaluate(() => localStorage.getItem('fake-session'))), 'wrong code: still on the code step, not signed in');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-wrong-390.png` });
    // too short
    await p.fill('#si-code', '12'); await p.click('[data-si="verify"]');
    ok(/Enter the 6-digit code/.test(await p.textContent('.signin .hint')), 'short code + Verify: asks for the 6 digits');

    // a reload (iOS dropped the app while the user was in Mail) reopens on the code step
    await p.reload(); await p.waitForSelector('.signin'); loadsAtReload = loads;
    ok(!!(await p.$('.signin.sent #si-code')), 'reload: reopens on the code step');

    // Send a new code
    await p.click('[data-si="resend"]'); await p.waitForFunction(() => /New code sent/.test(document.querySelector('.signin .hint').textContent));
    ok((await p.evaluate(() => window.__calls())).filter(c => c.fn === 'otp').length === 2, 'Send a new code: sends again');

    // paste: the 6 digits are kept from whatever was pasted, and it checks itself
    await p.$eval('#si-code', i => { i.value = 'Your 1LinkTrip code: 123456'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForSelector('.mine-acct', { timeout: 8000 }).catch(() => {});
    const v = (await p.evaluate(() => window.__calls())).filter(c => c.fn === 'verify').pop();
    ok(v && v.token === '123456' && v.type === 'email' && v.email === EMAIL, `pasted text with the code: verifyOtp(${v && v.token}, type email)`);
    ok((await p.textContent('.mine-acct').catch(() => '')).includes(EMAIL), 'right code: My pages shows the account');
    ok(await p.evaluate(() => localStorage.getItem('ep:signedIn') === 'true' && !localStorage.getItem('ep:siPending')), 'signed in: flag set, pending code cleared');
    ok(loads === loadsAtReload && p.url() === BASE + '#mine', 'stays in the app: no page load, still #mine');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-done-390.png` });
    errors.push(...p._err); await ctx.close();
  }

  // ---- Use a different email; "123 456" pasted ----
  {
    const { ctx, p } = await mk();
    await p.goto(BASE + '#mine'); await p.waitForSelector('#si-email'); await p.fill('#si-email', 'old@example.com'); await p.click('[data-si="send"]'); await p.waitForSelector('#si-code');
    await p.click('.signin.sent [data-si="retry"]'); await p.waitForSelector('#si-email');
    ok(await p.inputValue('#si-email') === 'old@example.com' && !(await p.evaluate(() => localStorage.getItem('ep:siPending'))), 'Use a different email: back to the email field, prefilled');
    await p.fill('#si-email', EMAIL); await p.click('[data-si="send"]'); await p.waitForSelector('#si-code');
    await p.$eval('#si-code', i => { i.value = '123 456'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForSelector('.mine-acct', { timeout: 8000 }).catch(() => {});
    ok(!!(await p.$('.mine-acct')), '"123 456" pasted: signed in');
    errors.push(...p._err); await ctx.close();
  }

  // ---- installed on an iPhone: email first ----
  {
    const { ctx, p } = await mk({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await p.goto(BASE + '#mine'); await p.reload(); await p.waitForSelector('#si-email');
    const order = await p.evaluate(() => [...document.querySelectorAll('.signin .oauth, .signin .field')].map(e => e.className));
    ok(/field/.test(order[0]) && order[1] === 'oauth', 'installed iPhone app: email code first, Google second');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-standalone-390.png` });
    errors.push(...p._err); await ctx.close();
  }

  // ---- Share, signed out: the code step in the share sheet; the right code carries on to sharing that page ----
  {
    const { ctx, p } = await mk();
    await p.goto(BASE + '#edit-ex=japan-trip'); await p.waitForSelector('.builder .b-top');
    await p.click('.b-top [data-act="publish"]'); await p.waitForSelector('#pub .signin #si-email');
    await p.fill('#pub #si-email', EMAIL); await p.click('#pub [data-si="send"]');
    await p.waitForSelector('#pub .signin.sent #si-code', { timeout: 8000 }).catch(() => {});
    ok(!!(await p.$('#pub .signin.sent #si-code')), 'Share, signed out: Send code → the code step in the share sheet');
    ok(!!(await p.evaluate(() => localStorage.getItem('ep:pendingPublish'))), 'Share: remembers to share this page after sign-in');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/otp-share-390.png` });
    await p.type('#pub #si-code', '123456');
    await p.waitForFunction(() => !localStorage.getItem('ep:pendingPublish') && localStorage.getItem('ep:signedIn') === 'true', null, { timeout: 8000 }).catch(() => {});
    ok(await p.evaluate(() => !localStorage.getItem('ep:pendingPublish') && localStorage.getItem('ep:signedIn') === 'true'), 'Share: right code signs in and takes up the share');
    ok(/#page=/.test(p.url()) && !!(await p.$('.builder')), 'Share: back in the page builder');
    errors.push(...p._err); await ctx.close();
  }

  // ---- the home import gate: the import that asked for sign-in resumes after the code ----
  {
    const { ctx, p } = await mk(); const imports = [];
    await p.route('**/functions/v1/ai-import', r => { const m = r.request().method(); if (m === 'OPTIONS') return r.fulfill({ status: 200, body: 'ok' });
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ready: true, modes: ['url', 'text', 'doc', 'brand'] }) });
      imports.push(r.request().postData() || ''); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'test stub' }) }); });
    await p.goto(BASE + '#'); await p.waitForSelector('[data-hm-url-form]');
    await p.fill('#hm-url', 'https://new-event.example'); await p.click('[data-hm-go]');
    await p.waitForSelector('[data-hm-ai-signin] #si-email', { timeout: 8000 }).catch(() => {});
    ok(!!(await p.$('[data-hm-ai-signin] #si-email')), 'home import, signed out: the sign-in form');
    await p.fill('[data-hm-ai-signin] #si-email', EMAIL); await p.click('[data-hm-ai-signin] [data-si="send"]');
    await p.waitForSelector('[data-hm-ai-signin] #si-code'); ok(true, 'home import gate: code step');
    await p.type('[data-hm-ai-signin] #si-code', '123456');
    await p.waitForSelector('.setup .su-main', { timeout: 8000 }).catch(() => {});
    await p.waitForFunction(() => document.querySelector('#su-ai-url')?.value === 'https://new-event.example', null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
    ok(/#setup$/.test(p.url()), 'after the code: setup');
    const urlImports = imports.filter(x => x.includes('new-event.example') && JSON.parse(x).mode !== 'brand'); ok(urlImports.length === 1, `after the code: the import resumes (${imports.map(x => JSON.parse(x).mode || "url").join(", ")})`);
    errors.push(...p._err); await ctx.close();
  }

  ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
