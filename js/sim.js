'use strict';
/* Simulation engine.
   A generator G.name(params, width) runs the real algorithm and returns {h, f}: stage height and frames.
   A frame is {cap, s:[shapes], vars, pk:[[packet,...],...]}. Shapes keep their id between frames, so they glide.
   Colour classes: a = active, c = compare, d = done, b = bad, m = muted. */
const G = {};
const gen = (name, inputs, fn) => { fn.inputs = inputs; G[name] = fn; };
const F = (cap, s, vars, pk) => ({ cap, s: s.flat(9).filter(Boolean), vars, pk });
const INF = Infinity, show = v => v === INF ? '∞' : v === -INF ? '-∞' : v;

/* ---------- shape helpers ---------- */
const rect = (i, x, y, w, h, t, c, sub) => ({ i, k: 'rect', x, y, w, h, t, c, sub });
const circ = (i, x, y, r, t, c, sub) => ({ i, k: 'circ', x, y, r, t, c, sub });
const text = (i, x, y, t, c, al) => ({ i, k: 'text', x, y, t, c, al });
const line = (i, x1, y1, x2, y2, c, o = {}) => ({ i, k: 'line', x1, y1, x2, y2, c, ...o });
const cellGeo = (n, W, max = 52) => { const s = Math.min(max, (W - 16) / n); return { s, x: i => (W - s * n) / 2 + s / 2 + i * s }; };
function cells(a, W, y, { id = 'a', st = {}, key, max = 52, idx = true, h, geo } = {}) {
  const g = geo || cellGeo(a.length, W, max);
  return a.map((v, i) => rect(id + (key ? key[i] : i), g.x(i), y, g.s - 4, h || Math.min(g.s - 4, 44), v, st[i], idx ? i : null));
}
function ptrs(p, W, n, y, max = 52) {
  const g = cellGeo(n, W, max), seen = {};
  return Object.entries(p).filter(([, i]) => i != null && i >= -1 && i <= n).map(([t, i]) => {
    const d = seen[i] = (seen[i] || 0) + 1;
    return { i: 'p_' + t, k: 'ptr', x: g.x(i), y: y - (d - 1) * 17, t, c: 'a', tip: d === 1 };
  });
}
function strip(title, items, W, y, { id = 's', c = '', key, w = 38 } = {}) {
  const n = Math.max(items.length, 1), s = Math.min(w, (W - 20) / n);
  return [text(id + '_t', 10, y - 26, title, 'm', 'start'),
    items.length ? items.map((v, i) => rect(id + '_' + (key ? key(v, i) : i), 10 + s / 2 + i * s, y, s - 4, 30, v, typeof c === 'function' ? c(v, i) : c)) : text(id + '_e', 10, y, 'empty', 'm', 'start')];
}
const span = (i, W, n, l, r, y, h, c, max = 52) => { const g = cellGeo(n, W, max); return r < l ? null : { i, k: 'span', x: (g.x(l) + g.x(r)) / 2, y, w: (r - l + 1) * g.s, h, c }; };
function bars(a, W, H, st = {}, pre = '') {
  const n = a.length, g = cellGeo(n, W, 56), m = Math.max(...a.map(o => Math.abs(o.v)), 1);
  return a.map((o, i) => { const h = 18 + (H - 50) * Math.abs(o.v) / m; return rect(pre + 'b' + o.id, g.x(i), H - 22 - h / 2, g.s - 5, h, o.v, st[i]); });
}
const wrapBars = a => a.map((v, id) => ({ v, id }));

/* ---------- arrays ---------- */
gen('arrayops', ['a:nums:Array', 'v:num:Value to insert', 'p:num:At index'], ({ a = [4, 8, 15, 16, 23], v = 42, p = 2 }, W) => {
  a = a.slice(0, 8); p = Math.max(0, Math.min(p, a.length)); const n = a.length + 1, f = [], k = a.map((_, i) => 'k' + i); let r = [...a, ''], ks = [...k, 'free'];
  const draw = (cap, st, pt, vars) => f.push(F(cap, [cells(r, W, 110, { key: ks, st }), ptrs(pt, W, n, 66)], vars));
  draw(`An array is one solid block of memory. Reading a[${p}] is a single jump: start address + ${p} × size. That is O(1).`, { [p]: 'd' }, { read: p }, { reads: 1 });
  draw(`Now insert ${v} at index ${p}. The free slot is at the end, so everything after index ${p} has to move right first.`, { [n - 1]: 'm' }, { 'insert here': p });
  let m = 0; for (let i = n - 1; i > p; i--) { r[i] = r[i - 1]; r[i - 1] = ''; [ks[i], ks[i - 1]] = [ks[i - 1], ks[i]]; m++; draw(`Shift ${r[i]} from index ${i - 1} to index ${i}.`, { [i]: 'c' }, { 'insert here': p }, { moves: m }); }
  r[p] = v; draw(`Slot ${p} is free. Write ${v}. Total cost: ${m} moves, so inserting in the middle is O(n). Adding at the end needs no moves.`, { [p]: 'd' }, {}, { moves: m });
  return { h: 170, f };
});
gen('bsearch', ['a:nums:Sorted numbers', 't:num:Find'], ({ a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91], t = 23 }, W) => {
  a = [...a].sort((x, y) => x - y).slice(0, 14); const n = a.length, f = []; let l = 0, r = n - 1, c = 0;
  const st = (m, k) => Object.fromEntries(a.map((_, i) => [i, i === m ? k : i < l || i > r ? 'm' : '']));
  const d = (cap, m, k) => f.push(F(cap, [cells(a, W, 110, { st: st(m, k) }), ptrs({ lo: l, hi: r, ...(m != null ? { mid: m } : {}) }, W, n, 74)], { lo: l, hi: r, checks: c }));
  d(`The list is sorted, so one look at the middle can rule out half of it. We want ${t}.`);
  while (l <= r) {
    const m = (l + r) >> 1; c++; d(`mid = ${m}. Is a[${m}] = ${a[m]} equal to ${t}?`, m, 'c');
    if (a[m] === t) { d(`Found ${t} at index ${m} after ${c} checks. A plain scan would need ${m + 1}.`, m, 'd'); return { h: 165, f }; }
    if (a[m] < t) { l = m + 1; d(`${a[m]} is smaller than ${t}. Everything at or left of index ${m} is too small, so drop it.`); }
    else { r = m - 1; d(`${a[m]} is bigger than ${t}. Everything at or right of index ${m} is too big, so drop it.`); }
  }
  d(`lo passed hi: nothing is left. ${t} is not in the list. It would be inserted at index ${l}.`); return { h: 165, f };
});
gen('twoptr', ['a:nums:Sorted numbers', 't:num:Target sum'], ({ a = [1, 3, 4, 6, 8, 11, 15], t = 14, mode }, W) => {
  const f = [];
  if (mode === 'rev') {
    const s = [...'algorithm'], ks = s.map((_, i) => i), n = s.length; let l = 0, r = n - 1;
    const d = (cap, st) => f.push(F(cap, [cells(s, W, 110, { key: ks, st }), ptrs({ l, r }, W, n, 72)], { l, r }));
    d('Reverse a string in place: one pointer at each end.', {});
    while (l < r) { d(`Swap '${s[l]}' and '${s[r]}'.`, { [l]: 'c', [r]: 'c' });[s[l], s[r]] = [s[r], s[l]];[ks[l], ks[r]] = [ks[r], ks[l]]; d('Swapped. Both ends are now final, so move inward.', { [l]: 'd', [r]: 'd' }); l++; r--; }
    d('The pointers met. Done in n/2 swaps with no extra memory.', Object.fromEntries(s.map((_, i) => [i, 'd']))); return { h: 165, f };
  }
  a = [...a].sort((x, y) => x - y).slice(0, 12); const n = a.length; let l = 0, r = n - 1;
  const d = (cap, c) => f.push(F(cap, [cells(a, W, 110, { st: Object.fromEntries(a.map((_, i) => [i, i < l || i > r ? 'm' : i === l || i === r ? c : ''])) }), ptrs({ l, r }, W, n, 72)], { l, r, sum: l < r ? a[l] + a[r] : '-' }));
  d(`Find two numbers that add up to ${t}. The list is sorted, so start at both ends.`, 'a');
  while (l < r) {
    const s = a[l] + a[r];
    if (s === t) { d(`${a[l]} + ${a[r]} = ${t}. Found the pair in one pass, O(n).`, 'd'); return { h: 165, f }; }
    if (s < t) { d(`${a[l]} + ${a[r]} = ${s}, too small. ${a[l]} already has its biggest partner, so it can never work. Move l right.`, 'c'); l++; }
    else { d(`${a[l]} + ${a[r]} = ${s}, too big. ${a[r]} already has its smallest partner, so it can never work. Move r left.`, 'c'); r--; }
  }
  d(`The pointers met. No pair adds to ${t}.`, 'b'); return { h: 165, f };
});
gen('window', ['s:text:Text'], ({ s = 'abcabcbb', mode, a = [2, 1, 5, 1, 3, 2, 6], size: k = 3 }, W) => {
  const f = [];
  if (mode === 'fixed') {
    const n = a.length; let sum = 0, best = -INF, at = 0;
    const d = (cap, l, r, c) => f.push(F(cap, [span('w', W, n, l, r, 100, 56, 'a'), cells(a, W, 100, { st: c })], { sum, best: show(best) }));
    d(`Best sum of any ${k} neighbours. Recomputing every window costs O(n·k). Sliding costs O(n).`, 0, -1, {});
    for (let i = 0; i < n; i++) { sum += a[i]; if (i < k) d(`Grow the first window: add ${a[i]}.`, 0, i, { [i]: 'c' }); if (i >= k) { sum -= a[i - k]; d(`Slide: add ${a[i]}, drop ${a[i - k]}. Just two operations.`, i - k + 1, i, { [i]: 'c', [i - k]: 'm' }); } if (i >= k - 1 && sum > best) { best = sum; at = i; d(`New best: ${best}.`, i - k + 1, i, {}); } }
    d(`Answer ${best}. Every element entered once and left once.`, at - k + 1, at, Object.fromEntries([...Array(k)].map((_, j) => [at - j, 'd']))); return { h: 160, f };
  }
  const c = [...s.slice(0, 14)], n = c.length; let l = 0, best = 0, bl = 0; const seen = new Set;
  const d = (cap, r, st) => f.push(F(cap, [span('w', W, n, l, r, 100, 56, 'a'), cells(c, W, 100, { st }), ptrs({ l, r: Math.max(r, 0) }, W, n, 58), strip('Letters in the window', [...seen], W, 185, { key: v => v, c: 'a' })], { length: seen.size, best }));
  d('Longest stretch with no repeated letter. Grow on the right. Shrink from the left only when the rule breaks.', -1, {});
  for (let r = 0; r < n; r++) {
    while (seen.has(c[r])) { d(`'${c[r]}' is already inside. Drop '${c[l]}' from the left.`, r - 1, { [r]: 'b', [l]: 'c' }); seen.delete(c[l]); l++; }
    seen.add(c[r]); const nb = seen.size > best; if (nb) { best = seen.size; bl = l; } d(`Take '${c[r]}'. The window is valid, length ${seen.size}${nb ? ', a new best' : ''}.`, r, { [r]: 'c' });
  }
  l = bl; d(`Longest is ${best}: "${c.slice(bl, bl + best).join('')}". Each letter entered and left at most once, so O(n).`, bl + best - 1, {}); return { h: 215, f };
});
gen('prefix', ['a:nums:Numbers', 'l:num:From index', 'r:num:To index'], ({ a = [3, 1, 4, 1, 5, 9, 2], l = 2, r = 5 }, W) => {
  a = a.slice(0, 10); const n = a.length, p = [0], f = []; r = Math.max(0, Math.min(r, n - 1)); l = Math.max(0, Math.min(l, r)); const g = cellGeo(n + 1, W, 50), ga = { s: g.s, x: i => g.x(i + 1) };
  const d = (cap, sa, sp, vars) => f.push(F(cap, [text('t1', 10, 22, 'Numbers', 'm', 'start'), cells(a, W, 62, { geo: ga, st: sa }), text('t2', 10, 120, 'Prefix sums', 'm', 'start'), cells([...p, ...Array(n + 1 - p.length).fill('')], W, 160, { id: 'p', geo: g, st: sp })], vars));
  d('p[i] holds the sum of the first i numbers. p[0] = 0 because zero numbers add up to nothing.', {}, { 0: 'd' });
  for (let i = 0; i < n; i++) { p.push(p[i] + a[i]); d(`p[${i + 1}] = p[${i}] + a[${i}] = ${p[i]} + ${a[i]} = ${p[i + 1]}.`, { [i]: 'c' }, { [i]: 'a', [i + 1]: 'd' }); }
  d(`Sum from index ${l} to ${r}? Take everything up to ${r}, then remove everything before ${l}.`, Object.fromEntries([...Array(r - l + 1)].map((_, i) => [l + i, 'c'])), { [r + 1]: 'a', [l]: 'b' });
  d(`p[${r + 1}] − p[${l}] = ${p[r + 1]} − ${p[l]} = ${p[r + 1] - p[l]}. Any range sum is now O(1).`, Object.fromEntries([...Array(r - l + 1)].map((_, i) => [l + i, 'd'])), { [r + 1]: 'a', [l]: 'b' }, { answer: p[r + 1] - p[l] }); return { h: 200, f };
});
gen('kadane', ['a:nums:Numbers (try negatives)'], ({ a = [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, W) => {
  a = a.slice(0, 12); const n = a.length, f = []; let cur = 0, best = -INF, s = 0, bs = 0, be = 0;
  const d = (cap, i, st) => f.push(F(cap, [span('w', W, n, s, i, 90, 56, 'a'), cells(a, W, 90, { st })], { current: cur, best: show(best) }));
  d('Largest sum of neighbours. At each number ask one question: extend the old run, or start fresh here?', -1, {});
  a.forEach((x, i) => { if (cur < 0) { const o = cur; cur = x; s = i; d(`The old run sums to ${o}, which only hurts. Start fresh at ${x}.`, i, { [i]: 'c' }); } else { cur += x; d(`The old run helps or is neutral. Extend it with ${x}, giving ${cur}.`, i, { [i]: 'c' }); } if (cur > best) { best = cur; bs = s; be = i; } });
  s = bs; d(`Best sum is ${best}, from index ${bs} to ${be}. One pass, O(1) memory.`, be, Object.fromEntries([...Array(be - bs + 1)].map((_, i) => [bs + i, 'd']))); return { h: 145, f };
});
gen('intervals', ['x:text:Intervals like 1-3,2-6'], ({ x = '1-4,3-6,8-10,9-12,14-16', mode }, W) => {
  let v = String(x).split(',').map(s => s.trim().split('-').map(Number)).filter(q => q.length === 2 && q[0] <= q[1] && q[1] < 1000).slice(0, 8).map((q, id) => ({ s: q[0], e: q[1], id }));
  if (!v.length) v = [{ s: 1, e: 3, id: 0 }]; const mx = Math.max(...v.map(q => q.e)) + 1, X = t => 14 + (W - 28) * t / mx, f = [], R = 34, n = v.length, out = [];
  const bar = (q, y, c, id) => rect(id, (X(q.s) + X(q.e)) / 2, y, Math.max(X(q.e) - X(q.s), 8), 24, W > 420 || (X(q.e) - X(q.s)) > 40 ? `${q.s}–${q.e}` : '', c);
  const d = (cap, st = {}) => f.push(F(cap, [v.map((q, i) => bar(q, 26 + i * R, st[i] ?? '', 'q' + q.id)), line('ax', 10, 20 + n * R, W - 10, 20 + n * R, 'm'), text('tt', 10, 38 + n * R, mode === 'pick' ? 'Chosen' : 'Merged', 'm', 'start'), out.map((q, i) => bar(q, 66 + n * R, 'd', 'o' + i))], { result: out.length }));
  if (mode === 'pick') {
    d('Attend as many meetings as possible, one at a time. Which rule picks best?'); v.sort((p, q) => p.e - q.e); d('Sort by finishing time. Whoever finishes first leaves the most room for the rest.'); let end = -1;
    const st = {}; v.forEach((q, i) => { if (q.s >= end) { end = q.e; out.push(q); st[i] = 'd'; d(`${q.s}–${q.e} starts after the last one ended. Take it.`, { ...st }); } else { st[i] = 'b'; d(`${q.s}–${q.e} overlaps the one we took (ends at ${end}). Skip it.`, { ...st }); } });
    d(`${out.length} meetings is the maximum. Taking the earliest finish is never worse than any other choice.`, st); return { h: 90 + n * R, f };
  }
  d('Merge everything that overlaps. Unsorted, you would compare every pair.'); v.sort((p, q) => p.s - q.s); d('Sort by start. Now an interval can only overlap the last one we kept.');
  v.forEach((q, i) => { const l = out[out.length - 1]; if (l && q.s <= l.e) { const o = l.e; l.e = Math.max(l.e, q.e); d(`${q.s} ≤ ${o}, so ${q.s}–${q.e} overlaps. Stretch the last result to end at ${l.e}.`, { [i]: 'c' }); } else { out.push({ s: q.s, e: q.e }); d(`${q.s}–${q.e} does not touch the last result. Start a new block.`, { [i]: 'a' }); } });
  d(`${n} intervals became ${out.length}. Sorting dominates: O(n log n).`); return { h: 90 + n * R, f };
});
gen('jump', ['a:nums:Jump lengths'], ({ a = [2, 3, 1, 1, 4, 0, 1] }, W) => {
  a = a.map(Math.abs).slice(0, 12); const n = a.length, f = []; let reach = 0;
  const d = (cap, i, st) => f.push(F(cap, [span('w', W, n, 0, Math.min(reach, n - 1), 100, 56, 'a'), cells(a, W, 100, { st }), ptrs(i == null ? {} : { i }, W, n, 60)], { 'farthest reach': reach }));
  d('Each number is the longest jump from that spot. Can we get to the end? Track only the farthest reachable index.', 0, { 0: 'a' });
  for (let i = 0; i < n; i++) { if (i > reach) { d(`Index ${i} is beyond our reach (${reach}). Stuck, so the answer is no.`, i, { [i]: 'b' }); return { h: 155, f }; } const o = reach; reach = Math.max(reach, i + a[i]); d(`From ${i} we can reach ${i + a[i]}. Farthest is ${reach > o ? 'now' : 'still'} ${reach}.`, i, { [i]: 'c' }); if (reach >= n - 1) break; }
  d(`Reach covers the last index. Yes, in O(n), without trying any path.`, null, { [n - 1]: 'd' }); return { h: 155, f };
});

/* ---------- matrix and grids ---------- */
const grid = (m, W, y0, { st = {}, id = 'g', max = 46, rl, cl, key, x0 } = {}) => {
  const R = m.length, C = m[0].length, off = rl ? 1 : 0, s = Math.min(max, (W - 12) / (C + off * 1.25)), gx = x0 ?? (W - s * (C + off * 1.25)) / 2, X = j => gx + off * s * 1.25 + s / 2 + j * s, Y = i => y0 + (cl ? 26 : 0) + s / 2 + i * s;
  return [rl && rl.map((t, i) => text(id + 'r' + i, X(0) - s / 2 - 8, Y(i), t, 'm', 'end')), cl && cl.map((t, j) => text(id + 'c' + j, X(j), y0 + 12, t, 'm')), m.map((r, i) => r.map((v, j) => rect(id + (key ? key[i][j] : i + '_' + j), X(j), Y(i), s - 3, s - 3, v, st[i + '_' + j])))];
};
const gridH = (R, C, W, o = {}) => (o.cl ? 26 : 0) + R * Math.min(o.max || 46, (W - 12) / (C + (o.rl ? 1.25 : 0)));
gen('matrix', null, ({ mode }, W) => {
  const f = []; let m = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]], key = m.map(r => r.slice());
  if (mode === 'rotate') {
    const d = (cap, st = {}) => f.push(F(cap, [grid(m, W, 10, { key, st, max: 56 })])); d('Rotate the image 90° clockwise without a second grid.');
    for (let i = 0; i < 4; i++)for (let j = i + 1; j < 4; j++) { [m[i][j], m[j][i]] = [m[j][i], m[i][j]];[key[i][j], key[j][i]] = [key[j][i], key[i][j]]; d(`Step 1, flip over the diagonal: swap (${i},${j}) and (${j},${i}).`, { [i + '_' + j]: 'c', [j + '_' + i]: 'c' }); }
    for (let i = 0; i < 4; i++) { m[i].reverse(); key[i].reverse(); d(`Step 2: reverse row ${i}.`, Object.fromEntries([0, 1, 2, 3].map(j => [i + '_' + j, 'd']))); } d('Flip plus reverse equals a rotation. O(n²) time, O(1) extra memory.'); return { h: 244, f };
  }
  let t = 0, b = 3, l = 0, r = 3; const st = {}, out = [], d = cap => f.push(F(cap, [grid(m, W, 10, { st: { ...st }, max: 50 }), strip('Output', out.slice(), W, 258, { w: 34 })], { top: t, bottom: b, left: l, right: r }));
  d('Walk the grid in a spiral. Keep four walls and move one inward after each side.');
  const go = (i, j, w) => { for (const k in st) if (st[k] === 'c') st[k] = 'd'; st[i + '_' + j] = 'c'; out.push(m[i][j]); d(`Going ${w}: take ${m[i][j]}.`); };
  while (t <= b && l <= r) { for (let j = l; j <= r; j++)go(t, j, 'right along the top'); t++; for (let i = t; i <= b; i++)go(i, r, 'down the right side'); r--; if (t <= b) { for (let j = r; j >= l; j--)go(b, j, 'left along the bottom'); b--; } if (l <= r) { for (let i = b; i >= t; i--)go(i, l, 'up the left side'); l++; } }
  d('The walls crossed. Every cell was visited exactly once: O(rows × cols).'); return { h: 285, f };
});
gen('islands', null, (_, W) => {
  const m = ['11000', '11001', '00100', '00011'].map(r => [...r].map(Number)), f = [], st = {}; let n = 0, q = [];
  m.forEach((r, i) => r.forEach((v, j) => { if (v) st[i + '_' + j] = 'c'; else st[i + '_' + j] = 'm'; }));
  const d = cap => f.push(F(cap, [grid(m, W, 8, { st: { ...st }, max: 50 }), strip('Queue', q.map(p => p.join(',')), W, 258, { w: 48 })], { islands: n }));
  d('Count groups of 1s that touch. The grid is a graph: each cell is a node and neighbours are edges.');
  m.forEach((r, i) => r.forEach((v, j) => {
    if (!v) return; n++; q = [[i, j]]; m[i][j] = 0; st[i + '_' + j] = 'a'; d(`Unvisited land at (${i},${j}). That is island ${n}. Flood it so we never count it again.`);
    while (q.length) { const [a, b] = q.shift(); for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (m[x]?.[y]) { m[x][y] = 0; q.push([x, y]); st[x + '_' + y] = 'a'; } st[a + '_' + b] = 'd'; d(`Finish (${a},${b}) and queue its land neighbours.`); }
  }));
  d(`${n} islands. Every cell is touched a constant number of times: O(rows × cols).`); return { h: 285, f };
});
gen('gridpath', null, (_, W) => {
  const g = [[1, 3, 1, 2], [1, 5, 1, 3], [4, 2, 1, 1]], D = g.map(r => r.map(() => '')), f = [], d = (cap, st) => f.push(F(cap, [text('t1', W / 2, 14, 'Cost to step on each cell', 'm'), grid(g, W, 26, { max: 44, st: Object.fromEntries(Object.entries(st).filter(([, v]) => v === 'c' || v === 'p')) }), text('t2', W / 2, 180, 'Cheapest total to reach each cell', 'm'), grid(D, W, 192, { id: 'd', max: 44, st })]));
  d('Go from top-left to bottom-right, moving only right or down, as cheaply as possible.', {});
  g.forEach((r, i) => r.forEach((v, j) => { const u = i ? D[i - 1][j] : INF, l = j ? D[i][j - 1] : INF; D[i][j] = v + (i || j ? Math.min(u, l) : 0); d(!i && !j ? `Start: ${v}.` : `${v} + min(from above ${show(u)}, from left ${show(l)}) = ${D[i][j]}.`, { [i + '_' + j]: 'c', ...(i ? { [(i - 1) + '_' + j]: 'a' } : {}), ...(j ? { [i + '_' + (j - 1)]: 'a' } : {}) }); }));
  const st = {}; let i = 2, j = 3; while (1) { st[i + '_' + j] = 'd'; if (!i && !j) break; if (!j || (i && D[i - 1][j] < D[i][j - 1])) i--; else j--; } d(`Cheapest path costs ${D[2][3]}. Walk back through the smaller neighbour to recover it.`, st); return { h: 330, f };
});
gen('queens', ['n:num:Board size (4 to 6)'], ({ n = 4 }, W) => {
  n = Math.max(4, Math.min(6, n | 0)); const q = [], f = []; let tries = 0, backs = 0; const bad = (r, c) => q.findIndex((x, i) => x === c || Math.abs(x - c) === r - i);
  const d = (cap, r, c, k) => { const st = {}, m = [...Array(n)].map((_, i) => [...Array(n)].map((_, j) => { if ((i + j) % 2) st[i + '_' + j] = 'm'; return q[i] === j ? '♛' : ''; })); q.forEach((x, i) => st[i + '_' + x] = 'd'); if (r != null) { m[r][c] = '♛'; st[r + '_' + c] = k; } f.push(F(cap, [grid(m, W, 8, { st, max: 54 })], { tries, backtracks: backs })); };
  d(`Place ${n} queens so none attack each other. Go row by row.`); let ok = false;
  const go = r => { if (r === n) return true; for (let c = 0; c < n; c++) { tries++; const b = bad(r, c); if (b >= 0) { if (f.length < 160) d(`Row ${r}, column ${c}: attacked by the queen in row ${b}. Skip this whole branch.`, r, c, 'b'); continue; } q.push(c); if (f.length < 160) d(`Row ${r}, column ${c} is safe. Place it and go to the next row.`, r, c, 'a'); if (go(r + 1)) return true; q.pop(); backs++; if (f.length < 160) d(`No square works further down. Take the queen back from row ${r}, column ${c} and try the next.`, r, c, 'c'); } return false; };
  ok = go(0); d(`Solved. Pruning checked ${tries} squares instead of all ${n ** n} full boards.`); return { h: n * Math.min(54, (W - 12) / n) + 16, f };
});

