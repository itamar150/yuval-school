// Fit for a grade 5 child, not only correct: a parent found "the area of a square is 441, find the side", and an audit then
// found more of that kind. Each limit below is a question she could only have solved by guessing or by a method not taught yet.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { TOPICS, makeExamRound } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');
const { divisionAllowed } = await import('../js/engine/exam/kit.js');
const { violationsOf, cardViolations, divisionsIn, neededDivisions } = await import('./division-oracle.mjs');
const { MOCK_STATION } = await import('../js/data/stations.js');

const SEEDS = 800;
function each(skill, fn) {
  const g = Object.values(TOPICS).flatMap((t) => t.generators).find((x) => x.skill === skill);
  assert.ok(g, skill);
  for (const tier of g.tiers) for (let seed = 1; seed <= SEEDS; seed++) fn(g.make(makeRng(seed * 7919 + tier * 104729), tier), tier);
}
const numberIn = (text) => Number(String(text).replace(/,/g, ''));
const numbers = (html) => (String(html).replace(/<[^>]*>/g, ' ').match(/\d[\d,]*/g) || []).map(numberIn);

test('a side found from a square\'s area stays inside the times table', () => {
  each('ap-sqs', (q) => { if (!q.data.fromPerimeter) assert.ok(q.answer[0] <= 12, q.key); });
  each('ap-fence', (q) => { const s = Number(q.key.split('|')[1]); assert.ok(s <= 12, q.key); });
});

test('a rectangle side found by dividing the area stays inside the times table', () => {
  each('ap-missing', (q) => { if (q.data.fromArea) { assert.ok(q.answer <= 12, q.key); assert.ok(Number(q.key.split('|')[3]) <= 12, 'the known side, the divisor, too'); } });
  each('ap-fence2', (q) => { const [, area, known] = q.key.split('|').map(Number); assert.ok(area / known <= 12 && known <= 12, q.key); });
});

test('where the brackets go is about structure: the target stays at 2,000 at most', () => {
  each('ord-parens', (q) => assert.ok(q.data.target <= 2000 && q.data.natural <= 2000, q.key));
});

test('primes stay in the taught range of 2 to 100', () => {
  for (const skill of ['pr-one', 'pr-multi', 'pr-why', 'pr-least']) {
    each(skill, (q) => { for (const n of [q.key.match(/\d+/g) || []].flat().map(Number)) assert.ok(n <= 100, `${q.key}`); });
  }
  each('pr-next', (q) => assert.ok(q.answer <= 101, q.key));
});

test('counting diagonals from one corner stays on a shape she could draw', () => {
  each('dg-vertex', (q) => assert.ok(q.data.n <= 10, q.key));
  each('dg-sides', (q) => assert.ok(q.answer <= 10, q.key));
});

// ---------- THE DIVISION RULE (the teacher: no long division, only splitting) ----------
// The old limits here (a long division up to 9,999, a two-digit divisor) are gone: one rule for every division anywhere in the
// exam world, whether asked, needed on the way back from an unknown, or written in a hint, a solution or a card.
const ALL = Object.entries(TOPICS).flatMap(([station, t]) => t.generators.map((g) => ({ station: Number(station), g })));
const ORACLE_SEEDS = 500;

test('the rule itself: single-digit divisors by tier, 10 and whole hundreds, 11 and 12 inside the table, nothing else', () => {
  assert.equal(divisionAllowed(96, 4, 1), true);
  assert.equal(divisionAllowed(100, 4, 1), false, 'tier 1 stops at 99');
  assert.equal(divisionAllowed(999, 3, 2), true);
  assert.equal(divisionAllowed(1000, 4, 2), false);
  assert.equal(divisionAllowed(9999, 9, 3), true);
  assert.equal(divisionAllowed(10_000, 5, 3), false);
  assert.equal(divisionAllowed(4000, 4, 1, { round: true }), true, 'number line: 4 thousands divided by 4');
  assert.equal(divisionAllowed(4000, 4, 1), false);
  assert.equal(divisionAllowed(79, 6, 1, { remainder: true }), false, 'no remainder at tier 1');
  assert.equal(divisionAllowed(79, 6, 2, { remainder: true }), true);
  assert.equal(divisionAllowed(79, 6, 2), false, 'a remainder only when it is allowed for the question');
  assert.equal(divisionAllowed(100, 6, 2, { remainder: true }), false);
  assert.equal(divisionAllowed(999, 6, 3, { remainder: true }), true);
  assert.equal(divisionAllowed(1000, 7, 3, { remainder: true }), false);
  assert.equal(divisionAllowed(1_230, 10, 1), true);
  assert.equal(divisionAllowed(5_000, 100, 1), true);
  assert.equal(divisionAllowed(7_000, 1000, 1), true);
  assert.equal(divisionAllowed(132, 11, 3), true);
  assert.equal(divisionAllowed(156, 12, 3), false, 'only inside the times table: at most 144');
  assert.equal(divisionAllowed(480, 40, 3), false, 'whole tens are out');
  assert.equal(divisionAllowed(480, 20, 3), false);
  assert.equal(divisionAllowed(168, 14, 3), false, 'every two-digit divisor is out');
  assert.equal(divisionAllowed(1200, 1200, 3), false);
});

