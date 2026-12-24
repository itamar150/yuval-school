import test from 'node:test';
import assert from 'node:assert/strict';
import { IDS, POOLS, sheetItems, sheetRound, practiceRound, mockRound, freshLeft, solution, evaluate, hint, explain, mixedItem, partItem } from '../js/engine/stations.js';
import { createStore, normalize, KEY } from '../js/store.js';
import { nextLevel } from '../js/engine/levels.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const all = (id) => [1, 2, 3].flatMap((l) => POOLS[id][l]);
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('every question is mathematically valid and its solution is accepted', () => {
  for (const id of IDS) for (const it of [...all(id), ...sheetItems(id)]) {
    assert.ok(it.n > 0 && it.n < it.d && gcd(it.n, it.d) === 1, it.key);
    if (id === 'part') { assert.ok(Number.isInteger(it.k) && it.q <= 100, it.key); assert.equal(Number(solution(it)[0]) * it.d, it.q * it.n, it.key); }
    else assert.equal(it.w * it.d + it.n, it.a, it.key);
    assert.equal(evaluate(it, solution(it)).status, 'correct', it.key);
    assert.ok(!/undefined|NaN/.test(explain(it)), it.key);
  }
});

test('sheets: 28, 28 and 20 questions, 4 parts in order; the practice never repeats them', () => {
  assert.deepEqual(IDS.map((id) => sheetItems(id).length), [28, 28, 20]);
  for (const id of IDS) {
    assert.deepEqual([0, 1, 2, 3].flatMap((p) => sheetRound(id, p).map((i) => i.key)), sheetItems(id).map((i) => i.key));
    const keys = new Set(sheetItems(id).map((i) => i.key));
    assert.equal(keys.size, sheetItems(id).length);
    assert.ok(all(id).every((i) => !keys.has(i.key)));
    assert.equal(new Set(all(id).map((i) => i.key)).size, all(id).length);
  }
  assert.equal(sheetItems('part')[0].q, 18);
  assert.equal(sheetRound('part', 0)[0].q, 18);
});

test('no question returns until all of the station were answered, at every level', () => {
  for (const id of IDS) for (const level of [1, 2, 3]) {
    let seen = [];
    const total = all(id).length;
    for (let r = 0; freshLeft(id, seen) >= 8; r += 1) {
      const keys = practiceRound(id, r, { level, seen }).map((i) => i.key);
      assert.equal(new Set(keys).size, 8);
      assert.ok(keys.every((k) => !seen.includes(k)), `${id} L${level} round ${r}`);
      seen = seen.concat(keys);
    }
    const left = total - seen.length;
    const last = practiceRound(id, 1, { level, seen }).map((i) => i.key);
    assert.equal(last.length, 8);
    assert.equal(last.filter((k) => !seen.includes(k)).length, left);
    assert.ok(last.filter((k) => seen.includes(k)).every((k) => seen.indexOf(k) < 8 - left), 'the oldest return first');
  }
});

test('mock: 7 + 7 + 6, no repeats inside or against the practice', () => {
  const seen = Object.fromEntries(IDS.map((id) => [id, []]));
  for (let s = 0; s < 15; s += 1) {
    const items = mockRound(s, (id) => seen[id]);
    assert.deepEqual(IDS.map((id) => items.filter((i) => i.type === id).length), [7, 7, 6]);
    for (const it of items) { assert.ok(!seen[it.type].includes(it.key), it.key); seen[it.type].push(it.key); }
  }
});

test('mock still has 20 different questions when everything was answered', () => {
  const items = mockRound(3, (id) => all(id).map((i) => i.key));
  assert.equal(new Set(items.map((i) => i.type + i.key)).size, 20);
});

test('checking: equal values, improper rest, wrong boxes', () => {
  const a = mixedItem('tomixed', 4, 1, 6);
  assert.equal(evaluate(a, ['4', '2', '12']).status, 'correct');
  assert.deepEqual(evaluate(a, ['3', '7', '6']), { status: 'wrong', marks: [false, false, true] });
  assert.deepEqual(evaluate(a, ['4', '1', '0']).marks, [true, true, false]);
  const b = mixedItem('tofrac', 1, 1, 2);
  assert.equal(evaluate(b, ['6', '4']).status, 'correct');
  assert.equal(evaluate(b, ['0', '0']).status, 'wrong');
});

test('hints name the mistake, are always clean text, and do not state the answer', () => {
  const p = (html) => html.replace(/<[^>]*>/g, '');
  const a = mixedItem('tomixed', 4, 1, 6);
  assert.match(p(hint(a, ['5', '1', '6'])), /6 × 5 = 30/);
  assert.match(p(hint(a, ['3', '7', '6'])), /לעוד שלם/);
  assert.match(p(hint(a, ['4', '1', '5'])), /המכנה לא משתנה/);
  assert.match(p(hint(a, ['4', '5', '6'])), /כמה חלקים נשארו/);
  const b = mixedItem('tofrac', 3, 5, 7);
  assert.match(p(hint(b, ['21', '7'])), /להוסיף גם את המונה/);
  assert.match(p(hint(b, ['8', '7'])), /לא מחברים/);
  const c = partItem(5, 6, 18);
  assert.match(p(hint(c, ['3'])), /רק שישית/);
  assert.match(p(hint(c, ['90'])), /לא חילקת/);
  for (const id of IDS) for (const it of all(id)) for (const v of [0, 1, 2, 5, 12, 40, 200, it.k, it.w, it.a, it.n]) {
    if (v === undefined) continue;
    const ans = solution(it).map(() => String(v));
    if (evaluate(it, ans).status === 'correct') continue;
    assert.ok(!/undefined|NaN/.test(hint(it, ans)), `${it.key} ${v}`);
  }
});

test('levels', () => {
  assert.deepEqual([8, 7, 6, 5, 4].map((c) => nextLevel(2, c, 8).level), [3, 3, 2, 2, 1]);
  assert.equal(nextLevel(3, 8, 8).level, 3);
  assert.equal(nextLevel(1, 0, 8).level, 1);
});

test('store: seen questions survive a new visit; broken data is ignored; blocked storage works in memory', () => {
  const s = memory();
  const one = createStore(s);
  one.markSeen('part', '2/3:12'); one.markSeen('part', '3/4:20'); one.markSeen('part', '2/3:12');
  one.saveStation('part', 2, 87.5, 2); one.markSheet('part', 1); one.markLesson('part'); one.saveMock(15, 1);
  one.saveStation('part', 1, 50);
  const two = createStore(s);
  assert.deepEqual(two.seenOf('part'), ['3/4:20', '2/3:12']);
  assert.deepEqual(two.load().stations.part, { stars: 2, bestPct: 88, level: 2 });
  assert.deepEqual([two.sheetsOf('part'), two.lessonSeen('part'), two.load().mock.best], [[1], true, 15]);
  assert.deepEqual([...s.m.keys()], [KEY]);
  for (const bad of ['', '{', 'null', '[]', '{"v":2}', '{"v":1,"seen":{"part":5},"stations":{"part":{"stars":9}},"sheets":{"part":[7,"x"]}}']) assert.doesNotThrow(() => normalize(bad));
  const boom = () => { throw new Error('x'); };
  const b = createStore({ getItem: boom, setItem: boom });
  b.markSeen('part', 'k');
  assert.deepEqual([b.seenOf('part'), b.persistent], [['k'], false]);
});