/* ---------- linear structures ---------- */
gen('list', null, ({ mode }, W) => {
  const f = [], n = mode === 'insert' ? 5 : 5, g = cellGeo(n, W, 110), y = 100, r = Math.min(22, g.s / 2 - 8);
  if (mode === 'insert') {
    const V = [7, 12, 99, 20, 31], nodes = (c, yy) => V.map((v, i) => circ('n' + v, g.x(i), i === 2 ? yy : y, r, v, i === 2 ? c : '')), ar = (a, b, ya, yb, c, id) => line(id, g.x(a), ya, g.x(b), yb, c, { dir: 1, r });
    f.push(F('Insert 99 after 12. We already hold a pointer to node 12.', [ar(0, 1, y, y, '', 'e0'), ar(1, 3, y, y, '', 'e1'), ar(3, 4, y, y, '', 'e3'), nodes('m', 40), { i: 'p_cur', k: 'ptr', x: g.x(1), y: 62, t: 'cur', c: 'a', tip: 1 }]));
    f.push(F('First point the new node at 20. If you rewire 12 first, you lose the rest of the list.', [ar(0, 1, y, y, '', 'e0'), ar(1, 3, y, y, '', 'e1'), ar(3, 4, y, y, '', 'e3'), ar(2, 3, 40, y, 'a', 'e2'), nodes('a', 40)]));
    f.push(F('Now point 12 at the new node.', [ar(0, 1, y, y, '', 'e0'), ar(1, 2, y, 40, 'a', 'e1'), ar(3, 4, y, y, '', 'e3'), ar(2, 3, 40, y, 'd', 'e2'), nodes('a', 40)]));
    f.push(F('Two pointer changes and nothing shifted: O(1). Finding the spot by walking is the O(n) part.', [ar(0, 1, y, y, '', 'e0'), ar(1, 2, y, y, 'd', 'e1'), ar(3, 4, y, y, '', 'e3'), ar(2, 3, y, y, 'd', 'e2'), nodes('d', y)])); return { h: 150, f };
  }
  const V = [1, 2, 3, 4, 5], to = [1, 2, 3, 4, null]; let p = null, c = 0;
  const d = (cap, nx, hi) => f.push(F(cap, [to.map((t, i) => t == null ? null : line('e' + i, g.x(i), y, g.x(t), y, i === hi ? 'c' : t < i ? 'd' : '', { dir: 1, r })), V.map((v, i) => circ('n' + i, g.x(i), y, r, v, i === c ? 'a' : to[i] != null && to[i] < i || (i === 0 && c > 0) || (i < (c ?? 9)) ? 'd' : '')), ptrsAt({ prev: p, cur: c, next: nx }, g, y - 34)]));
  const ptrsAt = (o, g, y) => { const s = {}; return Object.entries(o).filter(e => e[1] != null).map(([t, i]) => { const k = s[i] = (s[i] || 0) + 1; return { i: 'p_' + t, k: 'ptr', x: g.x(i), y: y - (k - 1) * 17, t, c: 'a', tip: k === 1 }; }); };
  d('Reverse the list by turning each arrow around. Keep three pointers: prev, cur, next.');
  while (c != null) { const nx = to[c]; d(`Save next${nx == null ? ' (nothing)' : ` = ${V[nx]}`} before we break the link.`, nx, c); to[c] = p; d(`Point ${V[c]} back at ${p == null ? 'nothing. It becomes the tail' : V[p]}.`, nx, c); p = c; c = nx; if (c != null) d('Step all pointers forward.', null); }
  c = 9; f.push(F('cur ran off the end, so prev is the new head. O(n) time, O(1) memory.', [to.map((t, i) => t == null ? null : line('e' + i, g.x(i), y, g.x(t), y, 'd', { dir: 1, r })), V.map((v, i) => circ('n' + i, g.x(i), y, r, v, 'd')), ptrsAt({ head: 4 }, g, y - 34)])); return { h: 150, f };
});
gen('cycle', null, (_, W) => {
  const n = 9, S = Math.min(W, 560), ox = (W - S) / 2, P = i => i < 3 ? [ox + S * .1 + i * S * .16, 130] : [ox + S * .72 + Math.cos(Math.PI + (i - 3) * Math.PI / 3) * Math.min(95, S * .23), 130 + Math.sin(Math.PI + (i - 3) * Math.PI / 3) * 92], nx = i => i === 8 ? 3 : i + 1, r = 18, f = [];
  const d = (cap, s, q, c, v) => f.push(F(cap, [[...Array(n)].map((_, i) => line('e' + i, ...P(i), ...P(nx(i)), '', { dir: 1, r })), [...Array(n)].map((_, i) => circ('n' + i, ...P(i), r, i, i === s && i === q ? c || 'd' : i === s ? 'a' : i === q ? 'c' : '')), { i: 'ps', k: 'ptr', x: P(s)[0], y: P(s)[1] - 26, t: 'slow', c: 'a', tip: 1 }, { i: 'pf', k: 'ptr', x: P(q)[0], y: P(q)[1] - (s === q ? 43 : 26), t: 'fast', c: 'c', tip: s !== q }], v));
  let s = 0, q = 0, t = 0; d('Does this list loop? Slow moves 1 step, fast moves 2. No memory of visited nodes needed.', s, q, 'a', { steps: 0 });
  do { s = nx(s); q = nx(nx(q)); t++; d(s === q ? `They meet at node ${s}. A meeting proves there is a loop.` : `Slow is at ${s}, fast is at ${q}. Inside the loop, fast gains one node per step.`, s, q, 'd', { steps: t }); } while (s !== q);
  s = 0; d('Where does the loop start? Put slow back at the head. Now both move 1 step at a time.', s, q, 'd'); while (s !== q) { s = nx(s); q = nx(q); d(s === q ? `They meet at node ${s}: the entrance of the loop.` : 'One step each.', s, q, 'd'); } return { h: 255, f };
});
gen('stack', ['s:text:Brackets'], ({ s = '{[()]}(]' }, W) => {
  const c = [...String(s)].filter(x => '()[]{}'.includes(x)).slice(0, 14), n = c.length || 1, st = [], f = [], M = { ')': '(', ']': '[', '}': '{' };
  const d = (cap, i, k) => f.push(F(cap, [cells(c, W, 60, { st: Object.fromEntries(c.map((_, j) => [j, j === i ? k : j < i ? 'm' : ''])) }), st.map((v, j) => rect('s' + v[1], W / 2, 290 - j * 32, 90, 28, v[0], j === st.length - 1 ? 'a' : '')), line('b', W / 2 - 60, 308, W / 2 + 60, 308, ''), text('sl', W / 2, 324, 'Stack (top is last in)', 'm')], { depth: st.length }));
  d('Are the brackets balanced? The last one opened must be the first one closed, and that is exactly a stack.', -1);
  for (let i = 0; i < c.length; i++) { const x = c[i]; if (!M[x]) { st.push([x, i]); d(`'${x}' opens. Push it.`, i, 'a'); } else if (st.length && st[st.length - 1][0] === M[x]) { d(`'${x}' closes. The top is '${M[x]}', a match. Pop it.`, i, 'd'); st.pop(); d('Popped.', i, 'd'); } else { d(`'${x}' closes, but the top is ${st.length ? `'${st[st.length - 1][0]}'` : 'empty'}. Not balanced.`, i, 'b'); return { h: 335, f }; } }
  d(st.length ? 'Input ended but the stack is not empty. Something was never closed, so not balanced.' : 'Input ended and the stack is empty. Balanced, in O(n).', c.length); return { h: 335, f };
});
gen('queue', null, ({ mode }, W) => {
  const f = [];
  if (mode === 'deque') {
    const a = [1, 3, -1, -3, 5, 3, 6, 7], k = 3, n = a.length, q = [], out = [];
    const d = (cap, i, st = {}) => f.push(F(cap, [span('w', W, n, Math.max(0, i - k + 1), i, 66, 54, 'a'), cells(a, W, 66, { st }), strip('Deque: candidates, biggest first', q.map(j => a[j]), W, 154, { key: (_, j) => q[j], c: 'a' }), strip('Window maximums', out.slice(), W, 224, { id: 'o', c: 'd' })]));
    d('Maximum of every window of 3. Keep a deque whose values only go down.', -1);
    a.forEach((v, i) => { if (q.length && q[0] <= i - k) { q.shift(); d('The front fell out of the window. Remove it from the front.', i); } while (q.length && a[q[q.length - 1]] <= v) { const j = q.pop(); d(`${a[j]} is older and not bigger than ${v}, so it can never be a maximum again. Remove it from the back.`, i, { [i]: 'c', [j]: 'b' }); } q.push(i); if (i >= k - 1) out.push(a[q[0]]); d(i >= k - 1 ? `Add ${v}. The front, ${a[q[0]]}, is this window's maximum.` : `Add ${v}.`, i, { [i]: 'c' }); }); d('Each element is added once and removed once: O(n) total.', n - 1); return { h: 250, f };
  }
  const n = 6, b = Array(n).fill(''), ks = b.map((_, i) => 'x' + i); let h = 0, t = 0, c = 0, id = 0; const g = cellGeo(n, W, 60), d = (cap, st = {}) => f.push(F(cap, [cells(b, W, 100, { max: 60, st }), ptrs({ head: h, tail: t }, W, n, 58, 60)], { size: c }));
  d('A queue serves in arrival order. A ring buffer gives O(1) at both ends with a fixed array.');
  for (const o of ['+A', '+B', '+C', '+D', '-', '-', '+E', '+F', '+G', '-']) { if (o === '-') { const v = b[h]; b[h] = ''; const p = h; h = (h + 1) % n; c--; d(`Dequeue ${v} from the head, then move head forward. Nothing shifts.`, { [p]: 'c' }); } else { b[t] = o[1]; const p = t; t = (t + 1) % n; c++; d(`Enqueue ${o[1]} at the tail.${t === 0 ? ' Tail wraps to index 0: that is the ring.' : ''}`, { [p]: 'd' }); } } return { h: 150, f };
});
gen('monostack', ['a:nums:Numbers'], ({ a = [73, 74, 75, 71, 69, 72, 76, 73] }, W) => {
  a = a.slice(0, 11); const n = a.length, o = wrapBars(a), st = [], ans = Array(n).fill(''), f = [];
  const d = (cap, cl) => f.push(F(cap, [bars(o, W, 160, cl), cells(ans, W, 182, { id: 'r', idx: false, h: 28, max: 56, st: Object.fromEntries(ans.map((v, i) => [i, v !== '' ? 'd' : 'm'])) }), strip('Stack: still waiting for something bigger', st.map(i => a[i]), W, 252, { key: (_, j) => st[j], c: 'a' })]));
  d('For each number, how many steps until a bigger one? Keep a stack of numbers still waiting.', {});
  a.forEach((v, i) => { while (st.length && a[st[st.length - 1]] < v) { const j = st.pop(); ans[j] = i - j; d(`${v} beats ${a[j]}. ${a[j]} waited ${i - j} step${i - j > 1 ? 's' : ''}. Pop it.`, { [i]: 'c', [j]: 'd' }); } st.push(i); d(`Push ${v}. The stack always goes down from bottom to top.`, { [i]: 'a' }); });
  st.forEach(i => ans[i] = 0); d('Anything left never finds a bigger number. Each item is pushed once and popped once, so O(n).', {}); return { h: 278, f };
});
gen('cache', ['s:text:Requests (letters)'], ({ s = 'ABCADAEAB', mode = 'lru', cap: C = 3 }, W) => {
  const f = []; let L = [], hit = 0, miss = 0; const cnt = {}, seq = [...String(s).toUpperCase()].filter(x => /\w/.test(x)).slice(0, 14);
  const nm = { lru: 'least recently used', fifo: 'oldest inserted', lfu: 'least often used' }[mode];
  const d = (cap, i, st = {}) => f.push(F(cap, [text('t', 10, 14, 'Requests', 'm', 'start'), cells(seq, W, 46, { idx: false, max: 40, st: Object.fromEntries(seq.map((_, j) => [j, j < i ? 'm' : j === i ? 'c' : ''])) }), text('t2', 10, 100, mode === 'lru' ? 'Cache: most recent on the left' : mode === 'fifo' ? 'Cache: newest on the left' : 'Cache: hits per item below', 'm', 'start'), [...Array(C)].map((_, j) => rect('slot' + j, W / 2 + (j - (C - 1) / 2) * 76, 150, 70, 56, '', 'm')), L.map((k, j) => rect('k' + k, W / 2 + (j - (C - 1) / 2) * 76, 150, 60, 46, k, st[k] || 'a', mode === 'lfu' ? '×' + cnt[k] : null))], { hits: hit, misses: miss }));
  d(`Room for ${C} items. When full, throw out the ${nm}.`, -1);
  seq.forEach((k, i) => { cnt[k] = (cnt[k] || 0) + 1; if (L.includes(k)) { hit++; if (mode === 'lru') L = [k, ...L.filter(x => x !== k)]; d(`${k} is in the cache: a hit. ${mode === 'lru' ? 'It becomes the most recent.' : mode === 'lfu' ? `Its count is now ${cnt[k]}.` : 'Its position does not change.'}`, i, { [k]: 'd' }); } else { miss++; if (L.length === C) { const v = mode === 'lfu' ? [...L].reverse().reduce((a, b) => cnt[b] < cnt[a] ? b : a) : L[C - 1]; d(`${k} is a miss and the cache is full. Throw out ${v}, the ${nm}.`, i, { [v]: 'b' }); L = L.filter(x => x !== v); if (mode === 'lfu') delete cnt[v]; } L = [k, ...L]; d(`Load ${k} from the database and store it.`, i, { [k]: 'c' }); } });
  d(`${hit} hits, ${miss} misses. Hit rate ${Math.round(100 * hit / (hit + miss))}%.`, seq.length); return { h: 210, f };
});
gen('hash', ['a:nums:Keys to insert'], ({ a = [15, 11, 27, 8, 12, 22, 33] }, W) => {
  a = a.slice(0, 10); const m = 7, B = [...Array(m)].map(() => []), f = [], R = 36, d = (cap, b, v) => f.push(F(cap, [B.map((c, i) => [rect('b' + i, 34, 22 + i * R, 46, 30, i, i === b ? 'a' : 'm'), c.map((k, j) => [line('l' + k, 57 + j * 62, 22 + i * R, 74 + j * 62, 22 + i * R, i === b ? 'a' : '', { dir: 1 }), rect('k' + k, 98 + j * 62, 22 + i * R, 46, 28, k, k === v ? 'c' : i === b ? 'a' : 'd')])]), text('h', W - 10, 14, 'bucket = key mod 7', 'm', 'end')], { items: B.flat().length, 'load factor': (B.flat().length / m).toFixed(2) }));
  d('A hash table turns a key into a bucket number, then goes straight there. No searching.');
  for (const k of a) { const b = ((k % m) + m) % m; if (B[b].includes(k)) { d(`${k} is already there.`, b, k); continue; } const c = B[b].length; B[b].push(k); d(c ? `${k} mod 7 = ${b}. Bucket ${b} is taken: a collision. Chain ${k} behind the others.` : `${k} mod 7 = ${b}. Put ${k} in bucket ${b}.`, b, k); }
  const q = a[a.length - 1], b = ((q % m) + m) % m; d(`Find ${q}: ${q} mod 7 = ${b}. Look only in bucket ${b}, at most ${B[b].length} check${B[b].length > 1 ? 's' : ''}. Average O(1).`, b, q); d('When the table gets too full (load factor near 0.75), double the buckets and re-insert everything. That keeps chains short.'); return { h: 22 + m * R, f };
});