test('the oracle reads divisions the way the child sees them, and rejects what it must', () => {
  const pairs = (r) => r.divisions.map((d) => [d.n, d.d]);
  const one = divisionsIn('<span class="num" dir="ltr">96 : 4 = 80 : 4 + 16 : 4 = 20 + 4 = 24</span>');
  assert.deepEqual(pairs(one), [[96, 4], [80, 4], [16, 4]]);
  assert.equal(one.unaccounted, 0);
  assert.deepEqual(pairs(divisionsIn('7 × 6 : 3 = 14')), [[42, 3]], 'the dividend is what is really divided');
  assert.deepEqual(pairs(divisionsIn('(45 − 9) : 4')), [[36, 4]]);
  assert.deepEqual(pairs(divisionsIn('<span class="num" dir="ltr">1,248 : 6</span>')), [[1248, 6]]);
  assert.deepEqual(divisionsIn('מנה: 24, שארית: 2. שלב 1: חשבי. הכפולות של 4: 4, 8, 12').divisions, [], 'a label before a colon is not a division');
  assert.deepEqual(divisionsIn('<svg><text>480 : 40</text></svg>').divisions, [], 'drawings are ignored');
  assert.deepEqual(pairs(divisionsIn('□ → (: 5) → ? → (+ 8) → 20')), [[null, 5]]);
  assert.deepEqual(pairs(divisionsIn('□ : 5 = 14', { box: 70 })), [[70, 5]], 'the unknown is replaced by the answer');
  assert.deepEqual(pairs(divisionsIn('(3 + 4) × 2 : 7 (בלי סוגריים)')), [[14, 7]], 'a bracket from the next words is not part of the expression');
  assert.equal(divisionsIn('חשבי 5 : בלי').unaccounted, 1, 'a spaced colon that cannot be read is not silently ignored');
  assert.deepEqual(pairs(divisionsIn('480 : 40 = 12')), [[480, 40]]);
});

test('the oracle names a question that breaks the rule', () => {
  const bad = { skill: 'op-div', key: 'op-div|480|40', prompt: 'x', show: '<span class="num" dir="ltr">480 : 40</span>', hints: ['a', 'b', 'c'], solution: '480 : 40 = 12' };
  assert.ok(violationsOf(bad, 3).some((m) => /480 : 40/.test(m)));
  const wayBack = { skill: 'unk-simple', key: 'unk-simple|mul1|5|400', prompt: '', show: '', hints: [], solution: '', type: 'number', answer: 400 };
  assert.deepEqual(neededDivisions(wayBack), [[2000, 5]]);
  assert.ok(violationsOf(wayBack, 2).some((m) => /2000 : 5/.test(m)), '2000 : 5 is over 999 at tier 2');
  assert.ok(violationsOf(wayBack, 3).length === 0);
});

test('every generator, every tier, 500 seeds: every division written or needed follows the rule', () => {
  const bad = new Map();
  let questions = 0;
  let withDivision = 0;
  for (const { g } of ALL) {
    for (const tier of g.tiers) {
      for (let seed = 1; seed <= ORACLE_SEEDS; seed++) {
        const q = g.make(makeRng(seed * 7919 + tier * 104729), tier);
        q.skill = g.skill; q.tier = tier;
        questions++;
        for (const m of violationsOf(q, tier)) {
          const k = `${g.skill} tier ${tier}: ${m}`;
          if (!bad.has(k)) bad.set(k, q.key);
        }
        if (/\s:\s/.test([q.prompt, q.show, q.solution, ...q.hints].join(' ').replace(/<[^>]+>/g, ''))) withDivision++;
      }
    }
  }
  assert.ok(questions > 50_000 && withDivision > 5_000, `the oracle looked at ${questions} questions, ${withDivision} of them with a written division`);
  assert.equal(bad.size, 0, [...bad].slice(0, 12).map(([k, key]) => `${k}   (${key})`).join('\n'));
});

test('real rounds of every station and the mock exam (rtl boxes included): the same rule', () => {
  const bad = new Map();
  let questions = 0;
  for (const station of [...Object.keys(TOPICS).map(Number), MOCK_STATION]) {
    for (let seed = 1; seed <= ORACLE_SEEDS; seed++) {
      for (const q of makeExamRound(station, makeRng(seed * 31 + station), [])) {
        questions++;
        for (const m of violationsOf(q, q.tier)) { const k = `station ${station} ${q.skill} tier ${q.tier}: ${m}`; if (!bad.has(k)) bad.set(k, q.key); }
      }
    }
  }
  assert.ok(questions > 50_000, String(questions));
  assert.equal(bad.size, 0, [...bad].slice(0, 12).map(([k, key]) => `${k}   (${key})`).join('\n'));
});

test('the reminder cards follow the same rule, and 105 teaches splitting only', () => {
  for (const [station, t] of Object.entries(TOPICS)) assert.deepEqual(cardViolations(t, Number(station)), [], `card ${station}`);
  const card = TOPICS[105].learn.text + TOPICS[105].learn.figure();
  assert.match(card, /96 : 4 = 80 : 4 \+ 16 : 4/, 'the worked example is the splitting example');
  assert.doesNotMatch(card, /חילוק ארוך|מורידים ספרה|דו-ספרתי|<pre/);
});

test('no long division in any text, name or tip of the exam world', () => {
  const stale = /חילוק ארוך|מחלק דו-ספרתי|מורידים ספרה/;
  for (const t of Object.values(TOPICS)) {
    for (const g of t.generators) {
      assert.doesNotMatch(g.name, stale, g.skill);
      for (const tier of g.tiers) {
        for (let seed = 1; seed <= 40; seed++) {
          const q = g.make(makeRng(seed * 7919 + tier), tier);
          assert.doesNotMatch(JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '']), stale, `${g.skill} ${q.key}`);
        }
      }
    }
    for (const [tag, tip] of Object.entries(t.tips || {})) assert.doesNotMatch(tip, stale, tag);
  }
});
