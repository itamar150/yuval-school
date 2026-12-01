import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, ROUND_SIZE, practiceRound, solution, evaluate, hint, explain, buildItem, crosses, describeAnswer } from '../js/engine/stations.js';
import { mulberry32 } from '../js/engine/rng.js';
import { nextLevel, levelMessage, pushRecent, RECENT_MAX } from '../js/engine/levels.js';
import { createStore, normalize, KEY } from '../js/store.js';
import { textOf } from '../js/engine/text.js';
import { fmt } from '../js/engine/tenths.js';

const SEEDS = 200;
const LEVELS = [1, 2, 3];
const rounds = (id, level) => Array.from({ length: SEEDS }, (_, i) => practiceRound(id, i + 1, { level }));

// ------------------------------------------------------------------ the rule
test('level rule: 7-8 of 8 up, fewer than 5 down, otherwise stay; ceilings 1 and 3; a round of 4 works the same way', () => {
  const at = (l, c, t = 8) => nextLevel(l, c, t);
  assert.deepEqual(at(1, 8), { level: 2, change: 'up' });
  assert.deepEqual(at(1, 7), { level: 2, change: 'up' });
  assert.deepEqual(at(1, 6), { level: 1, change: 'same' });
  assert.deepEqual(at(2, 6), { level: 2, change: 'same' });
  assert.deepEqual(at(2, 5), { level: 2, change: 'same' });
  assert.deepEqual(at(2, 4), { level: 1, change: 'down' });
  assert.deepEqual(at(3, 4), { level: 2, change: 'down' });
  assert.deepEqual(at(3, 8), { level: 3, change: 'same' }, 'no level above 3');
  assert.deepEqual(at(1, 0), { level: 1, change: 'same' }, 'no level below 1');
  assert.deepEqual(at(1, 4, 4), { level: 2, change: 'up' });
  assert.deepEqual(at(2, 3, 4), { level: 2, change: 'same' });
  assert.deepEqual(at(2, 2, 4), { level: 1, change: 'down' });
  assert.deepEqual(nextLevel(2, 0, 0), { level: 2, change: 'same' });
});

test('level messages', () => {
  assert.equal(levelMessage(2, 3, 8, 8), 'כל הכבוד! עלית לרמה 3!');
  assert.equal(levelMessage(2, 2, 6, 8), 'נשארים ברמה 2 — עוד סבב ותעלי.');
  assert.equal(levelMessage(2, 1, 3, 8), 'חוזרים לרמה 1 כדי להתאמן.');
  assert.equal(levelMessage(3, 3, 8, 8), 'את ברמה הכי גבוהה!');
  assert.equal(levelMessage(3, 3, 6, 8), 'נשארים ברמה 3 — עוד סבב ותעלי.');
});

test('recent keys: newest last, no repeats, at most 16', () => {
  assert.deepEqual(pushRecent([], ['a', 'b']), ['a', 'b']);
  assert.deepEqual(pushRecent(['a', 'b', 'c'], ['b', 'd']), ['a', 'c', 'b', 'd']);
  const many = pushRecent(Array.from({ length: 14 }, (_, i) => `k${i}`), ['x1', 'x2', 'x3', 'x4']);
  assert.equal(many.length, RECENT_MAX);
  assert.deepEqual(many.slice(-4), ['x1', 'x2', 'x3', 'x4']);
});