/* ---------- sorting ---------- */
gen('sort', ['a:nums:Numbers'], ({ a = [5, 2, 8, 1, 9, 3], algo = 'bubble' }, W) => {
  a = a.slice(0, 12); const o = wrapBars(a), n = o.length, f = [], H = 210, done = {}; let cmp = 0, mv = 0;
  const d = (cap, st = {}) => f.push(F(cap, [bars(o, W, H, { ...done, ...st })], { comparisons: cmp, moves: mv })), sw = (i, j) => { [o[i], o[j]] = [o[j], o[i]]; mv++; }, all = () => o.forEach((_, i) => done[i] = 'd');
  if (algo === 'bubble') { d('Bubble sort: compare neighbours and swap when out of order. The biggest floats to the end.'); for (let e = n - 1; e > 0; e--) { let s = 0; for (let i = 0; i < e; i++) { cmp++; if (o[i].v > o[i + 1].v) { d(`${o[i].v} > ${o[i + 1].v}. Swap.`, { [i]: 'c', [i + 1]: 'c' }); sw(i, i + 1); s = 1; d('Swapped.', { [i]: 'a', [i + 1]: 'a' }); } else d(`${o[i].v} ≤ ${o[i + 1].v}. Fine.`, { [i]: 'a', [i + 1]: 'a' }); } done[e] = 'd'; if (!s) { all(); d('A full pass with no swaps. Already sorted, so stop early.'); return { h: H, f }; } } }
  if (algo === 'selection') { d('Selection sort: find the smallest of what is left and put it next.'); for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) { cmp++; d(`Smallest so far is ${o[m].v}. Check ${o[j].v}.`, { [m]: 'a', [j]: 'c' }); if (o[j].v < o[m].v) m = j; } if (m !== i) sw(i, m); done[i] = 'd'; d(`${o[i].v} is the smallest left. Lock it into position ${i}.`); } }
  if (algo === 'insertion') { d('Insertion sort: like sorting cards in your hand. Slide each new card left to its place.', { 0: 'd' }); for (let i = 1; i < n; i++) { let j = i; d(`Pick up ${o[i].v}.`, { [i]: 'a' }); while (j > 0 && (cmp++, o[j - 1].v > o[j].v)) { sw(j, j - 1); j--; d(`${o[j + 1].v} is bigger, so it moves right.`, { [j]: 'a', [j + 1]: 'c' }); } d(`${o[j].v} is in place among the first ${i + 1}.`, { [j]: 'd' }); } }
  if (algo === 'quick') {
    d('Quick sort: pick a pivot, push smaller values left and bigger values right, then repeat on each side.');
    const q = (l, r) => { if (l > r) return; if (l === r) { done[l] = 'd'; d(`${o[l].v} is alone, so it is in its final place.`); return; } const p = o[r].v; let i = l; const dim = {}; o.forEach((_, k) => { if ((k < l || k > r) && !done[k]) dim[k] = 'm'; }); d(`Pivot is ${p} (last in this part).`, { ...dim, [r]: 'a' }); for (let j = l; j < r; j++) { cmp++; const x = o[j].v; if (x < p) { if (i !== j) sw(i, j); d(`${x} < ${p}. Move it to the small side.`, { ...dim, [r]: 'a', [i]: 'c' }); i++; } else d(`${x} ≥ ${p}. Leave it.`, { ...dim, [r]: 'a', [j]: 'b' }); } if (i !== r) sw(i, r); done[i] = 'd'; d(`Drop the pivot between the sides. ${p} is now in its final place.`, dim); q(l, i - 1); q(i + 1, r); }; q(0, n - 1);
  }
  if (algo === 'merge') {
    d('Merge sort: split in half until trivial, then merge sorted halves. Merging is the real work.');
    const ms = (l, r) => { if (l >= r) return; const m = (l + r) >> 1, dim = (s = {}) => { const x = {}; o.forEach((_, k) => { if (k < l || k > r) x[k] = 'm'; }); return { ...x, ...s }; }; d(`Split positions ${l}–${r} into ${l}–${m} and ${m + 1}–${r}.`, dim()); ms(l, m); ms(m + 1, r); const A = o.slice(l, m + 1), B = o.slice(m + 1, r + 1), R = []; while (A.length || B.length) { if (A.length && B.length) cmp++; R.push(!B.length || (A.length && A[0].v <= B[0].v) ? A.shift() : B.shift()); } for (let k = 0; k < R.length; k++) { o[l + k] = R[k]; mv++; } d(`Merge: repeatedly take the smaller front item. Positions ${l}–${r} are now sorted.`, dim(Object.fromEntries(R.map((_, k) => [l + k, 'a'])))); }; ms(0, n - 1);
  }
  all(); d({ bubble: 'Sorted. O(n²) comparisons in the worst case.', selection: 'Sorted. Always O(n²) comparisons, but few swaps.', insertion: 'Sorted. O(n²) worst case, yet close to O(n) when nearly sorted.', quick: 'Sorted. O(n log n) on average, O(n²) if pivots are always bad.', merge: 'Sorted. log n levels with n work each: always O(n log n), and stable.' }[algo]); return { h: H, f };
});
gen('counting', null, ({ mode }, W) => {
  const f = [];
  if (mode === 'radix') { let a = [170, 45, 75, 90, 802, 24, 2, 66]; const K = a.slice(); const d = (cap, p) => f.push(F(cap, [cells(a.map(v => String(v).padStart(3, '0')), W, 70, { key: a.map(v => K.indexOf(v)), idx: false, max: 70, st: p == null ? {} : Object.fromEntries(a.map((_, i) => [i, p])) })])); d('Radix sort: sort by the last digit, then the middle, then the first. Each pass must be stable.'); ['ones', 'tens', 'hundreds'].forEach((w, e) => { const g = v => Math.floor(v / 10 ** e) % 10; a = a.map((v, i) => [v, i]).sort((x, y) => g(x[0]) - g(y[0]) || x[1] - y[1]).map(x => x[0]); d(`Sorted by the ${w} digit. Ties keep their earlier order, so previous work survives.`, e === 2 ? 'd' : 'a'); }); d('Sorted with no comparisons at all: O(digits × n).', 'd'); return { h: 120, f }; }
  const a = [4, 2, 2, 5, 3, 3, 1, 2], c = Array(6).fill(0), out = [], d = (cap, i, j) => f.push(F(cap, [text('t1', 10, 14, 'Input', 'm', 'start'), cells(a, W, 46, { max: 44, idx: false, st: { [i]: 'c' } }), text('t2', 10, 96, 'Count of each value (value shown below)', 'm', 'start'), cells(c, W, 130, { id: 'c', max: 44, st: { [j]: 'a' } }), text('t3', 10, 190, 'Output', 'm', 'start'), cells([...out, ...Array(a.length - out.length).fill('')], W, 222, { id: 'o', max: 44, idx: false, st: Object.fromEntries(out.map((_, k) => [k, 'd'])) })]));
  d('Values are small whole numbers (0–5), so do not compare. Just count.'); a.forEach((v, i) => { c[v]++; d(`See a ${v}: raise count[${v}] to ${c[v]}.`, i, v); }); c.forEach((k, v) => { if (!k) return; for (let i = 0; i < k; i++)out.push(v); d(`Write ${v} out ${k} time${k > 1 ? 's' : ''}.`, -1, v); }); d('Sorted in O(n + k), where k is the range of values. Great for small k, terrible for huge k.'); return { h: 250, f };
});

