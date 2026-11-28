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

// A round saved before the teacher's answer (no long division, no composite-shape area) holds questions of the old forms.
// They must still load and be played to the end; no new question of a removed skill is ever made.
test('a round saved with an old long-division question and a removed skill (ap-lst) still loads and plays', async () => {
  const { check } = await import('../js/engine/diagnose.js');
  const { makeExamSimilar } = await import('../js/engine/exam/index.js');
  const common = { station: 105, tier: 3 };
  const oldDiv = {
    ...common, key: 'op-div|3157|13', skill: 'op-div', type: 'pair', labels: ['מנה', 'שארית'], answer: [242, 11],
    misses: [{ value: [241, 24], tag: 'ops-rem-big' }, { value: [11, 242], tag: 'ops-div-swap' }],
    prompt: 'חשבי בחילוק ארוך. כתבי את המנה ואת השארית (אם אין שארית, כתבי 0).', show: '<span class="num" dir="ltr">3,157 : 13</span>',
    hints: ['כשהמחלק דו-ספרתי, מתחילים מהספרות הראשונות.', 'הכפולות של 13: 13, 26 <pre dir="ltr">??? 13|3157</pre>', 'דוגמה: 3157 : 13'],
    solution: '<pre dir="ltr">242\n13|3157</pre><p>מנה: 242, שארית: 11.</p>',
  };
  const oldArea = {
    station: 112, tier: 3, key: 'ap-lst|10,9,4,5', skill: 'ap-lst', type: 'steps',
    steps: [{ prompt: 'מה השטח של המלבן התחתון, בסמ"ר?', type: 'number' }, { prompt: 'מה השטח של המלבן העליון, בסמ"ר?', type: 'number' }, { prompt: 'מה השטח של כל הצורה, בסמ"ר?', type: 'number' }],
    answer: [40, 25, 65], prompt: 'הקו המקווקו מחלק את הצורה לשני מלבנים.', show: '<svg></svg>',
    hints: ['לכל מלבן מחשבים שטח בנפרד.', 'הגובה של המלבן העליון הוא ההפרש.', 'דוגמה על מספרים אחרים: 9 + 10 = 19.'], solution: '<p>40 + 25 = 65</p>',
  };
  for (const [q, station] of [[oldDiv, 105], [oldArea, 112]]) {
    const round = { stationId: station, questions: [q], results: [{ status: 'todo' }], idx: 0, followUp: null };
    // an exam round may hold any number of questions up to 20, so one old question is a valid round
    saveRound(round);
    const back = loadRound(station);
    assert.ok(back, `${q.skill} loads`);
    assert.deepEqual(back.questions[0], q);
    assert.equal(check(back.questions[0], q.answer).correct, true, `${q.skill} accepts its answer`);
    assert.equal(check(back.questions[0], q.type === 'pair' ? [1, 1] : [1, 1, 1]).correct, false);
    if (q.skill === 'op-div') assert.equal(check(q, [241, 24]).tag, 'ops-rem-big', 'the old mistake tags still work');
    // the "similar question" after a worked example comes from a skill that exists today
    const similar = makeExamSimilar(back.questions[0], makeRng(3));
    assert.equal(similar.station, station);
    assert.ok(similar.key !== q.key);
    assert.equal(check(similar, similar.answer).correct, true);
  }
  clearRound();
});
