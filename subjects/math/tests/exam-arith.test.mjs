// Tests for exam stations 105 (four operations and division by splitting), 106 (order of operations) and
// 108 (finding the unknown). Every answer is recomputed here independently from the key or the shown text:
// 105 by a x q + r = n, 106 with a small expression parser, 108 by substituting the answer into the equation.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { makeRng } = await import('../js/engine/generators.js');
const { check } = await import('../js/engine/diagnose.js');
const OPS = await import('../js/engine/exam/operations.js');
const ORD = await import('../js/engine/exam/orderOfOps.js');
const UNK = await import('../js/engine/exam/unknown.js');

const SEEDS = 1000;
const TOPICS = { 105: OPS, 106: ORD, 108: UNK };
const num = (s) => Number(String(s).replace(/,/g, ''));
const fmt = (n) => n.toLocaleString('en-US');
const text = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const TYPES = ['number', 'choice', 'multi', 'pair', 'steps'];

function everyQuestion(station, fn, seeds = SEEDS) {
  for (const g of TOPICS[station].generators) {
    for (const tier of g.tiers) {
      for (let seed = 1; seed <= seeds; seed++) fn(g.make(makeRng(seed * 7919 + tier * 31 + station), tier), g, tier, seed);
    }
  }
}

// ---------- an independent expression parser: brackets, then × and : then + and −, left to right ----------
function evaluate(src, log = []) {
  const tokens = text(src).replace(/,/g, '').match(/\d+|[+−×:()]/g);
  let pos = 0;
  const whole = (v, what) => { assert.ok(Number.isInteger(v) && v >= 0, `intermediate result ${v} in "${what}"`); return v; };
  function factor() {
    const t = tokens[pos++];
    if (t === '(') { const v = expr(); assert.equal(tokens[pos++], ')'); return v; }
    assert.match(t, /^\d+$/, `unexpected token ${t} in "${src}"`);
    return Number(t);
  }
  function term() {
    let v = factor();
    while (tokens[pos] === '×' || tokens[pos] === ':') {
      const op = tokens[pos++];
      const w = factor();
      log.push(`${v} ${op} ${w}`);
      v = op === '×' ? v * w : v / w;
      whole(v, src);
    }
    return v;
  }
  function expr() {
    let v = term();
    while (tokens[pos] === '+' || tokens[pos] === '−') {
      const op = tokens[pos++];
      const w = term();
      log.push(`${v} ${op} ${w}`);
      v = op === '+' ? v + w : v - w;
      whole(v, src);
    }
    return v;
  }
  const v = expr();
  assert.equal(pos, tokens.length, `parser consumed everything in "${src}"`);
  return v;
}
const operatorsIn = (src) => (text(src).match(/[+−×:]/g) || []).length;

// ---------- the contract, for all three stations ----------
test('every question follows the contract, over 1,000 seeds per generator and tier', () => {
  let made = 0;
  for (const station of [105, 106, 108]) {
    everyQuestion(station, (q, g, tier) => {
      made++;
      assert.ok(q.key.startsWith(g.skill + '|') && q.key.length <= 60, q.key);
      assert.ok(TYPES.includes(q.type));
      assert.equal(q.hints.length, 3);
      assert.ok(q.hints.every((h) => h.length > 10) && q.solution && q.prompt, q.key);
      assert.equal(check(q, q.answer).correct, true, `${q.key} accepts its own answer`);
      assert.doesNotMatch(JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '', q.labels || '']), /undefined|NaN|\[object|null|Infinity/, q.key);
      // the exercise is in `show`; the two splitting skills state it in the prompt instead (show is empty): checked in the 105 test
      if (text(q.show)) assert.doesNotMatch(text(q.hints[2]), new RegExp(text(q.show).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\d,])'), 'the worked example is on other numbers');
      if (q.type === 'choice') {
        assert.ok(q.options.length >= 3 && q.options.length <= 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, q.key);
        assert.equal(new Set(q.options.map((o) => o.label)).size, q.options.length, 'options differ');
      }
      if (q.type === 'pair') assert.equal(q.labels.length, 2);
      if (q.type === 'steps') assert.equal(q.steps.length, q.answer.length);
      for (const m of q.misses || []) {
        assert.notDeepEqual(m.value, q.answer, `${q.key}: a named mistake is not the answer`);
        const res = check(q, m.value);
        assert.equal(res.correct, false);
        assert.equal(res.tag, m.tag, `${q.key}: tag of ${JSON.stringify(m.value)}`);
        assert.ok(m.tag in (TOPICS[station].tips), `${m.tag} is explained in tips`);
      }
      if (q.type === 'choice') for (const o of q.options) if (o.tag) assert.ok(o.tag in TOPICS[station].tips, o.tag);
      for (const n of (text(q.show).match(/\d[\d,]*/g) || [])) assert.ok(num(n) <= 1_000_000, `${n} within a million in ${q.key}`);
      assert.ok(tier >= 1 && tier <= 3);
    });
  }
  assert.ok(made > 30_000, `made ${made}`);
});