/* ---------- trees ---------- */
const T = (v, l, r) => ({ v, id: v, l, r });
const kids = n => n.ch || [n.l, n.r].filter(Boolean);
function tree(root, W, { st = {}, sub = {}, y0 = 30, dy = 58, r = 18, lab = {}, est = {}, binary = true } = {}) {
  let k = 0; const P = [], go = (n, d) => { if (!n) return; if (binary && !n.ch) { go(n.l, d + 1); n._x = k++; go(n.r, d + 1); } else { kids(n).forEach(c => go(c, d + 1)); const c = kids(n); n._x = c.length ? (c[0]._x + c[c.length - 1]._x) / 2 : k++; } n._d = d; P.push(n); };
  go(root, 0); const s = Math.min(64, (W - 2 * r - 8) / Math.max(k - 1, 1)), off = (W - s * (k - 1)) / 2, rr = Math.min(r, Math.max(11, s * .95)), X = n => off + n._x * s, Y = n => y0 + n._d * dy;
  return [P.map(n => kids(n).map(c => line('t' + c.id, X(n), Y(n), X(c), Y(c), est[c.id] || '', { r: rr }))), P.map(n => circ('n' + n.id, X(n), Y(n), rr, lab[n.id] ?? n.v, st[n.id], sub[n.id]))];
}
const sample = () => T(8, T(3, T(1), T(6, T(4), T(7))), T(10, null, T(14, T(13))));
gen('traverse', null, ({ mode = 'in' }, W) => {
  const R = sample(), f = [], out = [], st = {}; let q = [];
  const d = cap => f.push(F(cap, [tree(R, W, { st: { ...st } }), strip('Visited', out.slice(), W, 286, { c: 'd', w: 40 }), mode === 'level' && strip('Queue', q.map(n => n.v), W, 350, { id: 'q', c: 'a', w: 40, key: v => v })]));
  const v = n => { out.push(n.v); st[n.id] = 'd'; };
  if (mode === 'level') { q = [R]; d('Level order: visit row by row. A queue remembers who comes next.'); while (q.length) { const n = q.shift(); v(n); kids(n).forEach(c => { q.push(c); st[c.id] = 'a'; }); d(`Visit ${n.v} and queue its children.`); } d('Done. O(n) time. The queue holds at most one level.'); return { h: 375, f }; }
  d({ in: 'Inorder: left side, then the node, then the right side.', pre: 'Preorder: the node first, then left, then right.', post: 'Postorder: both children first, the node last.' }[mode]);
  const go = n => { if (!n) return; if (mode === 'pre') { v(n); d(`Visit ${n.v} on arrival.`); } else { st[n.id] = 'a'; d(`Arrive at ${n.v}. ${n.l ? `Go left to ${n.l.v} first.` : 'No left child.'}`); } go(n.l); if (mode === 'in') { v(n); d(`Left of ${n.v} is finished, so visit ${n.v}.`); } go(n.r); if (mode === 'post') { v(n); d(`Both sides of ${n.v} are finished, so visit ${n.v}.`); } }; go(R);
  d({ in: 'On a search tree, inorder comes out sorted. That fact solves many questions.', pre: 'Preorder puts parents before children: good for copying or saving a tree.', post: 'Postorder puts children before parents: good for sizes, heights and deleting.' }[mode]); return { h: 312, f };
});
gen('bst', ['a:nums:Insert these', 't:num:Then search for'], ({ a = [50, 30, 70, 20, 40, 60, 80, 45], t = 45 }, W) => {
  a = [...new Set(a)].slice(0, 12); let R = null, mx = 0; const f = [], d = (cap, st = {}, est) => f.push(F(cap, [R ? tree(R, W, { st, est }) : text('e', W / 2, 60, 'Empty tree', 'm')]));
  d('Rule: everything left of a node is smaller, everything right is bigger.');
  for (const v of a) { if (!R) { R = T(v); d(`${v} becomes the root.`, { [v]: 'd' }); continue; } let n = R, p = [], dd = 0; while (1) { p.push(n.v); const s = v < n.v ? 'l' : 'r'; dd++; if (!n[s]) { n[s] = T(v); break; } n = n[s]; } mx = Math.max(mx, dd); d(`Insert ${v}: ${p.map(x => v < x ? `< ${x} left` : `> ${x} right`).join(', ')}.`, { ...Object.fromEntries(p.map(x => [x, 'a'])), [v]: 'd' }); }
  let n = R; const p = {}; while (n) { p[n.v] = n.v === t ? 'd' : 'c'; d(n.v === t ? `Found ${t}. Each step threw away a whole subtree.` : `Search ${t}: ${t} ${t < n.v ? '<' : '>'} ${n.v}, so go ${t < n.v ? 'left' : 'right'}.`, { ...p }); if (n.v === t) break; n = t < n.v ? n.l : n.r; } if (!n) d(`Fell off the tree, so ${t} is not here.`); d('Cost is the height: O(log n) if balanced. Insert sorted numbers above and watch it become a slow O(n) line.'); return { h: 60 + (mx + 1) * 58, f };
});
gen('heap', ['a:nums:Numbers'], ({ a = [9, 4, 7, 1, 8, 3], mode }, W) => {
  a = a.slice(0, 11); const f = [], h = []; let id = 0; const sorted = mode === 'sort', up = (x, y) => sorted ? x.v > y.v : x.v < y.v, out = []; let lim = 0;
  const bt = i => i >= h.length || (sorted && i >= lim) ? null : { id: h[i].id, v: h[i].v, l: bt(2 * i + 1), r: bt(2 * i + 2) };
  const d = (cap, st = {}) => { const S = {}; h.forEach((o, i) => { S[i] = st[i] || (sorted && i >= lim ? 'd' : ''); }); const tr = bt(0); f.push(F(cap, [tr && tree(tr, W, { st: Object.fromEntries(h.map((o, i) => [o.id, S[i]])) }), h.length ? cells(h.map(o => o.v), W, 250, { key: h.map(o => o.id), st: S, max: 46 }) : null, !sorted && strip('Taken out', out.slice(), W, 326, { c: 'd', id: 'x' })])); };
  const swp = (i, j) => [h[i], h[j]] = [h[j], h[i]];
  const down = (i, n) => { while (1) { let b = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < n && up(h[c], h[b])) b = c; if (b === i) break; d(`${h[i].v} is ${sorted ? 'smaller' : 'bigger'} than its child ${h[b].v}. Swap down.`, { [i]: 'c', [b]: 'c' }); swp(i, b); i = b; } };
  if (sorted) { a.forEach(v => h.push({ v, id: id++ })); lim = h.length; d('Heap sort: first turn the array into a max-heap, where every parent beats its children.'); for (let i = (h.length >> 1) - 1; i >= 0; i--)down(i, h.length); d('Max-heap built in O(n). The biggest is at the root.'); while (lim > 1) { swp(0, lim - 1); lim--; d(`Swap the root ${h[lim].v} to the end. It is in its final place.`, {}); down(0, lim); } lim = 0; d('Sorted in place: O(n log n) time, O(1) memory.'); return { h: 290, f }; }
  d('Min-heap: every parent is smaller than its children, so the smallest is always on top.');
  for (const v of a) { h.push({ v, id: id++ }); let i = h.length - 1; d(`Add ${v} in the next free spot.`, { [i]: 'a' }); while (i && up(h[i], h[(i - 1) >> 1])) { const p = (i - 1) >> 1; d(`${h[i].v} < parent ${h[p].v}. Swap up.`, { [i]: 'c', [p]: 'c' }); swp(i, p); i = p; } }
  d('The tree lives in a plain array: the children of i are 2i+1 and 2i+2.', { 0: 'd' });
  for (let k = 0; k < 2 && h.length > 1; k++) { out.push(h[0].v); swp(0, h.length - 1); h.pop(); d(`Take the smallest, ${out[k]}. Move the last item to the top.`, { 0: 'a' }); down(0, h.length); d('Order restored in at most log n swaps.'); } return { h: 352, f };
});
gen('trie', ['w:text:Words, comma separated'], ({ w = 'car,cat,cart,dog,do' }, W) => {
  const ws = String(w).toLowerCase().split(/[,\s]+/).filter(Boolean).map(x => x.slice(0, 5)).slice(0, 7), R = { id: 'root', v: '•', ch: [] }, f = [], end = {}; let dp = 1;
  const d = (cap, p = {}) => f.push(F(cap, [tree(R, W, { st: { ...end, ...p }, dy: 52, r: 16, binary: false })])); d('A trie shares beginnings. Each edge adds one letter; green means a word ends here.');
  for (const s of ws) { let n = R; const p = {}; let nw = 0;[...s].forEach((c, i) => { let k = n.ch.find(x => x.v === c); if (!k) { k = { id: s.slice(0, i + 1), v: c, ch: [] }; n.ch.push(k); nw++; } n = k; p[k.id] = 'a'; dp = Math.max(dp, i + 2); }); end[n.id] = 'd'; d(`Insert "${s}": ${s.length - nw ? `reuse ${s.length - nw} letter${s.length - nw > 1 ? 's' : ''}, ` : ''}add ${nw} new node${nw === 1 ? '' : 's'}.`, p); }
  const q = ws[0].slice(0, 2); let n = R; const p = {}; for (const c of q) { n = n.ch.find(x => x.v === c); p[n.id] = 'c'; } d(`Words starting with "${q}"? Walk ${q.length} steps. Everything below is an answer. Cost depends on word length, not on how many words are stored.`, p); return { h: 20 + dp * 52, f };
});
gen('avl', ['a:nums:Insert in this order'], ({ a = [10, 20, 30, 40, 50, 25] }, W) => {
  a = [...new Set(a)].slice(0, 12); let R = null; const f = [], H = n => n ? 1 + Math.max(H(n.l), H(n.r)) : 0, B = n => H(n.l) - H(n.r); let mx = 1;
  const d = (cap, st = {}) => { const sub = {}; const w = n => { if (n) { sub[n.id] = B(n); w(n.l); w(n.r); } }; w(R); mx = Math.max(mx, H(R)); f.push(F(cap, [tree(R, W, { st, sub })])); };
  const rot = (n, s) => { const o = s === 'l' ? 'r' : 'l', c = n[o]; n[o] = c[s]; c[s] = n; return c; }, rep = (t, v, fn) => t.v === v ? fn(t) : ((v < t.v ? t.l = rep(t.l, v, fn) : t.r = rep(t.r, v, fn)), t);
  for (const v of a) {
    if (!R) { R = T(v); d('An AVL tree keeps left and right heights within 1 at every node. The number below each node is left height minus right height.'); continue; }
    const path = []; let n = R; while (n) { path.push(n); n = v < n.v ? n.l : n.r; } const p = path[path.length - 1]; p[v < p.v ? 'l' : 'r'] = T(v); d(`Insert ${v} like in a normal search tree.`, { [v]: 'a' });
    const bad = path.reverse().find(x => Math.abs(B(x)) > 1); if (!bad) continue; const z = bad.v; d(`Node ${z} is out of balance (${B(bad)}). Rotate.`, { [z]: 'b' });
    if (B(bad) > 1) { if (B(bad.l) < 0) { const c = bad.l.v; bad.l = rot(bad.l, 'l'); d(`Zig-zag shape: first rotate ${c} left to straighten it.`, { [c]: 'c', [z]: 'b' }); } R = rep(R, z, x => rot(x, 'r')); d(`Rotate ${z} right. The middle value becomes the parent. Order is kept and the height drops.`, { [z]: 'd' }); }
    else { if (B(bad.r) > 0) { const c = bad.r.v; bad.r = rot(bad.r, 'r'); d(`Zig-zag shape: first rotate ${c} right to straighten it.`, { [c]: 'c', [z]: 'b' }); } R = rep(R, z, x => rot(x, 'l')); d(`Rotate ${z} left. The middle value becomes the parent. Order is kept and the height drops.`, { [z]: 'd' }); }
  }
  d(`Height is ${H(R)} for ${a.length} nodes. A rotation costs O(1), so every operation stays O(log n).`); return { h: 40 + mx * 58, f };
});
gen('lca', null, ({ p = 4, q = 7 }, W) => {
  const R = T(3, T(5, T(6), T(2, T(7), T(4))), T(1, T(0), T(8))), f = [], st = { [p]: 'c', [q]: 'c' }, sub = {}; const d = cap => f.push(F(cap, [tree(R, W, { st: { ...st }, sub: { ...sub } })], { p, q })); d(`Find the lowest node that has both ${p} and ${q} below it. Each call reports what it found.`); let ans;
  const go = n => { if (!n) return null; if (n.v === p || n.v === q) { sub[n.id] = 'found'; d(`${n.v} is one of the targets. Report it upward.`); return n; } st[n.id] = 'a'; d(`At ${n.v}: ask both sides.`); const l = go(n.l), r = go(n.r); if (l && r) { ans = n; st[n.id] = 'd'; sub[n.id] = 'both!'; d(`${n.v} got a report from the left (${l.v}) and the right (${r.v}). The paths split here, so ${n.v} is the answer.`); return n; } const x = l || r; st[n.id] = x ? 'a' : 'm'; sub[n.id] = x ? '↑' + x.v : 'none'; d(x ? `${n.v} got one report. Pass ${x.v} upward.` : `${n.v} found nothing.`); return x; }; go(R); d(`Lowest common ancestor is ${ans.v}. One visit per node: O(n).`); return { h: 240, f };
});
gen('segtree', null, (_, W) => {
  const a = [5, 3, 8, 6, 2, 7, 4, 1], f = [], mk = (l, r) => { const m = (l + r) >> 1, n = { id: l + '-' + r, a: l, b: r, v: '' }; if (l < r) { n.l = mk(l, m); n.r = mk(m + 1, r); } return n; }, R = mk(0, 7), st = {}, sub = {}; const w = n => { if (n) { sub[n.id] = n.a === n.b ? n.a : n.a + '–' + n.b; w(n.l); w(n.r); } }; w(R);
  const d = (cap, v) => f.push(F(cap, [tree(R, W, { st: { ...st }, sub, dy: 64 })], v)); d('Each node stores the sum of a range. Leaves are single items and the root covers everything.');
  const b = n => { if (!n.l) { n.v = a[n.a]; return n.v; } n.v = b(n.l) + b(n.r); st[n.id] = 'd'; d(`Sum of ${n.a}–${n.b} = ${n.l.v} + ${n.r.v} = ${n.v}.`); return n.v; }; b(R); for (const k in st) delete st[k];
  d('Query: the sum of positions 2 to 6.'); let s = 0; const q = (n, l, r) => { if (r < n.a || n.b < l) { st[n.id] = 'm'; d(`${n.a}–${n.b} is fully outside. Ignore it.`, { sum: s }); return; } if (l <= n.a && n.b <= r) { s += n.v; st[n.id] = 'd'; d(`${n.a}–${n.b} is fully inside. Use its stored ${n.v} and go no deeper.`, { sum: s }); return; } st[n.id] = 'c'; d(`${n.a}–${n.b} is partly inside. Ask both children.`, { sum: s }); q(n.l, l, r); q(n.r, l, r); }; q(R, 2, 6); d(`Sum is ${s} using a few nodes, not every item. Query and update are both O(log n).`, { sum: s });
  for (const k in st) delete st[k]; const up = n => { n.v += 10; st[n.id] = 'a'; if (n.l) up(3 <= n.l.b ? n.l : n.r); }; up(R); d('Update: add 10 at position 3. Only the path from the leaf to the root changes.'); return { h: 264, f };
});
gen('fenwick', null, (_, W) => {
  const a = [0, 3, 2, 5, 1, 4, 6, 2, 7], n = 8, t = Array(9).fill(0), f = []; for (let i = 1; i <= n; i++)for (let j = i; j <= n; j += j & -j)t[j] += a[i]; const bin = i => i.toString(2).padStart(4, '0'), g = cellGeo(n, W, 70), X = i => g.x(i - 1);
  const d = (cap, hi = {}, v) => f.push(F(cap, [t.slice(1).map((x, k) => { const i = k + 1, l = i - (i & -i) + 1, lv = Math.log2(i & -i); return rect('s' + i, (X(l) + X(i)) / 2, 150 - lv * 36, g.s * (i - l + 1) - 5, 28, x, hi[i] || ''); }), a.slice(1).map((v, k) => rect('a' + k, X(k + 1), 206, g.s - 4, 34, v, 'm', k + 1)), a.slice(1).map((_, k) => text('b' + k, X(k + 1), 250, bin(k + 1), hi[k + 1] ? 'a' : 'm'))], v));
  d('A Fenwick tree stores partial sums. Cell i covers as many items as its lowest set bit says. Grey is the original array.'); let s = 0, i = 7; const hi = {};
  while (i) { s += t[i]; hi[i] = 'a'; d(`Sum of the first 7: add cell ${i} (${t[i]}). Next, remove the lowest bit: ${bin(i)} → ${bin(i & (i - 1))}.`, { ...hi }, { sum: s }); i &= i - 1; } d(`Total ${s} in 3 steps, one for each 1-bit in 0111.`, { ...hi }, { sum: s }); i = 3; const u = {}; a[3] += 10; while (i <= n) { t[i] += 10; u[i] = 'c'; d(`Add 10 to item 3: fix cell ${i}. Next, add the lowest bit: ${bin(i)} → ${bin(i + (i & -i))}.`, { ...u }); i += i & -i; } d('Both operations are O(log n), with one plain array and about five lines of code.', u); return { h: 268, f };
});
gen('treedp', null, (_, W) => {
  const N = (id, v, l, r) => ({ id, v, l, r }), R = N('a', 3, N('b', 4, N('d', 1), N('e', 3)), N('c', 5, null, N('g', 1))), f = [], st = {}, sub = {}, d = cap => f.push(F(cap, [tree(R, W, { st: { ...st }, sub: { ...sub }, r: 20, dy: 72 })])); d('Pick nodes for the largest total, but never a parent and its child together. Each node returns two answers: (take me, skip me).');
  const go = n => { if (!n) return [0, 0]; st[n.id] = 'a'; const l = go(n.l), r = go(n.r), t = n.v + l[1] + r[1], s = Math.max(...l) + Math.max(...r); sub[n.id] = `${t} | ${s}`; st[n.id] = 'd'; d(`Node ${n.v}: take = ${n.v} + children skipped (${l[1]} + ${r[1]}) = ${t}. Skip = best of each child (${Math.max(...l)} + ${Math.max(...r)}) = ${s}.`); return [t, s]; }; const a = go(R); d(`Answer is max(${a[0]}, ${a[1]}) = ${Math.max(...a)}. Children first, then the parent: O(n).`); return { h: 235, f };
});

/* ---------- recursion and backtracking ---------- */
gen('callstack', ['n:num:n (1 to 7)'], ({ n = 4 }, W) => {
  n = Math.max(1, Math.min(7, n | 0)); const f = [], s = [], w = Math.min(300, W - 30), H = 40 + n * 40 + 30, d = (cap, top) => f.push(F(cap, [s.map((x, i) => rect('f' + x.n, W / 2, H - 46 - i * 38, w, 34, x.t, i === s.length - 1 ? top : '')), line('b', W / 2 - w / 2 - 10, H - 22, W / 2 + w / 2 + 10, H - 22, '')], { 'stack depth': s.length })); d(`fact(${n}) = ${n} × fact(${n - 1}). Each call waits on the stack for the smaller one.`);
  for (let i = n; i >= 1; i--) { s.push({ n: i, t: i === 1 ? 'fact(1)' : `fact(${i}) = ${i} × ?` }); d(i === 1 ? 'fact(1) is the base case. It answers at once, with no more calls.' : `Call fact(${i}). It needs fact(${i - 1}) before it can finish.`, i === 1 ? 'd' : 'a'); }
  let r = 1; s[s.length - 1].t = 'fact(1) returns 1'; d('Now unwind: answers travel back down the stack.', 'd'); while (s.length > 1) { s.pop(); const x = s[s.length - 1]; r *= x.n; x.t = `fact(${x.n}) returns ${r}`; d(`fact(${x.n}) = ${x.n} × ${r / x.n} = ${r}.`, 'd'); } d(`Answer ${r}. The stack reached depth ${n}, so recursion used O(n) memory.`, 'd'); return { h: H, f };
});
gen('fib', null, ({ mode }, W) => {
  const f = [];
  if (mode === 'table') { const n = 8, t = [1, 1], d = (cap, st) => f.push(F(cap, [cells([...t, ...Array(n + 1 - t.length).fill('')], W, 80, { st, max: 60 })])); d('Climb stairs 1 or 2 at a time. ways(0) = ways(1) = 1. Fill upward, with no recursion.', { 0: 'd', 1: 'd' }); for (let i = 2; i <= n; i++) { t.push(t[i - 1] + t[i - 2]); d(`ways(${i}) = ways(${i - 1}) + ways(${i - 2}) = ${t[i - 1]} + ${t[i - 2]} = ${t[i]}.`, { [i]: 'd', [i - 1]: 'a', [i - 2]: 'a' }); } d('Only the last two values matter, so memory can drop from O(n) to O(1).', { [n]: 'd' }); return { h: 130, f }; }
  let c = 0; const memo = {}, use = mode === 'memo', st = {}, lab = {}; const mk = (n, p, sn = {}) => ({ id: p, v: 'f' + n, n, l: n > 1 ? mk(n - 1, p + 'l') : null, r: n > 1 ? mk(n - 2, p + 'r') : null }), R = mk(5, 'x'); const vis = {}; const prune = n => n && { ...n, l: vis[n.l?.id] ? prune(n.l) : null, r: vis[n.r?.id] ? prune(n.r) : null };
  const full = {}; const mark = n => { if (n) { full[n.id] = 1; mark(n.l); mark(n.r); } }; mark(R); const d = cap => f.push(F(cap, [tree(R, W, { st: Object.fromEntries(Object.keys(full).map(k => [k, st[k] || 'm'])), dy: 52, r: 17 })], { calls: c }));
  d(use ? 'Same tree, but each answer is written down the first time.' : 'fib(5) written as plain recursion. Watch how often the same question is asked.'); const go = n => { c++; if (use && memo[n.n] != null) { st[n.id] = 'c'; d(`fib(${n.n}) is already known: ${memo[n.n]}. The whole subtree below is skipped.`); return memo[n.n]; } st[n.id] = 'a'; d(n.n < 2 ? `fib(${n.n}) = ${n.n}, a base case.` : `fib(${n.n}) needs fib(${n.n - 1}) and fib(${n.n - 2}).`); const v = n.n < 2 ? n.n : go(n.l) + go(n.r); memo[n.n] = v; st[n.id] = 'd'; return v; }; go(R); d(use ? `Only ${c} calls. Each distinct question is solved once: O(n).` : `${c} calls for fib(5). fib(2) was solved 3 separate times. This grows like 1.6ⁿ.`); return { h: 260, f };
});
gen('subsets', null, ({ mode }, W) => {
  const f = [], st = {}, out = []; let R;
  if (mode === 'perm') { const mk = (p, rest) => ({ id: 'q' + p, v: p || '·', ch: rest.map(x => mk(p + x, rest.filter(y => y !== x))) }); R = mk('', ['1', '2', '3']); } else { const mk = (p, i) => ({ id: 'q' + p + '_' + i, v: p || '∅', ch: i < 3 ? [mk(p + (i + 1), i + 1), mk(p, i + 1)] : [] }); R = mk('', 0); }
  const d = cap => f.push(F(cap, [tree(R, W, { st: { ...st }, binary: false, dy: 64, r: 18 }), strip('Results', out.slice(), W, 270, { c: 'd', w: 46 })])); d(mode === 'perm' ? 'All orders of 1, 2, 3. At each step, choose any unused number.' : 'All subsets of {1, 2, 3}. At each item there are two choices: take it (left) or skip it (right).');
  const go = n => { st[n.id] = 'a'; if (!n.ch.length) { out.push(n.v); st[n.id] = 'd'; d(`Reached the end of a path. Record ${n.v}.`); return; } d(`At "${n.v}". Explore the first choice.`); n.ch.forEach((c, i) => { go(c); if (i < n.ch.length - 1) d(`Undo the last choice, back to "${n.v}", and try the next one.`); }); st[n.id] = 'd'; }; go(R); d(mode === 'perm' ? '3! = 6 orders. Choose, explore, un-choose: the whole pattern.' : '2³ = 8 subsets. Choose, explore, un-choose: the whole pattern.'); return { h: 296, f };
});