// ------------------------------------------------------------------ storage
test('normalize: old data without level / recent = level 1 and empty history; bad values are dropped', () => {
  const old = JSON.stringify({ v: 1, stations: { words: { stars: 2, bestPct: 80 } }, mock: { best: 3, stars: 1 }, lessons: {} });
  const n = normalize(old);
  assert.deepEqual(n.stations.words, { stars: 2, bestPct: 80 });
  assert.deepEqual(n.recent, {});
  const s = createStore({ getItem: () => old, setItem() {} });
  assert.equal(s.levelOf('words'), 1);
  assert.deepEqual(s.recentOf('words'), []);
  const full = normalize(JSON.stringify({ v: 1, stations: { words: { stars: 2, bestPct: 80, level: 3 }, line: { stars: 1, bestPct: 60, level: 4 }, compare: { stars: 1, bestPct: 60, level: '2' }, between: { stars: 0, bestPct: 0, level: 0 } },
    recent: { words: ['w:12', 'w:34', 7, '', 'w:12', 'x'.repeat(80)], line: 'nope', zzz: ['a'] } }));
  assert.equal(full.stations.words.level, 3);
  for (const id of ['line', 'compare', 'between']) assert.equal(full.stations[id].level, undefined, `${id}: an invalid level is dropped`);
  assert.deepEqual(full.recent, { words: ['w:12', 'w:34'] });
  const big = normalize(JSON.stringify({ v: 1, stations: {}, recent: { words: Array.from({ length: 40 }, (_, i) => `k${i}`) } }));
  assert.equal(big.recent.words.length, RECENT_MAX);
  assert.equal(big.recent.words.at(-1), 'k39');
  for (const raw of ['{oops', 'null', '[]', '{"v":2}']) assert.deepEqual(normalize(raw).recent, {}, raw);
});

test('store: the level and the recent keys are saved with the round, never lower the stars, and touch no other key', () => {
  const m = new Map([['other', 'keep']]);
  const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  const s = createStore(st);
  s.saveStation('words', 3, 100, { level: 2, keys: ['a', 'b'] });
  assert.equal(s.levelOf('words'), 2);
  assert.deepEqual(s.recentOf('words'), ['a', 'b']);
  s.saveStation('words', 1, 60, { level: 1, keys: ['c'] });
  assert.deepEqual(s.load().stations.words, { stars: 3, bestPct: 100, level: 1 });
  assert.deepEqual(s.recentOf('words'), ['a', 'b', 'c']);
  s.saveStation('words', 3, 100); // the worksheet: no level change, no keys
  assert.equal(s.levelOf('words'), 1);
  assert.deepEqual(s.recentOf('words'), ['a', 'b', 'c']);
  assert.equal(s.levelOf('line'), 1);
  assert.deepEqual([...m.keys()].sort(), [KEY, 'other'].sort());
  assert.equal(m.get('other'), 'keep');
});

// ------------------------------------------------------------------ the rounds
test('every station and level, 200 seeds: right size, unique keys, solutions accepted, wrong answers rejected, material limits', () => {
  for (const st of STATIONS) for (const level of LEVELS) {
    for (const items of rounds(st.id, level)) {
      assert.equal(items.length, ROUND_SIZE[st.id], `${st.id} L${level}`);
      assert.equal(new Set(items.map((i) => i.key)).size, items.length, `${st.id} L${level}: duplicate keys`);
      for (const it of items) {
        const where = `${st.id} L${level} ${it.key}`;
        if (it.type === 'problem') {
          assert.equal(evaluate(it, solution(it, 0), 0).status, 'correct', where);
          assert.ok(it.r >= 1 && it.r <= 28, where);
          if (level < 3) assert.ok(it.a <= 9 && it.b <= 9, `${where}: the numbers stay below 1 before level 3`);
          else assert.ok(it.a >= 11 && it.a <= 19 && it.b <= 9, where);
          assert.equal(it.options.length, 3, where);
          continue;
        }
        assert.equal(evaluate(it, solution(it)).status, 'correct', where);
        if ('t' in it && it.type !== 'cmp') assert.ok(it.t >= 1 && it.t <= 59, where);
        if (it.type === 'lp' || it.type === 'lr') assert.ok(it.t >= 1 && it.t <= 19 && it.t !== 10, where);
        if (it.type === 'd2f' || it.type === 'f2d') assert.ok(it.d >= 1 && it.d <= 9, where);
        if (it.type === 'between') assert.ok(it.a >= 1 && it.b <= 59 && it.b - it.a >= 2 && it.b - it.a <= 4, where);
        if (it.type === 'cmp') for (const x of [it.a, it.b]) assert.ok(x.t >= 1 && x.t <= 50, where);
        if (it.type === 'lf') {
          const ticks = [...it.hints, ...it.blanks];
          assert.equal(new Set(ticks).size, ticks.length, where);
          assert.ok(ticks.every((t) => t >= 2 && t <= 18 && t !== 10), where);
          assert.equal(it.hints.length, level === 3 ? 1 : 2, `${where}: hints`);
          assert.equal(it.blanks.length, 3, where);
        }
        assert.ok(textOf(describeAnswer(it, solution(it))).length > 0);
      }
    }
  }
});

