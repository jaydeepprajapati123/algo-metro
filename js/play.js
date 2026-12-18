'use strict';
/* ---------- text helpers ---------- */
/* the languages of the code samples. JavaScript comes first and is the default, JavaScript and Python can also run here */
const LANGS = { js: 'JavaScript', py: 'Python', java: 'Java', cpp: 'C++' };
const WORDS = {
  js: 'async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined while',
  java: 'boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public record return short static super switch synchronized this throw throws true try var void while',
  cpp: 'auto bool break case catch char class const constexpr continue default delete do double else enum explicit false float for if include int long namespace new nullptr operator override private protected public return short signed size_t sizeof static struct switch template this throw true try typename unsigned using virtual void while'
};
const CLIKE = Object.fromEntries(Object.entries(WORDS).map(([k, w]) => [k, new RegExp('(&quot;(?:\\\\.|.)*?&quot;|&#39;(?:\\\\.|.)*?&#39;|`[^`]*`)|(\\/\\/.*$|\\/\\*[\\s\\S]*?\\*\\/)|\\b(' + w.replace(/ /g, '|') + ')\\b', 'gm')]));
const hl = (c, lang = 'py') => CLIKE[lang] ? esc(c).replace(CLIKE[lang], (m, s, k, w) => s ? `<span class="s">${s}</span>` : k ? `<span class="c">${k}</span>` : `<span class="k">${w}</span>`) : esc(c).replace(/(&quot;.*?&quot;|&#39;.*?&#39;)|((?:#|--).*)$|\b(def|return|for|while|if|elif|else|in|not|and|or|import|from|class|None|True|False|break|continue|with|raise|lambda|nonlocal|UPDATE|SET|WHERE|AND|OR|SELECT|INSERT|INTO|VALUES)\b/gm, (m, s, k, w) => /^&#39;$|^&#$/.test(m) ? m : s ? `<span class="s">${s}</span>` : k ? `<span class="c">${k}</span>` : `<span class="k">${w}</span>`);
function md(src) {
  const inl = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>'); let out = '', list = '', para = [];
  const flush = () => { if (para.length) out += `<p>${para.map(inl).join('<br>')}</p>`; para = []; if (list) out += `</${list}>`; list = ''; };
  String(src).split(/(```[\s\S]*?(?:```|$))/).forEach(b => {
    if (b.startsWith('```')) { flush(); const f = /^```\s*([\w+]*)/.exec(b)[1].toLowerCase(); out += `<pre class="code">${hl(b.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, ''), { javascript: 'js', typescript: 'js', 'c++': 'cpp' }[f] || f)}</pre>`; return; }
    b.split('\n').forEach(l => { let m; if (m = l.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/)) { const k = m[1] ? 'ol' : 'ul'; if (para.length || (list && list !== k)) flush(); if (!list) { list = k; out += k === 'ol' && m[1] !== '1' ? `<ol start="${m[1]}">` : `<${k}>`; } out += `<li>${inl(m[2])}</li>`; } else if (m = l.match(/^#{1,5}\s+(.*)/)) { flush(); out += `<h3>${inl(m[1])}</h3>`; } else if (!l.trim()) { if (para.length) flush(); } else { if (list) flush(); para.push(l); } });
  }); flush(); return out;
}
/* ---------- lazy files ---------- */
const jsFile = (() => { const m = {}; return src => m[src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete m[src]; s.remove(); no(new Error('load')); }; document.head.append(s); }); })();
const needProbs = () => Promise.all([window.PROB || jsFile('js/problems.js'), window.CODES || jsFile('js/codes.js')]).then(() => window.PROB);
/* one problem in a language that can run here: its solution, tests, helpers, examples and starting code */
const inLang = (s, lang) => { const p = window.PROB[s], o = lang === 'py' ? null : window.CODES.prob[s]; return o?.js ? { ...p, x: '', ...o, c: o.js, lang: 'js' } : { ...p, lang: 'py' }; };
/* the texts use Python names such as `True` and `get_min`. This shows them as the other languages write them */
const say = (t, lang) => lang === 'py' ? t : t.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, lang === 'cpp' ? 'nullptr' : 'null').replace(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g, w => w.replace(/_(\w)/g, (_, c) => c.toUpperCase()));

/* ---------- the code runners: each in a worker, so an endless loop never freezes the page ---------- */
const runner = (file, lib) => {
  let wk = null, n = 0, dead = false; const wait = new Map, drop = () => { wk?.terminate(); wk = null; }, halt = () => { drop(); const a = [...wait.values()]; wait.clear(); a.forEach(w => w.ok({ error: { type: 'Stopped', msg: 'Stopped. Run it again.' }, tests: [], out: '' })); };
  const here = async (fn, args) => { await jsFile(file); await new Promise(r => setTimeout(r, 30)); return lib()[fn](...args); };
  const start = () => { try { wk = new Worker(file); } catch { dead = true; return; } wk.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); w?.ok(e.data.r); }; wk.onerror = e => { e.preventDefault?.(); dead = true; drop(); const a = [...wait.values()]; wait.clear(); a.forEach(w => here(w.fn, w.args).then(w.ok, w.no)); }; };
  return { stop: halt, get dead() { return dead; }, run(fn, args, ms = 12000) {
    if (!dead && !wk) start(); if (dead) return here(fn, args); const id = ++n;
    return new Promise((ok, no) => { const tm = setTimeout(() => { if (!wait.has(id)) return; drop(); const a = [...wait.entries()]; wait.clear(); a.forEach(([k, w]) => k === id ? w.ok({ error: { type: 'Stopped', msg: 'The code ran for too long. Look for a loop that never ends.' }, tests: [], out: '' }) : w.ok({ error: { type: 'Stopped', msg: 'Stopped. Run it again.' }, tests: [], out: '' })); }, ms); const end = f => v => { clearTimeout(tm); f(v); }; wait.set(id, { ok: end(ok), no: end(no), fn, args }); wk.postMessage({ id, fn, args }); });
  } };
};
const Runner = { py: runner('js/py.js', () => PY), js: runner('js/run.js', () => JSR) };
/* a second pair for the large inputs, so that a slow check never blocks the tests */
const Fast = { py: runner('js/py.js', () => PY), js: runner('js/run.js', () => JSR) };
/* runs the solution of the app and then the learner's code on one large input. null = nothing to say */
async function speedCheck(s, lang, code, p) {
  const c = speedCall(s, lang), R = Fast[lang]; if (!c || Runner[lang].dead) return null; R.stop();
  const none = lang === 'py' ? 'None' : 'null', go = (src, ms) => R.run('check', [src, [[c.ex, none]], p.x || ''], ms).then(r => ({ e: r.error || r.tests[0]?.error, got: r.tests[0]?.got }));
  const want = await go(p.c, 12000); if (want.e) return null; const t = performance.now(), r = await go(code, lang === 'py' ? 12000 : 4000), ms = performance.now() - t;
  return { size: c.size, ms, slow: r.e?.type === 'Stopped', error: r.e, got: r.got, want: want.got, same: r.got === want.got };
}

/* JavaScript does not say where a typing mistake is. A worker that only loads the code does */
const errorLine = code => new Promise(ok => {
  let w, u; const end = n => { clearTimeout(tm); w?.terminate(); u && URL.revokeObjectURL(u); ok(n); }, tm = setTimeout(() => end(0), 1500);
  try { u = URL.createObjectURL(new Blob([`"use strict";(() => {${code}\n});`], { type: 'text/javascript' })); w = new Worker(u); w.onerror = e => { e.preventDefault?.(); end(e.lineno || 0); }; } catch { end(0); }
});
async function runTests(lang, code, tests, extra) {
  const r = await Runner[lang].run('check', [code, tests, extra || '']);
  if (lang === 'js' && r.error?.type === 'SyntaxError' && !r.error.line) { const n = await errorLine(code); if (n && n <= code.split('\n').length) r.error.line = n; } return r;
}

/* ---------- small drawings ---------- */
/* a tree from its level order list, the same order the problems use */
function treeSvg(a, on = []) {
  if (!a || !a.length || a[0] == null) return ''; const root = { v: a[0] }, q = [root]; let k = 1;
  while (q.length && k < a.length) { const n = q.shift(); ['l', 'r'].forEach(s => { if (k < a.length) { const v = a[k++]; if (v != null) q.push(n[s] = { v }); } }); }
  let x = 0, deep = 0; const ns = [], walk = (n, d) => { if (!n) return; walk(n.l, d + 1); n.x = x++; n.y = d; deep = Math.max(deep, d); ns.push(n); walk(n.r, d + 1); }; walk(root, 0);
  const one = v => ns.filter(n => String(n.v) === v).length === 1, G = 42, W = x * G + 8, H = (deep + 1) * 50 + 2, X = n => n.x * G + 25, Y = n => n.y * 50 + 22;
  return `<svg class="tree" viewBox="0 0 ${W} ${H}" style="width:${W}px" role="img" aria-label="Tree drawing">${ns.map(n => [n.l, n.r].filter(Boolean).map(c => `<path d="M${X(n)} ${Y(n)}L${X(c)} ${Y(c)}"/>`).join('')).join('')}${ns.map(n => `<g${on.includes(String(n.v)) && one(String(n.v)) ? ' class="on"' : ''}><circle cx="${X(n)}" cy="${Y(n)}" r="18"/><text x="${X(n)}" y="${Y(n)}">${esc(n.v)}</text></g>`).join('')}</svg>`;
}
/* one readable example: what goes in, what comes out */
const example = d => d.k ? `<dl class="io"><dt>Calls</dt><dd><code>${esc(d.i)}</code></dd></dl>` : `<dl class="io"><dt>Input</dt><dd><code>${esc(d.i)}</code>${d.t ? treeSvg(d.t) : ''}</dd><dt>${esc(d.l || 'Result')}</dt><dd><code>${esc(d.o)}</code>${d.u ? treeSvg(d.u) : ''}</dd></dl>`;

/* ---------- turning a recorded run into small, explained steps ---------- */
function storyOf(code, tr, lang = 'py') {
  const L = code.split('\n'), F = tr.frames, out = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b), low = {}; F.forEach(f => low[f.fn] = Math.min(low[f.fn] ?? 99, f.d));
  const short = s => { const x = short0(s); return x.length > 70 ? '' : x; }, short0 = s => s.t === 'v' ? s.s : s.t === 'n' ? s.a.join(' → ') || 'empty' : s.t === 'l' && s.a.length <= 8 && !s.more ? ({ set: '{', tuple: '(' }[s.k] || '[') + s.a.join(', ') + ({ set: '}', tuple: ')' }[s.k] || ']') : '';
  const js = lang === 'js', word = /[A-Za-z_$][\w$]*/g, goals = n => { const l = (L[n - 1] || '').trim(); if (!js) return (/^for\s+(.+?)\s+in\s/.exec(l)?.[1] || '').match(word) || []; const m = /^(?:\w+:\s*)?for\s*\((?:const|let|var)?\s*(?:(.+?)\s+(?:of|in)\s|([^;]*);)/.exec(l); return (m?.[1] ? m[1].match(word) : m?.[2]?.match(/[A-Za-z_$][\w$]*(?=\s*=(?!=))/g)) || []; }, flat = vs => vs.flatMap(([n, s]) => (n === 'self' || n === 'this') && s.t === 'o' ? s.a.map(([k, v]) => [n + '.' + k, v]) : [[n, s]]);
  /* the condition of an if or while, and what follows it on the same line */
  const asks = (txt, line, any) => { if (!js) { const m = /^(?:if|elif|while)\s+(.*?):(.*)$/.exec(txt); return m && [m[1], m[2].trim()]; } const m = (any ? /^(?:\}\s*)?(?:\w+:\s*)?(?:else\s+)?(?:if|while|for)\s*\(/ : /^(?:\}\s*)?(?:else\s+)?(?:if|while)\s*\(/).exec(txt); if (!m) return null; let t = txt, k = line; for (; ;) { let d = 1, j = m[0].length; for (; j < t.length && d; j++) d += t[j] === '(' ? 1 : t[j] === ')' ? -1 : 0; if (!d) return [t.slice(m[0].length, j - 1), t.slice(j).trim().replace(/^\{$|;$/, ''), k]; if (k >= L.length) return null; t += ' ' + L[k++].trim(); } };
  F.forEach((f, i) => {
    const nx = F[i + 1], full = (L[f.line - 1] || '').trim(), txt = f.in ? asks(full, f.line, 1)?.[1] || full.replace(/^\}?\s*else\s+/, '') : full, near = nx && nx.d === f.d && nx.fn === f.fn; if (f.k === 'line' && near && nx.k === 'ret' && nx.line === f.line) return;
    const old = new Map(flat(f.vars)), tg = near && nx.k === 'for' ? goals(nx.line) : [], vars = f.k === 'line' && near ? flat(nx.vars).filter(([n]) => !tg.includes(n) || old.has(n)).map(([n, s]) => tg.includes(n) ? [n, old.get(n)] : [n, s]) : flat(f.vars), ch = []; let cap = '', m;
    if (f.k === 'line' && near) vars.forEach(([n, s]) => { if (!old.has(n) || !same(old.get(n), s)) ch.push([n, s]); });
    if (f.k === 'ret') { const p = out.at(-1); if (p && p.fn === f.fn) { const o = new Map(p.vars); vars.forEach(([n, s]) => { if (!o.has(n) || !same(o.get(n), s)) ch.push([n, s]); }); } cap = f.ret == null || f.ret === 'None' ? (/^return None\b/.test(txt) ? `${f.fn} gives back None.` : (js ? /\breturn\b/ : /^return\b/).test(txt) ? `${f.fn} stops here.` : `${f.fn} is finished.`) : `${f.fn} gives back ${f.ret}.`; }
    else if (f.k === 'for') { const t = goals(f.line), v = new Map(vars), a = t.filter(n => v.has(n)).map(n => [n, v.get(n)]); a.forEach(x => ch.push(x)); cap = 'Next round of the loop' + (a.length ? ': ' + a.map(([n, s]) => `${n} is ${short(s) || 'set'}`).join(', ') : '') + '.'; }
    else if (!f.in && (m = asks(txt, f.line))) { let b = m[2] || f.line; while (b < L.length && (!L[b].trim() || js && /^\/\//.test(L[b].trim()))) b++; const yes = !near ? null : !m[1] ? nx.line === b + 1 || ((js ? /^(for|function|class|try|switch|do|\w+:)(?!\w)/ : /^(for|def|nonlocal|global|try|with|class|#|pass)\b|^#/).test((L[b] || '').trim()) ? null : false) : js ? !!nx.in && nx.line === f.line : null; cap = `Is “${m[0]}” true?` + (yes == null ? '' : yes ? m[1] ? ' Yes.' : ' Yes, go inside.' : ' No, skip it.'); }
    if (!cap && nx && nx.d > f.d) { const a = flat(nx.vars).filter(([n]) => !/^(self|this)\./.test(n)).slice(0, 4).map(([n, s]) => `${n} = ${short(s) || '…'}`); cap = `Call ${nx.fn}${a.length ? ' with ' + a.join(', ') : ''}.`; }
    if (!cap && ch.length) cap = ch.slice(0, 3).map(([n, s]) => old.has(n) && s.t !== 'v' ? `${n} changes${short(s) ? ' to ' + short(s) : ''}` : `${n} becomes ${short(s) || 'ready'}`).join(', ') + '.';
    if (!cap) cap = /^(break|continue)\b/.test(txt) ? (txt[0] === 'b' ? 'Leave the loop.' : 'Go to the next round.') : `Run: ${txt}`;
    out.push({ line: f.line, fn: f.fn, deep: f.d - low[f.fn], vars, ch: new Set(ch.map(x => x[0])), cap: cap[0] === cap[0].toLowerCase() && /^[a-z]/.test(cap) && f.k !== 'ret' && !ch.length ? cap[0].toUpperCase() + cap.slice(1) : cap });
  }); return out;
}
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function varsHtml(st, code) {
  const num = new Map(st.vars.filter(([, s]) => s.t === 'v' && /^-?\d+$/.test(s.s)).map(([n, s]) => [n, +s.s])), small = [], big = [];
  /* which number variables are used as a position in this list: found in the code itself */
  const at = (n, len) => { const r = {}; for (const m of code.matchAll(new RegExp('(?<![\\w.])' + rx(n) + '\\[([A-Za-z_]\\w*)', 'g'))) { const v = num.get(m[1]); if (v != null && v >= 0 && v < len) (r[v] ??= new Set).add(m[1]); } const e = new RegExp('for ([A-Za-z_]\\w*),.* in enumerate\\(' + rx(n) + '\\)').exec(code)?.[1] || new RegExp('\\[([A-Za-z_]\\w*),.*\\] of ' + rx(n) + '\\.entries\\(').exec(code)?.[1], v = num.get(e); if (v != null && v >= 0 && v < len) (r[v] ??= new Set).add(e); return r; };
  const cells = (a, idx, more, k) => a.length ? `<span class="cells">${a.map((x, i) => `<span class="cell${idx[i] ? ' at' : ''}"><b>${esc(x)}</b>${k === 'set' ? '' : `<small>${idx[i] ? [...idx[i]].map(esc).join(' ') : i}</small>`}</span>`).join('')}${more ? `<span class="mut">and ${more} more</span>` : ''}</span>` : '<span class="mut">empty</span>';
  st.vars.forEach(([n, s]) => {
    const c = st.ch.has(n) ? ' ch' : '', row = h => big.push(`<div class="vr${c}"><dt>${esc(n)}</dt><dd>${h}</dd></div>`);
    if (s.t === 'v') { const q = /^"(.*)"$/.exec(s.s), idx = q && q[1].length > 1 && q[1].length <= 24 && !q[1].includes('\\') ? at(n, q[1].length) : null; if (idx && Object.keys(idx).length) return row(cells([...q[1]], idx, 0)); small.push(`<span class="vs${c}">${esc(n)} <b>${esc(s.s)}</b></span>`); }
    else if (s.t === 'n') row(s.a.length ? `<span class="chain">${s.a.map(x => `<b>${esc(x)}</b>`).join('<i>→</i>')}</span>` : '<span class="mut">empty list</span>');
    else if (s.t === 'g') { const m = new RegExp(rx(n) + '\\[([A-Za-z_]\\w*)\\]\\[([A-Za-z_]\\w*)\\]').exec(code), r = m && num.get(m[1]), k = m && num.get(m[2]); row(`<span class="gridv"><table><tbody>${s.a.map((w, i) => `<tr>${(Array.isArray(w) ? w : [w]).map((x, j) => `<td${i === r && j === k ? ' class="at"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></span>`); }
    else if (s.t === 'l') row(cells(s.a, s.k === 'set' ? {} : at(n, s.a.length), s.more, s.k));
    else if (s.t === 'd') row(s.a.length ? `<span class="cells">${s.a.map(([k, v]) => `<span class="kv"><b>${esc(k)}</b><i>→</i>${esc(v)}</span>`).join('')}${s.more ? `<span class="mut">and ${s.more} more</span>` : ''}</span>` : '<span class="mut">empty</span>');
    else if (s.t === 'o') row(`<span class="cells">${s.a.map(([k, v]) => `<span class="kv"><b>${esc(k)}</b><i>is</i>${esc(v.t === 'v' ? v.s : v.t === 'o' ? v.n : v.a?.length ? v.a.map(x => [].concat(x).join(': ')).join(', ') : 'empty')}</span>`).join('') || esc(s.n)}</span>`);
  });
  return `${small.length ? `<div class="vsm">${small.join('')}</div>` : ''}${big.length ? `<dl class="vars">${big.join('')}</dl>` : ''}` || '<p class="mut">No variables yet.</p>';
}

/* ---------- voice: Claude's reader on claude.ai, the browser's own one elsewhere ---------- */
const Voice = (() => {
  let api; const clean = t => t.replace(/`/g, '').replace(/O\(([^)]*)\)/g, 'O of $1').replace(/_/g, ' ').replace(/\^/g, ' to the power ').slice(0, 1900);
  const syn = () => window.speechSynthesis && window.SpeechSynthesisUtterance ? { speak: (t, o) => new Promise((ok, no) => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = o.rate; u.onend = () => ok(); u.onerror = e => no({ code: e.error }); speechSynthesis.speak(u); }), stop: () => speechSynthesis.cancel() } : null;
  return {
    ready: () => api ??= (window.claude?.use ? window.claude.use('tts').catch(() => null) : Promise.resolve(null)).then(t => t || syn()),
    async say(t, rate) { const a = await this.ready(); if (!a) throw { code: 'none' }; return a.speak(clean(t), { rate: Math.max(.7, Math.min(1.5, rate)), language: 'en' }); },
    async stop() { if (!api) return; try { (await api)?.stop?.(); } catch { } }
  };
})();

/* ---------- the popup player ---------- */
/* YouTube refuses to play inside a claude.ai page, because the page may not embed other sites. Anywhere else it plays in the popup. */
const canEmbed = () => /^https?:$/.test(location.protocol) && !window.claude && window.top === window.self;
const Popup = (() => {
  let dlg, scenes = [], i = 0, playing = false, tm = 0, tok = 0, speed = 1, voice = false, simUi = null, info = {}, box, codeFor = '', back = null; const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, q = s => dlg.querySelector(s), qc = s => dlg.querySelector(':scope>.simctl ' + s);
  const read = t => 1100 + t.split(/\s+/).length * 290;
  function build() {
    dlg = document.createElement('dialog'); dlg.id = 'vid'; dlg.setAttribute('aria-labelledby', 'vtitle');
    dlg.innerHTML = `<div class="vh"><h2 id="vtitle"></h2><button data-v="close">Close</button></div><div class="vt" id="vtabs" role="group" aria-label="Kind of video"></div><div class="vt" id="vch" role="group" aria-label="Parts of this video"></div><div class="vstage" tabindex="0" aria-label="Video"></div><p class="vcap" aria-live="off"></p><div class="simctl"><button data-v="prev" aria-label="Previous step"><svg viewBox="0 0 16 16"><path d="M12 2 4 8l8 6z"/></svg></button><button data-v="play" class="play" autofocus></button><button data-v="next" aria-label="Next step"><svg viewBox="0 0 16 16"><path d="m4 2 8 6-8 6z"/></svg></button><input type="range" min="0" value="0" aria-label="Position in the video"><span class="stepn"></span><button data-v="voice" class="vo" hidden>Voice</button><select aria-label="Speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2.5">2.5×</option></select></div>`;
    document.body.append(dlg); box = q('.vstage');
    dlg.onclick = e => {
      if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); return; } const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
      if (b.hash) return close(1); if (d.tab) return tab(d.tab); if (d.ch) { go(+d.ch); return; } if (d.v === 'close') close(); else if (d.v === 'play') { if (!playing && i >= scenes.length - 1) i = 0; playing = !playing; show(); } else if (d.v === 'prev' || d.v === 'next') move(d.v === 'next' ? 1 : -1);
      else if (d.v === 'again') { i = 0; playing = true; show(); qc('.play').focus(); } else if (d.v === 'voice') { voice = !voice; info.onVoice?.(voice); b.setAttribute('aria-pressed', voice); if (!voice) Voice.stop(); if (playing) show(); else if (voice) { playing = true; show(); } }
    };
    qc('input').oninput = e => go(+e.target.value, true); qc('select').onchange = e => { speed = +e.target.value; if (playing) show(); };
    dlg.onkeydown = e => { if (/INPUT|SELECT/.test(e.target.tagName) || e.target.closest('.sim') || !scenes.length) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); } };
    dlg.onclose = () => { if (dlg.open) return; tidy(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; };
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { playing = false; halt(); btn(); } });
    document.addEventListener('securitypolicyviolation', e => { if (dlg.open && /youtube/.test(e.blockedURI)) { info.blocked = true; tab('walk'); } });
  }
  const tidy = () => { halt(); simUi?.stop(); simUi = null; box.replaceChildren(); scenes = []; codeFor = ''; };
  const halt = () => { clearTimeout(tm); tok++; playing = false; Voice.stop(); };
  const close = nav => { if (nav) back = null; dlg?.open && dlg.close(); };
  const btn = () => { const b = qc('.play'); b.textContent = playing ? 'Pause' : i >= scenes.length - 1 && scenes.length > 1 ? 'Replay' : 'Play'; };
  const go = (n, stop) => { if (stop) playing = false; i = Math.max(0, Math.min(scenes.length - 1, n)); show(); };
  const move = d => { if (scenes[i]?.sim && simUi) { playing = false; clearTimeout(tm); if (simUi.step(d)) return btn(); } go(i + d, true); };
  function show() {
    const s = scenes[i]; if (!s) return; clearTimeout(tm); const my = ++tok; if (simUi && !s.sim) { simUi.stop(); simUi = null; } if (!s.code) codeFor = '';
    if (s.code) drawCode(s); else if (s.sim) { if (!simUi) { box.innerHTML = '<div class="vsim"></div>'; simUi = mountSim(box.firstChild, s.sim, { onEnd: () => { if (playing && scenes[i]?.sim) tm = setTimeout(() => { i++; show(); }, 1600); } }); } simUi.speed(speed); if (playing) simUi.play(); else simUi.pause(); } else { box.innerHTML = s.html; box.scrollTop = 0; box.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }
    const c = q('.vcap'); c.textContent = s.cap || ''; c.hidden = !s.cap; qc('input').value = i; qc('.stepn').textContent = `${i + 1} / ${scenes.length}`; dlg.querySelectorAll('[data-ch]').forEach(b => { const n = +b.dataset.ch, e = +b.dataset.end; b.setAttribute('aria-pressed', i >= n && i < e); }); btn();
    if (!playing || s.sim) { if (!playing || !s.say) Voice.stop(); return; } const end = i >= scenes.length - 1, next = () => { if (my !== tok || !playing) return; if (end) { playing = false; btn(); } else { i++; show(); } }, plain = () => { if (my === tok) tm = setTimeout(next, s.ms / speed); };
    if (voice && s.say) Voice.say(s.say, speed).then(() => { if (my === tok) tm = setTimeout(next, 350); }, e => { if (my !== tok) return; if (['not_granted', 'none', 'not-allowed'].includes(e?.code)) { voice = false; qc('.vo').hidden = true; } plain(); }); else { if (voice) Voice.stop(); plain(); }
  }
  function drawCode(s) {
    if (codeFor !== info.key) { codeFor = info.key; box.innerHTML = `<div class="vcode"><pre class="code" tabindex="0">${hl(s.code, s.lang).split('\n').map((l, k) => `<span class="cl"><i>${k + 1}</i>${l || ' '}</span>`).join('')}</pre><div class="vv"></div></div>`; box.scrollTop = 0; }
    const pre = box.querySelector('pre'), ls = pre.children; pre.querySelector('.on')?.classList.remove('on'); const l = ls[s.step.line - 1]; if (l) { l.classList.add('on'); const t = l.offsetTop; if (t < pre.scrollTop + 30 || t > pre.scrollTop + pre.clientHeight - 60) pre.scrollTop = t - pre.clientHeight / 2.5; }
    const v = box.querySelector('.vv'), tr = s.tree ? treeSvg(s.tree, s.step.vars.filter(([, x]) => x.t === 'v' && x.s.startsWith('node ')).map(([, x]) => x.s.slice(5))) : '';
    v.innerHTML = `<p class="vin">Inside <code>${esc(s.step.fn)}</code>${s.step.deep > 0 ? `, ${s.step.deep} call${s.step.deep > 1 ? 's' : ''} deep` : ''}</p>${tr}${varsHtml(s.step, s.code)}`;
  }
  function parts() { const c = []; scenes.forEach((s, n) => { if (c.at(-1)?.[0] !== s.part) c.push([s.part, n]); }); q('#vch').innerHTML = c.map(([p, n], k) => `<button data-ch="${n}" data-end="${c[k + 1]?.[1] ?? scenes.length}">${p}</button>`).join(''); qc('input').max = scenes.length - 1; }
  function tab(k) {
    halt(); simUi?.stop(); simUi = null; codeFor = ''; const y = k === 'yt' && !info.blocked; dlg.classList.toggle('yt', y); q('#vtabs').hidden = !info.yt || !canEmbed() || info.blocked; q('#vtabs').innerHTML = [['yt', 'YouTube video'], ['walk', info.walk]].map(([a, n]) => `<button data-tab="${a}" aria-pressed="${a === (y ? 'yt' : 'walk')}">${n}</button>`).join('');
    if (y) { box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(info.yt)}?rel=0&autoplay=1" title="${esc(info.ytTitle || info.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`; return; }
    if (!scenes.length) return make(); i = 0; playing = !still(); show();
  }
  async function make() {
    const my = ++tok; scenes = []; box.innerHTML = '<p class="mut">Preparing the video…</p>'; q('.vcap').hidden = true; q('#vch').innerHTML = ''; qc('.stepn').textContent = ''; btn();
    let r; try { r = await info.make(); } catch { if (my === tok) box.innerHTML = '<p>The video could not load. Check your connection, then close this and open it again.</p>'; return; } if (my !== tok || !dlg.open) return;
    scenes = r; i = 0; playing = !still(); parts(); show();
  }
  return {
    open(o) { if (!dlg) build(); tidy(); back = document.activeElement; info = o; voice = !!o.voice; q('#vtitle').textContent = o.title; const vb = qc('.vo'); vb.setAttribute('aria-pressed', voice); vb.hidden = true; Voice.ready().then(a => vb.hidden = !a); dlg.open || dlg.showModal(); tab(o.first === 'yt' && canEmbed() ? 'yt' : 'walk'); qc('.play').focus({ preventScroll: true }); if (dlg.classList.contains('yt')) q('[data-v=close]').focus(); },
    close: () => close(1), get isOpen() { return !!dlg?.open; }, read, get state() { return { i, n: scenes.length, playing, part: scenes[i]?.part, cap: scenes[i]?.cap }; }
  };
})();
const stepList = (a, n, cls = '') => `<ol class="steps ${cls}">${a.slice(0, n + 1).map((x, k) => `<li class="${k === n ? 'now' : ''}"><div>${k === n ? md(x) : `<div class="past">${md(x)}</div>`}</div></li>`).join('')}</ol>`;

/* the solution of one coding problem as a video: problem, idea, the code running, cost */
async function walkScenes(slug, title, cls, lang) {
  await needProbs(); const p = inLang(slug, lang), w = s => say(s, p.lang), d = p.d[0], r = [], t = (part, html, say, ms) => r.push({ part, html, say, ms: ms || Popup.read(say) });
  t('Problem', `<div class="vtext big">${md(w(p.s))}</div>`, w(p.s)); t('Problem', `<div class="vtext"><h3>For example</h3>${example(d)}</div>`, 'Look at this example.', 5500);
  const ideas = p.e.map(w); ideas.forEach((x, n) => t('Idea', `<div class="vtext">${stepList(ideas, n, cls)}</div>`, x));
  let tr = null; try { tr = await Runner[p.lang].run('trace', [p.c, p.t[0][0], p.x || '']); } catch { }
  const st = tr && !tr.error && tr.frames?.length ? storyOf(p.c, tr, p.lang) : []; const ms = Math.max(380, Math.min(1700, 60000 / st.length));
  st.forEach((s, n) => r.push({ part: 'Code', code: p.c, lang: p.lang, step: s, tree: d.t, cap: s.cap, say: n ? '' : 'Now watch the code run on this example.', ms: n ? ms : 2200 })); if (!st.length) t('Code', `<pre class="code" tabindex="0">${hl(p.c, p.lang)}</pre>`, 'This is the code.', 9000);
  const more = tr?.more ? `<p class="mut">The full run has ${tr.total} steps. The video shows the first part, the rest repeats the same idea.</p>` : '';
  t('Cost', `<div class="vtext"><h3>${d.k ? 'Every call gave the right answer' : 'The answer'}</h3>${d.k ? '' : `<p class="bigcode"><code>${esc(d.o)}</code></p>`}${more}<h3>What it costs</h3>${md(p.o)}<div class="bar"><a class="btn pri" href="#p-${slug}">Try it yourself</a><button data-v="again">Watch again</button></div></div>`, 'What it costs. ' + p.o); return r;
}
/* the learner's own code on one test: the test, each step, then what came out and what was expected */
async function ownScenes(code, lang, [ex, want], extra) {
  const r = [], n = code.split('\n').length, add = (part, html, say, ms) => r.push({ part, html, say, ms: ms || Popup.read(say) }), io = rows => `<dl class="io">${rows.map(([a, b]) => `<dt>${a}</dt><dd><code>${esc(b)}</code></dd>`).join('')}</dl>`;
  const m = /\btree\((\[[^\]]*\])\)/.exec(ex); let tree; try { tree = m && JSON.parse(m[1].replace(/None/g, 'null')); } catch { }
  const tr = await Runner[lang].run('trace', [code, ex, extra || '', 1000]), err = tr.error, endless = tr.endless || err?.type === 'Stopped', cut = tr.more, all = tr.frames || [], loop = [...new Set(all.slice(-40).map(f => f.line))].sort((a, b) => a - b), F = endless ? all.slice(0, 60) : all;
  /* JavaScript does not say where a typing mistake is */
  if (lang === 'js' && err?.type === 'SyntaxError' && !err.line) err.line = await errorLine(code);
  let ok = null, got = tr.result; if (!err && !endless && want != null) { const c = (await runTests(lang, code, [[ex, want]], extra)).tests[0]; if (c && !c.error) { ok = c.ok; got = c.got; } }
  add('Test', `<div class="vtext"><h3>Your code runs on this test</h3>${io([['Call', ex], ...(want == null ? [] : [['Expected', want]])])}${tree ? treeSvg(tree) : ''}</div>`, 'Your code runs on this test.', 3500);
  const st = F.length ? storyOf(code, { frames: F }, lang) : [], ms = Math.max(450, Math.min(1700, 90000 / st.length)), line = err?.line >= 1 && err.line <= n ? err.line : 0, part = 'Your code';
  st.forEach(s => r.push({ part, code, lang, step: s, tree, cap: s.cap, say: '', ms }));
  /* the step that breaks gets its own picture, with the variables as they were */
  if (err && line && st.length && !cut && !endless) r.push({ part, code, lang, step: { ...st.at(-1), line, ch: new Set }, tree, cap: `It stops here: ${err.msg}`, say: '', ms: 5000 });
  const tail = cut || endless ? `<p class="mut">This run is long, so you saw the first ${st.length} steps.</p>` : '';
  const [head, body] = err?.type === 'Player' ? ['This code cannot be shown step by step', '<p>It uses something the player does not know. Your tests still work, so use Run tests, or print values to see what happens.</p>']
    : endless ? ['Your code does not stop', `<p>It ran for too many steps. ${loop.length ? `It keeps repeating line${loop.length > 1 ? `s ${loop[0]} to ${loop.at(-1)}` : ' ' + loop[0]}. ` : ''}Look at the condition of the loop: which variable must change so that it becomes false?</p>`]
    : err ? [st.length ? 'Your code stopped with an error' : 'Your code did not start', `<p class="mono">${esc(`${err.type}: ${err.msg}`)}${line ? ` (line ${line})` : ''}</p>${st.length && !cut ? '<p>Go one step back and look at the variables. Which one is not what you expected?</p>' : ''}`]
    : ok === false ? ['Not the expected answer', `${io([['Expected', want], ['You got', got]])}<p>Go back through the steps. Find the first one where a variable is not what you expected.</p>`]
    : [ok ? 'This is the right answer' : 'Your code finished', io([['Result', got]]) + (ok ? '<p>Run all tests to see if it works for the others too.</p>' : '')];
  add('Result', `<div class="vtext"><h3>${head}</h3>${body}${!st.length && !err ? '<p class="mut">There are no single steps to show for this code.</p>' : ''}${tail}<div class="bar"><button class="pri" data-v="close">Back to my code</button><button data-v="again">Watch again</button></div></div>`, head + '.'); return r;
}
/* the last hint: the setup of the solution and the start of its main loop */
function firstLines(p) {
  const js = p.lang === 'js', L = p.c.split('\n'), key = l => l.replace(/\s*[:{]?\s*$/, ''), head = key(p.b.split('\n')[0]), a = Math.max(0, L.findIndex(l => key(l) === head)), ind = l => /^ */.exec(l)[0].length; let z = a + 1; while (z < L.length && (!L[z].trim() || ind(L[z]) > 0)) z++;
  const body = L.slice(a + 1, z), klass = /^class /.test(L[a]); let n;
  if (klass) { n = body.findIndex((l, k) => k && !l.trim()); if (n < 0 || n > body.length * .55) n = Math.max(1, Math.floor(body.length * .45)); }
  else { const loop = body.findIndex(l => /^\s*(for|while)\b/.test(l)), half = Math.max(1, Math.floor(body.length / 2)); n = Math.min(half, 8, loop < 0 ? 99 : loop + 1); while (n > 1 && !body[n - 1].trim()) n--; }
  const pad = ' '.repeat(ind(body.slice(n).find(l => l.trim()) || '')); return [L[a], ...body.slice(0, n), ...(klass ? [''] : []), `${pad}${js ? '//' : '#'} now it is your turn`].join('\n');
}
/* a topic as a short lesson: what it is, the ideas, the simulation, common mistakes */
function lessonScenes(t, cls) {
  const r = [], add = (part, html, say) => r.push({ part, html, say, ms: Popup.read(say) });
  add('What it is', `<div class="vtext big"><p>${esc(t.s)}</p></div>`, t.s); add('What it is', `<div class="vtext big"><p class="ana">${esc(t.a)}</p></div>`, t.a);
  t.c.forEach((x, n) => add('Key ideas', `<div class="vtext">${stepList(t.c, n, cls)}</div>`, x)); r.push({ part: 'See it move', sim: t.sim, ms: 0 });
  t.w.forEach((x, n) => add('Mistakes', `<div class="vtext"><h3>Be careful</h3>${stepList(t.w, n, cls)}</div>`, x));
  add('Mistakes', `<div class="vtext big"><p>That is ${esc(t.t)}. Now check yourself.</p><div class="bar"><a class="btn pri" href="#${t.id}">Open the topic</a><button data-v="again">Watch again</button></div></div>`, 'That is it. Now check yourself.'); return Promise.resolve(r);
}