test('at least 40 distinct keys per tier in every topic; names and skill ids are unique', () => {
  const allSkills = new Set();
  for (const station of [105, 106, 108]) {
    for (const g of TOPICS[station].generators) { assert.ok(!allSkills.has(g.skill)); allSkills.add(g.skill); assert.ok(g.name); }
    const keys = { 1: new Set(), 2: new Set(), 3: new Set() };
    everyQuestion(station, (q, g, tier) => keys[tier].add(q.key), 500);
    for (const tier of [1, 2, 3]) {
      console.log(`station ${station} tier ${tier}: ${keys[tier].size} distinct keys`);
      assert.ok(keys[tier].size >= 40, `station ${station} tier ${tier}: ${keys[tier].size}`);
    }
  }
});

test('none of the first world\'s forms: no skill reused, no plain column addition', () => {
  const bad = /^\s*[\d,]+\s*\+\s*[\d,]+\s*$/;
  for (const station of [105, 106, 108]) {
    everyQuestion(station, (q, g) => {
      assert.ok(!/^(add|vadd|order|seq|words|digits)/.test(g.skill), g.skill);
      assert.doesNotMatch(text(q.show), bad, 'no bare two-number addition');
      assert.ok(!['vadd', 'digits', 'order', 'sequence', 'words'].includes(q.type));
    }, 300);
  }
});

test('rounds from the real registry: tier plan, no repeated key, similar questions differ', async () => {
  const idx = await import('../js/engine/exam/index.js');
  const { TOPICS: REG, TIER_PLAN, makeExamRound, makeExamSimilar } = idx;
  for (const st of [105, 106, 108]) {
    assert.ok(REG[st], `station ${st} registered`);
    for (let seed = 1; seed <= 300; seed++) {
      const round = makeExamRound(st, makeRng(seed), []);
      assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
      assert.equal(new Set(round.map((q) => q.key)).size, round.length, 'no repeated key in a round');
      assert.ok(round.every((q) => q.station === st && q.skill && q.key.startsWith(q.skill + '|')));
      if (seed <= 200) for (const q of round) { const s = makeExamSimilar(q, makeRng(seed + 5)); assert.equal(s.skill, q.skill); assert.notEqual(s.key, q.key); }
    }
  }
});