// a difficulty score per question, from what the level table says; the mean over 200 rounds must grow with the level
const isRepeat = (t) => t % 10 === Math.floor(t / 10);
const score = {
  words: (i) => (i.type === 'n2w' ? 1 : 0) + (i.t >= 10 ? 1 : 0) + ((isRepeat(i.t) || i.t % 10 >= 8 || (i.t >= 10 && i.t % 10 <= 5)) ? 1 : 0),
  pictures: (i) => (i.type === 'pic-id' ? (i.shape === 'two' ? 2 : 0) + (i.fill === 'scatter' ? 1 : 0) : (i.strips === 2 ? 2 : 0) + (i.t > 10 && i.t % 10 !== 0 ? 1 : 0)),
  line: (i) => (i.type === 'lf' ? (i.hints.length === 1 ? 5 : 3) : (Math.abs(i.t - 10) <= 3 ? 2 : 0) + (i.t > 10 ? 1 : 0)),
  fractions: (i) => ([1, 9, 2, 8].includes(i.d) ? 1 : 0),
  compare: (i) => {
    if (i.a.frac || i.b.frac) { const f = i.a.frac ? i.a : i.b; const d = f === i.a ? i.b : i.a; return 2 + (d.t === f.t ? 0 : 1) + (d.t > 10 ? 1 : 0); }
    if (i.a.text === i.b.text || i.a.t === i.b.t) return 0;
    if (i.a.text.includes('.') !== i.b.text.includes('.')) return 2;
    return Math.floor(i.a.t / 10) === Math.floor(i.b.t / 10) ? 2 : 3;
  },
  between: (i) => (i.b - i.a === 2 ? 2 : i.b - i.a === 3 ? 1 : 0) + (i.b - i.a === 2 && crosses(i.a, i.b) ? 1 : 0) + (i.a <= 5 || i.b >= 55 ? 1 : 0) + (i.a % 10 === 0 || i.b % 10 === 0 ? 1 : 0),
  problems: (i) => (i.a >= 10 ? 3 : 0) + (i.op === '+' && i.r > 10 ? 2 : 0) + (i.op === '-' && i.a > 10 && i.r < 10 ? 1 : 0),
};
// a round of fractions is harder when the directions are mixed (d2f next to f2d) as well as when it has the confusing digits
const roundScore = {
  fractions: (items) => (2 * items.filter((it, k) => k && it.type !== items[k - 1].type).length) / 7 + items.filter(score.fractions).length / items.length,
};
const mean = (id, level) => {
  const rs = rounds(id, level).map((items) => (roundScore[id] ? roundScore[id](items) : items.map(score[id]).reduce((s, x) => s + x, 0) / items.length));
  return rs.reduce((s, x) => s + x, 0) / rs.length;
};
test('each level is measurably harder than the one before (mean difficulty over 200 rounds, per station)', () => {
  for (const st of STATIONS) {
    const [a, b, c] = LEVELS.map((l) => mean(st.id, l));
    assert.ok(b - a > 0.15 && c - b > 0.15, `${st.id}: ${a.toFixed(2)} < ${b.toFixed(2)} < ${c.toFixed(2)}`);
  }
});

