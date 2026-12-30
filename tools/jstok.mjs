// A small JavaScript tokenizer for tools/split.mjs (no dependencies, so the GitHub Action and any checkout can run it).
// Enough of the grammar to find app.js's top-level statements, the names they declare and the names they mention:
// comments, strings, template literals (nested ${…}), regular expressions vs division, numbers, identifiers, punctuators.
const KW_BEFORE_EXPR = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'extends']);
const PUNCT = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'];
const idStart = (c) => /[A-Za-z_$\u00c0-\uffff]/.test(c) || c === '\\';
const idPart = (c) => /[A-Za-z0-9_$\u00c0-\uffff\u200c\u200d]/.test(c);

// tokens: { t: 'id'|'num'|'str'|'tpl'|'re'|'p', v, s, e, nl (a line break before it) }. Template literals come out as one
// 'tpl' token holding the raw text, plus the tokens of each ${…} part (so names used inside them are seen).
export function tokenize(src) {
  const out = []; let i = 0; const n = src.length; let nl = false;
  const tplStack = []; // brace depth at which each open ${ … } returns to its template
  let braceDepth = 0;
  const prevSig = () => out.length ? out[out.length - 1] : null;
  const regexOK = () => {
    const p = prevSig(); if (!p) return true;
    if (p.t === 'tpl') return p.v.endsWith('${');
    if (p.t === 'num' || p.t === 'str' || p.t === 're') return false;
    if (p.t === 'id') return KW_BEFORE_EXPR.has(p.v);
    if (p.t === 'p') return !(p.v === ')' || p.v === ']' || p.v === '}' || p.v === '++' || p.v === '--');
    return true;
  };
  const push = (t, v, s, e) => { out.push({ t, v, s, e, nl }); nl = false; };
  const readTemplate = (start) => { // i points after ` or after the } closing a ${…}
    while (i < n) {
      const c = src[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { i++; push('tpl', src.slice(start, i), start, i); return; }
      if (c === '$' && src[i + 1] === '{') { i += 2; push('tpl', src.slice(start, i), start, i); tplStack.push(braceDepth); braceDepth++; return; }
      i++;
    }
    throw new Error('unterminated template at ' + start);
  };
  while (i < n) {
    const c = src[i];
    if (c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029') { nl = true; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\f' || c === '\v' || c === '\u00a0' || c === '\ufeff') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n' && src[i] !== '\r') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); if (j < 0) throw new Error('unterminated comment at ' + i); if (/[\n\r]/.test(src.slice(i, j))) nl = true; i = j + 2; continue; }
    const s = i;
    if (c === '"' || c === "'") { i++; while (i < n && src[i] !== c) { if (src[i] === '\\') i++; else if (src[i] === '\n') throw new Error('newline in string at ' + s); i++; } i++; push('str', src.slice(s, i), s, i); continue; }
    if (c === '`') { i++; readTemplate(s); continue; }
    if (c === '}' && tplStack.length && tplStack[tplStack.length - 1] === braceDepth - 1) { tplStack.pop(); braceDepth--; i++; readTemplate(s); continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) { i++; while (i < n && /[0-9A-Za-z_.]/.test(src[i])) { if ((src[i] === 'e' || src[i] === 'E') && (src[i + 1] === '+' || src[i + 1] === '-') && !/^0[xX]/.test(src.slice(s, i))) i++; i++; } push('num', src.slice(s, i), s, i); continue; }
    if (idStart(c)) { i++; while (i < n && idPart(src[i])) i++; push('id', src.slice(s, i), s, i); continue; }
    if (c === '#' && idStart(src[i + 1] || '')) { i++; while (i < n && idPart(src[i])) i++; push('id', src.slice(s, i), s, i); continue; }
    if (c === '/' && regexOK()) {
      i++; let cls = false;
      while (i < n) { const d = src[i]; if (d === '\\') { i += 2; continue; } if (d === '\n') throw new Error('newline in regex at ' + s); if (cls) { if (d === ']') cls = false; } else if (d === '[') cls = true; else if (d === '/') break; i++; }
      i++; while (i < n && idPart(src[i])) i++; push('re', src.slice(s, i), s, i); continue;
    }
    let p = PUNCT.find(x => src.startsWith(x, i)) || c;
    if (p === '?.' && /[0-9]/.test(src[i + 2] || '')) p = '?'; // a ? .5 : b
    if (p === '{') braceDepth++; else if (p === '}') braceDepth--;
    i += p.length; push('p', p, s, i);
  }
  return out;
}

// Source text without comments: each comment that spans a line break becomes one '\n', others a space (so ASI and
// token boundaries are unchanged); trailing spaces and runs of blank lines are dropped.
export function stripComments(src) {
  let o = '', i = 0, last = 0; const n = src.length;
  const toks = tokenize(src); // the tokens tell strings/regex/templates apart from comments
  for (const tk of toks) {
    const gap = src.slice(last, tk.s); o += cleanGap(gap); o += src.slice(tk.s, tk.e); last = tk.e;
  }
  o += cleanGap(src.slice(last));
  return o.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n');
  function cleanGap(g) {
    if (!g.includes('/')) return g;
    let r = '', j = 0;
    while (j < g.length) {
      if (g[j] === '/' && g[j + 1] === '/') { while (j < g.length && g[j] !== '\n') j++; continue; }
      if (g[j] === '/' && g[j + 1] === '*') { const k = g.indexOf('*/', j + 2); r += /\n/.test(g.slice(j, k)) ? '\n' : ' '; j = k + 2; continue; }
      r += g[j++];
    }
    return r;
  }
}
