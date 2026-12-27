// Travel is a trip-plan checklist since 12/26 (tests/travel-plan.js): one row open at a time and each row's older links
// behind a More sites fold; From and the dates fold into one line. Tests that drive those older lists (airports, airlines, rental cars, hotels) show them all.
module.exports = (ctx) => ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style'); s.textContent = '.tp-it .tp-b { display: block !important } .tp-more[hidden] { display: block !important } .tp-tripbar[hidden] { display: grid !important }'; document.head.appendChild(s);
}));
