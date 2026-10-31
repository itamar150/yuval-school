import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { makeRound, makeRng, makeSimilar, ROUND_SIZE } = await import('../js/engine/generators.js');
const { saveRound, loadRound, resumableRound, clearRound, isValidRound } = await import('../js/roundStore.js');

const fresh = (station = 3) => {
  const questions = makeRound(station, makeRng(11));
  return { stationId: station, questions, results: questions.map(() => ({ status: 'todo' })), idx: 0, followUp: null };
};

test('a round in progress comes back exactly as saved, for every kind of question', () => {
  for (let st = 1; st <= 7; st++) {
    const r = fresh(st);
    r.idx = 3;
    r.results[0].status = 'solved'; r.results[1].status = 'helped'; r.results[2].status = 'missed';
    r.followUp = makeSimilar(r.questions[2], makeRng(5));
    saveRound(r);
    const back = loadRound(st);
    assert.ok(back, `station ${st}`);
    assert.deepEqual(back.questions, r.questions);
    assert.deepEqual(back.results, r.results);
    assert.equal(back.idx, 3);
    assert.deepEqual(back.followUp, r.followUp);
  }
});

test('only another station, nothing answered yet, or finished rounds are not offered', () => {
  clearRound();
  saveRound(fresh(3));
  assert.equal(loadRound(4), null);
  assert.equal(resumableRound(3), null); // untouched round: nothing to continue
  const r = fresh(3); r.idx = 2; r.results[0].status = 'solved'; r.results[1].status = 'solved';
  saveRound(r);
  assert.equal(resumableRound(3).idx, 2);
  clearRound();
  assert.equal(loadRound(3), null);
});

test('a damaged or old saved round is ignored, never crashes', () => {
  const good = fresh(2); good.idx = 4;
  saveRound(good);
  const raw = JSON.parse(localStorage.getItem('mathquest.round'));
  const bad = [
    'garbage{', 'null', '[]', '{}',
    { ...raw, v: 2 }, { ...raw, stationId: 9 }, { ...raw, idx: 12 }, { ...raw, idx: -1 },
    { ...raw, questions: raw.questions.slice(1) },
    { ...raw, results: raw.results.map(() => ({ status: 'weird' })) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, hints: ['only one'] } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, skill: 'nope' } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'script' } : q)) },
    { ...raw, followUp: { type: 'number' } },
    { ...raw, savedAt: Date.now() - 4 * 24 * 3600 * 1000 },
  ];
  for (const b of bad) {
    localStorage.setItem('mathquest.round', typeof b === 'string' ? b : JSON.stringify(b));
    assert.equal(loadRound(2), null, typeof b === 'string' ? b : JSON.stringify(b).slice(0, 60));
  }
  assert.equal(isValidRound(raw), true);
  assert.equal(ROUND_SIZE, 8);
});