// ---------- 105 ----------
test('105: subtraction, multiplication, division by splitting and mixed exercises, recomputed', () => {
  const seen = {};
  const hasTag = { 'ops-div-swap': 0, 'ops-rem-big': 0, 'ops-borrow': 0, 'ops-noshift': 0, 'ops-split-forgot': 0, 'ops-split-place': 0, 'ops-split-part': 0, 'ops-split-sum': 0 };
  everyQuestion(105, (q, g, tier) => {
    seen[g.skill] = (seen[g.skill] || 0) + 1;
    q.misses?.forEach((m) => { hasTag[m.tag]++; });
    q.options?.forEach((o) => { if (o.tag) hasTag[o.tag]++; });
    const [, ...rest] = q.key.split('|');
    const shown = text(q.show).replace(/,/g, '');
    if (g.skill === 'op-sub') {
      const [a, b] = rest.map(Number);
      assert.equal(shown, `${a} − ${b}`);
      assert.equal(q.answer, a - b);
      assert.ok(a > b && a < 1_000_000 && b >= 100);
      if (tier === 1) assert.ok(!String(a).includes('0') && !String(b).includes('0'));
      if (tier === 2) assert.ok(String(a).includes('0'));
      if (tier === 3) assert.match(String(a), /[1-9]00/, 'a run of zeros to borrow across');
      assert.ok(q.solution.includes('va-result'));
    } else if (g.skill === 'op-mul') {
      const [a, b] = rest.map(Number);
      assert.equal(shown, `${a} × ${b}`);
      assert.equal(q.answer, a * b);
      assert.ok(q.answer < 1_000_000);
      const lens = [String(a).length, String(b).length].sort();
      if (tier === 1) assert.deepEqual(lens, [2, 2]);
      else assert.deepEqual(lens, [2, 3]);
      if (tier === 3) assert.ok(String(b).includes('0') && String(b).length === 3);
      for (const m of q.misses) assert.ok(m.value > 0 && m.tag === 'ops-noshift');
    } else if (g.skill === 'op-div') {
      // a x q + r = n, with a single-digit divisor; a remainder only from tier 2 and only up to 99 (999 at tier 3)
      const [n, d] = rest.map(Number);
      const [qq, r] = Array.isArray(q.answer) ? q.answer : [q.answer, 0];
      assert.equal(shown, `${n} : ${d}`);
      assert.equal(d * qq + r, n, 'divisor x quotient + remainder = dividend');
      assert.ok(r >= 0 && r < d && d >= 2 && d <= 9, 'one digit divisor, remainder smaller than the divisor');
      assert.ok(qq >= 11, 'the quotient needs splitting, it is not a times-table fact');
      assert.equal(q.type, r > 0 || q.labels ? 'pair' : 'number');
      if (q.type === 'pair') { assert.deepEqual(q.labels, ['מנה', 'שארית']); assert.ok(tier >= 2); }
      if (r > 0) assert.ok(n <= (tier === 2 ? 99 : 999), 'a remainder only inside the limit');
      assert.ok(n <= [0, 99, 999, 9999][tier], `dividend ${n} within the tier's limit`);
      if (tier === 1) assert.ok(r === 0 && n >= 20);
      assert.ok(q.data.a % d === 0 && q.data.a + q.data.b === n && q.data.b < d * 10 ** Math.max(1, String(n).length - 2), 'the split is the round part and the rest');
      assert.ok(text(q.solution).includes(fmt(qq)));
      assert.doesNotMatch(JSON.stringify([q.prompt, q.hints, q.solution]), /חילוק ארוך|מורידים|דו-ספרתי|va-cell|<pre/);
    } else if (g.skill === 'op-split-pick') {
      const [n, d] = rest.map(Number);
      assert.ok(!text(q.hints[2]).includes(`${fmt(n)} : ${d}`), 'the worked example is on other numbers');
      assert.equal(n % d, 0);
      assert.equal(q.options.length, 4);
      const parts = q.options.map((o) => text(o.label).replace(/,/g, '').split(' + ').map(Number));
      const fits = parts.map(([x, y]) => x + y === n && x % d === 0 && y % d === 0);
      assert.deepEqual(fits.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [q.answer], 'exactly one split fits');
      parts.forEach(([x, y], i) => {
        if (i === q.answer) return;
        assert.ok(q.options[i].tag === (x + y !== n ? 'ops-split-sum' : 'ops-split-part'), q.options[i].tag);
        if (q.options[i].tag === 'ops-split-sum') assert.ok(x % d === 0 && y % d === 0, 'a wrong sum with parts that divide');
        else assert.ok(x % d !== 0 || y % d !== 0, 'a split with a part that does not divide');
      });
      assert.ok(n <= [0, 99, 999, 9999][tier]);
    } else if (g.skill === 'op-split-steps') {
      const [n, d] = rest.map(Number);
      assert.ok(!text(q.hints[2]).includes(`${fmt(n)} : ${d}`), 'the worked example is on other numbers');
      const [x, y] = text(q.prompt).replace(/,/g, '').match(/(\d+) = (\d+) \+ (\d+)/).slice(2, 4).map(Number);
      assert.equal(x + y, n);
      assert.deepEqual(q.answer, [x / d, y / d, n / d]);
      assert.ok(Number.isInteger(x / d) && Number.isInteger(y / d));
      assert.deepEqual(q.steps.map((st) => st.type), ['number', 'number', 'number']);
      assert.ok(n <= [0, 99, 999, 9999][tier]);
    } else {
      assert.equal(g.skill, 'op-mixed');
      const m = shown.match(/^(\d+) ([×−:]) (\d+) ([+−]) (\d+)$/);
      assert.ok(m, shown);
      const [a, op, b, sign, c] = [Number(m[1]), m[2], Number(m[3]), m[4], Number(m[5])];
      const first = op === '×' ? a * b : op === '−' ? a - b : a / b;
      assert.ok(Number.isInteger(first) && first > 0);
      assert.deepEqual(q.answer, [first, sign === '+' ? first + c : first - c]);
      assert.ok(q.answer[1] >= 0 && q.answer[1] < 1_000_000);
      assert.ok(q.key.includes(`|${a}|${b}|${c}`));
    }
  });
  assert.ok(Object.keys(seen).length === 6, JSON.stringify(seen));
  for (const [tag, n] of Object.entries(hasTag)) assert.ok(n > 0, `mistake tag ${tag} appears`);
});

