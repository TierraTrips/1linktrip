// A page is deleted from an account only by its owner, signed in as that owner (Dylan 12/22: his published "Japan Trip"
// vanished from his account A. The browser held a deletion record made while signed out / signed in as his account B,
// where the delete removed nothing; the next sync signed in as A deleted the row. The same record's page key hid the
// page restored from backup.) Checked here, at phone width, against an in-page stand-in for Supabase with its access
// rules (an account reads shared rows and its own, changes and deletes only its own):
//   • delete A's page from the home list signed in as B, and signed out: only this device's copy goes (with Undo); then
//     sign in as A: A's row is still there and comes back down to the device
//   • an old deletion record (row ids + page keys, no owner) never deletes anything and doesn't hide the restored page
//     (new row id, same page key modes:xfr8ua)
//   • A deletes it signed in as A: the row goes, the sync doesn't bring it back; restored (same id, newer updated_at) it shows
//   • a failed list or an expired session (reads as signed out) never removes A's pages from the device
//   • Recently deleted lists the device copy and Restore brings it back; the account list degrades when its table is missing
//   • Sign out is this browser only (scope 'local')
//
//   node tests/delete-accounts.js            (serves the app itself on 127.0.0.1:18767; or BASE=http://…/ for a running server)
const { chromium } = require(process.env.PW || 'playwright');
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };

const A = { id: 'aaaaaaaa-0000-4000-8000-00000000000a', email: 'a@example.com' };
const Bu = { id: 'bbbbbbbb-0000-4000-8000-00000000000b', email: 'b@example.com' };
// the incident's ids: the deleted row 5824f916-… (in the old record) and the restored row 59c8d69e-… (its suffix here is a stand-in)
const OLD_ID = '5824f916-77dc-4c89-85c1-0847212dec08', RA = '59c8d69e-0000-4000-8000-0000000000a1', RP = '7e570000-0000-4000-8000-0000000000a2';
const EK = 'modes:xfr8ua';
const JAPAN = { v: 2, type: 'Trip', title: 'Japan Trip', start: '2027-04-01', end: '2027-04-10', ek: EK,
  venue: { name: 'Tokyo', address: 'Tokyo, Japan', lat: 35.6764, lon: 139.65, city: 'Tokyo', country: 'Japan', cc: 'jp' } };
const PRIV = { v: 2, type: 'Party', title: 'A private plan', start: '2027-05-01', ek: 'modes:priv1' };
const T0 = '2026-12-20T10:00:00.000Z';