test('level specifics from the table: words, pictures, line, fractions, compare, between, problems', () => {
  const all = (id, level) => rounds(id, level).flat();
  // words: level 3 is mostly writing in words, level 2 has the reversal pairs (2.5 / 5.2) in the same round
  const share = (xs, f) => xs.filter(f).length / xs.length;
  assert.ok(share(all('words', 1), (i) => i.type === 'n2w') === 0.5);
  assert.ok(share(all('words', 3), (i) => i.type === 'n2w') === 0.75);
  assert.ok(share(all('words', 1), (i) => i.t < 10) < 0.3, 'level 1: fewer 0.x numbers than the old 40%');
  for (const items of rounds('words', 2)) {
    const ts = items.map((i) => i.t);
    assert.ok(ts.filter((t) => ts.includes((t % 10) * 10 + Math.floor(t / 10)) && t % 10 !== Math.floor(t / 10)).length >= 4, 'two reversal pairs in the round');
  }
  // pictures: no easy "run" pictures at any level; level 3 only two wholes, scattered
  for (const l of LEVELS) assert.ok(all('pictures', l).filter((i) => i.type === 'pic-id').every((i) => i.fill === 'scatter'));
  assert.ok(all('pictures', 3).every((i) => (i.type === 'pic-id' ? i.shape === 'two' : i.strips === 2)));
  // line: level 3 has one given number; levels 1 and 2 have two
  assert.ok(all('line', 3).filter((i) => i.type === 'lf').length === SEEDS * 3);
  assert.ok(all('line', 3).filter((i) => i.type !== 'lf').every((i) => [7, 8, 9, 11, 12, 13].includes(i.t)), 'level 3: next to 1');
  // fractions: 0.5 / 5/10 in every level 2 round; directions are mixed from level 2
  for (const items of rounds('fractions', 2)) assert.ok(items.some((i) => i.d === 5));
  const switches = (items) => items.filter((it, k) => k && it.type !== items[k - 1].type).length;
  const mix = (l) => rounds('fractions', l).reduce((s, r) => s + switches(r), 0) / SEEDS;
  assert.ok(mix(1) <= 1 && mix(2) > 2 && mix(3) > 2, `direction switches per round: ${mix(1)} ${mix(2)} ${mix(3)}`);
  // compare: level 2 has 3 fraction-against-decimal questions, level 3 has 4
  for (const [l, n] of [[1, 2], [2, 3], [3, 4]]) for (const items of rounds('compare', l)) assert.equal(items.filter((i) => i.a.frac || i.b.frac).length, n);
  // between: level 1 gap 3-4, levels 2 and 3 gap 2; level 3 always has 2 crossings of a whole and 3 with a whole as an end
  assert.ok(all('between', 1).every((i) => [3, 4].includes(i.b - i.a)));
  assert.ok(all('between', 2).every((i) => i.b - i.a === 2));
  for (const items of rounds('between', 3)) { assert.ok(items.every((i) => i.b - i.a === 2)); assert.equal(items.filter((i) => crosses(i.a, i.b)).length, 2); assert.equal(items.filter((i) => i.a % 10 === 0 || i.b % 10 === 0).length, 3); }
  // problems: level 1 = the original range without 0.1 (a little harder), level 2 sums cross 1, level 3 numbers with a whole
  assert.ok(all('problems', 1).every((i) => i.a >= 2 && i.b >= 2 && (i.op === '+' || i.a - i.b >= 2)));
  assert.ok(all('problems', 2).filter((i) => i.op === '-').every((i) => i.a >= 6 && i.b >= 2 && i.a - i.b >= 3));
  assert.ok(all('problems', 2).filter((i) => i.op === '+').every((i) => i.r > 10));
  assert.ok(all('problems', 3).filter((i) => i.op === '-').every((i) => i.a > 10 && i.r < 10 && i.r >= 1));
});

test('questions of the last round are not repeated (every station and level)', () => {
  for (const st of STATIONS) for (const level of LEVELS) {
    let overlap = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const last = practiceRound(st.id, seed, { level }).map((i) => i.key);
      const next = practiceRound(st.id, seed + 1000, { level, recent: last }).map((i) => i.key);
      assert.equal(next.length, ROUND_SIZE[st.id]);
      overlap += next.filter((k) => last.includes(k)).length;
    }
    // the crossing questions of between level 2 are only 5 keys: a repeat is the fallback there, but rare
    if (st.id === 'between' && level === 2) assert.ok(overlap < 60, `${st.id} L${level}: ${overlap}`);
    else assert.equal(overlap, 0, `${st.id} L${level}: ${overlap} repeated keys`);
  }
});

