// A strong oracle for the division rule of the exam world (see divisionAllowed in js/engine/exam/kit.js).
// The teacher: no long division, only splitting. So EVERY division a child reads or must do is checked: the ones written
// anywhere in a question (prompt, show, hints, solution, options, step prompts, the reminder card), and the ones an
// unknown or a station needs on the way back. It reads text only, the way the child sees it, and it knows nothing about
// how a generator draws its numbers.
//
//   - a division is a ':' (or '÷') with a space before it: "96 : 4". A colon glued to the word or number before it
//     ("מנה: 24", "שלב 1:") is a label. A colon right after "(" is an operation, as in "(: 5)": only its divisor is known.
//   - arithmetic is evaluated with brackets, then × and : left to right, then + and − ("7 × 6 : 3" divides 42 by 3), so the
//     dividend of a division inside a longer line is the number the child really divides.
//   - a □ is replaced by the question's own answer in its prompt, show and solution; elsewhere (a worked example has its own
//     □) a line with □ is skipped, its numbers are written out in the lines that follow.
//   - every spaced colon must be accounted for; one that cannot be parsed fails the check instead of slipping through.
import { divisionAllowed } from '../js/engine/exam/kit.js';

const FRAC = /<span class="frac-n">(\d+)<\/span><span class="frac-d">(\d+)<\/span>/g;
export function visibleText(html) {
  return String(html ?? '')
    .replace(/<svg[\s\S]*?<\/svg>/g, '\n')
    .replace(FRAC, ' $1/$2')
    .replace(/<\/?(?:br|p|div|li|tr|ol|ul|pre|details|summary|small|h\d)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// ---------- tokens ----------
function tokenize(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    let m;
    if ((m = /^(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)/.exec(rest))) { tokens.push({ t: 'num', v: Number(m[0].replace(/,/g, '')) }); i += m[0].length; continue; }
    const ch = text[i];
    if (ch === '□') tokens.push({ t: 'box' });
    else if (ch === '\n') tokens.push({ t: 'other', v: ch });
    else if (/\s/.test(ch)) tokens.push({ t: 'ws' });
    else if (ch === '(' || ch === ')') tokens.push({ t: ch });
    else if ('+−×'.includes(ch)) tokens.push({ t: 'op', v: ch });
    else if (ch === '=' || ch === '≈') tokens.push({ t: 'eq' });
    else if (ch === '÷') tokens.push({ t: 'op', v: ':' });
    else if (ch === ':') {
      const prev = i > 0 ? text[i - 1] : ' ';
      if (/\s/.test(prev) || prev === '(') tokens.push({ t: 'op', v: ':', spaced: true, afterParen: prev === '(' });
      else tokens.push({ t: 'other', v: ch });
    } else tokens.push({ t: 'other', v: ch });
    i++;
  }
  return tokens;
}

// ---------- evaluation of one side of an equation, recording every division ----------
// Returns { divisions: [{ n, d }], accounted: number of ':' tokens used, failed: boolean }
function evaluate(tokens, box) {
  const toks = tokens.filter((t) => t.t !== 'ws');
  let pos = 0;
  const divisions = [];
  let accounted = 0;
  let failed = false;
  const peek = () => toks[pos];
  function factor() {
    const t = peek();
    if (!t) { failed = true; return NaN; }
    if (t.t === 'num') { pos++; return t.v; }
    if (t.t === 'box') { pos++; return box === undefined ? NaN : box; }
    if (t.t === '(') { pos++; const v = sum(); if (peek()?.t === ')') pos++; else failed = true; return v; }
    failed = true; pos++; return NaN;
  }
  function product() {
    let v = factor();
    while (peek() && peek().t === 'op' && (peek().v === '×' || peek().v === ':')) {
      const op = peek().v; pos++;
      const r = factor();
      if (op === '×') v *= r; // NaN stands for an unknown □
      else { accounted++; divisions.push({ n: v, d: r }); v = Number.isNaN(v) || Number.isNaN(r) ? NaN : v / r; }
    }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '−')) {
      const op = peek().v; pos++;
      const r = product();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  sum();
  if (pos !== toks.length) failed = true;
  return { divisions, accounted, failed };
}

// All the divisions written in a piece of HTML. `box`: the value of □ when it is this question's own equation.
export function divisionsIn(html, { box } = {}) {
  const tokens = tokenize(visibleText(html));
  const colons = tokens.filter((t) => t.t === 'op' && t.v === ':' && t.spaced).length;
  const out = [];
  let accounted = 0;
  let run = [];
  const flush = () => {
    const segs = [[]];
    for (const t of run) { if (t.t === 'eq') segs.push([]); else segs[segs.length - 1].push(t); }
    for (const seg of segs) {
      if (!seg.some((t) => t.t === 'op' && t.v === ':' && t.spaced)) continue;
      // text around a run ("(בלי סוגריים)" after an expression) leaves a stray bracket or sign at its edge: trim those
      let core = seg.filter((t) => t.t !== 'ws');
      while (core.length && (core[core.length - 1].t === '(' || (core[core.length - 1].t === 'op' && core[core.length - 1].v !== ':'))) core = core.slice(0, -1);
      while (core.length && (core[0].t === ')' || (core[0].t === 'op' && core[0].v !== ':'))) core = core.slice(1);
      // "(: 5)": an operation sign, only the divisor is written
      if (core.length === 4 && core[0].t === '(' && core[1].v === ':' && core[2].t === 'num' && core[3].t === ')') { out.push({ n: null, d: core[2].v, text: '(: ' + core[2].v + ')' }); accounted++; continue; }
      // "× :" in a list of signs, no numbers at all: the sign is named, nothing is divided
      if (!core.some((t) => t.t === 'num' || t.t === 'box')) { accounted += core.filter((t) => t.t === 'op' && t.v === ':' && t.spaced).length; continue; }
      const r = evaluate(core, box);
      if (r.failed) continue;
      accounted += r.accounted;
      for (const dv of r.divisions) out.push({ ...dv, text: core.map((t) => (t.t === 'num' ? t.v : t.t === 'box' ? '□' : t.v || t.t)).join(' ') });
    }
    run = [];
  };
  for (const t of tokens) {
    if (['num', 'box', 'op', '(', ')', 'eq', 'ws'].includes(t.t)) run.push(t); else flush();
  }
  flush();
  return { divisions: out, unaccounted: colons - accounted };
}

// ---------- what a question shows ----------
const boxOf = (q) => {
  if (typeof q.answer === 'number' && q.type === 'number') return q.answer;
  if (q.type === 'choice' && q.skill === 'unk-pick') return Number(String(visibleText(q.options[q.answer].label)).replace(/[^\d]/g, ''));
  return undefined;
};
export function textsOf(q) {
  const box = q.skill?.startsWith('unk-') ? boxOf(q) : undefined;
  const list = [['prompt', q.prompt, box], ['show', q.show, box], ['solution', q.solution, box]];
  (q.hints || []).forEach((h, i) => list.push([`hint ${i + 1}`, h, undefined]));
  (q.options || []).forEach((o, i) => list.push([`option ${i + 1}`, o.label, undefined]));
  (q.steps || []).forEach((s, i) => { list.push([`step ${i + 1}`, s.prompt, undefined]); (s.options || []).forEach((o, k) => list.push([`step ${i + 1} option ${k + 1}`, o.label, undefined])); });
  (q.labels || []).forEach((l, i) => list.push([`label ${i + 1}`, l, undefined]));
  return list;
}

// ---------- the divisions an unknown (or a station) needs on its way back, recomputed from the key ----------
export function neededDivisions(q) {
  const [skill, ...p] = String(q.key).split('|');
  const n = p.map(Number);
  switch (skill) {
    case 'unk-simple': case 'unk-pick': {
      const [form] = p; const [, k, x] = [0, n[1], n[2]];
      if (form === 'mul1' || form === 'mul2') return [[x * k, k]];
      if (form === 'div1') return [[x, k]];
      if (form === 'div2') return [[k, x], [k, k / x]]; // N : □ = y: N by the answer when checking, N by the printed y when solving
      return [];
    }
    case 'unk-two': {
      const [a, xx, b] = [n[1], n[2], n[3]];
      const c = { mulPlus: a * xx + b, mulMinus: a * xx - b, addTimes: a * xx + b, bracketMul: (xx + b) * a, divPlus: xx / a + b, bracketDiv: (xx - b) / a }[p[0]];
      return { mulPlus: [[c - b, a]], mulMinus: [[c + b, a]], addTimes: [[c - b, a]], bracketMul: [[c, a]], divPlus: [[xx, a]], bracketDiv: [[xx - b, a]] }[p[0]] || [];
    }
    case 'unk-both': {
      const [a, c, d] = [n[1], n[2], n[3]];
      if (p[0] === 'mulBoth') return [[c * d, a]];
      if (p[0] === 'divLeft') return [[(c - d) * a, a]];
      return [];
    }
    case 'op-div': return [[n[0], n[1]]];
    case 'op-mixed': return p[0] === 'divplus' ? [[n[1], n[2]]] : [];
    case 'op-split-pick': case 'op-split-steps': return [[n[0], n[1]]];
    case 'ap-missing': return p[0] === 'a' ? [[n[1], n[2]]] : [[n[1], 2]];
    case 'ap-fence2': return [[n[0], n[1]]];
    case 'ap-sqs': return p[0] === 'p' ? [[4 * n[1], 4]] : [];
    default: return [];
  }
}

// Every violation of the division rule in one question: [message]. `tier` is the question's tier.
export function violationsOf(q, tier) {
  const opts = { remainder: q.skill === 'op-div', round: String(q.skill).startsWith('nl-') };
  const bad = [];
  for (const [where, html, box] of textsOf(q)) {
    if (typeof html !== 'string' || !html.includes(':')) continue;
    const { divisions, unaccounted } = divisionsIn(html, { box });
    if (unaccounted > 0) bad.push(`${where}: ${unaccounted} colon(s) that are not understood in "${visibleText(html).replace(/\s+/g, ' ').slice(0, 120)}"`);
    for (const dv of divisions) {
      if (dv.n === null) { if (!divisionAllowed(dv.d * 2, dv.d, 3)) bad.push(`${where}: divisor ${dv.d} in ${dv.text}`); continue; }
      if (Number.isNaN(dv.n) || Number.isNaN(dv.d)) continue;
      if (!divisionAllowed(dv.n, dv.d, tier, opts)) bad.push(`${where}: ${dv.n} : ${dv.d}`);
    }
  }
  for (const [n, d] of neededDivisions(q)) {
    if (!divisionAllowed(n, d, tier, opts)) bad.push(`needed on the way back: ${n} : ${d}`);
    if (q.skill?.startsWith('unk-') && !(Number.isInteger(n / d))) bad.push(`needed on the way back: ${n} : ${d} has no whole value`);
  }
  return bad;
}

// The reminder card of a topic (text and picture), judged at tier 1: it is shown before any question.
export function cardViolations(topic, station) {
  const learn = topic.learn;
  if (!learn) return [];
  const opts = { round: station === 102 };
  const bad = [];
  for (const [where, html] of [['card text', learn.text], ['card figure', learn.figure ? learn.figure() : '']]) {
    const { divisions, unaccounted } = divisionsIn(html);
    if (unaccounted > 0) bad.push(`${station} ${where}: unaccounted colon`);
    for (const dv of divisions) if (dv.n !== null && !divisionAllowed(dv.n, dv.d, 1, opts)) bad.push(`${station} ${where}: ${dv.n} : ${dv.d}`);
  }
  return bad;
}
