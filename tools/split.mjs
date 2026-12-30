#!/usr/bin/env node
// Splits app.js (the source: edit it as before) into js/core.js, which the home needs, and js/<chunk>.js files loaded on
// demand; and i18n.js into i18n/<lang>.js, one file per interface language (Dylan 12/30, speed: "Lets do it").
//
//   node tools/split.mjs          regenerate js/ and i18n/ (run it after editing app.js, i18n.js or tools/split-map.json)
//   node tools/split.mjs --check  exit 1 when js/ or i18n/ are not what app.js + i18n.js would generate (tests/split.js)
//   node tools/split.mjs --stats  sizes per file
//
// How it works (details: tools/SPLIT.md):
// - app.js is one IIFE. Its body's top-level statements are written out without the wrapper, so their names become
//   globals shared by every classic script on the page (functions and vars on window, const/let in the global lexical scope).
// - tools/split-map.json assigns names to chunks. Only functions (function declarations, consts holding an arrow or a
//   function) and data consts listed under "data" move; everything else (let, side effects, listeners) stays in core, in order.
// - A moved name used outside its chunk gets a stub in core: called before its chunk is loaded, the stub loads the chunk
//   synchronously (the service worker serves it offline) and forwards the call, so a path nobody preloaded still works.
//   Screens preload what they need with need('chunk') (async, skeleton shown) so the stubs rarely load anything.
// - Data files (airports, examples, Leaflet…) are window properties that load their file on first use (split-map "lazy").
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { tokenize, stripComments } from './jstok.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MODE = process.argv.includes('--check') ? 'check' : process.argv.includes('--stats') ? 'stats' : 'write';
const MAP = JSON.parse(rd('tools/split-map.json'));
const KW = new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of static get set null true false undefined NaN Infinity arguments'.split(' '));
// globals a moved data const may use while its chunk loads (the result can't depend on when that is)
const PURE_GLOBALS = new Set(['Object', 'Array', 'Map', 'Set', 'WeakMap', 'WeakSet', 'RegExp', 'String', 'Number', 'Boolean', 'Math', 'JSON', 'Symbol', 'parseInt', 'parseFloat', 'encodeURIComponent', 'decodeURIComponent']);
const STMT_KW = new Set(['const', 'let', 'var', 'function', 'class', 'if', 'try', 'for', 'while', 'do', 'switch', 'return', 'throw']);
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

