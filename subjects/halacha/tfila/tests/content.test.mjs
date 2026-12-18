// בדיקות תוכן (בלי דפדפן): node --test tests/content.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeState } from '../js/state.js';
import { TOPICS, QUESTIONS, BRACHOT13, EXTRA4, NINETEEN, WHERE, OPEN, TF, TFILOT, bank, byKind } from '../js/content.js';

test('every question has a, w (3+ plausible wrong options), why, src and a known topic', () => {
  assert.ok(QUESTIONS.length >= 100, `only ${QUESTIONS.length} questions`);
  for (const q of QUESTIONS) {
    const id = `${q.topic}: ${q.q}`;
    assert.ok(q.q?.trim() && q.a?.trim(), `empty q/a: ${id}`);
    assert.ok(q.topic in TOPICS, `unknown topic: ${id}`);
    assert.ok(Array.isArray(q.w) && q.w.length >= 3, `needs 3+ wrong options: ${id}`);
    assert.ok(!q.w.includes(q.a), `answer appears in wrong options: ${id}`);
    assert.equal(new Set(q.w).size, q.w.length, `duplicate wrong options: ${id}`);
    assert.ok(q.w.every((x) => typeof x === 'string' && x.trim()), `blank wrong option: ${id}`);
    assert.ok(q.why?.trim().length > 5, `missing why: ${id}`);
    assert.ok(q.src?.trim(), `missing src: ${id}`);
  }
});

test('question texts are unique (the quiz tracks first-try answers by text)', () => {
  const texts = QUESTIONS.map((q) => q.q);
  assert.equal(new Set(texts).size, texts.length);
});

test('every station 1-5 has at least 8 child-visible multiple-choice questions, and the exam can draw 4 from each', () => {
  for (const [t, info] of Object.entries(TOPICS)) {
    assert.ok(bank(t).length >= (t === 'where' ? 8 : 8), `${t} has ${bank(t).length}`);
    if (t !== 'where') assert.ok(bank(t).length >= 4, t);
    assert.ok(info.station >= 1 && info.station <= 6);
  }
  assert.equal(new Set(Object.values(TOPICS).map((x) => x.station)).size, 6);
});

test('unsure questions are never in the child-visible bank', () => {
  assert.ok(QUESTIONS.some((q) => q.unsure), 'expected some unsure items');
  for (const t of Object.keys(TOPICS)) {
    assert.ok(bank(t).every((q) => !q.unsure && !q.kind));
    assert.ok(byKind(t, 'calc').every((q) => !q.unsure));
  }
});

test('13 unique blessings, numbered 1..13, each with an action, an icon and an explanation', () => {
  assert.equal(BRACHOT13.length, 13);
  assert.equal(new Set(BRACHOT13.map((b) => b.text)).size, 13);
  assert.deepEqual(BRACHOT13.map((b) => b.n), [...Array(13).keys()].map((i) => i + 1));
  for (const b of BRACHOT13) assert.ok(b.icon && b.action && b.why, b.text);
  assert.equal(EXTRA4.length, 4);
  assert.equal(new Set([...BRACHOT13.map((b) => b.text), ...EXTRA4.map((e) => e.text)]).size, 17);
});

test('the action game has one question per blessing, and its answer is that blessing', () => {
  const act = byKind('brachot', 'action');
  assert.equal(act.length, 13);
  for (const b of BRACHOT13) {
    const q = act.find((x) => x.a === b.text);
    assert.ok(q, b.text);
    assert.ok(q.q.includes(b.action), b.action);
    assert.equal(q.w.length, 12);
  }
});

test('19 blessings = 3 shevach + 13 bakasha + 3 hoda; the 12 requests are 6 private + 6 klal', () => {
  assert.equal(NINETEEN.length, 19);
  const count = (f) => NINETEEN.filter(f).length;
  assert.equal(count((b) => b.part === 'shevach'), 3);
  assert.equal(count((b) => b.part === 'bakasha'), 13);
  assert.equal(count((b) => b.part === 'hoda'), 3);
  assert.equal(count((b) => b.scope === 'private'), 6);
  assert.equal(count((b) => b.scope === 'klal'), 6);
  assert.equal(count((b) => b.scope === 'all'), 1);
  assert.equal(new Set(NINETEEN.map((b) => b.name)).size, 19);
  assert.deepEqual(NINETEEN.map((b) => b.n), [...Array(19).keys()].map((i) => i + 1));
});