// ---------- 106 ----------
test('106: order of operations, recomputed with an independent parser', () => {
  const seen = {};
  const tags = new Set();
  everyQuestion(106, (q, g, tier) => {
    seen[g.skill] = (seen[g.skill] || 0) + 1;
    q.misses?.forEach((m) => tags.add(m.tag));
    q.options?.forEach((o) => o.tag && tags.add(o.tag));
    assert.doesNotMatch(text(q.show), /[*\/÷x]/, 'the signs are × and :');
    if (g.skill === 'ord-calc') {
      assert.equal(evaluate(q.show), q.answer);
      assert.ok(operatorsIn(q.show) >= 2 && q.answer < 1_000_000);
      if (tier === 1) assert.ok(!text(q.show).includes('('));
      for (const m of q.misses) assert.ok(Number.isInteger(m.value) && m.value >= 0);
    } else if (g.skill === 'ord-first') {
      const log = [];
      evaluate(q.show, log);
      const inner = text(q.show).match(/\((\d[\d,]*) ([+−×:]) (\d[\d,]*)\)/);
      const expected = inner ? inner.slice(1).join(' ') : log[0].replace(/(\d+)/g, (d) => Number(d).toLocaleString('en-US'));
      const labels = q.options.map((o) => text(o.label));
      assert.equal(labels.filter((l) => l === expected).length, 1, `one option is "${expected}"`);
      assert.equal(labels[q.answer], expected);
      q.options.forEach((o, i) => { if (i !== q.answer) assert.ok(o.tag, 'a wrong option carries a tag'); });
    } else if (g.skill === 'ord-parens') {
      const target = num(q.key.split('|')[2]);
      const plain = text(q.show);
      assert.ok(!plain.includes('('));
      q.options.forEach((o, i) => {
        const label = text(o.label).replace(' (בלי סוגריים)', '');
        assert.equal(label.replace(/[()]/g, '').replace(/\s+/g, ' ').trim(), plain, 'same numbers and signs');
        assert.ok((label.match(/\(/g) || []).length <= 1, 'one pair of brackets');
        const v = evaluate(label);
        if (i === q.answer) assert.equal(v, target);
        else assert.notEqual(v, target, 'only the right option gives the result');
      });
      assert.notEqual(evaluate(plain), target, 'the result needs brackets');
    } else {
      assert.equal(g.skill, 'ord-cmp');
      const [, a, b] = text(q.show).split(/[אב]\. /);
      const va = evaluate(a);
      const vb = evaluate(b);
      assert.deepEqual(q.answer, [va, vb, va > vb ? 0 : va < vb ? 1 : 2]);
      assert.equal(a.replace(/[()\s,]/g, ''), a.replace(/[()\s,]/g, ''));
      assert.equal(a.replace(/[()\s]/g, ''), b.replace(/[()\s]/g, ''), 'same numbers and signs');
      assert.equal((a.match(/\(/g) || []).length + (b.match(/\(/g) || []).length, 1, 'brackets in exactly one of them');
    }
  });
  assert.equal(Object.keys(seen).length, 4, JSON.stringify(seen));
  for (const t of ['ord-left-right', 'ord-add-first', 'ord-mul-first', 'ord-parens']) assert.ok(tags.has(t), `tag ${t} appears`);
});

// ---------- 108 ----------
function solves(equation, value) {
  const [l, r] = text(equation).replace(/,/g, '').replace(/[□x]/g, String(value)).split('=');
  return evaluate(l) === evaluate(r);
}

// a wrong value may break the rules of the parser (negative or fractional step): that also means it does not solve it
const solvesLoose = (eq, v) => { try { return solves(eq, v); } catch { return false; } };

test('108: the unknown, checked by substituting the answer back into the equation', () => {
  const forms = new Set();
  const seen = {};
  everyQuestion(108, (q, g, tier) => {
    seen[g.skill] = (seen[g.skill] || 0) + 1;
    forms.add(q.key.split('|')[1]);
    const shown = text(q.show);
    assert.ok(!/x/.test(shown + text(q.prompt) + text(q.solution) + q.hints.map(text).join(' ')), 'the unknown is always the box, never the letter x');
    assert.ok((shown.match(/□/g) || []).length === 1, 'exactly one unknown');
    if (q.type === 'choice') {
      q.options.forEach((o, i) => {
        if (i === q.answer) assert.ok(solves(q.show, num(text(o.label))), `${q.key}: the right option solves it`);
        else assert.ok(!solvesLoose(q.show, num(text(o.label))), `${q.key}: option ${o.label} does not solve it`);
      });
      return;
    }
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 1_000_000);
    assert.ok(solves(q.show, q.answer), `${q.key}: ${shown} with ${q.answer}`);
    for (const m of q.misses) assert.ok(!solvesLoose(q.show, m.value), `${q.key}: a named mistake must not solve it`);
    if (g.skill === 'unk-two') assert.ok(operatorsIn(q.show) >= 2);
    if (g.skill === 'unk-both') assert.ok(operatorsIn(q.show) >= 2 && (text(q.show).split('=')[1].match(/[+−×:]/g) || []).length >= 1);
    assert.ok(text(q.solution).includes('בדיקה'), 'the solution checks by substituting');
  });
  assert.equal(Object.keys(seen).length, 4, JSON.stringify(seen));
  for (const f of ['add1', 'add2', 'sub1', 'sub2', 'mul1', 'mul2', 'div1', 'div2']) assert.ok(forms.has(f), `unknown in position ${f}`);
});