// ---------- app.js → top-level statements ----------
export function parseApp(src) {
  const T = tokenize(src);
  const close = { '(': ')', '[': ']', '{': '}' };
  const match = (k) => { // index of the token closing the bracket at k
    let d = 0; for (let j = k; j < T.length; j++) { const v = T[j].t === 'p' ? T[j].v : ''; if (v === '(' || v === '[' || v === '{') d++; else if (v === ')' || v === ']' || v === '}') { d--; if (!d) return j; } }
    throw new Error('unbalanced bracket at ' + T[k].s);
  };
  const is = (k, v) => T[k] && T[k].v === v && (T[k].t === 'p' || T[k].t === 'id');
  // (() => { 'use strict'; … })();
  if (!(is(0, '(') && is(1, '(') && is(2, ')') && is(3, '=>') && is(4, '{'))) throw new Error('app.js must start with (() => {');
  const bodyEnd = match(4); let k = 5;
  if (T[k].t === 'str' && /use strict/.test(T[k].v)) { k++; if (is(k, ';')) k++; }
  const endsExpr = (tk) => tk && ((tk.t === 'id' && !KW.has(tk.v)) || ['true', 'false', 'null', 'undefined', 'this'].includes(tk.v) || tk.t === 'num' || tk.t === 'str' || tk.t === 're' || (tk.t === 'tpl' && tk.v.endsWith('`')) || (tk.t === 'p' && [')', ']', '}', '++', '--'].includes(tk.v)));
  const startsStmt = (tk) => tk && (tk.t === 'id' ? !['in', 'instanceof', 'of'].includes(tk.v) : tk.t === 'num' || tk.t === 'str' || tk.t === 're' || (tk.t === 'p' && ['++', '--', '!'].includes(tk.v)));
  const scanToEnd = (j) => { // const/let/var/expression statement: to its ';' (or where ASI ends it)
    for (; j < bodyEnd; j++) {
      const v = T[j].t === 'p' ? T[j].v : '';
      if (v === '(' || v === '[' || v === '{') { j = match(j); if (T[j + 1] && T[j + 1].nl && j + 1 < bodyEnd && (STMT_KW.has(T[j + 1].v) && T[j + 1].t === 'id') && endsExpr(T[j])) return j; continue; }
      if (v === ';') return j;
      if (T[j + 1] && T[j + 1].nl && j + 1 < bodyEnd && endsExpr(T[j]) && startsStmt(T[j + 1])) return j;
    }
    return bodyEnd - 1;
  };
  const stmts = [];
  while (k < bodyEnd) {
    const a = k; let kind, names = [], e, fnConst = false, pattern = false;
    const v0 = T[k].v;
    if (is(k, 'function') || (is(k, 'async') && is(k + 1, 'function') && !T[k + 1].nl)) {
      kind = 'function'; let j = is(k, 'async') ? k + 2 : k + 1; if (is(j, '*')) j++;
      names = [T[j].v]; j = match(j + 1); // params
      e = match(j + 1); // body
    } else if (is(k, 'class')) {
      kind = 'class'; names = [T[k + 1].v]; let j = k + 2; while (!is(j, '{')) j++; e = match(j);
    } else if (is(k, 'if')) {
      kind = 'if'; let j = match(k + 1) + 1;
      for (;;) { j = is(j, '{') ? match(j) : scanToEnd(j); if (is(j + 1, 'else')) { j += 2; if (is(j, 'if')) j = match(j + 1) + 1; continue; } break; }
      e = j;
    } else if (is(k, 'try')) {
      kind = 'try'; let j = match(k + 1);
      if (is(j + 1, 'catch')) { j += 2; if (is(j, '(')) j = match(j) + 1; j = match(j); }
      if (is(j + 1, 'finally')) j = match(j + 2);
      e = j;
    } else if ((v0 === 'const' || v0 === 'let' || v0 === 'var') && T[k].t === 'id') {
      kind = v0; e = scanToEnd(k + 1);
      // declarators: name [= init] , …
      let j = k + 1; const decls = [];
      while (j <= e) {
        if (is(j, '{') || is(j, '[')) { pattern = true; const m = match(j); for (let x = j; x < m; x++) if (T[x].t === 'id' && !is(x + 1, ':') && !KW.has(T[x].v) && !is(x - 1, '.')) names.push(T[x].v); j = m + 1; }
        else { names.push(T[j].v); j++; }
        const d = { init: -1, end: -1 };
        if (is(j, '=')) { d.init = j + 1; for (j = j + 1; j <= e; j++) { if (T[j].t === 'p' && ['(', '[', '{'].includes(T[j].v)) { j = match(j); continue; } if (is(j, ',') || (j === e && is(j, ';'))) break; } }
        d.end = is(j, ';') || is(j, ',') ? j - 1 : Math.min(j, e); decls.push(d);
        if (is(j, ',')) { j++; continue; } break;
      }
      if (kind === 'const' && decls.length === 1 && !pattern && decls[0].init > 0) { // const f = (…) => …, x => …, function …, async …
        let i = decls[0].init; if (is(i, 'async') && !T[i + 1].nl) i++;
        const last = decls[0].end;
        if (is(i, 'function')) { let j = i + 1; if (is(j, '*')) j++; if (T[j].t === 'id') j++; fnConst = is(j, '(') && match(match(j) + 1) === last; }
        else if (T[i].t === 'id' && is(i + 1, '=>')) fnConst = !is(i + 2, '{') || match(i + 2) === last;
        else if (is(i, '(') && is(match(i) + 1, '=>')) { const b = match(i) + 2; fnConst = !is(b, '{') || match(b) === last; }
      }
    } else { kind = 'expr'; e = scanToEnd(k); }
    if (is(e + 1, ';') && kind !== 'const' && kind !== 'let' && kind !== 'var' && kind !== 'expr') e++; // `function f() {};`
    const refs = new Set();
    for (let j = a; j <= e; j++) if (T[j].t === 'id' && !KW.has(T[j].v) && !(T[j - 1] && T[j - 1].t === 'p' && (T[j - 1].v === '.' || T[j - 1].v === '?.'))) refs.add(T[j].v);
    names.forEach(n => refs.delete(n));
    stmts.push({ i: stmts.length, kind, names, refs, fnConst, pattern, s: T[a].s, e: T[e].e, tokS: a, tokE: e });
    k = e + 1;
  }
  return stmts;
}

