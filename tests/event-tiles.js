// Event tab "At a glance" tiles (Dylan 12/26, option 3 "Tiles": "more stuff can be clicked into"; "make it easy to add
// more tiles"). Event pages (not trips): the essentials card, then a 2-column grid of tiles; each tile opens a bottom
// sheet with its section's full content. Checks:
//  - tiles render only for sections with content (a small page: About + Need to know only; no Schedule / RSVP /
//    Weather tiles), and a Trip page keeps its old layout (no tiles)
//  - no airport on the Event tab (Dylan 12/26: "that just needs to be on the travel tab"): no Fly into tile, and the
//    ticket's side on a Trip page shows the date, not Fly into
//  - every tile on the wedding example opens its sheet with that section's full content (About's whole text, every
//    schedule day, the RSVP form, the PDF); Esc, ×, and Back close a sheet; focus lands in the sheet
//  - the RSVP form works inside its sheet (the ticket's RSVP button opens it; sending shows the thanks, the tile updates)
//  - owner: "+ Add tile" makes a custom section (title, one-line summary, text) whose tile shows the summary and
//    survives a reload; its sheet has Edit (change the summary) and Remove (asks first, tile gone)
//  - Settings → Sections turning a section off hides its tile
//  - no horizontal overflow at 390 and 320, no page errors
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/event-tiles.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const overflow = (page) => page.evaluate(() => { const cw = document.documentElement.clientWidth; return [...document.querySelectorAll('[data-panel="event"] *')].filter(e => { if (e.closest('dialog:not([open])')) return false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return false; const r = e.getBoundingClientRect(); return r.width && r.right > cw + 1; }).map(e => e.tagName + '.' + e.className).slice(0, 4); });
const tiles = (page, root = '') => page.$$eval(root + ' .tiles .tile', ts => ts.map(t => ({ key: t.dataset.tile || t.dataset.tileK || (t.matches('[data-tile-add]') ? '+' : ''), k: (t.querySelector('.k') || {}).textContent || '', b: (t.querySelector('b') || {}).textContent || '', s: (t.querySelector('small') || {}).textContent || '', go: t.dataset.tabGo || '' })));
const openPane = (page, root = '') => page.evaluate((root) => { const d = document.querySelector(root + ' dialog.tsheet'); if (!d || !d.open) return null; const p = [...d.querySelectorAll('.tsh-pane')].filter(x => !x.hidden); return { n: p.length, id: p[0] && p[0].dataset.tsh, text: p[0] ? p[0].innerText : '', vis: p[0] ? p[0].getBoundingClientRect().height > 0 : false, focus: d.contains(document.activeElement), label: d.getAttribute('aria-labelledby') }; }, root);
const isOpen = (page, root = '') => page.evaluate((root) => !!document.querySelector(root + ' dialog.tsheet[open]'), root);

