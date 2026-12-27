// Event pages show their sections as tiles (Dylan 12/26); a section's content is in its tile's bottom sheet.
// openTile(page, sel): wait for sel in the DOM; if it sits in a tile sheet that isn't open, open that tile's sheet.
// closeTile(page): close an open tile sheet (the tab bar is inert while one is open).
async function closeTile(page) {
  if (await page.$('dialog.tsheet[open]')) { await page.click('dialog.tsheet[open] [data-tsh-close]'); await page.waitForFunction(() => !document.querySelector('dialog.tsheet[open]')); await page.waitForTimeout(150); }
}
async function openTile(page, sel) {
  await page.waitForSelector(sel, { state: 'attached', timeout: 30000 });
  const k = await page.evaluate((sel) => { const el = document.querySelector(sel); const p = el && el.closest('.tsh-pane'); if (!p) return ''; const d = p.closest('dialog.tsheet'); return d.open && !p.hidden ? '' : p.dataset.tsh; }, sel);
  if (!k) return;
  await closeTile(page);
  await page.click(`.tiles [data-tile="${k}"]`); await page.waitForSelector('dialog.tsheet[open]'); await page.waitForTimeout(200);
}
module.exports = { openTile, closeTile };