/* ---------- dynamic programming tables ---------- */
gen('knap', null, ({ mode }, W) => {
  const f = [];
  if (mode === 'coin') { const C = [1, 3, 4], A = 6, t = [0, ...Array(A).fill(INF)], d = (cap, st) => f.push(F(cap, [cells(t.map(show), W, 80, { st, max: 58 }), text('l', W / 2, 24, 'Fewest coins for each amount (coins 1, 3, 4)', 'm')])); d('Fewest coins to make 6. Greedy takes 4+1+1 (3 coins). Can we do better?', { 0: 'd' }); for (let a = 1; a <= A; a++)for (const c of C) if (c <= a) { const v = t[a - c] + 1, b = v < t[a]; if (b) t[a] = v; d(`Amount ${a}, last coin ${c}: 1 + best(${a - c}) = ${v}. ${b ? 'Better, keep it.' : 'Not better.'}`, { [a]: b ? 'd' : 'c', [a - c]: 'a' }); } d(`best(6) = ${t[6]}, using 3 + 3. Trying every last coin beats guessing greedily.`, { 6: 'd', 3: 'a', 0: 'a' }); return { h: 130, f }; }
  const I = [[1, 1], [3, 4], [4, 5], [5, 7]], C = 7, t = [...Array(5)].map(() => Array(C + 1).fill('')), rl = ['none', ...I.map(([w, v]) => `${w}kg $${v}`)], d = (cap, st = {}) => f.push(F(cap, [grid(t, W, 8, { st, rl: W < 460 ? ['–', ...I.map(([w]) => w + 'kg')] : rl, cl: [...Array(C + 1).keys()], max: 48 })])); t[0].fill(0); d('Bag holds 7 kg. Columns are bag sizes, rows add one item at a time. Values are 1 kg $1, 3 kg $4, 4 kg $5, 5 kg $7.');
  for (let i = 1; i <= 4; i++)for (let c = 0; c <= C; c++) { const [w, v] = I[i - 1], s = t[i - 1][c], k = c >= w ? t[i - 1][c - w] + v : -1; t[i][c] = Math.max(s, k); d(k < 0 ? `A ${w} kg item does not fit in ${c} kg. Copy ${s} from above.` : `Skip it: ${s}. Take it: $${v} + best for ${c - w} kg (${t[i - 1][c - w]}) = ${k}. Keep ${t[i][c]}.`, { [i + '_' + c]: k > s ? 'd' : 'c', [(i - 1) + '_' + c]: 'a', ...(k >= 0 ? { [(i - 1) + '_' + (c - w)]: 'a' } : {}) }); }
  d(`Best value is $${t[4][C]} (3 kg + 4 kg). Items × capacity cells: O(n·W).`, { ['4_' + C]: 'd' }); return { h: gridH(5, C + 1, W, { cl: 1, rl: 1, max: 48 }) + 16, f };
});
gen('strdp', ['a:text:First word', 'b:text:Second word'], ({ a, b, mode }, W) => {
  const ed = mode === 'edit'; a = [...(a || (ed ? 'horse' : 'abcde'))].slice(0, 7); b = [...(b || (ed ? 'ros' : 'ace'))].slice(0, 7); const n = a.length, m = b.length, t = [...Array(n + 1)].map((_, i) => [...Array(m + 1)].map((_, j) => ed ? (i && j ? '' : i + j) : (i && j ? '' : 0))), f = [], o = { rl: ['∅', ...a], cl: ['∅', ...b], max: 44 }, d = (cap, st = {}) => f.push(F(cap, [grid(t, W, 6, { ...o, st })]));
  d(ed ? 'Each cell: fewest edits to turn the row prefix into the column prefix. Turning text into nothing takes one delete per letter.' : 'Each cell: longest common subsequence of the row prefix and the column prefix. An empty word shares nothing.');
  for (let i = 1; i <= n; i++)for (let j = 1; j <= m; j++) { const q = a[i - 1] === b[j - 1], D = t[i - 1][j - 1], U = t[i - 1][j], L = t[i][j - 1], k = i + '_' + j, dg = (i - 1) + '_' + (j - 1), up = (i - 1) + '_' + j, lf = i + '_' + (j - 1); if (q) { t[i][j] = ed ? D : D + 1; d(`'${a[i - 1]}' = '${b[j - 1]}'. ${ed ? `No edit needed, copy ${D} from the diagonal.` : `Diagonal + 1 = ${D + 1}.`}`, { [k]: 'd', [dg]: 'a' }); } else { t[i][j] = ed ? 1 + Math.min(D, U, L) : Math.max(U, L); d(ed ? `'${a[i - 1]}' ≠ '${b[j - 1]}'. 1 + cheapest of replace ${D}, delete ${U}, insert ${L} = ${t[i][j]}.` : `'${a[i - 1]}' ≠ '${b[j - 1]}'. Drop one letter: max(above ${U}, left ${L}) = ${t[i][j]}.`, { [k]: 'c', [up]: 'a', [lf]: 'a', ...(ed ? { [dg]: 'a' } : {}) }); } }
  d(ed ? `${t[n][m]} edits. O(n·m) time.` : `Longest length is ${t[n][m]}. O(n·m) time.`, { [n + '_' + m]: 'd' }); return { h: gridH(n + 1, m + 1, W, o) + 14, f };
});
gen('lis', ['a:nums:Numbers'], ({ a = [10, 9, 2, 5, 3, 7, 101, 18], mode }, W) => {
  a = a.slice(0, 11); const n = a.length, f = [];
  if (mode === 'fast') { const t = [], d = (cap, i, j, c) => f.push(F(cap, [cells(a, W, 50, { st: { [i]: 'c' } }), strip('tails[k]: smallest ending of a run of length k+1', t.slice(), W, 140, { w: 50, c: (_, k) => k === j ? c : 'a' })], { length: t.length })); d('Keep the smallest possible ending for each run length. Smaller endings are easier to extend.', -1); a.forEach((v, i) => { let l = 0, h = t.length; while (l < h) { const m = (l + h) >> 1; t[m] < v ? l = m + 1 : h = m; } const o = t[l]; t[l] = v; d(o === undefined ? `${v} extends the longest run. Length is now ${t.length}.` : `${v} replaces ${o}: same length, easier to extend. Found by binary search.`, i, l, o === undefined ? 'd' : 'c'); }); d(`Longest run has length ${t.length}. O(n log n). The tails list is not the run itself, only its length is right.`, -1); return { h: 170, f }; }
  const D = Array(n).fill(1), pr = Array(n).fill(-1), d = (cap, st, s2) => f.push(F(cap, [cells(a, W, 50, { st }), text('t', W / 2, 108, 'Longest increasing run ending here', 'm'), cells(D, W, 140, { id: 'd', idx: false, st: s2 || st })])); d('For each number: the longest increasing run that ends exactly there. Alone, each is 1.', {});
  for (let i = 1; i < n; i++)for (let j = 0; j < i; j++) { const ok = a[j] < a[i], b = ok && D[j] + 1 > D[i]; if (b) { D[i] = D[j] + 1; pr[i] = j; } if (ok) d(`${a[j]} < ${a[i]}, so ${a[i]} can follow it: ${D[j]} + 1 = ${D[j] + 1}. ${b ? 'Better.' : 'No gain.'}`, { [i]: b ? 'd' : 'c', [j]: 'a' }); }
  let i = D.indexOf(Math.max(...D)); const st = {}; while (i >= 0) { st[i] = 'd'; i = pr[i]; } d(`Length ${Math.max(...D)}: ${Object.keys(st).map(k => a[k]).join(', ')}. O(n²).`, st); return { h: 180, f };
});
gen('matchain', null, (_, W) => {
  const p = [10, 30, 5, 60, 10], n = 4, N = ['A', 'B', 'C', 'D'], t = [...Array(n)].map((_, i) => [...Array(n)].map((_, j) => i === j ? 0 : '')), f = [], d = (cap, st = {}) => { for (let i = 0; i < n; i++)for (let j = 0; j < i; j++)st[i + '_' + j] = 'm'; f.push(F(cap, [grid(t, W, 6, { st, rl: N, cl: N, max: 62 })])); }; d('Multiply A(10×30) · B(30×5) · C(5×60) · D(60×10). The order changes the cost. A cell (row, column) is the cheapest way to multiply that stretch.');
  for (let L = 2; L <= n; L++)for (let i = 0; i + L <= n; i++) { const j = i + L - 1; t[i][j] = INF; for (let k = i; k < j; k++) { const c = t[i][k] + t[k + 1][j] + p[i] * p[k + 1] * p[j + 1], b = c < t[i][j]; if (b) t[i][j] = c; d(`${N.slice(i, j + 1).join('')}: last split after ${N[k]}. ${t[i][k]} + ${t[k + 1][j]} + ${p[i]}×${p[k + 1]}×${p[j + 1]} = ${c}. ${b ? 'Best so far.' : 'Worse.'}`, { [i + '_' + j]: b ? 'd' : 'c', [i + '_' + k]: 'a', [(k + 1) + '_' + j]: 'a' }); } }
  d(`Cheapest total: ${t[0][3]}. Solve short stretches first, then try every split: O(n³).`, { '0_3': 'd' }); return { h: gridH(4, 4, W, { cl: 1, rl: 1, max: 62 }) + 14, f };
});
gen('tsp', null, (_, W) => {
  const D = [[0, 10, 15, 20], [10, 0, 35, 25], [15, 35, 0, 30], [20, 25, 30, 0]], M = [1, 3, 5, 9, 7, 11, 13, 15], nm = m => [0, 1, 2, 3].filter(i => m >> i & 1).join(''), t = M.map(() => Array(4).fill('')), f = [], d = (cap, st = {}) => f.push(F(cap, [grid(t, W, 6, { st, rl: M.map(nm), cl: ['at 0', 'at 1', 'at 2', 'at 3'], max: 42 })])), at = (m, i) => { const v = t[M.indexOf(m)]?.[i]; return v === '' || v === undefined ? INF : v; }; t[0][0] = 0; d('Visit cities 0–3 once and return home. Row = set of visited cities (stored as bits), column = where we stand.', { '0_0': 'd' });
  for (const m of M) for (let j = 1; j < 4; j++) if (m >> j & 1) { const pm = m ^ (1 << j); let b = INF, bk; for (let k = 0; k < 4; k++) if (pm >> k & 1) { const v = at(pm, k) + D[k][j]; if (v < b) { b = v; bk = k; } } if (b === INF) continue; t[M.indexOf(m)][j] = b; d(`Visited {${nm(m)}}, standing at ${j}: come from ${bk}, ${at(pm, bk)} + ${D[bk][j]} = ${b}.`, { [M.indexOf(m) + '_' + j]: 'd', [M.indexOf(pm) + '_' + bk]: 'a' }); }
  const e = [1, 2, 3].map(j => at(15, j) + D[j][0]); d(`Add the trip home: min(${e.join(', ')}) = ${Math.min(...e)}. Sets replace orders: O(2ⁿ·n²) instead of n!.`, { '7_1': 'a', '7_2': 'a', '7_3': 'a' }); return { h: gridH(8, 4, W, { cl: 1, rl: 1, max: 42 }) + 14, f };
});