// ---------- i18n.js → per-language tables ----------
function i18nTables() {
  const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(rd('i18n.js'), ctx, { filename: 'i18n.js' });
  const I = ctx.window.EP_I18N; const langs = Object.keys(I);
  langs.forEach(l => { if (!/^[a-z]{2,3}(-[A-Za-z]+)?$/.test(l) || typeof I[l] !== 'object') throw new Error('i18n.js: unexpected key ' + l); });
  return { langs, I };
}

// ---------- the runtime that goes at the top of js/core.js ----------
function prelude(cfg) {
  return `// GENERATED by tools/split.mjs from app.js and tools/split-map.json. Do not edit: edit app.js, then run node tools/split.mjs.
'use strict';
var __EP = (() => {
  const S = document.currentScript, BASE = new URL('..', S && S.src || location.href).href; // the site root (js/ is one level down)
  const C = ${JSON.stringify(cfg.chunks)}; // chunk → file (versioned)
  const LAZY = ${JSON.stringify(cfg.lazy)}; // window property → file that defines it
  const LANGS = ${JSON.stringify(cfg.langs)}, LV = ${JSON.stringify(cfg.langV)};
  const ran = new Set(), busy = new Map(), files = new Map(), sync = [];
  const abs = (f) => /^https?:/.test(f) ? f : BASE + f;
  const exec = (code, url) => { const s = document.createElement('script'); s.text = code + '\\n//# sourceURL=' + url; document.head.appendChild(s); s.remove(); };
  const getSync = (url) => { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); if (x.status && x.status !== 200) throw new Error('could not load ' + url + ' (' + x.status + ')'); return x.responseText; };
  const css = (href) => new Promise(ok => { if (document.querySelector('link[href="' + href + '"]')) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.crossOrigin = ''; l.onload = l.onerror = () => ok();
    // where index.html had it: before the app's own styles, which override some of its rules (.leaflet-container { font: inherit })
    const own = document.querySelector('link[rel="stylesheet"][href="styles.css"]'); if (own) own.before(l); else document.head.appendChild(l); });
  // a file (chunk, data, library): once; async through a script tag, sync (a stub or a lazy property touched first) through XHR
  const fileAsync = (f, sp) => { if (files.has(f)) return files.get(f); const p = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = abs(f); if (/^https?:/.test(f)) s.crossOrigin = ''; s.onload = () => ok(); s.onerror = () => { files.delete(f); ko(new Error('could not load ' + f)); }; document.head.appendChild(s); });
    files.set(f, p); return Promise.all([p, sp && css(sp)]); };
  const fileSync = (f, sp) => { if (files.has(f) && files.get(f).done) return; const url = abs(f); exec(getSync(url), url); const p = Promise.resolve(); p.done = true; files.set(f, p); if (sp) css(sp); };
  const markDone = (f) => { const p = files.get(f); if (p) p.then(() => { p.done = true; }, () => {}); };
  // window.X that loads its file the first time it is read (Leaflet's own noConflict reads window.L while loading: undefined then)
  const loading = new Set();
  Object.entries(LAZY).forEach(([k, d]) => {
    if (k in window) return;
    Object.defineProperty(window, k, { configurable: true, enumerable: true,
      get() { const cs = document.currentScript; if (loading.has(d.f) || (cs && cs.src === abs(d.f))) return undefined; /* the file itself reading it while it loads */ loading.add(d.f); try { note(k + ':' + d.f); fileSync(d.f, d.css); } catch (e) { console.warn(e); } finally { loading.delete(d.f); } const o = Object.getOwnPropertyDescriptor(window, k); return o && 'value' in o ? o.value : undefined; },
      set(v) { Object.defineProperty(window, k, { value: v, writable: true, configurable: true, enumerable: true }); } });
  });
  const lazyFor = (k) => { const d = LAZY[k]; const o = Object.getOwnPropertyDescriptor(window, k); return d && o && o.get ? fileAsync(d.f, d.css).then(() => markDone(d.f)) : Promise.resolve(); };
  // interface languages: window.EP_I18N[lang] loads i18n/<lang>.js on first use
  const RAW = {};
  const langFile = (l) => 'i18n/' + l + '.js?v=' + LV[l];
  const langSync = (l) => { if (l in RAW || !LANGS.includes(l)) return; note(langFile(l)); try { fileSync(langFile(l)); } catch (e) { console.warn(e); } };
  window.EP_I18N = new Proxy(RAW, {
    get(o, k) { if (typeof k === 'string' && !(k in o) && LANGS.includes(k)) langSync(k); return o[k]; },
    set(o, k, v) { o[k] = v; return true; }, // i18n/<lang>.js: EP_I18N.<lang> = {…}
    has(o, k) { return k in o || LANGS.includes(k); },
    ownKeys(o) { LANGS.forEach(langSync); return Reflect.ownKeys(o); },
    getOwnPropertyDescriptor(o, k) { if (typeof k === 'string' && LANGS.includes(k)) langSync(k); return Reflect.getOwnPropertyDescriptor(o, k); },
  });
  const lang = (l) => !l || l in RAW || !LANGS.includes(l) ? Promise.resolve() : fileAsync(langFile(l)).then(() => markDone(langFile(l)));
  const chunk = (n) => { if (ran.has(n)) return Promise.resolve(); if (!busy.has(n)) busy.set(n, fileAsync(C[n]).then(() => { busy.delete(n); markDone(C[n]); }, (e) => { busy.delete(n); throw e; })); return busy.get(n); };
  // need('guest', 'builder', 'lang:es', 'L'): everything listed, loaded (in parallel); resolves at once when it already is
  // (all settle first: what did load is usable even when something else failed)
  const need = (...xs) => Promise.allSettled(xs.flat().filter(Boolean).map(x => x.startsWith('lang:') ? lang(x.slice(5)) : C[x] ? chunk(x) : lazyFor(x)))
    .then(rs => { const bad = rs.find(r => r.status === 'rejected'); if (bad) throw bad.reason; });
  const has = (...xs) => xs.flat().filter(Boolean).every(x => x.startsWith('lang:') ? (x.slice(5) in RAW || !LANGS.includes(x.slice(5))) : C[x] ? ran.has(x) : !(Object.getOwnPropertyDescriptor(window, x) || {}).get);
  let booting = true;
  const note = (x) => { sync.push(x); console.warn('split: loaded ' + x + ' on first use (' + (location.search + location.hash).slice(0, 60) + ')'); };
  const needSync = (n, why) => { if (ran.has(n)) return; note(n + (why ? ':' + why : '')); if (booting) console.error('split: chunk ' + n + ' needed while js/core.js is still starting (keep what the start runs in core: tools/split-map.json)'); fileSync(C[n]); if (!ran.has(n)) throw new Error('chunk ' + n + ' did not run'); };
  // every chunk and the active language, for the service worker to keep (offline), once the page has settled
  // (small, often needed files first: the service worker keeps them one at a time)
  const warmList = () => [...new Set([...Object.values(LAZY).flatMap(d => [d.f, d.css]).filter(f => /^https?:/.test(f)), ...Object.values(C), document.documentElement.lang in LV ? langFile(document.documentElement.lang) : '', ...Object.values(LAZY).map(d => d.f)].filter(Boolean).map(abs))];
  // offline, a first use can't load anything in Safari (its synchronous requests skip the service worker): load every chunk
  // and data file from the cache up front, and again whenever the connection drops
  const offline = () => need(Object.keys(C), Object.keys(LAZY)).catch(() => {});
  if (navigator.onLine === false) setTimeout(offline); addEventListener('offline', offline);
  return { need, has, needSync, booted: () => { booting = false; }, run: (n) => !ran.has(n) && !!ran.add(n), sync, warmList, langFile: (l) => LANGS.includes(l) ? abs(langFile(l)) : '', all: () => [...Object.keys(C), ...Object.keys(LAZY)], langs: () => LANGS.map(l => 'lang:' + l), chunks: C };
})();
var need = __EP.need, needed = __EP.has;
function __epStub(c, n) {
  const f = function () { __EP.needSync(c, n); const g = window[n]; if (g === f) throw new Error(n + ' is not in chunk ' + c); return new.target ? Reflect.construct(g, arguments) : g.apply(this, arguments); };
  return f;
}
`;
}

