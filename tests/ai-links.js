// Start from a website, client side: the import is merged without link-only filler even when the deployed ai-import is
// older and still sends it (Dylan 12/22: "10+ categories with zero information and just the same link for each";
// "we're making a complimentary travel website", not re-designing theirs). The fixture is what the import made of
// https://consensus.coindesk.com/ (Consensus Miami 2027). A document import (no site) is unchanged.
//
//   python3 -m http.server 18765 --bind 127.0.0.1 &  node tests/ai-links.js
const { chromium } = require(process.env.PW || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:18765/';
const fails = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails.push(m); };
const SITE = 'https://consensus.coindesk.com/';
const CONSENSUS = {
  title: 'Consensus Miami 2027', type: 'Conference', rsvp_url: SITE, rsvp_by: '', start_date: '2027-05-05', end_date: '2027-05-07',
  description: 'Consensus is the most important conversation in crypto. It runs May 5-7, 2027 at the Miami Beach Convention Center. 20,000 attendees. 500 speakers.',
  faqs: [['Where is Consensus?', 'Miami Beach Convention Center.'], ['Dress code?', 'Business casual.'], ['What ID do I need?', 'A government photo ID.'], ['Age limit?', '18+.'], ['Bags?', 'Small bags only.'], ['Sponsors?', 'See the sponsors page.']].map(([question, answer]) => ({ question, answer })),
  links: [['Register', SITE], ['Speakers', SITE + 'speakers/'], ['Agenda at a Glance', SITE + 'agenda-at-a-glance/'], ['FAQ', SITE + 'faq/'], ['Travel', SITE + 'travel/'],
    ['Consensus Hong Kong 2027', 'https://consensus-hongkong.coindesk.com/'], ['RSVP', SITE], ['Venue and stages', SITE + 'agenda-at-a-glance/'], ['Deal Flow+ meetings', SITE]].map(([label, url]) => ({ label, url })),
  extras: [{ label: 'Deal Flow+', text: '', url: SITE }, { label: 'Badge pickup', text: 'Opens the day before at Hall A.', url: '' }],
  details: { agenda_url: '', speakers: ['Speaker One', 'Speaker Two'] },
};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.route(/open-meteo|overpass|nominatim|googleapis\.com\/(?!css)|tile\.openstreetmap|timeapi|photon|supabase\.co/, r => r.abort());
  await page.goto(BASE); await page.waitForFunction(() => window.__ep && window.__ep.aiEventToCfg);
  const r = await page.evaluate(([d, site]) => { const c = window.__ep.aiEventToCfg(JSON.parse(JSON.stringify(d)), site); return { notes: c.notes, x: c.x.Conference, desc: c.description }; }, [CONSENSUS, SITE]);
  const linkOnly = r.notes.filter(n => !n.text).map(n => n.label);
  console.log('  notes:', r.notes.map(n => `${n.label}${n.text ? '' : ' → ' + n.url}`).join(' | '));
  ok(JSON.stringify(linkOnly) === JSON.stringify(['Travel']), `link-only notes: only Travel (got ${JSON.stringify(linkOnly)})`);
  for (const gone of ['Register', 'RSVP', 'Consensus Hong Kong 2027', 'Venue and stages', 'Deal Flow+ meetings', 'Deal Flow+', 'Speakers', 'FAQ', 'Agenda at a Glance']) ok(!r.notes.some(n => n.label === gone), `dropped: ${gone}`);
  ok(r.x.agenda === SITE + 'agenda-at-a-glance/', 'agenda link → Conference agenda field');
  ok(!r.x.speakers, 'no speaker list');
  ok(r.notes.filter(n => n.text && !n.url && /\?$/.test(n.label)).length === 5, 'at most 5 FAQs');
  ok(r.notes.some(n => n.label === 'Badge pickup'), 'extra with text kept');
  ok(r.desc === 'Consensus is the most important conversation in crypto. It runs May 5-7, 2027 at the Miami Beach Convention Center.', 'description: 2 sentences');
  ok(!r.notes.some(n => n.url && new URL(n.url).href === SITE), 'nothing links the homepage');
  // already tidied by the new function: same result (idempotent)
  const again = await page.evaluate(([d, site]) => window.__ep.aiEventToCfg({ ...d, links: [{ label: 'Travel', url: site + 'travel/' }], rsvp_url: '', details: { agenda_url: site + 'agenda-at-a-glance/', speakers: [] } }, site).notes.filter(n => !n.text).map(n => n.label), [CONSENSUS, SITE]);
  ok(JSON.stringify(again) === JSON.stringify(['Travel']), 'tidied input stays the same');
  // an RSVP with a reply-by date to the homepage keeps its text, not the link; a ticket link on its own platform stays
  const p2 = await page.evaluate(() => window.__ep.aiEventToCfg({ title: 'Gala', type: 'Party', rsvp_url: 'https://gala.example.org/', rsvp_by: '2027-03-01', links: [{ label: 'Tickets', url: 'https://www.eventbrite.com/e/1' }, { label: 'Sponsors', url: 'https://gala.example.org/sponsors' }] }, 'https://gala.example.org/').notes);
  ok(p2.some(n => n.label === 'RSVP' && n.text && !n.url), 'RSVP reply-by kept without the homepage link');
  ok(p2.some(n => n.label === 'Tickets') && !p2.some(n => n.label === 'Sponsors'), 'off-site Tickets kept, Sponsors dropped');
  // a document import has no site: unchanged
  const doc = await page.evaluate((d) => window.__ep.aiEventToCfg(JSON.parse(JSON.stringify(d))).notes.length, CONSENSUS);
  ok(doc === 6 + 9 + 2 + 1, `document import untouched (${doc} notes)`);
  ok(!errs.length, 'no page errors ' + errs.join(' '));
  await browser.close();
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