/* ---------- graphs ---------- */
const GR = { n: { A: [8, 50], B: [32, 14], C: [32, 86], D: [60, 14], E: [60, 86], F: [90, 50] }, e: [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8], ['C', 'E', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3]] };
const DAG = { n: { shirt: [12, 16], socks: [12, 84], pants: [38, 50], tie: [46, 10], shoes: [66, 86], belt: [68, 46], jacket: [90, 20] }, e: [['shirt', 'tie'], ['shirt', 'belt'], ['tie', 'jacket'], ['pants', 'shoes'], ['pants', 'belt'], ['socks', 'shoes'], ['belt', 'jacket']] };
function graph(g, W, { H = 250, y0 = 24, st = {}, est = {}, sub = {}, dir, lab, r = 21, wt = true } = {}) {
  const X = p => 26 + (W - 52) * p[0] / 100, Y = p => y0 + (H - 2 * r - 20) * p[1] / 100 + 6; return [g.e.map(([a, b, w], i) => line('e' + a + b, X(g.n[a]), Y(g.n[a]), X(g.n[b]), Y(g.n[b]), est[a + b] || (!dir && est[b + a]) || '', { dir, r, t: lab ? lab[a + b] : wt ? w : null })), Object.entries(g.n).map(([k, p]) => circ('n' + k, X(p), Y(p), r, k, st[k], sub[k]))];
}
const adj = (g, dir) => { const a = {}; for (const k in g.n) a[k] = []; g.e.forEach(([u, v, w]) => { a[u].push([v, w]); if (!dir) a[v].push([u, w]); }); for (const k in a) a[k].sort((x, y) => x[0] < y[0] ? -1 : 1); return a; };
gen('graphrep', null, (_, W) => {
  const A = adj(GR), K = Object.keys(GR.n), f = [], m = K.map(a => K.map(() => 0)), L = K.map(() => []), est = {}; const s = W < 520 ? 1 : 0, w2 = s ? W : W / 2, d = (cap, st = {}, hi = {}) => f.push(F(cap, [graph(GR, W, { H: 210, est: { ...est }, st, wt: false }), text('t1', s ? W / 2 : w2 / 2, 226, 'Adjacency matrix', 'm'), grid(m, w2, 236, { rl: K, cl: K, max: 28, st: hi, id: 'm' }), text('t2', s ? W / 2 : w2 + w2 / 2, s ? 448 : 226, 'Adjacency list', 'm'), L.map((l, i) => [text('k' + i, (s ? 20 : w2 + 20), (s ? 472 : 262) + i * 28, K[i] + ':', 'm', 'start'), l.map((v, j) => rect('l' + i + v, (s ? 62 : w2 + 62) + j * 34, (s ? 472 : 262) + i * 28, 28, 24, v, st[K[i]] ? 'a' : ''))])])); d('The same graph can be stored two ways. Add the edges one by one.');
  GR.e.forEach(([a, b]) => { const i = K.indexOf(a), j = K.indexOf(b); m[i][j] = m[j][i] = 1; L[i].push(b); L[j].push(a); est[a + b] = 'd'; d(`Edge ${a}–${b}: two matrix cells, and one entry in each list.`, { [a]: 'a', [b]: 'a' }, { [i + '_' + j]: 'a', [j + '_' + i]: 'a' }); }); d('Matrix: O(V²) space, instant edge check. List: O(V + E) space, fast neighbour loops. Most interview graphs are sparse, so use the list.'); return { h: s ? 630 : 430, f };
});
gen('gsearch', null, ({ mode = 'bfs' }, W) => {
  const A = adj(GR), f = [], st = {}, est = {}, sub = {}, out = [], bfs = mode === 'bfs'; let q = ['A']; const d = cap => f.push(F(cap, [graph(GR, W, { st: { ...st }, est: { ...est }, sub: { ...sub }, wt: false }), strip(bfs ? 'Queue: take from the front' : 'Stack of open calls', q.slice(), W, 296, { c: 'a', id: 'q', key: v => v }), strip('Visited order', out.slice(), W, 360, { c: 'd', id: 'o', key: v => v })]));
  st.A = 'a'; if (bfs) { sub.A = 0; d('BFS: explore in rings. Everything 1 step away, then 2 steps, and so on.'); while (q.length) { const u = q.shift(); out.push(u); const nw = []; for (const [v] of A[u]) if (!(v in sub)) { sub[v] = sub[u] + 1; q.push(v); st[v] = 'a'; est[u + v] = 'a'; nw.push(v); } st[u] = 'd'; d(`Visit ${u}. ${nw.length ? `New neighbours ${nw.join(', ')} are ${sub[nw[0]]} step${sub[nw[0]] > 1 ? 's' : ''} from A.` : 'No new neighbours.'}`); } d('The number under each node is its shortest distance in steps. BFS guarantees that when every edge costs the same.'); }
  else { q = []; d('DFS: go as deep as possible, and step back only when stuck.'); const go = u => { q.push(u); out.push(u); st[u] = 'a'; d(`Enter ${u}.`); for (const [v] of A[u]) if (!st[v] || (v !== 'A' && !out.includes(v))) { est[u + v] = 'a'; go(v); d(`Back at ${u}. Any unvisited neighbour left?`); } st[u] = 'd'; q.pop(); d(`${u} is finished. Step back.`); }; go('A'); d('Every node and edge is handled once: O(V + E).'); } return { h: 385, f };
});
gen('topo', null, (_, W) => {
  const A = adj(DAG, 1), deg = {}, f = [], st = {}, est = {}, out = []; for (const k in DAG.n) deg[k] = 0; DAG.e.forEach(([, b]) => deg[b]++); let q = Object.keys(deg).filter(k => !deg[k]); q.forEach(k => st[k] = 'a'); const sub = () => Object.fromEntries(Object.entries(deg).map(([k, v]) => [k, st[k] === 'd' ? '' : v])), ww = Math.min(64, (W - 20) / 7), d = cap => f.push(F(cap, [graph(DAG, W, { dir: 1, st: { ...st }, est: { ...est }, sub: sub(), r: 25 }), strip('Ready (nothing left before it)', q.slice(), W, 300, { c: 'a', id: 'q', key: v => v, w: ww }), strip('Order', out.slice(), W, 364, { c: 'd', id: 'o', key: v => v, w: ww })]));
  d('Getting dressed: an arrow means "must come before". The number shows how many things still block an item.'); while (q.length) { const u = q.shift(); out.push(u); st[u] = 'd'; const n = []; for (const [v] of A[u]) { deg[v]--; est[u + v] = 'm'; if (!deg[v]) { q.push(v); st[v] = 'a'; n.push(v); } } d(`Put on ${u} and remove its arrows.${n.length ? ` Now ${n.join(' and ')} ${n.length > 1 ? 'are' : 'is'} free.` : ''}`); } d('Every item got a place. If some had stayed blocked, the graph would contain a cycle. O(V + E).'); return { h: 388, f };
});
gen('dij', null, (_, W) => {
  const A = adj(GR), D = {}, f = [], st = {}, est = {}, par = {}; for (const k in GR.n) D[k] = INF; D.A = 0; const d = cap => f.push(F(cap, [graph(GR, W, { st: { ...st }, est: { ...est }, sub: Object.fromEntries(Object.entries(D).map(([k, v]) => [k, show(v)])) }), strip('Waiting, cheapest first', Object.keys(D).filter(k => D[k] < INF && st[k] !== 'd').sort((a, b) => D[a] - D[b]).map(k => k + ' ' + D[k]), W, 296, { c: (_, i) => i ? '' : 'a', w: 54, key: v => v[0] })])); st.A = 'a'; d('Cheapest route from A to everywhere. The number under a node is the best cost known so far.');
  while (1) { const u = Object.keys(D).filter(k => st[k] !== 'd' && D[k] < INF).sort((a, b) => D[a] - D[b])[0]; if (!u) break; st[u] = 'd'; if (par[u]) est[par[u] + u] = est[u + par[u]] = 'd'; d(`${u} is the cheapest one waiting (${D[u]}). No detour can beat it, so it is final.`); for (const [v, w] of A[u]) if (st[v] !== 'd') { const n = D[u] + w, b = n < D[v], o = D[v]; if (b) { D[v] = n; par[v] = u; } st[v] = 'c'; est[u + v] = est[v + u] = 'c'; d(`Via ${u} to ${v}: ${D[u]} + ${w} = ${n}. ${b ? `Better than ${show(o)}.` : `Not better than ${o}.`}`); st[v] = 'a'; delete est[u + v]; delete est[v + u]; } } d('All costs are final. With a heap: O((V + E) log V). It needs non-negative edges.'); return { h: 320, f };
});
gen('bford', null, (_, W) => {
  const g = { n: { A: [8, 50], B: [38, 12], C: [38, 88], D: [72, 12], E: [72, 88] }, e: [['A', 'B', 6], ['A', 'C', 7], ['B', 'D', 5], ['B', 'C', 8], ['C', 'D', -3], ['D', 'B', -2], ['C', 'E', 9], ['D', 'E', 7], ['B', 'E', -4]] }, D = { A: 0, B: INF, C: INF, D: INF, E: INF }, f = []; g.e = [['B', 'E', -4], ['D', 'B', -2], ['C', 'D', -3], ['A', 'C', 7], ['A', 'B', 6], ['B', 'C', 8], ['C', 'E', 9], ['D', 'E', 7]]; const d = (cap, st = {}, est = {}, v) => f.push(F(cap, [graph(g, W, { dir: 1, st, est, sub: Object.fromEntries(Object.entries(D).map(([k, v]) => [k, show(v)])) })], v)); d('Some edges are negative, so Dijkstra is unsafe. Instead, try every edge, again and again.', { A: 'a' });
  for (let r = 1; r < 5; r++) { let ch = 0; for (const [a, b, w] of g.e) if (D[a] + w < D[b]) { const o = D[b]; D[b] = D[a] + w; ch++; d(`Round ${r}: ${a}→${b} gives ${D[a]} + (${w}) = ${D[b]}, better than ${show(o)}.`, { [b]: 'd', [a]: 'a' }, { [a + b]: 'a' }, { round: r }); } if (!ch) { d(`Round ${r} changed nothing, so we can stop early.`, {}, {}, { round: r }); break; } } d('A shortest path has at most V−1 edges, so V−1 rounds always suffice. If one more round still improves something, there is a negative cycle. O(V·E).', Object.fromEntries(Object.keys(D).map(k => [k, 'd']))); return { h: 250, f };
});
gen('floyd', null, (_, W) => {
  const g = { n: { A: [10, 15], B: [90, 15], C: [90, 85], D: [10, 85] }, e: [['A', 'B', 3], ['B', 'C', 2], ['C', 'D', 1], ['D', 'A', 4], ['A', 'C', 8], ['B', 'A', 8]] }; g.e.pop(); const K = 'ABCD'.split(''), t = K.map((_, i) => K.map((_, j) => i === j ? 0 : INF)), f = []; g.e.forEach(([a, b, w]) => t[K.indexOf(a)][K.indexOf(b)] = w); const d = (cap, st = {}, ns = {}) => f.push(F(cap, [graph(g, Math.min(W, 520), { H: 190, dir: 1, st: ns }), grid(t.map(r => r.map(show)), W, 200, { rl: K, cl: K, max: 48, st })])); d('Shortest path between every pair. Start with direct edges only.');
  K.forEach((x, k) => { d(`Now allow ${x} as a stopover.`, Object.fromEntries(K.flatMap((_, i) => [[k + '_' + i, 'a'], [i + '_' + k, 'a']])), { [x]: 'a' }); K.forEach((a, i) => K.forEach((b, j) => { const n = t[i][k] + t[k][j]; if (n < t[i][j]) { const o = t[i][j]; t[i][j] = n; d(`${a}→${x}→${b} = ${t[i][k]} + ${t[k][j]} = ${n}, better than ${show(o)}.`, { [i + '_' + j]: 'd', [i + '_' + k]: 'a', [k + '_' + j]: 'a' }, { [a]: 'a', [x]: 'c', [b]: 'a' }); } })); }); d('After every node has been a stopover, the table is complete. Three nested loops: O(V³).'); return { h: 430, f };
});
gen('mst', null, ({ mode = 'kruskal' }, W) => {
  const f = [], st = {}, est = {}; let c = 0; const d = (cap, s2) => f.push(F(cap, [graph(GR, W, { st: { ...st, ...s2 }, est: { ...est } })], { 'total cost': c }));
  if (mode === 'prim') { const A = adj(GR), S = new Set(['A']); st.A = 'd'; d('Prim: grow one tree from A. Always add the cheapest edge leaving the tree.'); while (S.size < 6) { let b = null; for (const u of S) for (const [v, w] of A[u]) if (!S.has(v)) { if (!est[u + v]) est[u + v] = est[v + u] = 'c'; if (!b || w < b[2]) b = [u, v, w]; } d(`Edges leaving the tree are highlighted. The cheapest is ${b[0]}–${b[1]} (${b[2]}).`); for (const k in est) if (est[k] === 'c') delete est[k]; S.add(b[1]); st[b[1]] = 'd'; est[b[0] + b[1]] = est[b[1] + b[0]] = 'd'; c += b[2]; d(`Add it. ${b[1]} joins the tree.`); } }
  else { const p = {}; for (const k in GR.n) p[k] = k; const fd = x => p[x] === x ? x : fd(p[x]); d('Kruskal: connect everything as cheaply as possible. Go through edges from cheapest to dearest.'); for (const [a, b, w] of [...GR.e].sort((x, y) => x[2] - y[2])) { if (fd(a) === fd(b)) { est[a + b] = 'b'; d(`${a}–${b} (${w}) joins two nodes that are already connected. It would make a loop, so skip it.`); est[a + b] = 'm'; } else { p[fd(a)] = fd(b); c += w; est[a + b] = 'd'; st[a] = st[b] = 'd'; d(`${a}–${b} (${w}) connects two separate groups. Keep it.`); } } }
  d(`All 6 nodes connected with 5 edges, total ${c}. Cost: O(E log E).`); return { h: 250, f };
});
gen('uf', null, (_, W) => {
  const p = [0, 1, 2, 3, 4, 5, 6, 7], rk = Array(8).fill(1), f = [], d = (cap, st = {}) => { const ch = p.map(() => []); p.forEach((x, i) => { if (x !== i) ch[x].push(i); }); const pos = {}; let k = 0, go = (n, dp) => { if (ch[n].length) ch[n].forEach(c => go(c, dp + 1)); const c = ch[n]; pos[n] = [c.length ? (pos[c[0]][0] + pos[c[c.length - 1]][0]) / 2 : k++, dp]; }; p.forEach((x, i) => { if (x === i) { go(i, 0); k += .4; } }); const s = (W - 40) / Math.max(k - 1, 1), X = i => 20 + pos[i][0] * s, Y = i => 36 + pos[i][1] * 64, r = Math.min(18, s * .45 + 6); f.push(F(cap, [p.map((x, i) => x === i ? null : line('e' + i, X(i), Y(i), X(x), Y(x), st[i] || '', { dir: 1, r })), p.map((x, i) => circ('n' + i, X(i), Y(i), r, i, st[i] || (x === i ? 'a' : '')))], { groups: p.filter((x, i) => x === i).length })); }, fd = x => p[x] === x ? x : fd(p[x]); d('Eight people, eight groups. Each points to a leader; blue ones lead themselves.');
  for (const [a, b] of [[0, 1], [2, 3], [0, 2], [4, 5], [6, 7], [4, 6], [0, 4]]) { let x = fd(a), y = fd(b); if (rk[x] < rk[y]) [x, y] = [y, x]; p[y] = x; rk[x] += rk[y]; d(`Union(${a}, ${b}): find both leaders and hang the smaller group under ${x}.`, { [a]: 'c', [b]: 'c', [x]: 'd' }); } const pt = []; let x = 7; while (p[x] !== x) { pt.push(x); x = p[x]; } d(`Find(7): follow the arrows ${[...pt, x].join(' → ')}.`, Object.fromEntries(pt.map(i => [i, 'c']))); pt.forEach(i => p[i] = x); d('Path compression: point everyone we passed straight at the leader. The next find is one hop.', Object.fromEntries(pt.map(i => [i, 'd']))); d('Are 3 and 5 connected? Same leader, so yes. With both tricks, each operation is almost O(1).', { 3: 'c', 5: 'c' }); return { h: 260, f };
});
gen('scc', null, ({ mode }, W) => {
  const br = mode === 'bridge', g = br ? { n: { A: [8, 15], B: [8, 85], C: [32, 50], D: [60, 50], E: [86, 15], F: [86, 85] }, e: [['A', 'B'], ['B', 'C'], ['A', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['D', 'F']] } : { n: { A: [8, 15], B: [8, 85], C: [34, 50], D: [62, 15], E: [62, 85], F: [90, 50] }, e: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['C', 'D'], ['D', 'E'], ['E', 'D'], ['E', 'F']] }, A = adj(g, !br), id = {}, lo = {}, f = [], st = {}, est = {}, S = [], out = []; let t = 0;
  const d = cap => f.push(F(cap, [graph(g, W, { dir: !br, st: { ...st }, est: { ...est }, sub: Object.fromEntries(Object.keys(id).map(k => [k, id[k] + ' / ' + lo[k]])) }), strip(br ? 'Bridges' : 'Groups found', out.slice(), W, 300, { c: 'd', w: 70 })])); d(br ? 'A bridge is an edge whose removal splits the graph. Under each node: arrival time / earliest node reachable without reusing the edge we came by.' : 'A strong component is a group where everyone can reach everyone. Under each node: arrival time / earliest node reachable (low link).');
  const go = (u, p) => { id[u] = lo[u] = t++; S.push(u); st[u] = 'a'; d(`Arrive at ${u}, time ${id[u]}.`); for (const [v] of A[u]) { if (br && v === p) continue; if (!(v in id)) { est[u + v] = 'a'; go(v, u); lo[u] = Math.min(lo[u], lo[v]); if (br && lo[v] > id[u]) { est[u + v] = est[v + u] = 'b'; out.push(u + '–' + v); d(`${v} cannot get back to ${u} or earlier any other way. So ${u}–${v} is a bridge.`); } else d(`Back at ${u}. Low is now ${lo[u]}.`); } else if (S.includes(v)) { lo[u] = Math.min(lo[u], id[v]); d(`${u} sees ${v}, already on the path. Low of ${u} becomes ${lo[u]}: there is a loop.`); } } if (!br && lo[u] === id[u]) { const c = []; let x; do { x = S.pop(); c.push(x); st[x] = 'd'; } while (x !== u); out.push(c.reverse().join('')); d(`${u} cannot reach anything earlier, so it heads a group: {${c.join(', ')}}.`); } else if (br) st[u] = 'd'; }; go('A'); d('One DFS, O(V + E).'); return { h: 326, f };
});
gen('flow', null, (_, W) => {
  const g = { n: { S: [6, 50], A: [36, 12], B: [36, 88], C: [68, 12], D: [68, 88], T: [94, 50] }, e: [['S', 'A', 10], ['S', 'B', 8], ['A', 'C', 5], ['A', 'B', 2], ['B', 'D', 10], ['C', 'T', 7], ['D', 'C', 4], ['D', 'T', 8]] }, fl = {}, f = []; g.e.forEach(([a, b]) => fl[a + b] = 0); let tot = 0; const cap = (a, b) => { const e = g.e.find(x => x[0] === a && x[1] === b); if (e) return e[2] - fl[a + b]; const r = g.e.find(x => x[0] === b && x[1] === a); return r ? fl[b + a] : 0; }; const d = (c, est = {}, st = {}) => f.push(F(c, [graph(g, W, { dir: 1, est, st: { S: 'a', T: 'd', ...st }, lab: Object.fromEntries(g.e.map(([a, b, w]) => [a + b, fl[a + b] + '/' + w])) })], { 'total flow': tot })); d('Pipes from S to T. Labels show used / capacity. How much water can get through?');
  while (1) { const q = ['S'], p = { S: 0 }; while (q.length) { const u = q.shift(); for (const v in g.n) if (!(v in p) && cap(u, v) > 0) { p[v] = u; q.push(v); } } if (!('T' in p)) { const cut = Object.keys(p); d(`No path has spare room. From S we can only reach {${cut.join(', ')}}. The full pipes leaving that set are the bottleneck.`, Object.fromEntries(g.e.filter(([a, b]) => cut.includes(a) && !cut.includes(b)).map(([a, b]) => [a + b, 'b'])), Object.fromEntries(cut.map(k => [k, 'a']))); break; } const P = ['T']; while (P[0] !== 'S') P.unshift(p[P[0]]); let m = INF; for (let i = 1; i < P.length; i++)m = Math.min(m, cap(P[i - 1], P[i])); const es = {}; for (let i = 1; i < P.length; i++)es[P[i - 1] + P[i]] = es[P[i] + P[i - 1]] = 'c'; d(`Shortest path with spare room: ${P.join(' → ')}. Its tightest pipe allows ${m} more.`, es); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; (a + b) in fl ? fl[a + b] += m : fl[b + a] -= m; } tot += m; d(`Push ${m} along it. Total is ${tot}.`, es); } d(`Max flow is ${tot}, equal to the capacity of the smallest cut. That is the max-flow min-cut theorem.`); return { h: 250, f };
});

