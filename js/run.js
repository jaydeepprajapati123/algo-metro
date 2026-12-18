'use strict';
/* Runs the learner's JavaScript in a worker against the tests, and records a solution line by line for the walkthrough player. */
const JSR = (() => {
  /* ---------- ready-made helpers for the problems ---------- */
  class ListNode { constructor(val = 0, next = null) { this.val = val; this.next = next; } }
  class TreeNode { constructor(val = 0, left = null, right = null) { this.val = val; this.left = left; this.right = right; } }
  class Heap {
    constructor(compare = (a, b) => a - b) {
      this.items = [];
      this.compare = compare;
    }
    get size() { return this.items.length; }
    peek() { return this.items[0]; }
    push(x) {
      const a = this.items;
      let i = a.push(x) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (this.compare(a[up], a[i]) <= 0) break;
        [a[up], a[i]] = [a[i], a[up]];
        i = up;
      }
    }
    pop() {
      const a = this.items, top = a[0], last = a.pop();
      if (a.length === 0) return top;
      a[0] = last;
      let i = 0;
      while (true) {
        let best = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < a.length && this.compare(a[child], a[best]) < 0) best = child;
        }
        if (best === i) return top;
        [a[best], a[i]] = [a[i], a[best]];
        i = best;
      }
    }
  }
  const ll = (a, loop = -1) => { const n = a.map(x => new ListNode(x)); n.forEach((x, i) => x.next = n[i + 1] || null); if (loop >= 0) n.at(-1).next = n[loop]; return n[0] || null; };
  const tree = a => { if (!a.length || a[0] === null) return null; const root = new TreeNode(a[0]), q = [root]; let i = 1; for (const n of q) for (const k of ['left', 'right']) if (i < a.length) { const v = a[i++]; if (v !== null) q.push(n[k] = new TreeNode(v)); } return root; };
  const node = (t, v) => !t ? null : t.val === v ? t : node(t.left, v) || node(t.right, v);
  const run = (f, ...a) => { f(...a); return a[0]; };
  const ops = (o, ...calls) => calls.map(([k, ...a]) => { if (typeof o[k] !== 'function') throw new TypeError(`the class has no method ${k}`); return o[k](...a); }).filter(x => x != null);
  const cmp = (a, b) => { if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < a.length && i < b.length; i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; };
  const items = x => { if (x == null) throw new TypeError(`the function gave back ${x}, not a list`); return [...x]; };
  const sorted = x => items(x).sort(cmp), anyorder = x => sorted(items(x).map(y => y && typeof y === 'object' ? sorted(y) : y)), rows = x => sorted(items(x).map(y => [...y])), near = x => Math.round(x * 1e5) / 1e5;
  const KIT = { ListNode, TreeNode, Heap, ll, tree, node, run, ops, sorted, anyorder, rows, near };

  /* ---------- values ---------- */
  const isList = x => x instanceof ListNode, isTree = x => x instanceof TreeNode, seq = x => Array.isArray(x) || ArrayBuffer.isView(x) || x instanceof Set;
  const chain = x => { const o = [], seen = new Set; for (let n = x; n; n = n.next) { if (seen.has(n) || o.length > 500) { o.push('loop'); break; } seen.add(n); o.push(n.val); } return o; };
  const level = x => { const o = [], q = [x]; for (let i = 0; i < q.length && i < 2000; i++) { const n = q[i]; if (!n) { o.push(null); continue; } o.push(n.val); q.push(n.left ?? null, n.right ?? null); } while (o.length && o.at(-1) === null) o.pop(); return o; };
  const plain = (x, d = 0) => d > 60 ? '...' : isList(x) ? chain(x) : isTree(x) ? level(x) : seq(x) ? Array.from(x, y => plain(y, d + 1)) : x;
  const same = (a, b) => { if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i])); if (typeof a === 'bigint') a = Number(a); if (typeof a === 'number' && typeof b === 'number') return a === b || !(Number.isInteger(a) && Number.isInteger(b)) && Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)); return a === b; };
  const clip = (s, n = 1200) => s.length > n ? s.slice(0, n) + ' …' : s;
  function repr(x, d = 0) {
    if (typeof x === 'string') return JSON.stringify(x); if (typeof x === 'bigint') return x + 'n'; if (typeof x === 'function') return `function ${x.name}`; if (x === null || typeof x !== 'object') return Object.is(x, -0) ? '0' : String(x);
    if (d > 5) return '…'; if (isList(x) || isTree(x)) return repr(plain(x), d); if (x instanceof Error) return `${x.name}: ${x.message}`;
    const a = [...(seq(x) ? x : [])].slice(0, 300).map(y => repr(y, d + 1)).join(', '); if (x instanceof Set) return `Set {${a}}`; if (seq(x)) return `[${a}]`;
    if (x instanceof Map) return `Map {${[...x].slice(0, 300).map(([k, v]) => repr(k, d + 1) + ' → ' + repr(v, d + 1)).join(', ')}}`;
    const n = x.constructor?.name; return `${n && n !== 'Object' ? n + ' ' : ''}{${Object.entries(x).slice(0, 60).map(([k, v]) => k + ': ' + repr(v, d + 1)).join(', ')}}`;
  }

  /* ---------- running ---------- */
  const NAME = 'your-code.js'; let out = '';
  const log = (...a) => { if (out.length < 6000) out += a.map(x => typeof x === 'string' ? x : repr(x)).join(' ') + '\n'; }, cons = { log, info: log, warn: log, error: log, debug: log, table: log };
  /* new Function puts two lines before the code */
  const load = (code, extra, more = {}) => { const k = { ...KIT, console: cons, ...more }; return new Function(...Object.keys(k), `"use strict";return (() => {${code}\n;${extra}\n;return __e => eval(__e);})();\n//# sourceURL=${NAME}`)(...Object.values(k)); };
  const explain = (e, last) => {
    if (!(e instanceof Error)) return { type: 'Error', msg: 'The code threw ' + clip(repr(e), 200) }; if (e instanceof RangeError && /call stack|recursion/i.test(e.message) || e.name === 'InternalError') return { type: 'RangeError', msg: 'The function calls itself too many times. Check the base case.' };
    const m = new RegExp(NAME.replace('.', '\\.') + ':(\\d+)').exec(e.stack || ''), line = m ? m[1] - 2 : 0; return { type: e.name, msg: e.message, ...(line > 0 && line <= last ? { line } : {}) };
  };
  function check(code, tests, extra = '') {
    out = ''; const last = code.split('\n').length; let ev; try { ev = load(code, extra); } catch (e) { return { error: explain(e, last), tests: [], out: clip(out) }; } const res = [];
    for (const [ex, want] of tests) { out = ''; let r; try { const got = plain(ev('(' + ex + ')')); r = { ok: same(got, plain(ev('(' + want + ')'))), got: clip(repr(got), 600) }; } catch (e) { r = { ok: false, error: explain(e, last) }; } r.out = clip(out); res.push(r); }
    return { tests: res };
  }

  /* ---------- the recorder: puts small calls into the code, so that each step and its variables can be seen ---------- */
  function tokens(src) {
    const t = []; let i = 0, line = 1; const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|[A-Za-z_$#][\w$]*|\d[\w.]*|\.\d+|=>|\.\.\.|\?\?=|\?\?|\?\.|&&=|\|\|=|[-+*\/%&|^<>=!]=?=?|[^\s]/y;
    while (i < src.length) {
      const p = t.at(-1), div = p && (/^[\w$"'`)\]]/.test(p.s) || p.s === '}') && !/^(return|typeof|case|in|of)$/.test(p.s); let s;
      if (src[i] === '`') { let j = i + 1, d = 0; for (; j < src.length; j++) { if (src[j] === '\\') j++; else if (!d && src[j] === '`') break; else if (src[j] === '$' && src[j + 1] === '{' && !d) { d = 1; j++; } else if (d && src[j] === '{') d++; else if (d && src[j] === '}') d--; } s = src.slice(i, j + 1); }
      else if (src[i] === '/' && !/[/*]/.test(src[i + 1]) && !div) { s = /^\/(?:[^\/\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/\w*/.exec(src.slice(i))?.[0] || '/'; }
      else { re.lastIndex = i; s = re.exec(src)[0]; if (/^(>>|<<|>>>|\*\*)/.test(src.slice(i, i + 3)) && /^[<>*]$/.test(s)) s = /^(>>>=?|>>=?|<<=?|\*\*=?)/.exec(src.slice(i))[0]; }
      if (!/^(\s|\/\/|\/\*)/.test(s)) t.push({ s, line, a: i, b: i + s.length }); for (const c of s) if (c === '\n') line++; i += s.length;
    } return t;
  }
  function record(src) {
    const t = tokens(src); let i = 0, o = '', last = 0; const s = () => t[i]?.s, bad = m => { throw new Error(`${m} at line ${t[i]?.line} near ${t.slice(i, i + 6).map(x => x.s).join(' ')}`); };
    /* learners leave out semicolons, so a statement also ends where JavaScript itself would end it: at a }, at the end, or at a new line that cannot go on */
    const FULL = /^(?:[\w$#"'`)\]}]|\/.)/, HALF = /^(?:new|typeof|void|delete|await|return|throw|in|of|instanceof|case|do|else|extends|yield|const|let|var)$/, MORE = /^(?:[.,;:?*%&|^<>=)\]([`\/]|[-+]|!=|in$|instanceof$)/;
    const twin = j => /^[-+]$/.test(t[j]?.s) && t[j + 1]?.s === t[j].s && t[j].b === t[j + 1].a, whole = j => j >= 0 && (FULL.test(t[j].s) && !HALF.test(t[j].s) || twin(j - 1) && whole(j - 2));
    const newline = () => i > 0 && i < t.length && src.slice(t[i - 1].b, t[i].a).includes('\n'), ended = () => i >= t.length || s() === ';' || s() === '}' || newline() && whole(i - 1) && (!MORE.test(s()) || twin(i));
    const semi = () => { if (s() === ';') take(); else if (ended() || newline()) o += ';'; else bad('no end of the statement'); };
    const take = () => { const x = t[i++]; if (!x) bad('end'); o += src.slice(last, x.b); last = x.b; return x.s; }, want = x => s() === x ? take() : bad('need ' + x), OPEN = '([{', SHUT = ')]}';
    const add = x => { if (t[i]) { o += src.slice(last, t[i].a); last = t[i].a; } o += x; };
    /* scopes: every name is read through a small function, a name that is not ready yet is left out */
    const view = sc => { const seen = new Set, a = []; let part = []; for (let q = sc; q; q = q.up) { part.unshift(...q.n.filter(n => !seen.has(n) && seen.add(n)).map(n => `["${n}",()=>${n}]`)); if (q.self && !seen.has('this')) { seen.add('this'); part.unshift('["this",()=>this]'); } if (q.fn !== q.up?.fn) { a.push(...part); part = []; } } return `[${a}]`; };
    const hook = (k, line, sc) => `__T.s("${k}",${line},${view(sc)})`, scope = (up, more) => ({ up, n: [], fn: up?.fn, ...more });
    /* the names in a pattern such as x, [a, b = 1] or {a, b} */
    function names(sc) { if (s() === '...') take(); if (OPEN.includes(s())) { const c = SHUT[OPEN.indexOf(take())]; while (s() !== c) { if (s() === ',') { take(); continue; } if (c === '}' && t[i + 1]?.s === ':') { take(); take(); } names(sc); if (s() === '=') { take(); expr(sc, [',', c]); } } take(); } else sc.n.push(take()); }
    function params(sc) { want('('); while (s() !== ')') { names(sc); if (s() === '=') { take(); expr(sc, [',', ')']); } if (s() === ',') take(); } take(); }
    function body(sc) { const line = t[i].line; void line; want('{'); add(`const __d=__T.in(${JSON.stringify(sc.fn)});try{`); while (s() !== '}') stmt(sc); add(`__T.s("ret",${t[i].line},${view(sc)});}finally{__T.out(__d)}`); take(); }
    const top = sc => !sc.fn;
    function klass(sc) { take(); const n = scope(sc); if (s() !== '{') take(); if (s() === 'extends') { take(); while (s() !== '{') take(); } want('{'); while (s() !== '}') { if (s() === ';') { take(); continue; } while (/^(static|get|set|async|\*)$/.test(s()) && !/^[(=;}]$/.test(t[i + 1].s)) take(); const nm = take(); if (s() === '(') { const f = scope(n, { fn: nm, self: 1 }); params(f); body(f); } else { if (s() === '=') { take(); expr(n, [';'], nm); } } } take(); }
    /* is the bracket here the start of an arrow function? */
    const arrow = () => { if (s() !== '(') return false; let d = 0, j = i; do { if (OPEN.includes(t[j].s)) d++; else if (SHUT.includes(t[j].s)) d--; j++; } while (d && j < t.length); return t[j]?.s === '=>'; };
    function lambda(sc, nm, end) { const f = scope(sc, { fn: nm || sc.fn || 'function' }); if (s() === '(') params(f); else f.n.push(take()); want('=>'); if (s() === '{') body(f); else expr(f, end, nm); }
    function expr(sc, end, nm = '') {
      const from = i;
      const open = end.includes(';') && !end.includes(')');
      while (i < t.length && !end.includes(s()) && !(open && i > from && ended())) {
        if (s() === 'function') { take(); if (s() === '*') take(); const g = /^\w/.test(s()) ? take() : nm, f = scope(sc, { fn: g || 'function', self: 1 }); params(f); body(f); } else if (s() === 'class') klass(sc); else if (arrow() || t[i + 1]?.s === '=>') lambda(sc, nm, [...end, ',']);
        else if (OPEN.includes(s())) { const c = SHUT[OPEN.indexOf(take())]; while (s() !== c) { const was = i; expr(sc, [c, ',']); if (s() === ',') take(); if (i === was) bad('cannot read this'); } take(); } else if (SHUT.includes(s())) return; else take(); nm = s() === ',' ? nm : '';
      }
    }
    function declare(sc) { take(); for (;;) { const k = sc.n.length; names(sc); const one = sc.n.length === k + 1 ? sc.n[k] : ''; if (s() === '=') { take(); expr(sc, [',', ';', 'of', 'in'], one); } if (s() !== ',') return; take(); } }
    function block(sc) { const b = scope(sc); want('{'); while (s() !== '}') stmt(b); take(); }
    const inner = (sc, pre = '') => { if (s() === '{' && !pre) return block(sc); add('{' + pre); const b = scope(sc); if (s() === '{') { take(); while (s() !== '}') stmt(b); take(); } else { b.in = t[i - 1].line; stmt(b); } o += '}'; };
    const cond = (sc, line) => { want('('); if (!top(sc)) add(`(${hook('line', line, sc)},`); else add('('); while (s() !== ')') { expr(sc, [')', ',']); if (s() === ',') take(); } o += ')'; take(); };
    /* the rest of a statement, with its commas */
    const rest = sc => { for (let go = true; go;) { const was = i; expr(sc, [';', ',']); go = s() === ','; if (go) take(); else if (i === was && !ended()) bad('cannot read this'); } };
    function stmt(sc) {
      const { line } = t[i], w = s();
      if (w === ';') return take(); if (w === '{') return block(sc); if (w === 'function') { take(); if (s() === '*') take(); const n = take(), f = scope(sc, { fn: n, self: 0 }); params(f); return body(f); } if (w === 'class') { return klass(sc); }
      if (/^\w/.test(w) && t[i + 1]?.s === ':') { take(); take(); return stmt(sc); }
      if (w === 'if') { take(); cond(sc, line); inner(sc); if (s() === 'else') { take(); if (s() === 'if') stmt(sc); else inner(sc); } return; }
      if (w === 'while') { take(); cond(sc, line); return inner(sc); }
      if (w === 'do') { take(); inner(sc); want('while'); cond(sc, t[i - 1].line); if (s() === ';') take(); return; }
      if (w === 'for') { take(); want('('); const f = scope(sc); if (/^(let|const|var)$/.test(s())) { declare(f); } while (s() !== ')') { expr(f, [')', ';', ',']); if (s() !== ')') take(); } take(); return inner(f, top(sc) ? '' : hook('for', line, f) + ';'); }
      if (w === 'try') { take(); block(sc); if (s() === 'catch') { take(); const f = scope(sc); if (s() === '(') { take(); names(f); want(')'); } block(f); } if (s() === 'finally') { take(); block(sc); } return; }
      if (w === 'switch') { take(); cond(sc, line); want('{'); const f = scope(sc); while (s() !== '}') { if (s() === 'case') { take(); expr(f, [':']); take(); } else if (s() === 'default') { take(); take(); } else stmt(f); } return take(); }
      if (!top(sc)) add(hook(sc.in === line ? 'in' : 'line', line, sc) + ';');
      if (w === 'return') { take(); if (ended() || newline()) { o += ` __T.s("ret",${line},${view(sc)})`; return semi(); } add(' __T.r(('); rest(sc); o += `),${line},${view(sc)})`; return semi(); }
      if (/^(let|const|var)$/.test(w)) declare(sc); else if (/^(break|continue)$/.test(w)) { take(); if (!ended()) take(); } else rest(sc); semi();
    }
    const root = scope(null, { fn: '' }); while (i < t.length) stmt(root); return o + src.slice(last);
  }

  const cell = c => { const y = c === undefined ? '' : isList(c) || isTree(c) ? 'node ' + repr(c.val) : c && typeof c === 'object' && !seq(c) && !(c instanceof Map) && c.constructor !== Object ? 'val' in c ? 'node ' + repr(c.val) : c.constructor.name : repr(c, 3); return clip(y.replace(/^-?Infinity$/, m => m[0] === '-' ? '-∞' : '∞'), 26); };
  function snap(x, d = 0) {
    if (x === undefined || typeof x === 'function') return null; if (x === null || typeof x !== 'object') return { t: 'v', s: clip(repr(x), 60).replace('Infinity', '∞') }; if (isList(x)) return { t: 'n', a: chain(x).slice(0, 14).map(y => y === 'loop' ? '↺' : clip(repr(y), 12)) }; if (isTree(x)) return { t: 'v', s: 'node ' + clip(repr(x.val), 12) };
    if (x instanceof Heap) x = x.items;
    if (seq(x)) { const L = Array.from(x); if (d === 0 && L.length && L.length <= 12 && L.every(r => Array.isArray(r) && r.length === L[0].length && r.length > 0 && r.length <= 14 && r.every(c => c === null || typeof c !== 'object')) && L[0].length > 1) return { t: 'g', a: L.map(r => r.map(cell)) }; return { t: 'l', k: x instanceof Set ? 'set' : 'list', a: L.slice(0, 24).map(cell), more: Math.max(0, L.length - 24) }; }
    if (x instanceof Map || x.constructor === Object || !x.constructor) { const e = x instanceof Map ? [...x] : Object.entries(x); return { t: 'd', a: e.slice(0, 12).map(([k, v]) => [cell(k), cell(v)]), more: Math.max(0, e.length - 12) }; }
    if (d > 1) return { t: 'v', s: x.constructor.name }; return { t: 'o', n: x.constructor.name, a: Object.entries(x).map(([k, v]) => [k, snap(v, d + 1)]).filter(y => y[1]).slice(0, 8) };
  }
  class Enough extends Error { }
  function trace(code, ex, extra = '', max = 400) {
    out = ''; let rec; try { load(code, extra); } catch (e) { return { frames: [], error: explain(e, code.split('\n').length), more: false, total: 0 }; }
    try { rec = record(code); load(rec, extra, { __T: {} }); } catch { return { frames: [], error: { type: 'Player', msg: 'This code cannot be shown step by step.' }, more: false, total: 0 }; }
    const fr = [], stack = []; let total = 0, more = false, res, error = null;
    const put = (k, line, vars, ret) => { if (++total > 3e5) throw new Enough('too long'); if (fr.length >= max) { more = true; return; } const v = []; for (const [n, get] of vars) { let z; try { z = snap(get()); } catch { continue; } if (z) v.push([n, z]); } fr.push({ k: k === 'in' ? 'line' : k, ...(k === 'in' ? { in: 1 } : {}), line, d: stack.length, fn: stack.at(-1) || '', vars: v, ...(k === 'ret' ? { ret: ret === undefined ? null : clip(repr(plain(ret)), 120) } : {}) }); };
    const T = { in(n) { stack.push(n); return stack.length; }, out(d) { stack.length = d - 1; }, s: (k, line, vars) => put(k, line, vars), r: (v, line, vars) => { put('ret', line, vars, v); return v; } };
    try { res = clip(repr(plain(load(rec, extra, { __T: T })('(' + ex + ')'))), 300); } catch (e) { error = e instanceof Enough && fr.length ? null : explain(e, code.split('\n').length); } return { frames: fr, result: res, error, more, total, endless: total > 3e5 };
  }
  return { check, trace, record, heap: Heap.toString().replace(/^ {2}/gm, '') };
})();
if (typeof module !== 'undefined') module.exports = JSR;
else if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = e => { const { id, fn, args } = e.data; self.postMessage({ id, r: JSR[fn](...args) }); };