test('the arithmetic in the content is right', () => {
  const calc = byKind('forgot', 'calc');
  assert.equal(calc.length, 5);
  const ans = (q) => calc.find((c) => c.q.startsWith(q)).a;
  assert.equal(ans('19 × 3'), String(19 * 3));
  assert.equal(ans('7 × 4'), String(7 * 4));
  assert.equal(ans('100 − 57'), String(100 - 57));
  assert.equal(ans('57 − 28'), String(57 - 28));
  assert.equal(ans('ע = 70'), String(70 + 30));
  assert.equal(NINETEEN.length * 3, 57);
  assert.equal(7 * 4, 28);
  assert.equal(57 - 28, 29);
});

test('where-map: unique locations, known chapters, one question per row', () => {
  assert.equal(new Set(WHERE.map((r) => r.loc)).size, WHERE.length);
  for (const r of WHERE) {
    assert.ok(['ה', 'יג', 'יד', 'יז'].includes(r.ch), r.topic);
    assert.ok(r.loc.startsWith(`פרק ${r.ch} `), `${r.loc} vs chapter ${r.ch}`);
  }
  assert.equal(QUESTIONS.filter((q) => q.topic === 'where').length, WHERE.length);
});

test('open exam questions have where + sample answer; the true/false list has both values; prayers table is complete', () => {
  assert.equal(OPEN.length, 8);
  for (const o of OPEN) assert.ok(o.q && o.where && o.sample.length > 20, o.q);
  assert.equal(TF.length, 10);
  assert.ok(TF.some((t) => t.t) && TF.some((t) => !t.t));
  for (const t of TF) assert.ok(t.s && t.why, t.s);
  assert.equal(TFILOT.length, 4);
  assert.equal(TFILOT.filter((t) => t.av).length, 3);
});

test('the correct answer is not (almost) always the longest option, per topic (kids guess by length)', () => {
  for (const t of Object.keys(TOPICS)) {
    const qs = QUESTIONS.filter((q) => q.topic === t && q.kind !== 'action');
    const longest = qs.filter((q) => q.a.length > Math.max(...q.w.map((x) => x.length)));
    assert.ok(longest.length / qs.length <= 0.4, `${t}: answer is the longest in ${longest.length}/${qs.length}`);
  }
});

test('every why explains (not just repeats the answer) and mentions more than a few words', () => {
  for (const q of QUESTIONS) {
    assert.ok(q.why.length >= 40, `why too short: ${q.q} => ${q.why}`);
    assert.notEqual(q.why.replace(/[.]/g, ''), q.a, q.q);
  }
});

test('saved state is normalized: garbage never throws and stars stay integers 0..3', () => {
  const empty = { stars: {}, exam: null, exam2: null };
  for (const raw of ['not json{{', '{}', '{"stars":null}', '5', '[]', 'null', null, '"x"', '{"exam":5,"exam2":[]}']) assert.deepEqual(normalizeState(raw), empty, String(raw));
  assert.deepEqual(normalizeState('{"stars":{"1":99,"2":-5,"3":2.7,"x":3,"4":"a","5":null}}').stars, { 1: 3, 2: 0, 3: 2 });
  const ok = normalizeState('{"stars":{"6":3},"exam":{"score":95,"at":5},"exam2":{"ok":7,"total":8,"at":6}}');
  assert.deepEqual(ok, { stars: { 6: 3 }, exam: { score: 95, at: 5 }, exam2: { ok: 7, total: 8, at: 6 } });
  assert.equal(normalizeState('{"exam":{"score":500}}').exam, null);
  assert.equal(normalizeState('{"exam2":{"ok":9,"total":8}}').exam2, null);
});
