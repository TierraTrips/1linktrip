// An event schedule item that merely starts with "Check-in" is not a hotel check-in (12/29): "Check-in and wristband
// pickup opens" rendered as "Check in · and wristband pickup opens" with a "Suggested" tag on a Race page. Only a real
// hotel line ("Check in: <hotel>", "Check-in at <hotel>", a title with a hotel word) is a check-in row. Checks:
//  - event page (Hyrox): "Check-in and wristband pickup opens", "Check-in opens", "Athlete check-in" keep their titles
//    in the schedule sheet, no "Check in ·", no "Suggested"; their detail sheet is not a hotel sheet
//  - "Check-in: Hotel Arts" / "Check-in at Casa Bonay" are still the organizer's hotel lines (off the event schedule)
//  - the Japan demo still shows its "Check in · <hotel>" rows
//   SHOT=dir to save screenshots
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
(async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.route(/googleapis\.com\/(?!css)|overpass|maps\.mail\.ru|tile\.openstreetmap|timeapi|nominatim|photon|functions\/v1|supabase/, r => r.abort());
    await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.EXAMPLES); await page.evaluate(() => localStorage.clear());
    const plain = ['Check-in and wristband pickup opens', 'Check-in opens', 'Athlete check-in'];
    const packed = await page.evaluate((plain) => window.__ep.packEvent({ v: 2, type: 'Hyrox', title: 'Race week', start: '2027-03-17T08:00', end: '2027-03-19T18:00', host: 'Race Org',
      schedule: [{ date: '2027-03-17', time: '15:00', title: plain[0], note: '' }, { date: '2027-03-17', time: '18:00', title: 'Pasta party', note: '' },
        { date: '2027-03-18', time: '07:00', title: plain[1], note: '' }, { date: '2027-03-18', time: '08:00', title: plain[2], note: '' },
        { date: '2027-03-18', time: '09:00', title: 'Race start', note: '' }, { date: '2027-03-17', time: '14:00', title: 'Check-in: Hotel Arts', note: '' },
        { date: '2027-03-17', time: '16:00', title: 'Check-in at Casa Bonay', note: '' }], off: { rsvp: true } }), plain);
    await page.goto(BASE + '#e=' + packed); await page.waitForSelector('.tiles [data-tile="schedule"]'); await page.waitForTimeout(800);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/event-tab.png', fullPage: true });
    await page.click('.tiles [data-tile="schedule"]'); await page.waitForSelector('dialog.tsheet[open]'); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelectorAll('dialog.tsheet [data-tsh="schedule"] .day:not(.open) .day-h, dialog.tsheet [data-tsh="schedule"] .day:not(.open) button[aria-expanded="false"]').forEach(b => b.click()));
    await page.waitForTimeout(300);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/schedule-sheet.png' });
    const txt = await page.$eval('dialog.tsheet [data-tsh="schedule"]', e => e.innerText);
    for (const p of plain) ok(txt.includes(p), `"${p}" keeps its title`);
    ok(!/Check in · (and|opens)/i.test(txt) && !/Suggested/.test(txt), `no "Check in · and…" / "Suggested" on plain check-in items (${JSON.stringify(txt.slice(0, 300))})`);
    // on an event page the organizer's real hotel lines leave the schedule (they are the guest's bookings, My trip)
    ok(!/Hotel Arts|Casa Bonay/.test(txt), 'real hotel check-ins are not schedule rows on an event page (booking lines)');
    const ob = await page.evaluate((plain) => { const f = window.__ep.orgBookingLine; const d = '2027-03-17';
      return { plain: plain.concat(['Check-in: 7:00 AM', 'Check-in desk opens']).map(title => f({ title, date: d })), real: ['Check-in: Hotel Arts', 'Check-in at Casa Bonay', 'Check in: Park Hotel Tokyo', 'Check in · Park Hyatt'].map(title => f({ title, date: d })) }; }, plain);
    ok(ob.plain.every(x => !x), `plain check-in items are not hotel booking lines ${ob.plain}`);
    ok(ob.real.every(x => x), `"Check in: <hotel>" / "Check-in at <hotel>" are hotel booking lines ${ob.real}`);
    ok(!errs.length, `no page errors ${errs.join(' | ')}`);
    // the Japan demo keeps its hotel check-in rows
    const p2 = await ctx.newPage(); await p2.goto(BASE + '?demo=japan'); await p2.waitForSelector('.tiles [data-tile="schedule"]'); await p2.waitForTimeout(800);
    await p2.click('.tiles [data-tile="schedule"]'); await p2.waitForSelector('dialog.tsheet[open]'); await p2.waitForTimeout(300);
    const jt = await p2.$eval('dialog.tsheet', e => e.textContent);
    ok(/Check in · Park Hotel Tokyo/.test(jt), 'Japan demo: "Check in · Park Hotel Tokyo" row stays');
    if (process.env.SHOT) await p2.screenshot({ path: process.env.SHOT + '/japan-schedule.png' });
    await ctx.close();
  } finally { await browser.close(); }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
