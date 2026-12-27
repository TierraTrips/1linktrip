// The Event tab's day-by-day Itinerary (#sec-schedule): on a page with "At a glance" tiles (event pages, and a Trip's
// route since 12/26) it is the Itinerary tile's sheet. openItin(page) opens it (see _tile.js); closeItin closes it.
const { openTile, closeTile } = require('./_tile');
async function openItin(page) { await page.waitForSelector('.ev-body'); await openTile(page, '#sec-schedule'); await page.waitForSelector('#sec-schedule', { state: 'visible' }); }
module.exports = { openItin, closeItin: closeTile };
