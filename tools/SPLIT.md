# Split loading (js/, i18n/)

The home used to load all of app.js (~470 KB gzip), every language table (i18n.js, ~210 KB) and every data file before
it could draw. Now it loads `js/core.js` only; every other screen loads its code when first opened (Dylan 12/30, speed).

**app.js and i18n.js are still the sources. Edit them as before, then run:**

    node tools/split.mjs

and commit app.js / i18n.js together with the files it changed in `js/` and `i18n/`. `tests/split.js` fails while they are
out of step (`node tools/split.mjs --check`), and the Page names Action regenerates them on main as a safety net.
`node tools/split.mjs --stats` prints the sizes.

## What it makes

| file | what | loaded |
|---|---|---|
| `js/core.js` | the home, setup's first step, sign-in, My pages, the router, every listener; plus the loader | index.html |
| `js/guest.js` | the event page and its tabs, detail sheets, RSVP | a page, the editor, the lists |
| `js/builder.js` | the editor, setup's later steps, sharing | the editor (and in the background on setup) |
| `js/org.js` | guest lists, seating, invitations, fields, shuttles, arrivals | `#guests/…`, organizer demos |
| `i18n/<lang>.js` | one interface language | when that language is in use |

Data files and libraries are not in index.html any more: `airports.js`, `airlines.js`, `examples.js`, `osm-snapshots.js`,
`qrcode.js`, lz-string and Leaflet (+ its CSS) load the first time the page reads `window.AIRPORTS`, `window.L`, … (the
list is `lazy` in `tools/split-map.json`).

## How it works

- app.js is one `(() => { … })()`. split.mjs writes its top-level statements out without that wrapper, so they become
  globals shared by all the page's scripts (functions on `window`, `const`/`let` in the global scope). A test checks that
  no top-level name is also a browser global (`open`, `name`, `status`…): don't name a top-level function like one.
- `tools/split-map.json` → `assign` names the chunk of a function (or of a data const listed under `data`). **Anything not
  listed stays in core**, so a new function needs nothing. Everything that isn't a function (`let`, listeners, other
  statements) stays in core, in its original order.
- A function in a chunk that is used from elsewhere gets a stub in core. Called before its chunk is loaded, the stub loads
  the chunk synchronously and carries on, so nothing breaks; the console then says
  `split: loaded <chunk>:<function> on first use (…)`. If you see that on a common path, either move the function to core
  (delete its line from `assign`) or have the screen load its chunk first (below).
- `routeNeeds()` in app.js lists what each address needs (chunks, data such as `AIRPORTS`, `lang:es`); `route()` loads
  those first, with the loading skeleton, then draws. `__EP.need('builder', 'AIRPORTS')` (a promise) and `__EP.has(…)`
  work anywhere, e.g. before a screen opened by code rather than by the address (see startFromWebsite). app.js run on its
  own (no js/core.js) gets a stand-in `__EP` that says everything is loaded.
- Functions that run while js/core.js itself starts (before `route()`) must stay in core: a chunk loaded then can't see
  the consts declared after that point.
- Languages: `window.EP_I18N` loads `i18n/<lang>.js` the first time a language is read; `routeNeeds` loads the active
  one before drawing. New languages in i18n.js are picked up automatically.
- Chunk addresses carry a content hash (`js/guest.js?v=…`), so a deploy never mixes an old chunk with a new core.
- sw.js keeps js/core.js on install; chunks, data and the active language are cached when used, and the page sends the
  rest to the service worker once it has settled ('warm'), so every screen opens offline after one visit. Offline, the
  page loads every chunk from the cache up front (Safari can't load on first use offline).

## Re-tuning the assignment

The assignment came from V8 coverage of each screen (home, setup, a page and its tabs, the editor, My pages, the lists)
plus the test suite's `split: loaded …` lines. Moving a function is one line in `assign`; run `node tools/split.mjs` and
`node tests/split.js` (it checks that the home loads core only and the main screens load nothing on first use).
