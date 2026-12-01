import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, KEY, normalize } from '../js/store.js';

const fake = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) };
};

test('missing key starts from zero', () => {
  const s = createStore(fake());
  assert.deepEqual(s.load(), { v: 1, stations: {}, mock: { best: 0, stars: 0 }, lessons: {}, recent: {} });
  assert.equal(s.persistent, true);
});

test('corrupt JSON and unknown version start from zero and only overwrite this key', () => {
  for (const raw of ['{oops', 'null', '"x"', '{"v":2,"stations":{"words":{"stars":3,"bestPct":100}}}', '[]']) {
    const st = fake({ [KEY]: raw, other: 'keep', 'mathquest.save': '{"a":1}' });
    const s = createStore(st);
    assert.deepEqual(s.load().stations, {}, raw);
    s.saveStation('words', 2, 87.5);
    assert.deepEqual(JSON.parse(st.m.get(KEY)).stations.words, { stars: 2, bestPct: 88 });
    assert.equal(st.m.get('other'), 'keep');
    assert.equal(st.m.get('mathquest.save'), '{"a":1}');
    assert.deepEqual([...st.m.keys()].sort(), [KEY, 'mathquest.save', 'other'].sort());
  }
});

test('saves keep the best, never lower it', () => {
  const st = fake();
  const s = createStore(st);
  s.saveStation('line', 2, 88);
  s.saveStation('line', 1, 60);
  assert.deepEqual(s.load().stations.line, { stars: 2, bestPct: 88 });
  s.saveMock(14, 1);
  s.saveMock(9, 0);
  assert.deepEqual(s.load().mock, { best: 14, stars: 1 });
  s.saveMock(20, 3);
  assert.deepEqual(s.load().mock, { best: 20, stars: 3 });
});

test('invalid pieces are dropped, valid pieces kept', () => {
  const raw = JSON.stringify({ v: 1, stations: { words: { stars: 3, bestPct: 100 }, line: { stars: 9, bestPct: 5 }, nope: { stars: 1, bestPct: 1 } }, mock: { best: 99, stars: 1 } });
  const n = normalize(raw);
  assert.deepEqual(n.stations, { words: { stars: 3, bestPct: 100 } });
  assert.deepEqual(n.mock, { best: 0, stars: 0 });
});

test('blocked storage: no throw, flagged as not persistent, still works in memory', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const s = createStore(blocked);
  assert.doesNotThrow(() => s.load());
  assert.equal(s.persistent, false);
  assert.doesNotThrow(() => s.saveStation('words', 1, 60));
  assert.equal(s.persistent, false);
});

test('full storage: write fails quietly and sets the flag', () => {
  const st = fake();
  st.setItem = () => { throw new Error('quota'); };
  const s = createStore(st);
  s.load();
  assert.doesNotThrow(() => s.saveStation('words', 1, 60));
  assert.equal(s.persistent, false);
});

test('lessons: markLesson stores the seen flag in tenths.v1 only and survives saves', () => {
  const st = fake();
  const s = createStore(st);
  assert.equal(s.lessonSeen('pictures'), false);
  s.markLesson('pictures');
  assert.equal(s.lessonSeen('pictures'), true);
  assert.deepEqual(JSON.parse(st.m.get(KEY)).lessons, { pictures: true });
  s.saveStation('words', 2, 80);
  s.saveMock(10, 1);
  assert.deepEqual(s.load().lessons, { pictures: true });
  assert.deepEqual([...st.m.keys()], [KEY]);
});

test('lessons: the flag changes nothing in stars, bestPct or mock', () => {
  const s = createStore(fake());
  s.saveStation('line', 2, 88);
  const before = JSON.stringify({ st: s.load().stations, mock: s.load().mock });
  s.markLesson('line');
  s.markLesson('pictures');
  assert.equal(JSON.stringify({ st: s.load().stations, mock: s.load().mock }), before);
});

test('lessons: normalize keeps known ids with true, drops everything else, bad shapes give {}', () => {
  const base = { v: 1, stations: {}, mock: { best: 0, stars: 0 } };
  const n = (lessons) => normalize(JSON.stringify({ ...base, lessons })).lessons;
  assert.deepEqual(n({ pictures: true, words: true }), { words: true, pictures: true });
  assert.deepEqual(n({ pictures: true, nope: true, line: false, compare: 1, between: 'true' }), { pictures: true });
  for (const bad of [null, 'x', 5, [], [true], undefined]) assert.deepEqual(n(bad), {}, String(bad));
  assert.deepEqual(normalize(JSON.stringify(base)).lessons, {});
  assert.deepEqual(normalize('{oops').lessons, {});
});

test('lessons: corrupt lessons field does not hurt the stars', () => {
  const raw = JSON.stringify({ v: 1, stations: { words: { stars: 3, bestPct: 100 } }, mock: { best: 5, stars: 1 }, lessons: 'bad' });
  const n = normalize(raw);
  assert.deepEqual(n.stations, { words: { stars: 3, bestPct: 100 } });
  assert.deepEqual(n.mock, { best: 5, stars: 1 });
  assert.deepEqual(n.lessons, {});
});

test('lessons: unknown station id is ignored by markLesson', () => {
  const st = fake();
  const s = createStore(st);
  s.markLesson('mock');
  s.markLesson('zzz');
  assert.deepEqual(s.load().lessons, {});
});

test('lessons: blocked storage keeps the flag in memory for the visit', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const s = createStore(blocked);
  s.load();
  assert.doesNotThrow(() => s.markLesson('pictures'));
  assert.equal(s.lessonSeen('pictures'), true);
  assert.equal(s.persistent, false);
});
