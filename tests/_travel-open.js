// Travel since 12/26 (v2, tests/travel-modes.js): a guest first picks how they are getting there, and each mode's older
// lists (airports with Google Flights / Kayak, airlines, the flight map, rental cars, transit stops) sit folded under that
// leg's More. Tests that drive those older lists show them all: the fold where they wait, and the From / dates bar.
module.exports = (ctx) => ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style'); s.textContent = '[data-tv-park][hidden], .tv-more[hidden], .tv-leg:not(.open) .tv-lb { display: block !important } .tv-trip[hidden] { display: block !important } .tp-tripbar[hidden] { display: grid !important } .tv-nofrom .tripbar .field.origin { display: block !important }'; document.head.appendChild(s);
}));