test('questions of the last two rounds are not repeated where the pool allows it', () => {
  for (const [id, level] of [['words', 1], ['words', 3], ['compare', 2], ['problems', 2], ['pictures', 2], ['line', 1], ['between', 1]]) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const r1 = practiceRound(id, seed, { level }).map((i) => i.key);
      const r2 = practiceRound(id, seed + 500, { level, recent: r1 }).map((i) => i.key);
      const r3 = practiceRound(id, seed + 900, { level, recent: [...r1, ...r2] }).map((i) => i.key);
      assert.deepEqual(r3.filter((k) => r1.includes(k) || r2.includes(k)), [], `${id} L${level} seed ${seed}`);
    }
  }
});

test('with a recent list that covers the whole pool, a round is still produced (the repeat is the fallback)', () => {
  const everything = [];
  for (let seed = 1; seed <= 300; seed += 1) for (const i of practiceRound('between', seed, { level: 3 })) everything.push(i.key);
  const items = practiceRound('between', 9, { level: 3, recent: everything });
  assert.equal(items.length, 8);
});

test('rounds without options behave as before: level 1, same seed = same round', () => {
  assert.deepEqual(practiceRound('compare', 77).map((i) => i.key), practiceRound('compare', 77, { level: 1 }).map((i) => i.key));
  assert.notDeepEqual(practiceRound('compare', 77, { level: 1 }).map((i) => i.key), practiceRound('compare', 77, { level: 3 }).map((i) => i.key));
});

// ------------------------------------------------------------------ word problem, the exercise box by box
const take = buildItem({ type: 'problem', tpl: 3, a: 9, b: 3 }, mulberry32(1)); // 0.9 - 0.3 = 0.6
const add = buildItem({ type: 'problem', tpl: 1, a: 9, b: 3 }, mulberry32(1)); // 0.9 + 0.3 = 1.2
const T = (html) => textOf(html);
const ans = (n1, op, n2, res) => ({ n1, op, n2, res });

test('problem phase 0: addition is right in both orders, subtraction only with the bigger number first', () => {
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.2')).status, 'correct');
  assert.equal(evaluate(add, ans('0.3', '+', '0.9', '1.2')).status, 'correct');
  assert.equal(evaluate(add, ans('0.3', '+', '0.9', '1.2')).status, 'correct');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.2')).status, 'correct');
  assert.equal(evaluate(take, ans('0.9', '-', '0.3', '0.6')).status, 'correct');
  const rev = evaluate(take, ans('0.3', '-', '0.9', '0.6'));
  assert.deepEqual([rev.status, rev.kind], ['wrong', 'order']);
  assert.equal(evaluate(take, ans(9, '-', 3, '0.6')).status, 'correct', 'tenths counts are still understood');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.2')).status, 'correct');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.20')).status, 'format');
  assert.equal(evaluate(add, ans('0.9', '+', '.3', '1.2')).status, 'format', 'a badly written number is not an attempt');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1')).status, 'wrong');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.0')).status, 'wrong');
  assert.equal(evaluate(add, ans('0.9', '+', '0.3', '1.3')).kind, 'result');
});

test('problem phase 0: every kind of mistake has its own result, marks and hint', () => {
  const cases = [
    [add, ans('0.9', '-', '0.3', '0.6'), 'sign', [true, false, true, false], 'בדקי: חיבור או חיסור? כשמחפשים את הכול ביחד, מחברים.'],
    [take, ans('0.9', '+', '0.3', '1.2'), 'sign', [true, false, true, false], 'בדקי: חיבור או חיסור? כשמחפשים מה נשאר, מחסרים.'],
    [add, ans('0.9', '+', '0.4', '1.3'), 'operands', [true, true, false, false], 'בדקי שוב את המספרים שבסיפור.'],
    [take, ans('0.8', '-', '0.3', '0.5'), 'operands', [false, true, true, false], 'בדקי שוב את המספרים שבסיפור.'],
    [add, ans('0.9', '+', '0.9', '1.8'), 'operands', [true, true, false, false], 'בדקי שוב את המספרים שבסיפור.'],
    [take, ans('0.3', '-', '0.9', '0.6'), 'order', [false, true, false, true], 'בחיסור מתחילים מהמספר הגדול.'],
    [take, ans('0.9', '-', '0.3', '0.7'), 'result', [true, true, true, false], 'התרגיל נכון! בדקי שוב את החישוב.'],
    [add, ans('0.3', '+', '0.9', '1.1'), 'result', [true, true, true, false], 'התרגיל נכון! בדקי שוב את החישוב.'],
  ];
  for (const [item, a, kind, marks, text] of cases) {
    const r = evaluate(item, a);
    assert.equal(r.status, 'wrong', JSON.stringify(a));
    assert.equal(r.kind, kind, JSON.stringify(a));
    assert.deepEqual(r.marks, marks, JSON.stringify(a));
    assert.equal(T(hint(item, a, 0)), text, JSON.stringify(a));
  }
  assert.equal(T(explain(add, null, 0)), '9 עשיריות ועוד 3 עשיריות זה 12 עשיריות, כלומר 1.2. 10 עשיריות הן שלם אחד.');
});