/* ---------- strings, bits, maths ---------- */
gen('kmp', ['s:text:Text', 'p:text:Pattern'], ({ s = 'ababcabab', p = 'abab', mode }, W) => {
  s = [...s.slice(0, 16)]; p = [...p.slice(0, 7)]; const n = s.length, m = p.length, f = [], g = cellGeo(n, W, 46), hits = [];
  if (mode === 'rk') { const v = c => c.charCodeAt(0) - 96, B = 10, M = 97, hs = a => a.reduce((h, c) => (h * B + v(c)) % M, 0), hp = hs(p), pw = B ** (m - 1) % M; let h = hs(s.slice(0, m)); const d = (cap, i, c, c2) => f.push(F(cap, [span('w', W, n, i, i + m - 1, 60, 50, 'a', 46), cells(s, W, 60, { max: 46, st: Object.fromEntries([...Array(m)].map((_, j) => [i + j, c])) })], { 'pattern hash': hp, 'window hash': h })); d('Compare numbers instead of letters. Turn the pattern and the window into hashes.', 0, 'a'); for (let i = 0; i + m <= n; i++) { if (h === hp) { const ok = s.slice(i, i + m).join('') === p.join(''); d(ok ? `Hashes match at index ${i}. Check the letters: a real match.` : `Hashes match at ${i}, but the letters differ. A false alarm, which is why we verify.`, i, ok ? 'd' : 'b'); if (ok) hits.push(i); } else d(`${h} ≠ ${hp}. Cannot match here, skip.`, i, 'c'); if (i + m < n) { h = (((h - v(s[i]) * pw % M + M) * B) + v(s[i + m])) % M; d(`Roll: remove '${s[i]}', add '${s[i + m]}'. O(1), no matter how long the pattern is.`, i + 1, 'a'); } } d(`Matches at: ${hits.join(', ') || 'none'}. O(n + m) on average.`, Math.max(0, hits[0] ?? 0), hits.length ? 'd' : 'm'); return { h: 110, f }; }
  const L = Array(m).fill(0); for (let i = 1, k = 0; i < m; i++) { while (k && p[i] !== p[k]) k = L[k - 1]; if (p[i] === p[k]) k++; L[i] = k; } let cmp = 0;
  const d = (cap, o, st, ps) => f.push(F(cap, [cells(s, W, 60, { max: 46, st }), p.map((c, j) => rect('p' + j, g.x(o + j), 128, g.s - 4, Math.min(g.s - 4, 40), c, ps[j], L[j]))], { comparisons: cmp })); d('Numbers under the pattern: how long a start of the pattern is also an ending there. They tell us how far back to fall.', 0, {}, {}); let i = 0, j = 0;
  while (i < n) { cmp++; const pre = Object.fromEntries([...Array(j)].map((_, k) => [k, 'd'])); if (s[i] === p[j]) { d(`'${s[i]}' matches.`, i - j, { [i]: 'd' }, { ...pre, [j]: 'd' }); i++; j++; if (j === m) { hits.push(i - m); d(`Full match at index ${i - m}! Reuse the last ${L[m - 1]} letters and keep going.`, i - m, Object.fromEntries([...Array(m)].map((_, k) => [i - m + k, 'd'])), Object.fromEntries(p.map((_, k) => [k, 'd']))); j = L[m - 1]; } } else if (j) { const o = j; d(`'${s[i]}' ≠ '${p[j]}'.`, i - j, { [i]: 'b' }, { ...pre, [j]: 'b' }); j = L[j - 1]; d(`Slide the pattern by ${o - j}. The text pointer never moves back.`, i - j, { [i]: 'c' }, Object.fromEntries([...Array(j)].map((_, k) => [k, 'd']))); } else { d(`'${s[i]}' ≠ '${p[0]}' at the first letter. Move on.`, i, { [i]: 'b' }, { 0: 'b' }); i++; } if (i + m - j > n + m) break; }
  d(`Matches at: ${hits.join(', ') || 'none'}. At most about 2n comparisons: O(n + m).`, Math.max(0, n - m), {}, {}); return { h: 180, f };
});
gen('bits', ['n:num:Number (0 to 255)'], ({ n = 44, mode }, W) => {
  const f = [], B = v => [...(v & 255).toString(2).padStart(8, '0')], row = (id, l, v, y, st = {}) => [text(id + 'l', 8, y, l, 'm', 'start'), B(v).map((b, i) => { const s = Math.min(44, (W - 110) / 8); return rect(id + i, 100 + s / 2 + i * s, y, s - 4, 34, b, st[i] || (b === '1' ? 'a' : '')); })];
  if (mode === 'xor') { let x = 0; const a = [5, 9, 5, 7, 9]; f.push(F('Every number appears twice except one. XOR cancels pairs: x ^ x = 0.', [row('x', 'total = 0', 0, 110)])); a.forEach(v => { const o = x; x ^= v; f.push(F(`${o} ^ ${v} = ${x}. Equal bits give 0, different bits give 1.`, [row('o', 'was ' + o, o, 30), row('v', '^ ' + v, v, 70), row('x', '= ' + x, x, 120, Object.fromEntries(B(x).map((b, i) => [i, b === '1' ? 'd' : ''])))])); }); f.push(F(`${x} is left over: the lonely number. O(n) time, O(1) memory.`, [row('x', 'answer ' + x, x, 110)])); return { h: 150, f }; }
  if (mode === 'mask') { const v = 44; [[`Start with ${v}.`, v, 0, v], ['Set bit 1: OR with a mask that has only that bit.', v, 2, v | 2, '|'], ['Clear bit 3: AND with the flipped mask.', v | 2, 255 ^ 8, (v | 2) & ~8, '&'], ['Toggle bit 5: XOR with the mask.', 38, 32, 6, '^'], ['Check bit 2: AND with the mask. Not zero, so it is on.', 6, 4, 4, '&']].forEach(([c, a, m, r, op]) => f.push(F(c, op ? [row('a', String(a), a, 30), row('m', op + ' mask', m, 70, {}), row('r', '= ' + r, r, 120, Object.fromEntries(B(r).map((b, i) => [i, b === '1' ? 'd' : ''])))] : [row('r', String(r), r, 120)]))); return { h: 150, f }; }
  n = Math.max(0, Math.min(255, n | 0)); let c = 0; const o = n; f.push(F(`Count the 1-bits in ${n}. Trick: n & (n−1) erases the lowest 1-bit.`, [row('a', 'n = ' + n, n, 30)], { count: 0 })); while (n) { const m = n & (n - 1), lb = 7 - Math.log2(n & -n); c++; f.push(F(`${n} & ${n - 1} = ${m}. The lowest 1-bit is gone. Count ${c}.`, [row('a', 'n = ' + n, n, 30, { [lb]: 'c' }), row('b', 'n−1 = ' + (n - 1), n - 1, 70), row('r', 'and = ' + m, m, 120, Object.fromEntries(B(m).map((b, i) => [i, b === '1' ? 'd' : ''])))], { count: c })); n = m; } f.push(F(`${o} has ${c} one-bits. The loop ran ${c} times, not 8.`, [row('a', 'n = ' + o, o, 30)], { count: c })); return { h: 150, f };
});
gen('sieve', null, ({ mode, a = 48, b = 18 }, W) => {
  const f = [];
  if (mode === 'gcd') { const d = (cap, x, y, c) => f.push(F(cap, [rect('a', 14 + (W - 28) * x / a / 2, 40, Math.max((W - 28) * x / a, 30), 40, x, 'a'), y > 0 && rect('b', 14 + (W - 28) * y / a / 2, 96, Math.max((W - 28) * y / a, 30), 40, y, c || 'c')], { a: x, b: y })); let x = a, y = b; d(`Largest number dividing both ${a} and ${b}. Key fact: gcd(a, b) = gcd(b, a mod b).`, x, y); while (y) { const r = x % y; d(`${x} mod ${y} = ${r}. Replace (${x}, ${y}) with (${y}, ${r}).`, y, r || 0, 'c'); x = y; y = r; } d(`The remainder is 0, so the answer is ${x}. The numbers at least halve every two steps: O(log n).`, x, 0); return { h: 130, f }; }
  const N = 50, C = 10, st = {}, m = [...Array(5)].map((_, i) => [...Array(C)].map((_, j) => i * C + j + 1)), at = k => ((k - 1) / C | 0) + '_' + (k - 1) % C, d = cap => f.push(F(cap, [grid(m, W, 8, { st: { ...st }, max: 46 })])); st[at(1)] = 'm'; d('Find all primes up to 50. Cross out multiples instead of testing each number.'); for (let p = 2; p * p <= N; p++) { if (st[at(p)] === 'm') continue; st[at(p)] = 'd'; for (let k = p * p; k <= N; k += p)st[at(k)] = 'm'; d(`${p} is prime. Cross out its multiples from ${p * p}. Smaller ones were already removed.`); } for (let k = 2; k <= N; k++)if (st[at(k)] !== 'm') st[at(k)] = 'd'; d('We stop at √50, since any bigger composite has a smaller factor. Everything left is prime. O(n log log n).'); return { h: 5 * Math.min(46, (W - 12) / 10) + 16, f };
});
gen('growth', null, (_, W) => {
  const f = [], N = [1, 2, 4, 8, 16, 32, 64], I = [['O(1)', () => 1], ['O(log n)', n => Math.max(1, Math.log2(n))], ['O(n)', n => n], ['O(n log n)', n => n * Math.max(1, Math.log2(n))], ['O(n²)', n => n * n], ['O(2ⁿ)', n => 2 ** n]], x0 = 92, w = W - x0 - 12, fm = v => v < 1e6 ? Math.round(v).toLocaleString('en') : v < 1e9 ? (v / 1e6).toFixed(0) + ' million' : v < 1e12 ? (v / 1e9).toFixed(0) + ' billion' : (v / 1e18).toFixed(0) + ' quintillion';
  N.forEach(n => f.push(F(n === 1 ? 'With 1 item, every algorithm looks equally fast. Press play to grow the input. (Bars use a log scale, or the last one would leave the planet.)' : n === 64 ? 'At just 64 items, O(2ⁿ) needs 18 quintillion steps. Big-O is about how fast the work grows, not seconds.' : `${n} items. Doubling n adds one step to O(log n), doubles O(n), and squares O(2ⁿ).`, I.map(([l, g], i) => { const v = g(n), bw = Math.max(4, w * Math.log2(v + 1) / 64.2); return [text('l' + i, 8, 26 + i * 38, l, '', 'start'), rect('r' + i, x0 + bw / 2, 26 + i * 38, bw, 26, '', ['d', 'd', 'a', 'a', 'c', 'b'][i]), text('v' + i, bw > 190 ? x0 + 12 : x0 + bw + 8, 26 + i * 38, fm(v), bw > 190 ? 'inv' : '', 'start')]; }), { n }))); return { h: 244, f };
});

/* ---------- system design: generic scenes ---------- */
/* flow: n = "id:Label:icon:col,row; ..."   s = [[caption, "a>b:label,c>d e>f", "a=+text;b=!text"], ...]
   Packets separated by commas move together, by spaces one after another. + ok, ! bad, ~ warn, * info. */
gen('net', null, ({ n, s }, W) => {
  const N = {}; n.split(';').forEach(q => { const [id, l, ic, p] = q.trim().split(':'), [c, r] = p.split(',').map(Number); N[id] = { l, ic, c, r }; });
  const V = Object.values(N), C = Math.max(...V.map(v => v.c)) + 1, R = Math.max(...V.map(v => v.r)) + 1, flip = W < 560 && C > R, cols = flip ? R : C, rows = flip ? C : R, cw = W / cols, rh = rows > 4 ? 96 : 104, bw = Math.min(112, cw * .7, cw - 16), bh = 58;
  V.forEach(v => { const c = flip ? v.r : v.c, r = flip ? v.c : v.r; v.x = cw * (c + .5); v.y = 40 + r * rh; });
  const E = {}, hop = (a, b) => a < b ? a + '|' + b : b + '|' + a, cut = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.min(dx ? (bw / 2 + 4) / Math.abs(dx) : INF, dy ? (bh / 2 + 4) / Math.abs(dy) : INF); return [a.x + dx * k, a.y + dy * k]; };
  const steps = s.map(([cap, p = '', b = '']) => ({ cap, b, g: p.split(' ').filter(Boolean).map(x => x.split(/,(?=\w+>)/).map(y => { const [h, l] = y.split(':'), [a, z] = h.split('>'); if (!N[a] || !N[z]) throw Error('net node ' + y); E[hop(a, z)] = [a, z]; return { a, z, l: (l || '').replace(/_/g, ' ') }; })) }));
  const bd = {}; const f = steps.map(q => { q.b.split(';').filter(Boolean).forEach(x => { const i = x.indexOf('='), k = x.slice(0, i).trim(), v = x.slice(i + 1); if (!N[k]) throw Error('net badge ' + k); bd[k] = v; }); const on = new Set(q.g.flat().map(p => hop(p.a, p.z))); const M = { '+': 'd', '!': 'b', '~': 'c', '*': 'a' };
    return F(q.cap, [Object.entries(E).map(([k, [a, b]]) => line('e' + k, N[a].x, N[a].y, N[b].x, N[b].y, on.has(k) ? 'a' : 'm')), Object.entries(N).map(([k, v]) => { const t = bd[k] || '', c = M[t[0]] || ''; return { i: k, k: 'box', x: v.x, y: v.y, w: bw, h: bh, t: v.l, ic: v.ic, c, badge: c ? t.slice(1) : t }; })], null, q.g.map(g => g.map(p => { const [x1, y1] = cut(N[p.a], N[p.z]), [x2, y2] = cut(N[p.z], N[p.a]); return { x1, y1, x2, y2, l: p.l }; }))); });
  return { h: 40 + (rows - 1) * rh + 62, f };
});
/* seq: sequence diagram. lanes "A,B,C"; s = [[caption, "A>B:text", "B.note", ...], ...] */
gen('seq', null, ({ lanes, s }, W) => {
  const L = lanes.split(','), X = i => W * (i + .5) / L.length, f = [], acc = []; let y = 62; const ix = n => { const i = L.indexOf(n); if (i < 0) throw Error('lane ' + n); return i; }, all = s.flatMap(q => q.slice(1)).length, H = 74 + all * 38, heads = L.map((l, i) => [rect('h' + i, X(i), 20, Math.min(120, W / L.length - 8), 30, l, 'a'), line('v' + i, X(i), 36, X(i), H - 6, 'm')]); let k = 0;
  s.forEach(([cap, ...ev]) => { const nw = []; ev.forEach(e => { k++; const m = e.match(/^(.+?)([>.])(.*)$/), a = ix(m[1]); if (m[2] === '>') { const [b, ...t] = m[3].split(':'), j = ix(b.replace('!', '')), lost = b.endsWith('!'), mx = lost ? (X(a) + X(j)) / 2 : X(j), o = [line('m' + k, X(a), y, mx, y + 14, lost ? 'b' : 'a', { dir: 1, t: t.join(':') }), lost && text('x' + k, mx, y + 16, '✕', 'b')]; nw.push(o); } else { const c = { '+': 'd', '!': 'b', '~': 'c' }[m[3][0]] || ''; nw.push(rect('n' + k, X(a), y + 6, Math.min(150, W / L.length - 6), 26, c ? m[3].slice(1) : m[3], c || 'p')); } y += 38; }); acc.push(nw); f.push(F(cap, [heads, acc.slice()])); }); return { h: H, f };
});
/* rows: hand-written rows of cells. s = [[caption, {Row name: "a b* c!"}], ...]; suffix * active, ! bad, + done, ~ compare, - muted. _ is a space. */
gen('rows', null, ({ s, fix, w = 56 }, W) => {
  const names = []; s.forEach(q => Object.keys(q[1]).forEach(k => names.includes(k) || names.push(k))); const M = { '*': 'a', '!': 'b', '+': 'd', '~': 'c', '-': 'm' }, st = {}; const f = s.map(([cap, r]) => { Object.assign(st, r); const cnt = {}; return F(cap, names.map((nm, ri) => { const y = 46 + ri * 70, it = String(st[nm] ?? '').split(' ').filter(Boolean), sz = Math.min(w, (W - 20) / Math.max(it.length, 1)); return [text('t' + ri, 10, y - 28, nm, 'm', 'start'), it.map((v, i) => { const c = M[v.slice(-1)], t = (c && v.length > 1 ? v.slice(0, -1) : v).replace(/_/g, ' '), key = t + '#' + (cnt[t] = (cnt[t] || 0) + 1); return rect((fix ? 'r' + ri + '_' + i : 'k' + key), 10 + sz / 2 + i * sz, y, sz - 4, 36, t, c && v.length > 1 ? c : ''); }), !it.length && text('e' + ri, 10, y, 'empty', 'm', 'start')]; })); }); return { h: names.length * 70 + 6, f };
});
/* bars: s = [[caption, [[label, value, text, class], ...]], ...] on a log or linear scale */
gen('hbars', null, ({ s, log }, W) => {
  const all = s.flatMap(q => q[1].map(b => b[1])), mx = Math.max(...all), n = Math.max(...s.map(q => q[1].length)), x0 = Math.min(150, W * .36), w = W - x0 - 90, sc = v => log ? Math.log10(v + 1) / Math.log10(mx + 1) : v / mx;
  return { h: n * 40 + 14, f: s.map(([c, b]) => F(c, b.map(([l, v, t, k], i) => { const bw = Math.max(4, w * sc(v)); return [text('l' + i, 8, 26 + i * 40, l, '', 'start'), rect('r' + i, x0 + bw / 2, 26 + i * 40, bw, 26, '', k || 'a'), text('v' + i, x0 + bw + 8, 26 + i * 40, t ?? v, '', 'start')]; }))) };
});
gen('ring', null, ({ mode }, W) => {
  const f = [], cx = W / 2, cy = 170, R = Math.min(120, W / 2 - 50), P = (d, r = R) => [cx + r * Math.sin(d * Math.PI / 180), cy - r * Math.cos(d * Math.PI / 180)], K = { k1: 30, k2: 75, k3: 140, k4: 165, k5: 215, k6: 290, k7: 335 }; let S = { A: 60, B: 180, C: 300 }, own = k => Object.entries(S).sort((a, b) => a[1] - b[1]).find(e => e[1] >= K[k]) || Object.entries(S).sort((a, b) => a[1] - b[1])[0]; const col = { A: 'a', B: 'c', C: 'd', D: 'b' };
  const d = (cap, hi) => f.push(F(cap, [{ i: 'ring', k: 'ringline', x: cx, y: cy, r: R }, Object.keys(K).map(k => circ(k, ...P(K[k]), 13, k, col[own(k)[0][0]], null)), Object.entries(S).map(([s, a]) => rect('s' + s, ...P(a, R + (W > 420 ? 34 : 26)), 34, 30, s, col[s[0]]))], Object.fromEntries(['A', 'B', 'C', 'D'].filter(x => Object.keys(S).some(s => s[0] === x)).map(x => ['server ' + x, Object.keys(K).filter(k => own(k)[0][0] === x).length + ' keys']))));
  d('Servers and keys are hashed onto the same circle. Each key belongs to the first server clockwise. Colour shows the owner.');
  if (mode === 'virtual') { S = { A: 60, B: 100, C: 130 }; d('Bad luck: the servers landed close together, so A owns a huge arc and most of the keys.'); S = { A1: 60, B1: 100, C1: 130, B2: 190, C2: 260, A2: 320 }; d('Virtual nodes: give each server several spots on the ring. The arcs even out.'); d('Real systems use 100 or more spots per server. When a server dies, its load spreads over everyone, not onto one neighbour.'); return { h: 340, f }; }
  S = { ...S, D: 240 }; d('Add server D. Only the keys between B and D change owner. Everything else stays put.'); S = { A: 60, C: 300, D: 240 }; d('Server B dies. Only B\'s keys move, to the next server clockwise.'); d('With plain "hash mod N", changing N from 3 to 4 would move about 75% of all keys. Here it is about 1/N.'); return { h: 340, f };
});
gen('bucket', null, ({ mode = 'token' }, W) => {
  const f = [], rq = (arr) => arr.map((c, i) => circ('q' + i, 24 + i * Math.min(34, (W - 48) / 12), 186, 12, i + 1, c));
  if (mode === 'window') { const T = [1, 2, 3, 12, 14, 15, 21], lim = 3, X = t => 20 + (W - 40) * t / 24, ok = []; const d = (cap, t, c) => f.push(F(cap, [line('ax', 14, 120, W - 14, 120, 'm'), t != null && { i: 'w', k: 'span', x: X(Math.max(0, t - 10) / 2 + t / 2), y: 100, w: X(t) - X(Math.max(0, t - 10)) + 4, h: 70, c: 'a' }, T.filter(x => t == null ? 0 : x <= t).map(x => circ('t' + x, X(x), 120, 12, x, ok.includes(x) ? 'd' : 'b'))], { limit: '3 per 10 s' })); d('Sliding window: at most 3 requests in any 10-second span. Look back 10 seconds from each request.'); T.forEach(t => { const n = ok.filter(x => x > t - 10).length; if (n < lim) { ok.push(t); d(`t=${t}s: ${n} in the last 10 s. Allow it.`, t); } else d(`t=${t}s: already ${n} in the last 10 s. Reject with 429.`, t); }); d('Very accurate, but it must store a timestamp per request. The sliding counter variant approximates it with two numbers.', 21); return { h: 170, f }; }
  let tk = 4, q = []; const d = cap => f.push(F(cap, [rect('bk', W / 2, 78, 230, 92, '', 'm'), [...Array(4)].map((_, i) => i < tk ? circ('t' + i, W / 2 - 78 + i * 52, 78, 18, '●', 'c') : null), text('tl', W / 2, 18, 'Bucket: 4 tokens at most, +1 every second', 'm'), text('ql', 12, 156, 'Requests (green allowed, red rejected)', 'm', 'start'), rq(q)], { tokens: tk })); d('Each request must take a token. Tokens drip back at a steady rate.'); for (const e of 'rrrrrTrTTrrr') { if (e === 'T') { tk = Math.min(4, tk + 1); d('One second passes. One token is added.'); } else if (tk) { tk--; q.push('d'); d(`Request ${q.length}: takes a token and passes.`); } else { q.push('b'); d(`Request ${q.length}: the bucket is empty. Reject with HTTP 429.`); } } d('Short bursts pass (up to 4), while the long-run rate stays at 1 per second.'); return { h: 215, f };
});
gen('geo', null, (_, W) => {
  const f = [], S = Math.min(300, W - 30), x0 = (W - S) / 2, y0 = 14, pts = [[.12, .2], [.18, .3], [.6, .62], [.66, .7], [.7, .58], [.74, .74], [.8, .66], [.62, .78], [.9, .15], [.3, .85]], cell = []; const d = (cap, hi, me) => f.push(F(cap, [cell.map(([x, y, s], i) => ({ bk: 1, ...rect('c' + x + '_' + y + '_' + s, x0 + (x + s / 2) * S, y0 + (y + s / 2) * S, s * S - 2, s * S - 2, '', hi && hi(x, y, s) ? 'a' : 'm') })), pts.map((p, i) => circ('p' + i, x0 + p[0] * S, y0 + p[1] * S, 6, '', hi && hi.p && hi.p(p) ? 'd' : 'c')), me && circ('me', x0 + .68 * S, y0 + .66 * S, 9, '', 'b')], { cells: cell.length }));
  cell.push([0, 0, 1]); d('Drivers on a map. Checking the distance to every driver is too slow with millions of them.'); const split = (i) => { const [x, y, s] = cell.splice(i, 1)[0], h = s / 2; cell.push([x, y, h], [x + h, y, h], [x, y + h, h], [x + h, y + h, h]); }, cnt = ([x, y, s]) => pts.filter(p => p[0] >= x && p[0] < x + s && p[1] >= y && p[1] < y + s).length; let g = 0; while (g++ < 4) { const i = cell.findIndex(c => cnt(c) > 2); if (i < 0) break; const c = cell[i]; split(i); d(`A square with ${cnt(c)} drivers is too crowded (limit 2). Split it into four.`); } const inn = (x, y, s) => .68 >= x && .68 < x + s && .66 >= y && .66 < y + s; d('Busy areas get small squares, empty areas stay large. That is a quadtree.'); const home = cell.find(c => inn(...c)), hc = home[2] / 2, hi = (x, y, s) => Math.abs(x + s / 2 - home[0] - hc) < s / 2 + hc + .001 && Math.abs(y + s / 2 - home[1] - hc) < s / 2 + hc + .001; hi.p = p => cell.some(c => hi(...c) && p[0] >= c[0] && p[0] < c[0] + c[2] && p[1] >= c[1] && p[1] < c[1] + c[2]); d('A rider (red) asks for nearby drivers. Look only in their square and the ones touching it.', hi, 1); d('Geohash uses the same idea with a fixed grid: nearby places share the first letters of their code, so a plain index can find them.', hi, 1); return { h: S + 28, f };
});