// ---------- main ----------
function build() {
  const src = rd('app.js');
  const stmts = parseApp(src);
  const byName = new Map(); stmts.forEach(s => s.names.forEach(n => byName.set(n, s)));
  const assign = MAP.assign || {}; const dataOK = new Set(MAP.data || []);
  const warn = [];
  // which statements move, and where
  const chunkOf = new Map(); // stmt index → chunk
  for (const s of stmts) {
    if (s.names.length !== 1) continue; const n = s.names[0]; const c = assign[n]; if (!c || c === 'core') continue;
    if (!MAP.chunks[c]) { warn.push(`${n}: unknown chunk ${c}`); continue; }
    const movable = s.kind === 'function' || (s.kind === 'const' && (s.fnConst || dataOK.has(n)));
    if (!movable) { warn.push(`${n}: not movable (${s.kind}), kept in core`); continue; }
    chunkOf.set(s.i, c);
  }
  // data consts: only when every statement that mentions them is in the same chunk, and their initializer mentions no let and no other chunk
  const lets = new Set(stmts.filter(s => s.kind === 'let' || s.kind === 'var').flatMap(s => s.names));
  const users = new Map(); stmts.forEach(s => s.refs.forEach(r => { if (byName.has(r)) { if (!users.has(r)) users.set(r, []); users.get(r).push(s); } }));
  let changed = true;
  while (changed) {
    changed = false;
    for (const s of stmts) {
      const c = chunkOf.get(s.i); if (!c || s.kind !== 'const' || s.fnConst) continue; const n = s.names[0];
      const bad = (users.get(n) || []).find(u => chunkOf.get(u.i) !== c) || [...s.refs].find(r => byName.has(r) ? (lets.has(r) || byName.get(r).kind !== 'const' || byName.get(r).fnConst || (chunkOf.has(byName.get(r).i) && chunkOf.get(byName.get(r).i) !== c)) : !PURE_GLOBALS.has(r));
      if (bad) { chunkOf.delete(s.i); changed = true; warn.push(`${n}: data kept in core (${typeof bad === 'string' ? 'uses ' + bad : 'used by ' + (bad.names[0] || bad.kind + '@' + bad.s)})`); }
    }
  }
  // stubs: moved names mentioned outside their chunk
  const stubs = new Map();
  for (const s of stmts) {
    const mine = chunkOf.get(s.i) || 'core';
    for (const r of s.refs) { const d = byName.get(r); if (!d) continue; const c = chunkOf.get(d.i); if (c && c !== mine) { if (d.kind !== 'function' && !d.fnConst) throw new Error(`${r} is data in ${c} but used from ${mine}`); stubs.set(r, c); } }
  }
  // the page must not clobber the browser's own globals (window.open, name, status, …)
  const reserved = new Set(MAP.windowNames || []);
  stmts.forEach(s => s.names.forEach(n => { if (reserved.has(n)) throw new Error(`app.js top-level name ${n} is also a browser global: rename it`); }));

  const text = (s) => src.slice(s.s, s.e);
  const chunks = {}; Object.keys(MAP.chunks).forEach(c => { chunks[c] = { fns: [], rest: [] }; });
  const core = [], boot = []; const bootRe = (MAP.bootLast || []).map(r => new RegExp(r));
  for (const s of stmts) {
    const c = chunkOf.get(s.i);
    if (!c && bootRe.some(r => r.test(text(s)))) { boot.push(text(s)); continue; }
    if (!c) { core.push(text(s)); continue; }
    let t = text(s);
    if (s.kind === 'function') { t = t.replace(/^(async\s+)?function(\s*\*)?\s*([\w$]+)/, (m, a, g, n) => `var ${n} = ${a || ''}function${g || ''} ${n}`); if (!t.endsWith(';')) t += ';'; chunks[c].fns.push(t); }
    else { t = t.replace(/^const\b/, 'var'); if (!t.endsWith(';')) t += ';'; chunks[c].rest.push(t); }
  }
  const out = {};
  const chunkFiles = {};
  for (const [c, v] of Object.entries(chunks)) {
    const body = stripComments(v.fns.concat(v.rest).join('\n'));
    const code = `// GENERATED by tools/split.mjs from app.js (chunk ${c}). Do not edit: edit app.js, then run node tools/split.mjs.\n'use strict';\nif (__EP.run(${JSON.stringify(c)})) {\n${body}\n}\n`;
    out[`js/${c}.js`] = code; chunkFiles[c] = `js/${c}.js?v=${hash(code)}`;
  }
  const { langs, I } = i18nTables();
  const langV = {};
  for (const l of langs) { const code = `// GENERATED by tools/split.mjs from i18n.js. Do not edit: edit i18n.js, then run node tools/split.mjs.\nwindow.EP_I18N[${JSON.stringify(l)}] = ${JSON.stringify(I[l])};\n`; out[`i18n/${l}.js`] = code; langV[l] = hash(code); }
  const stubText = [...stubs].sort().map(([n, c]) => `var ${n} = __epStub(${JSON.stringify(c)}, ${JSON.stringify(n)});`).join('\n');
  out['js/core.js'] = prelude({ chunks: chunkFiles, lazy: MAP.lazy || {}, langs, langV }) + stubText + '\n' + stripComments(core.join('\n')) + '\n__EP.booted();\n' + stripComments(boot.join('\n')) + '\n';
  if (boot.length !== (MAP.bootLast || []).length) throw new Error(`bootLast: matched ${boot.length} of ${(MAP.bootLast || []).length} statements (app.js's boot lines changed? update tools/split-map.json)`);
  for (const [f, code] of Object.entries(out)) new vm.Script(code, { filename: f }); // each file parses (throws a SyntaxError naming it)
  return { out, warn, stmts, chunkOf, stubs };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const { out, warn } = build();
  const owned = (d) => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f) : [];
  const stale = [...owned('js'), ...owned('i18n')].filter(f => !(f in out));
  if (MODE === 'check') {
    const bad = Object.entries(out).filter(([f, c]) => !fs.existsSync(path.join(ROOT, f)) || rd(f) !== c).map(([f]) => f).concat(stale);
    if (bad.length) { console.error('split output is stale: ' + bad.join(', ') + '\nrun: node tools/split.mjs'); process.exit(1); }
    console.log('split output is up to date');
  } else {
    if (MODE === 'write') {
      for (const [f, c] of Object.entries(out)) { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); if (!fs.existsSync(path.join(ROOT, f)) || rd(f) !== c) fs.writeFileSync(path.join(ROOT, f), c); }
      stale.forEach(f => fs.unlinkSync(path.join(ROOT, f)));
    }
    if (process.argv.includes('-v')) warn.forEach(w => console.log('note: ' + w));
    for (const [f, c] of Object.entries(out).sort()) if (MODE === 'stats' || f.startsWith('js/')) console.log(f.padEnd(16), String(Buffer.byteLength(c)).padStart(9), 'B', String(zlib.gzipSync(Buffer.from(c), { level: 9 }).length).padStart(8), 'B gzip');
  }
}