test('problem phase 0: the answer shown in a summary may hold text boxes', () => {
  assert.equal(T(describeAnswer(add, ans('0.9', '+', '0.3', '1.2'), 0)), '0.9 + 0.3 = 1.2');
  assert.equal(T(describeAnswer(take, ans('0.9', '-', '', '0.6'), 0)), '0.9 − □ = 0.6');
  assert.equal(T(describeAnswer(take, ans(9, '-', 3, '0.6'), 0)), '0.9 − 0.3 = 0.6');
  assert.equal(fmt(9), '0.9');
});

test('every problem of every level: the solution is accepted and each wrong box is marked', () => {
  for (const level of LEVELS) for (const items of rounds('problems', level).slice(0, 60)) for (const it of items) {
    const s = solution(it, 0);
    assert.equal(evaluate(it, { ...s, n1: fmt(s.n1), n2: fmt(s.n2) }).status, 'correct');
    const wrongSign = evaluate(it, { ...s, op: s.op === '+' ? '-' : '+' });
    assert.equal(wrongSign.kind, 'sign');
    assert.equal(wrongSign.marks[1], false);
  }
});

test('word-problem sentence options are always 3 real, different numbers at every level (no NaN, never the right one twice)', async () => {
  const { mockRound, worksheetRound } = await import('../js/engine/stations.js');
  const items = [];
  for (let seed = 1; seed <= 400; seed += 1) {
    for (const level of [1, 2, 3]) items.push(...practiceRound('problems', seed, { level, recent: [] }));
    items.push(...mockRound(seed).filter((i) => i.type === 'problem'));
  }
  items.push(...worksheetRound('problems'));
  for (const it of items) {
    const texts = it.options.map((o) => textOf(o.html));
    assert.equal(texts.length, 3);
    for (const t of texts) assert.doesNotMatch(t, /NaN|undefined|null/, `${it.key}: ${t}`);
    const nums = texts.map((t) => t.match(/\d+(\.\d)?/)[0]);
    assert.equal(new Set(nums).size, 3, `${it.key}: ${nums}`);
    assert.equal(it.options.filter((o) => o.kind === 'correct').length, 1);
    assert.equal(nums[it.options.findIndex((o) => o.kind === 'correct')], fmt(it.r), `${it.key}`);
  }
});

test('consecutive practice rounds do not repeat questions (fractions level 2 keeps 0.5 in every round on purpose)', async () => {
  const { pushRecent } = await import('../js/engine/levels.js');
  for (const { id } of STATIONS) for (const level of [1, 2, 3]) {
    let recent = []; let prev = new Set(); let worst = 0;
    for (let r = 0; r < 120; r += 1) {
      const keys = practiceRound(id, 5000 + r * 13, { level, recent }).map((i) => i.key);
      worst = Math.max(worst, keys.filter((k) => prev.has(k)).length);
      prev = new Set(keys); recent = pushRecent(recent, keys);
    }
    assert.ok(worst <= (id === 'fractions' && level === 2 ? 1 : 0), `${id} L${level}: ${worst} repeated`);
  }
});