/* ---------- renderer and player ---------- */
const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const ICON = { cup: 'M2 4h9v6a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3zM11 5h1a2 2 0 0 1 0 5h-1', user: 'M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 15c0-4 12-4 12 0', server: 'M2 2h12v5H2zM2 9h12v5H2zM5 4.5h.1M5 11.5h.1', db: 'M2 4c0-3 12-3 12 0v8c0 3-12 3-12 0zM2 4c0 3 12 3 12 0M2 8c0 3 12 3 12 0', cache: 'M9 1 3 9h5l-1 6 6-8H8z', queue: 'M1 4h14v8H1zM5 4v8M9 4v8', lb: 'M8 2v5M8 7 3 13M8 7l5 6M8 7v6', globe: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1ZM1 8h14M8 1c-5 4-5 10 0 14M8 1c5 4 5 10 0 14', lock: 'M3 7h10v8H3zM5 7V5a3 3 0 0 1 6 0v2', file: 'M4 1h6l3 3v11H4zM10 1v3h3', gear: 'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 1v3M8 12v3M1 8h3M12 8h3M3 3l2 2M11 11l2 2M13 3l-2 2M5 11l-2 2', search: 'M7 2a5 5 0 1 0 0 10A5 5 0 0 0 7 2ZM11 11l4 4', bell: 'M3 12h10l-1-2V7a4 4 0 0 0-8 0v3zM7 14h2', chart: 'M2 14h12M4 12V8M8 12V3M12 12V6', car: 'M2 10l2-5h8l2 5v3H2zM5 13v1M11 13v1' };
const short = (t, w, fs) => { t = String(t ?? ''); const m = Math.max(1, Math.floor(w / (fs * .56))); return t.length > m && m > 2 ? t.slice(0, m - 1) + '…' : t; };
class Stage {
  constructor(svg) { this.svg = svg; this.g = ['lines', 'mid', 'top', 'pk'].map(c => svg.appendChild(el('g', { class: 'L-' + c }))); this.m = new Map; }
  make(s) {
    const g = el('g', { class: 'sh ' + s.k }), o = { g, k: s.k }; const add = (t, a) => g.appendChild(el(t, a || {}));
    if (s.k === 'line') { o.p = add('path', { class: 'ln' }); o.hd = add('path', { class: 'hd' }); o.t = add('text', { class: 'lt' }); this.g[0].append(g); }
    else if (s.k === 'rect' || s.k === 'span') { o.r = add('rect', { rx: s.k === 'span' ? 10 : 5 }); o.t = add('text'); o.u = add('text', { class: 'sub' }); this.g[s.k === 'span' || s.bk ? 0 : 1].append(g); }
    else if (s.k === 'circ') { o.r = add('circle'); o.t = add('text'); o.u = add('text', { class: 'sub' }); this.g[1].append(g); }
    else if (s.k === 'ringline') { o.r = add('circle', { class: 'rl' }); this.g[0].append(g); }
    else if (s.k === 'ptr') { o.r = add('rect', { rx: 4 }); o.hd = add('path', { d: 'M-5 9h10l-5 6z' }); o.t = add('text'); this.g[2].append(g); }
    else if (s.k === 'box') { o.r = add('rect', { rx: 8 }); o.ic = add('path', { class: 'ic', d: ICON[s.ic] || ICON.server }); o.t = add('text', { class: 'bl' }); o.b = add('g', { class: 'bg' }); o.br = o.b.appendChild(el('rect', { rx: 9 })); o.bt = o.b.appendChild(el('text')); this.g[1].append(g); }
    else { o.t = add('text'); this.g[1].append(g); } return o;
  }
  draw(fr) {
    const seen = new Set; for (const s of fr.s) {
      const key = s.k + s.i; seen.add(key); let o = this.m.get(key); if (!o) { o = this.make(s); this.m.set(key, o); o.fresh = 1; } const { g } = o; g.setAttribute('class', `sh ${s.k} ${s.c ? 'c-' + s.c : ''}`);
      if (s.k === 'line') { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, r = s.r || 0, ex = s.x2 - ux * r, ey = s.y2 - uy * r, sx = s.x1 + ux * r, sy = s.y1 + uy * r; o.p.setAttribute('d', `M${sx} ${sy}L${ex} ${ey}`); o.hd.setAttribute('d', s.dir ? `M${ex} ${ey}L${ex - ux * 9 - uy * 5} ${ey - uy * 9 + ux * 5}L${ex - ux * 9 + uy * 5} ${ey - uy * 9 - ux * 5}Z` : ''); o.t.textContent = s.t ?? ''; const mx = (sx + ex) / 2 + (Math.abs(uy) > .3 ? 10 : 0), my = (sy + ey) / 2 - (Math.abs(uy) > .85 ? 0 : 8); o.t.setAttribute('x', mx); o.t.setAttribute('y', my); continue; }
      g.style.transform = `translate(${s.x}px,${s.y}px)`; const fs = s.k === 'rect' ? Math.min(15, Math.max(10, Math.min(s.h * .5, s.w / (Math.max(String(s.t ?? '').length, 1) * .58)))) : 0;
      if (s.k === 'rect' || s.k === 'span') { o.r.setAttribute('x', -s.w / 2); o.r.setAttribute('y', -s.h / 2); o.r.setAttribute('width', s.w); o.r.setAttribute('height', s.h); if (s.k === 'rect') { o.t.style.fontSize = fs + 'px'; o.t.textContent = short(s.t, s.w, fs); o.u.textContent = s.sub ?? ''; o.u.setAttribute('y', s.h / 2 + 13); } }
      else if (s.k === 'circ') { const t = String(s.t ?? ''); o.r.setAttribute('r', s.r); o.t.textContent = t; o.t.style.fontSize = Math.min(15, Math.max(9.5, 1.75 * s.r / Math.max(t.length * .58, 1))) + 'px'; o.u.textContent = s.sub ?? ''; o.u.setAttribute('y', s.r + 12); }
      else if (s.k === 'ringline') o.r.setAttribute('r', s.r);
      else if (s.k === 'ptr') { const w = s.t.length * 7.4 + 10; o.r.setAttribute('x', -w / 2); o.r.setAttribute('y', -9); o.r.setAttribute('width', w); o.r.setAttribute('height', 17); o.t.textContent = s.t; o.hd.style.opacity = s.tip ? 1 : 0; }
      else if (s.k === 'box') { o.r.setAttribute('x', -s.w / 2); o.r.setAttribute('y', -s.h / 2); o.r.setAttribute('width', s.w); o.r.setAttribute('height', s.h); o.ic.setAttribute('transform', 'translate(-8,-24)'); const ws = String(s.t).split(' '), m = s.w / 7.5; let a = ws.shift(), b = ''; for (const w of ws) !b && (a + ' ' + w).length <= m ? a += ' ' + w : b += (b ? ' ' : '') + w; o.t.replaceChildren(); (b ? [a, b] : [a]).forEach((x, i) => { const t = el('tspan', { x: 0, y: b ? 4 + i * 14 : 11 }); t.textContent = x; o.t.append(t); }); o.b.style.display = s.badge ? '' : 'none'; if (s.badge) { const w = Math.min(s.badge.length * 6.6 + 14, this.W - 4); let bx = 0; if (s.x - w / 2 < 2) bx = w / 2 + 2 - s.x; if (s.x + w / 2 > this.W - 2) bx = this.W - 2 - w / 2 - s.x; o.br.setAttribute('x', bx - w / 2); o.br.setAttribute('y', s.h / 2 - 4); o.br.setAttribute('width', w); o.br.setAttribute('height', 19); o.bt.setAttribute('x', bx); o.bt.setAttribute('y', s.h / 2 + 6); o.bt.textContent = s.badge; } }
      else { o.t.textContent = s.t; o.t.setAttribute('text-anchor', s.al || 'middle'); }
    }
    for (const [k, o] of this.m) if (!seen.has(k)) { o.g.remove(); this.m.delete(k); }
  }
  packets(pk, speed, still) {
    this.g[3].replaceChildren(); (this.an || []).forEach(a => a.cancel()); this.an = []; if (!pk || still) return 0; let t = 0; const D = 750 / speed;
    pk.forEach(g => { g.forEach(p => { const n = el('g', { class: 'pkt' }); n.append(el('circle', { r: 6 })); if (p.l) { const x = el('text', { y: -11 }); x.textContent = p.l; n.append(x); } n.style.opacity = 0; this.g[3].append(n); const a = n.animate([{ transform: `translate(${p.x1}px,${p.y1}px)`, opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .9 }, { transform: `translate(${p.x2}px,${p.y2}px)`, opacity: 0 }], { duration: D, delay: t, easing: 'ease-in-out', fill: 'both' }); this.an.push(a); }); t += D * .92; }); return t + D * .08;
  }
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* spec: {k:'kind', ...params} or {tabs:[['Label', {k,...}], ...]} */
function mountSim(root, spec, opt = {}) {
  const tabs = spec.tabs || [['', spec]]; let ti = 0, p = { ...tabs[0][1] }, i = 0, tm = 0, playing = false, res, W = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.className = 'sim'; root.innerHTML = `${spec.tabs ? `<div class="simtabs" role="group" aria-label="Simulation variants">${tabs.map((t, j) => `<button data-t="${j}">${esc(t[0])}</button>`).join('')}</div>` : ''}<div class="stage"><svg role="img" aria-label="Animated simulation"></svg></div><div class="simvars"></div><p class="simcap" aria-live="polite"></p><div class="simctl"><button data-c="first" aria-label="Back to start"><svg viewBox="0 0 16 16"><path d="M3 2v12M14 2 6 8l8 6z"/></svg></button><button data-c="prev" aria-label="Previous step"><svg viewBox="0 0 16 16"><path d="M12 2 4 8l8 6z"/></svg></button><button data-c="play" class="play"></button><button data-c="next" aria-label="Next step"><svg viewBox="0 0 16 16"><path d="m4 2 8 6-8 6z"/></svg></button><input type="range" min="0" value="0" aria-label="Step"><span class="stepn"></span><select aria-label="Speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="1.75">1.75×</option><option value="3">3×</option></select></div><form class="simin"></form>`;
  const q = s => root.querySelector(s), svg = q('.stage svg'), st = new Stage(svg), rg = q('input[type=range]'), sp = q('.simctl select'), form = q('.simin');
  const btn = () => { const b = q('.play'), end = i >= res.f.length - 1; b.textContent = playing ? 'Pause' : end ? 'Replay' : 'Play'; };
  const show = () => { const fr = res.f[i]; st.W = W; st.draw(fr); q('.simcap').textContent = fr.cap; q('.simvars').innerHTML = fr.vars ? Object.entries(fr.vars).map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join('') : ''; rg.value = i; q('.stepn').textContent = `${i + 1} / ${res.f.length}`; opt.onStep?.(fr.cap); btn(); const pk = st.packets(fr.pk, +sp.value, still); clearTimeout(tm); if (playing) { if (i >= res.f.length - 1) { playing = false; btn(); opt.onEnd?.(); return; } tm = setTimeout(() => { if (!root.isConnected) return; i++; show(); }, Math.max(650, pk + 500, (900 + fr.cap.length * 17)) / +sp.value + (pk ? 200 : 0)); } };
  const build = keep => { W = Math.max(280, Math.round(q('.stage').clientWidth)); const prm = { ...p }; res = G[p.k](prm, W); svg.setAttribute('viewBox', `0 0 ${W} ${res.h}`); svg.style.height = res.h + 'px'; st.g.forEach(g => g.replaceChildren()); st.m.clear(); rg.max = res.f.length - 1; i = keep ? Math.min(i, res.f.length - 1) : 0; show(); };
  const inputs = () => { const a = (!p.mode || p.k === 'cache' || p.k === 'strdp' || p.k === 'kmp' || p.k === 'lis' || p.k === 'intervals' || (p.k === 'heap')) && G[p.k].inputs; const on = a && !p.noin; form.hidden = !on; if (!on) return; const df = /\(\{([\s\S]*?)\}\s*,\s*W\)/.exec(G[p.k].toString())?.[1] || ''; form.innerHTML = a.map(x => { const [k, ty, l] = x.split(':'); let v = p[k]; if (v === undefined) { const m = new RegExp('(?:^|[ ,])' + k + " = (\\[[^\\]]*\\]|'[^']*'|[-\\d.]+)").exec(df); v = !m ? '' : m[1][0] === '[' ? m[1].slice(1, -1) : m[1].replace(/'/g, ''); } return `<label>${esc(l)}<input id="in-${k}" name="${k}" data-ty="${ty}" value="${esc(Array.isArray(v) ? v.join(', ') : v)}" autocomplete="off"></label>`; }).join('') + '<button>Run with mine</button>'; };
  const tab = j => { ti = j; p = { ...tabs[j][1] }; root.querySelectorAll('[data-t]').forEach((b, k) => b.setAttribute('aria-pressed', k === j)); playing = false; clearTimeout(tm); inputs(); build(); };
  root.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) return tab(+b.dataset.t); const c = b.dataset.c; if (!c) return; if (c === 'play') { if (!playing && i >= res.f.length - 1) i = 0; playing = !playing; show(); return; } playing = false; i = c === 'first' ? 0 : Math.max(0, Math.min(res.f.length - 1, i + (c === 'next' ? 1 : -1))); show(); };
  rg.oninput = () => { playing = false; i = +rg.value; show(); }; sp.onchange = () => playing && show();
  form.onsubmit = e => { e.preventDefault(); const old = { ...p }; form.querySelectorAll('input').forEach(x => { const t = x.dataset.ty, v = x.value.trim(); if (t === 'nums') { const a = v.split(/[\s,]+/).map(Number).filter(n => Number.isFinite(n) && Math.abs(n) < 1e5); if (a.length) p[x.name] = a; } else if (t === 'num') { if (v !== '' && Number.isFinite(+v)) p[x.name] = +v; } else if (v) p[x.name] = v; }); try { build(); playing = true; show(); } catch { p = old; build(); q('.simcap').textContent = 'That input did not work for this simulation. Try simpler values.'; } };
  const ro = new ResizeObserver(() => { const w = Math.max(280, Math.round(q('.stage').clientWidth)); if (root.isConnected && Math.abs(w - W) > 3) build(true); }); ro.observe(q('.stage')); tab(0); return { stop() { clearTimeout(tm); ro.disconnect(); }, caption: () => res.f[i].cap, play() { if (!playing) { if (i >= res.f.length - 1) i = 0; playing = true; show(); } }, pause() { playing = false; clearTimeout(tm); btn(); }, speed(v) { if (![...sp.options].some(o => o.value === String(v))) sp.add(new Option(v, v)); sp.value = String(v); }, step(d) { const n = i + d; if (n < 0 || n >= res.f.length) return false; playing = false; i = n; show(); return true; } };
}
if (typeof module !== 'undefined') module.exports = { G };