// the stand-in: state in localStorage '__fake' (survives reloads; the app's own keys are 'ep:…')
function fakeSupabase() {
  const S = () => JSON.parse(localStorage.getItem('__fake'));
  const W = (s) => localStorage.setItem('__fake', JSON.stringify(s));
  const uid = (s) => (s.mode === 'anon' || !s.user ? null : s.user.id);
  let n = 0; const newId = () => 'f0000000-0000-4000-8000-' + String(Date.now() % 1e9).padStart(9, '0') + String(++n).padStart(3, '0');
  const qb = (name) => {
    const fs = []; let op = 'select', rows = null, patch = null, lim = 1e9, one = 0, ord = [];
    const val = (r, k) => k === 'config->>ek' ? (r.config || {}).ek : r[k];
    const run = () => {
      const s = S(); s.calls.push({ name, op, user: uid(s) });
      if (s.fail && s.fail[name + ':' + op]) { W(s); return { data: null, error: { message: 'network down' } }; }
      if (name === 'deleted_events' && !s.trash) { W(s); return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.deleted_events' in the schema cache" } }; }
      if (name !== 'events' && name !== 'deleted_events') { W(s); return one ? { data: null, error: null } : { data: [], error: null }; }
      const T = s.db[name] = s.db[name] || []; const u = uid(s);
      const vis = (r) => name === 'events' ? (r.published || r.owner === u) : r.owner === u;
      const match = () => T.filter(r => fs.every(f => f(r)));
      let data;
      if (op === 'insert') {
        if (!u) { W(s); return { data: null, error: { message: 'new row violates row-level security policy' } }; }
        data = rows.map(r => ({ id: newId(), published: true, ...r, owner: u, updated_at: new Date().toISOString() })); T.push(...data);
      } else if (op === 'update') { data = match().filter(r => r.owner === u); data.forEach(r => Object.assign(r, patch, { updated_at: new Date().toISOString() })); }
      else if (op === 'delete') { data = match().filter(r => r.owner === u); s.db[name] = T.filter(r => !data.includes(r)); if (name === 'events' && s.trash) data.forEach(r => { s.db.deleted_events = (s.db.deleted_events || []).filter(x => x.id !== r.id).concat({ ...r, deleted_at: new Date().toISOString() }); }); }
      else { data = match().filter(vis); for (const [k, asc] of ord.slice().reverse()) data.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)); data = data.slice(0, lim); }
      W(s); data = JSON.parse(JSON.stringify(data));
      if (one) return { data: data[0] || null, error: one === 2 && !data[0] ? { message: 'none' } : null };
      return { data, error: null };
    };
    const q = {
      select: () => q, insert: (r) => { op = 'insert'; rows = [].concat(r); return q; }, upsert: (r) => { op = 'insert'; rows = [].concat(r); return q; },
      update: (p) => { op = 'update'; patch = p; return q; }, delete: () => { op = 'delete'; return q; },
      eq: (k, v) => { fs.push(r => val(r, k) === v); return q; }, neq: (k, v) => { fs.push(r => val(r, k) !== v); return q; }, in: (k, vs) => { fs.push(r => vs.includes(val(r, k))); return q; },
      is: () => q, not: () => q, or: () => q, gte: () => q, order: (k, o) => { ord.push([k, !o || o.ascending !== false]); return q; }, limit: (x) => { lim = x; return q; },
      single: () => { one = 2; return Promise.resolve(run()); }, maybeSingle: () => { one = 1; return Promise.resolve(run()); },
      then: (res, rej) => Promise.resolve(run()).then(res, rej),
    };
    return q;
  };
  const rpc = async (fn, args) => {
    const s = S(); const u = uid(s);
    if (fn === 'planner_pending') return { data: [], error: null };
    if (fn === 'restore_deleted_event' && s.trash) {
      const d = (s.db.deleted_events || []).find(x => x.id === args.p_id && x.owner === u); if (!d) return { data: null, error: { message: 'Not found' } };
      const { deleted_at, ...row } = d; s.db.events.push({ ...row, updated_at: new Date().toISOString() }); s.db.deleted_events = s.db.deleted_events.filter(x => x !== d); W(s);
      return { data: [{ id: d.id, slug: d.slug }], error: null };
    }
    return { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };
  };
  const client = { from: qb, rpc, auth: {
    getSession: async () => { const s = S(); return { data: { session: s.user ? { user: s.user, access_token: 'tok' } : null } }; },
    getUser: async () => { const s = S(); return s.mode === 'anon' || !s.user ? { data: { user: null }, error: { message: 'JWT expired' } } : { data: { user: s.user }, error: null }; },
    signOut: async (o) => { const s = S(); s.signOuts.push((o && o.scope) || 'global'); s.user = null; W(s); return { error: null }; },
    signInWithOtp: async () => ({ error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } };
  window.supabase = { createClient: () => client };
}

(async () => {
  let srv = null, BASE = process.env.BASE;
  if (!BASE) { srv = await require('./_pages-server').start(18767); BASE = 'http://127.0.0.1:18767/'; }
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(fakeSupabase);
  await ctx.route('**/*.supabase.co/**', r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await ctx.route(/open-meteo|overpass|nominatim|googleapis|tile\.openstreetmap|timeapi|photon|unsplash|cdn\.jsdelivr/, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
  try {
    const fresh = { db: { events: [
      { id: RA, slug: 'japan-trip-djepw', owner: A.id, config: JAPAN, published: true, updated_at: T0 },
      { id: RP, slug: 'a-private-plan-x1', owner: A.id, config: PRIV, published: false, updated_at: T0 }] }, user: null, mode: 'ok', calls: [], signOuts: [], trash: false };
    await page.goto(BASE + '?boot#'); await page.waitForFunction(() => window.__ep);
    await page.evaluate((f) => { localStorage.clear(); localStorage.setItem('__fake', JSON.stringify(f)); }, fresh);
    const fake = () => page.evaluate(() => JSON.parse(localStorage.getItem('__fake')));
    const setFake = (p) => page.evaluate((p) => { const s = JSON.parse(localStorage.getItem('__fake')); Object.assign(s, p); localStorage.setItem('__fake', JSON.stringify(s)); }, p);
    const as = async (u) => { await setFake({ user: u, mode: 'ok' }); await page.evaluate((on) => on ? localStorage.setItem('ep:signedIn', 'true') : localStorage.removeItem('ep:signedIn'), !!u); };
    const LSget = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('ep:' + k) || 'null'), k);
    const local = () => page.evaluate(() => window.__ep.pagesAll().map(x => ({ pid: x.pid, title: x.cfg.title, id: x.hosted && x.hosted.id, owner: x.hosted && x.hosted.owner })));
    const rowIds = async () => (await fake()).db.events.map(r => r.id);
    const putCopy = (hosted) => page.evaluate(([c, h]) => { const xs = JSON.parse(localStorage.getItem('ep:pages') || '[]'); xs.unshift({ pid: 'p' + Math.random().toString(36).slice(2, 9), cfg: c, url: '', hosted: h, updated: Date.now(), edited: 1 }); localStorage.setItem('ep:pages', JSON.stringify(xs)); }, [JAPAN, hosted]);
    const home = async (q) => { await page.goto(BASE + '?' + q + '#'); await page.waitForFunction(() => window.__ep); await page.waitForSelector('#my-pages'); };
    const delOnHome = async (title) => {
      const pid = (await local()).find(x => x.title === title).pid;
      await page.click(`[data-mp-del="${pid}"]`); await page.waitForSelector('#confirmdlg[open]');
      const body = await page.textContent('#confirmdlg'); await page.click('#confirmdlg button[value="ok"]'); await page.waitForTimeout(300); return body;
    };

    // ---- 1. signed in as B, a copy of A's page on this browser: Delete removes only the device copy ----
    await as(Bu); await putCopy({ id: RA, slug: 'japan-trip-djepw', owner: A.id, pub: true });
    await home('b1');
    let body = await delOnHome('Japan Trip');
    ok(/this device only/.test(body), 'as B: the confirm says it leaves this device only: ' + body.replace(/\s+/g, ' ').slice(0, 120));
    ok((await rowIds()).includes(RA), 'as B: A’s row is still on the server');
    ok(!(await fake()).calls.some(c => c.name === 'events' && c.op === 'delete'), 'as B: no delete is even sent for A’s row');
    let g = await LSget('gone'); ok(!g || !(g.rows || []).length, 'as B: no row deletion is recorded');
    ok(!!(await page.$('#toast .toast-act')), 'as B: Undo offered (only the device copy went)');
    // the same with a copy that doesn't say who owns it: the server removes nothing (RLS), so nothing is recorded
    await putCopy({ id: RA, slug: 'japan-trip-djepw', pub: true });
    const r1 = await page.evaluate(async () => { const x = window.__ep.pagesAll().find(p => p.cfg.title === 'Japan Trip'); const r = await window.__ep.pageDelete({ pid: x.pid }); return { undo: !!r.undo, removed: !!r.removed }; });
    g = await LSget('gone');
    ok(r1.undo && !r1.removed && (await rowIds()).includes(RA) && !(g.rows || []).length, 'as B, owner unknown: delete sent, 0 rows removed → nothing recorded, row kept');

    // ---- 2. signed out: Delete removes only the device copy ----
    await as(null); await putCopy({ id: RA, slug: 'japan-trip-djepw', owner: A.id, pub: true });
    await home('o1');
    body = await delOnHome('Japan Trip');
    ok(/this device only/.test(body) && !/next time you sign in/.test(body), 'signed out: the confirm says this device only');
    g = await LSget('gone'); ok((await rowIds()).includes(RA) && !(g.rows || []).length, 'signed out: row kept, no row deletion recorded');

    // ---- 3. an old-style record from before the fix (ids + page keys, no owner), then sign in as A ----
    await setFake({ calls: [] });
    await page.evaluate(([old, ra, ek]) => localStorage.setItem('ep:deleted', JSON.stringify({ pids: ['pold1'], ids: [old], eks: [ek] })), [OLD_ID, RA, EK]);
    await page.evaluate(() => { const xs = JSON.parse(localStorage.getItem('ep:pages') || '[]').filter(x => x.cfg.title !== 'Japan Trip'); localStorage.setItem('ep:pages', JSON.stringify(xs)); }); // no device copy left: it has to come down from the account
    await as(A); await page.evaluate(() => window.__ep.acctSyncAll());
    ok((await rowIds()).includes(RA) && (await rowIds()).includes(RP), 'sign in as A: A’s pages are all still on the server');
    ok(!(await fake()).calls.some(c => c.name === 'events' && c.op === 'delete'), 'sign in as A: the sync sent no delete');
    let L = await local();
    ok(L.some(x => x.id === RA && x.title === 'Japan Trip'), 'the restored page (same page key ' + EK + ') shows on the device: ' + L.map(x => x.title).join(' | '));
    ok(L.some(x => x.id === RP), 'A’s unshared page shows too');
    ok(!(await LSget('deleted')) && JSON.stringify((await LSget('gone')).pids).includes('pold1'), 'the old record is folded in: its device page ids kept, its row ids and page keys dropped');
    await home('a1'); await page.waitForFunction(() => /Japan Trip/.test(document.querySelector('#my-pages')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
    ok((await page.textContent('#my-pages')).includes('Japan Trip'), 'home My pages shows the restored Japan Trip (old record held id 5824f916… and ek ' + EK + ')');
    await page.goto(BASE + '?a1m#mine'); await page.waitForSelector('.mine-list'); ok((await page.textContent('.mine-list')).includes('Japan Trip'), '#mine lists the restored Japan Trip');
    // and the same with the record holding only the page key (no old id), on a fresh device list
    await page.evaluate((ek) => { localStorage.setItem('ep:pages', '[]'); localStorage.removeItem('ep:gone'); localStorage.setItem('ep:deleted', JSON.stringify({ pids: [], ids: [], eks: [ek] })); }, EK);
    await page.evaluate(() => window.__ep.acctSyncAll());
    ok((await local()).some(x => x.id === RA), 'old record with only ek ' + EK + ': the restored page comes down');

    // ---- 4. a failed list, or an expired session (reads as signed out), never empties the device ----
    await setFake({ fail: { 'events:select': true } }); await page.evaluate(() => window.__ep.acctSyncAll());
    ok((await local()).filter(x => x.owner === A.id).length === 2, 'list failed: A’s pages stay on the device');
    await setFake({ fail: null, mode: 'anon' }); await page.evaluate(() => window.__ep.acctSyncAll());
    L = await local(); ok(L.some(x => x.id === RP) && L.some(x => x.id === RA), 'expired session (the unshared row looks gone): nothing removed from the device');
    await setFake({ mode: 'ok' });

    // ---- 5. A deletes it, signed in as A: the row goes and stays gone; restored (same id, newer) it comes back ----
    await home('a2');
    body = await delOnHome('Japan Trip');
    ok(/removed from your account on every device/.test(body), 'as A: the confirm says it leaves the account');
    ok(!(await rowIds()).includes(RA), 'as A: the row is deleted');
    g = await LSget('gone'); ok((g.rows || []).some(r => r.id === RA && r.owner === A.id && r.t), 'as A: the deletion is recorded with its owner');
    await page.evaluate(() => window.__ep.acctSyncAll());
    ok(!(await local()).some(x => x.title === 'Japan Trip') && !(await rowIds()).includes(RA), 'the sync doesn’t bring it back or re-upload it');
    // a later restore of the same row (newer updated_at), e.g. from Recently deleted on another device
    await page.evaluate(([row]) => { const s = JSON.parse(localStorage.getItem('__fake')); s.db.events.push({ ...row, updated_at: new Date(Date.now() + 5000).toISOString() }); localStorage.setItem('__fake', JSON.stringify(s)); },
      [{ id: RA, slug: 'japan-trip-djepw', owner: A.id, config: JAPAN, published: true }]);
    await page.evaluate(() => window.__ep.acctSyncAll());
    ok((await local()).some(x => x.id === RA), 'restored with the same id: it shows again');

    // ---- 6. Recently deleted: the device copy is listed and Restore brings it back; the account list degrades ----
    await as(null); await home('t1');
    await delOnHome('A private plan');
    ok(!(await local()).some(x => x.title === 'A private plan'), 'signed out: private plan off the device');
    await home('t2');
    ok(!!(await page.$('#my-pages .mp-trash')) && /A private plan/.test(await page.textContent('#my-pages .mp-trash')), 'home: Recently deleted lists it');
    await page.click('#my-pages .mp-trash summary'); await page.click('#my-pages .mp-trash [data-trash]'); await page.waitForTimeout(300);
    ok((await local()).some(x => x.title === 'A private plan') && !/A private plan/.test(await page.textContent('#my-pages .mp-trash').catch(() => '')), 'Restore puts it back on the device (and out of Recently deleted)');
    await as(A); await page.goto(BASE + '?m1#mine'); await page.waitForSelector('.mine-list', { timeout: 10000 }); await page.waitForTimeout(300);
    ok(!errs.length, '#mine with no deleted_events table: no script errors');
    // with the table: A deletes from #mine, the account's Recently deleted shows it and Restore puts the row back
    await setFake({ trash: true }); await page.goto(BASE + '?m2#mine'); await page.waitForSelector('.mine-list');
    await page.click(`[data-mine-del="${RP}"]`); await page.waitForSelector('#confirmdlg[open]'); await page.click('#confirmdlg button[value="ok"]');
    await page.waitForFunction(() => !/A private plan/.test(document.querySelector('.mine-list')?.textContent || ''), null, { timeout: 10000 });
    ok(!(await rowIds()).includes(RP), '#mine Delete as A: row deleted');
    await page.waitForSelector('[data-slot="mine-trash"] .mp-trash'); await page.click('[data-slot="mine-trash"] summary');
    await page.click(`[data-slot="mine-trash"] [data-trash="a:${RP}"]`);
    await page.waitForFunction(() => /A private plan/.test(document.querySelector('.mine-list')?.textContent || ''), null, { timeout: 10000 });
    ok((await rowIds()).includes(RP) && (await local()).some(x => x.id === RP), 'account Restore: the row is back, and on the device');

    // ---- 7. Sign out: this browser only ----
    await page.click('[data-mine="signout"]'); await page.waitForTimeout(200);
    ok(JSON.stringify((await fake()).signOuts) === '["local"]', 'Sign out is scope local: ' + JSON.stringify((await fake()).signOuts));
    ok(!errs.length, 'no script errors ' + errs.join(' | '));
  } finally { await browser.close(); if (srv) srv.close(); }
  console.log(fails.length ? `\n${fails.length} failed` : '\nall passed'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