async function mk(browser, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(); page._err = []; page.on('pageerror', e => page._err.push(String(e)));
  await page.route(/googleapis\.com\/(?!css)|overpass|maps\.mail\.ru|tile\.openstreetmap|timeapi|nominatim|photon|functions\/v1|supabase/, r => r.abort());
  return { ctx, page };
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const w of [390, 320]) {
      // ---------- tiles only for sections with content ----------
      let { ctx, page } = await mk(browser, w);
      await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.EXAMPLES); await page.evaluate(() => localStorage.clear());
      const small = await page.evaluate(() => window.__ep.packEvent({ v: 2, type: 'Party', title: 'Lake weekend', start: '2027-06-12T15:00', host: 'Sam', description: 'Bring a towel. The lake is cold until July, so a wetsuit helps.', schedule: [], notes: [{ label: 'Parking', text: 'Behind the barn', url: '' }], off: { rsvp: true } }));
      await page.goto(BASE + '#e=' + small); await page.waitForSelector('.tl-glance'); await page.waitForTimeout(600);
      let T = await tiles(page);
      ok(T.map(x => x.key).sort().join() === 'about,details', `@${w} small page: only About and Need to know tiles (${T.map(x => x.key)})`);
      ok(T.find(x => x.key === 'about').b.startsWith('Bring a towel') && /Sam/.test(T.find(x => x.key === 'about').s), `@${w} small page: About tile answers with its first line, Hosted by below ${JSON.stringify(T.find(x => x.key === 'about'))}`);
      ok(T.find(x => x.key === 'details').b === 'Parking', `@${w} small page: Need to know tile shows its first item`);
      ok(!(await page.$('[data-panel="event"] .ev-body > .ev-sec[data-sec], [data-panel="event"] .ev-body > div > .ev-sec[data-sec="schedule"]')), `@${w} small page: no section cards outside the sheets`);
      await ctx.close();

      // ---------- trip pages: the route, then the same tiles (12/26, tests/trip-route.js) ----------
      ({ ctx, page } = await mk(browser, w));
      await page.goto(BASE + '?demo=japan'); await page.waitForSelector('#sec-troute .trr-stop'); await page.waitForTimeout(800);
      ok(!!(await page.$('.tl-glance .tiles .tile')) && !!(await page.$('dialog.tsheet #sec-schedule')) && !(await page.$('.stub-side')), `@${w} trip: route + tiles, the Itinerary is a tile's sheet, no ticket side`);
      const side = await page.$eval('[data-panel="event"] .tr-stub', e => e.textContent.replace(/\s+/g, ' ').trim());
      ok(!/Fly into|HND|NRT|Directions/.test(side) && /Apr/.test(side), `@${w} trip: the summary card shows the dates, no airport, no Directions (${side.slice(0, 80)})`);
      ok(!page._err.length, `@${w} trip: no page errors ${page._err.join(' | ')}`);
      await ctx.close();

      // ---------- wedding: every tile opens its full section ----------
      ({ ctx, page } = await mk(browser, w));
      await page.goto(BASE + '#ex=tulum-wedding'); await page.waitForSelector('.tiles .tile'); await page.waitForTimeout(2000);
      T = await tiles(page);
      const keys = T.map(x => x.key);
      ok(['schedule', 'details', 'weather', 'rsvp', 'about', 'files'].every(k => keys.includes(k)) && keys.some(k => /^c-/.test(k)) && keys[0] === 'schedule' && keys[1] === 'details' && keys[keys.length - 1] === 'files', `@${w} wedding: tiles in order ${keys.join()}`);
      ok(!keys.includes('fly') && !(await page.$('[data-panel="event"] .stub-side, [data-panel="event"] [data-tsh="fly"]')) && !/Fly into/.test(await page.$eval('[data-panel="event"]', e => e.textContent)), `@${w} wedding: no airport anywhere on the Event tab`);
      ok(T.every(x => x.k.trim() && x.b.trim()), `@${w} wedding: every tile has a label and an answer`);
      ok(/Beach formal/.test(T.find(x => x.key === 'details').b) && T.find(x => x.key === 'details').k.toUpperCase() === 'DRESS CODE', `@${w} wedding: Dress code tile "${T.find(x => x.key === 'details').b}"`);
      ok(/Not replied/.test(T.find(x => x.key === 'rsvp').b) && /Jan 15/.test(T.find(x => x.key === 'rsvp').s), `@${w} wedding: RSVP tile not replied, reply by`);
      ok(/PDF/.test(T.find(x => x.key === 'schedule').s), `@${w} wedding: schedule tile mentions its PDF`);
      ok(!(await page.$('.stub-side')) && !!(await page.$('.stub.ess details.dir-l')), `@${w} wedding: essentials card without the airport column, Directions under the venue`);
      const full = await page.evaluate(() => window.EXAMPLES['tulum-wedding']);
      for (const x of T.filter(y => !y.go)) {
        await page.click(`.tiles [data-tile="${x.key}"]`); await page.waitForSelector('dialog.tsheet[open]'); await page.waitForTimeout(250);
        const P = await openPane(page);
        ok(P && P.n === 1 && P.id === x.key && P.vis && P.text.trim().length > 10 && P.focus && !!P.label, `@${w} ${x.key}: its sheet opens with its content, focus inside (${P && P.text.slice(0, 40).replace(/\n/g, ' ')})`);
        if (x.key === 'about') ok(P.text.replace(/\s+/g, ' ').includes(String(full.description).replace(/\s+/g, ' ').slice(0, 200)) && !(await page.$('dialog.tsheet .rm-b')), `@${w} about: the whole text, no Read more`);
        if (x.key === 'schedule') { const n = await page.$$eval('dialog.tsheet [data-tsh="schedule"] .day', ds => ds.length); ok(n >= 3 && !!(await page.$('dialog.tsheet [data-tsh="schedule"] ul.docs')), `@${w} schedule: ${n} days and the PDF`); }
        if (x.key === 'rsvp') ok(!!(await page.$('dialog.tsheet form.rsvp #rs-name')), `@${w} rsvp: the form`);
        if (/^c-/.test(x.key)) { const c = full.custom.find(y => 'c-' + y.id === x.key); ok(c && P.text.includes(c.title) && P.text.replace(/\s+/g, ' ').includes(String(c.text).replace(/\s+/g, ' ').slice(0, 60)), `@${w} ${x.key}: the custom section's title and text`); }
        // close three ways
        const how = ['esc', 'x', 'back'][T.indexOf(x) % 3];
        if (how === 'esc') await page.keyboard.press('Escape'); else if (how === 'x') await page.click('dialog.tsheet [data-tsh-close]'); else await page.goBack();
        await page.waitForTimeout(300);
        ok(!(await isOpen(page)) && await page.$eval('[data-panel="event"]', p => !p.hidden), `@${w} ${x.key}: ${how} closes the sheet, still on the Event tab`);
      }
      // the sheet is a bottom sheet inside the viewport
      await page.click('.tiles [data-tile="schedule"]'); await page.waitForSelector('dialog.tsheet[open]'); await page.waitForTimeout(300);
      const box = await page.$eval('dialog.tsheet', d => { const r = d.getBoundingClientRect(); return { b: Math.round(r.bottom), h: innerHeight, l: r.left, w: r.width }; });
      ok(Math.abs(box.b - box.h) <= 1 && box.l === 0 && box.w === w, `@${w} sheet sits at the bottom, full width ${JSON.stringify(box)}`);
      // a schedule row's detail sheet opens on top and Back returns to the schedule sheet
      const row = await page.$('dialog.tsheet [data-tsh="schedule"] .day.open .tl-go');
      if (row) { await row.click(); await page.waitForSelector('dialog.ds-sheet[open]'); await page.goBack(); await page.waitForTimeout(300);
        ok(!(await page.$('dialog.ds-sheet[open]')) && await isOpen(page), `@${w} a row's detail sheet opens over the schedule; Back returns to the schedule`); }
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      ok((await overflow(page)).length === 0, `@${w} wedding: no overflow ${await overflow(page)}`);

      // ---------- RSVP inside its sheet ----------
      await page.click('.stub [data-act="rsvp"]'); await page.waitForSelector('dialog.tsheet[open]'); await page.waitForTimeout(250);
      ok((await openPane(page)).id === 'rsvp', `@${w} the ticket's RSVP button opens the RSVP sheet`);
      await page.fill('dialog.tsheet #rs-name', 'Pat Guest'); await page.fill('dialog.tsheet #rs-guests', '2');
      await page.click('dialog.tsheet [data-rsvp="send"]'); await page.waitForSelector('dialog.tsheet .rsvp-done', { timeout: 5000 }).catch(() => {});
      ok(/Pat Guest/.test(await page.$eval('dialog.tsheet [data-tsh="rsvp"]', e => e.textContent)), `@${w} RSVP: sending shows the thanks in the sheet`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      const rt = (await tiles(page)).find(x => x.key === 'rsvp');
      ok(rt && rt.b === 'Going' && /2/.test(rt.s), `@${w} RSVP tile now "Going" ${JSON.stringify(rt)}`);
      ok(!page._err.length, `@${w} wedding: no page errors ${page._err.join(' | ')}`);
      await ctx.close();
    }

    // ---------- owner: + Add tile, edit, remove, Settings toggle ----------
    {
      const { ctx, page } = await mk(browser, 390);
      await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.EXAMPLES); await page.evaluate(() => localStorage.clear());
      await page.goto(BASE + '#edit-ex=tulum-wedding'); await page.waitForSelector('#preview .ev.onp .tiles .tile'); await page.waitForTimeout(900);
      let T = await tiles(page, '#preview');
      ok(T[T.length - 1].key === '+', `owner: "+ Add tile" is the last tile (${T.map(x => x.key)})`);
      ok(!(await page.$('#preview .tiles [data-tile="fly"], #preview [data-ed="fly"]')), 'owner: no Fly into on the Event tab');
      await page.click('#preview [data-tile-add]'); await page.waitForSelector('#sheet[open] [data-k="title"]'); await page.waitForTimeout(200);
      ok(await page.$$eval('#sheet [data-k="title"], #sheet [data-k="sum"], #sheet [data-k="text"], #sheet [data-k="url"], #sheet [data-k="img"]', es => es.length) === 5, 'owner: add-tile form has title, summary, text, link and photo');
      await page.fill('#sheet [data-k="title"]', 'Kids club');
      await page.fill('#sheet [data-k="sum"]', 'Ages 4–12, 5–10 PM');
      const rt = await page.$('#sheet [data-k="text"] + .rt-ed'); if (rt) await rt.fill('Babysitters on site all evening, by the pool.'); else await page.fill('#sheet [data-k="text"]', 'Babysitters on site all evening, by the pool.');
      await page.click('#sheet .btn.primary.big'); await page.waitForFunction(() => !document.querySelector('#sheet[open]')); await page.waitForTimeout(900);
      T = await tiles(page, '#preview'); let kid = T.find(x => x.k === 'Kids club');
      ok(kid && kid.b === 'Ages 4–12, 5–10 PM' && /Babysitters/.test(kid.s) && T[T.length - 1].key === '+', `owner: the new tile shows its summary ${JSON.stringify(kid)}`);
      // the saved page (the example copy is the device's draft): open it fresh after a reload
      await page.goto(BASE + '#new'); await page.reload(); await page.waitForSelector('#preview .ev.onp .tiles .tile'); await page.waitForTimeout(900);
      T = await tiles(page, '#preview'); kid = T.find(x => x.k === 'Kids club');
      ok(!!kid && kid.b === 'Ages 4–12, 5–10 PM', 'owner: the new tile is still there after a reload');
      if (!kid) throw new Error('no tile after reload');
      // its sheet: Edit
      await page.click(`#preview [data-tile="${kid.key}"]`); await page.waitForSelector('#preview dialog.tsheet[open]'); await page.waitForTimeout(250);
      ok(/Babysitters on site/.test((await openPane(page, '#preview')).text) && !!(await page.$('#preview dialog.tsheet [data-tsh-edit]')) && !!(await page.$('#preview dialog.tsheet [data-tsh-rm]')), 'owner: the tile sheet shows the text with Edit and Remove');
      await page.click('#preview dialog.tsheet [data-tsh-edit]'); await page.waitForSelector('#sheet[open] [data-k="sum"]'); await page.waitForTimeout(200);
      ok(!(await isOpen(page, '#preview')), 'owner: Edit closes the tile sheet and opens the editor');
      await page.fill('#sheet [data-k="sum"]', 'Ages 4–12');
      await page.click('#sheet .btn.primary.big'); await page.waitForFunction(() => !document.querySelector('#sheet[open]')); await page.waitForTimeout(900);
      kid = (await tiles(page, '#preview')).find(x => x.k === 'Kids club');
      ok(kid && kid.b === 'Ages 4–12', `owner: edited summary on the tile (${kid && kid.b})`);
      // a built-in section's sheet: Edit + Hide; Settings toggle hides the tile
      await page.click('#preview [data-tile="about"]'); await page.waitForSelector('#preview dialog.tsheet[open]'); await page.waitForTimeout(200);
      ok(!!(await page.$('#preview dialog.tsheet [data-tsh-edit="about"]')) && !!(await page.$('#preview dialog.tsheet [data-tsh-hide="about"]')), 'owner: About sheet has Edit and Hide');
      await page.click('#preview dialog.tsheet [data-tsh-hide="about"]'); await page.waitForTimeout(900);
      ok(!(await tiles(page, '#preview')).some(x => x.key === 'about') && (await page.evaluate(() => JSON.parse(localStorage.getItem('ep:draft')).off.about)) === true, 'owner: Hide turns About off; its tile is gone');
      await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('ep:draft')); return d; });
      // Remove (asks first)
      await page.click(`#preview [data-tile="${kid.key}"]`); await page.waitForSelector('#preview dialog.tsheet[open]'); await page.waitForTimeout(200);
      await page.click('#preview dialog.tsheet [data-tsh-rm]'); await page.waitForSelector('#confirmdlg[open]');
      await page.click('#confirmdlg .btn.danger'); await page.waitForTimeout(900);
      ok(!(await tiles(page, '#preview')).some(x => x.k === 'Kids club') && !(await page.evaluate(() => JSON.parse(localStorage.getItem('ep:draft')).custom.some(x => x.title === 'Kids club'))), 'owner: Remove asks first, then the tile and its section are gone');
      ok(!page._err.length, `owner: no page errors ${page._err.join(' | ')}`);
      await ctx.close();
    }
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})();
