import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWords } from '../js/engine/hebrewNumbers.js';
import { makeRound, makeSimilar, makeRng, smallest, largest, ROUND_SIZE, SKILLS_BY_STATION } from '../js/engine/generators.js';
import { check, TAG_TIPS } from '../js/engine/diagnose.js';
import { carries } from '../js/engine/visuals.js';
import { newState, applyRound, isUnlocked, recordAnswer, skillSummary, starsFor, createStore, currentStation } from '../js/state.js';
import { SKILL_NAMES, STATIONS } from '../js/data/stations.js';
import { ITEMS } from '../js/assets.js';

test('number words match the review sheet', () => {
  assert.equal(toWords(600700000), 'שש מאות מיליון ושבע מאות אלף');
  assert.equal(toWords(600000700), 'שש מאות מיליון ושבע מאות');
  assert.equal(toWords(3820000), 'שלושה מיליון שמונה מאות ועשרים אלף');
  assert.equal(toWords(3000820), 'שלושה מיליון שמונה מאות ועשרים');
  assert.equal(toWords(7000142), 'שבעה מיליון מאה ארבעים ושתיים');
  assert.equal(toWords(15275008), 'חמישה עשר מיליון מאתיים שבעים וחמישה אלף ושמונה');
  assert.equal(toWords(9000070), 'תשעה מיליון ושבעים');
  assert.equal(toWords(26837400), 'עשרים ושישה מיליון שמונה מאות שלושים ושבעה אלף וארבע מאות');
});

test('number words: small forms', () => {
  assert.equal(toWords(1000), 'אלף');
  assert.equal(toWords(2000), 'אלפיים');
  assert.equal(toWords(6173), 'ששת אלפים מאה שבעים ושלוש');
  assert.equal(toWords(10000), 'עשרת אלפים');
  assert.equal(toWords(11000), 'אחד עשר אלף');
  assert.equal(toWords(18755), 'שמונה עשר אלף שבע מאות חמישים וחמש');
  assert.equal(toWords(2000000), 'שני מיליון');
  assert.equal(toWords(1000001), 'מיליון ואחת');
  assert.equal(toWords(12), 'שתים עשרה');
  assert.equal(toWords(20), 'עשרים');
});

test('smallest and largest number from the sheet digits', () => {
  assert.equal(smallest([9, 0, 8, 8, 2, 9, 9]), '2088999');
  assert.equal(largest([9, 0, 8, 8, 2, 9, 9]), '9998820');
  assert.equal(smallest([3, 3, 5, 5, 1, 1, 7]), '1133557');
  assert.equal(largest([3, 5, 1, 4, 2, 6, 8]), '8654321');
  assert.equal(smallest([0, 0, 5, 3]), '3005');
});

test('carry row', () => {
  assert.deepEqual(carries([4875, 9634]), [1, 1, 1, 0, 0]); // 14,509
  assert.deepEqual(carries([108, 15467, 2369]), [0, 0, 1, 2, 0]); // 17,944
});

test('every station makes 8 well-formed, self-consistent questions', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = makeRng(seed);
    for (const st of STATIONS) {
      const round = makeRound(st.id, rng);
      assert.equal(round.length, ROUND_SIZE);
      for (const q of round.concat(round.map((x) => makeSimilar(x, rng)))) {
        assert.equal(q.station, st.id);
        assert.ok(SKILLS_BY_STATION[st.id].includes(q.skill), `skill ${q.skill}`);
        assert.ok(SKILL_NAMES[q.skill]);
        assert.equal(q.hints.length, 3);
        assert.ok(q.solution && q.prompt);
        assert.equal(check(q, q.answer).correct, true, `station ${st.id} ${q.skill}`);
        if (q.type === 'words') assert.ok(q.answer.every((t) => q.tiles.includes(t)) && q.tiles.length === q.answer.length + 2);
        if (q.type === 'digits') assert.equal(q.answer.length, q.tiles.length);
        if (q.type === 'order') assert.notDeepEqual(q.tiles, q.answer);
        if (q.type === 'sequence') assert.ok(q.answer.every((n) => n > 0));
        if (q.type === 'number' || q.type === 'vadd') assert.ok(Number.isInteger(q.answer) && q.answer >= 0);
      }
    }
  }
});

test('sheet items are solved correctly', () => {
  const find = (station, pred) => {
    for (let seed = 1; seed < 400; seed++) {
      const q = makeRound(station, makeRng(seed)).find(pred);
      if (q) return q;
    }
    throw new Error('item not found');
  };
  assert.equal(find(2, (q) => q.data.n === 7000142).answer, 7000000);
  assert.equal(find(2, (q) => q.data.n === 15275008 && q.skill === 'value').answer, 70000);
  assert.equal(find(4, (q) => q.data.shown === 9000070).answer, 9000069);
  assert.equal(find(4, (q) => q.data.shown === 15600).answer, 15599);
  assert.equal(find(4, (q) => q.data.shown === 18755).answer, 18756);
  assert.equal(find(4, (q) => q.data.shown === 6500128).answer, 6500127);
  assert.deepEqual(find(5, (q) => q.answer[0] === 650209).answer, [650209, 650290, 650902, 652900, 695020]);
  assert.deepEqual(find(6, (q) => q.data.shown?.[0] === 2992).answer, [2998, 3000, 3002]);
  assert.deepEqual(find(6, (q) => q.data.shown?.[0] === 6173 && q.data.step === 1001).answer, [9176, 10177, 11178]);
  assert.deepEqual(find(6, (q) => q.data.shown?.[0] === 55200).answer, [25200, 15200, 5200]);
  assert.equal(find(7, (q) => q.data.addends[0] === 108).answer, 17944);
  assert.equal(find(7, (q) => q.data.addends[0] === 4875).answer, 14509);
});

test('mistakes are classified by kind', () => {
  const rng = makeRng(7);
  const byData = (station, pred) => { for (let s = 1; s < 400; s++) { const q = makeRound(station, makeRng(s)).find(pred); if (q) return q; } };
  const value = byData(2, (q) => q.data.n === 7000142);
  assert.equal(check(value, 7).tag, 'digit-not-value');
  assert.equal(check(value, 700).tag, 'wrong-place');
  const prev = byData(4, (q) => q.data.shown === 15600);
  assert.equal(check(prev, 15601).tag, 'direction');
  assert.equal(check(prev, 15500).tag, 'borrow');
  const order = makeRound(5, rng)[0];
  assert.equal(check(order, order.answer.slice().reverse()).tag, 'descending');
  const seq = byData(6, (q) => q.data.shown?.[0] === 2992);
  assert.equal(check(seq, [2998, 2910, 2912]).tag, 'crossing');
  assert.equal(check(seq, [2990, 2988, 2986]).tag, 'seq-direction');
  assert.equal(check(seq, [2999, 3002, 3005]).tag, 'wrong-step');
  const add = byData(7, (q) => q.data.addends[0] === 4875);
  assert.equal(check(add, 3409).tag, 'carry');
  const add3 = byData(7, (q) => q.data.addends[0] === 108);
  assert.equal(check(add3, 15575).tag, 'missing-addend');
  const build = byData(3, (q) => q.data.digits.includes(0) && q.data.mode === 'min');
  assert.equal(check(build, build.data.digits.slice().sort().join('')).tag, 'leading-zero');
  const w2d = byData(1, (q) => q.answer === 600000700);
  assert.equal(check(w2d, 600700).tag, 'zeros');
  for (const q of [value, prev, order, seq, add, add3, build, w2d]) assert.equal(check(q, q.answer).tag, null);
  for (const tip of Object.values(TAG_TIPS)) assert.ok(tip.length > 10);
});

test('unlock at 60%, bonus at 80%, special prize at 100%, nothing is lost', () => {
  const s = newState();
  assert.equal(isUnlocked(s, 1), true);
  assert.equal(isUnlocked(s, 2), false);
  let r = applyRound(s, 1, 4, 8); // 50%
  assert.equal(r.passed, false); assert.equal(isUnlocked(s, 2), false); assert.equal(r.unlockedNext, null);
  r = applyRound(s, 1, 5, 8); // 62.5%
  assert.equal(r.passed, true); assert.equal(r.unlockedNext, 2); assert.equal(isUnlocked(s, 2), true); assert.deepEqual(r.newItems, []);
  r = applyRound(s, 1, 7, 8); // 87.5%
  assert.deepEqual(r.newItems, ['collect-crystal']); assert.equal(r.stars, 2); assert.equal(r.unlockedNext, null);
  r = applyRound(s, 1, 8, 8);
  assert.deepEqual(r.newItems, ['item-backpack']); assert.equal(r.stars, 3);
  r = applyRound(s, 1, 0, 8); // a bad round later
  assert.equal(s.stations[1].best, 1); assert.equal(s.items.length, 2); assert.equal(isUnlocked(s, 2), true);
  assert.equal(starsFor(0.59), 0); assert.equal(starsFor(0.6), 1); assert.equal(starsFor(0.8), 2);
  assert.equal(currentStation(s), 2);
});

test('character grows after 3 and 7 passed stations and never shrinks', () => {
  const s = newState();
  applyRound(s, 1, 5, 8); applyRound(s, 2, 5, 8);
  assert.equal(s.stage, 1);
  assert.equal(applyRound(s, 3, 5, 8).evolvedTo, 2);
  for (const id of [4, 5, 6]) applyRound(s, id, 8, 8);
  assert.equal(s.stage, 2);
  const last = applyRound(s, 7, 6, 8);
  assert.equal(last.evolvedTo, 3); assert.equal(last.finishedAll, true);
  applyRound(s, 7, 0, 8);
  assert.equal(s.stage, 3);
  for (const st of STATIONS) { assert.ok(ITEMS[st.bonus]); assert.ok(ITEMS[st.special]); }
});

test('mastery needs several independent answers over more than one round', () => {
  const s = newState();
  recordAnswer(s, 'value', { solved: true, independent: true, hints: 0 });
  assert.equal(skillSummary(s, 'value').level, 'practicing');
  for (let i = 0; i < 6; i++) recordAnswer(s, 'value', { solved: true, independent: true, hints: 0 });
  assert.equal(skillSummary(s, 'value').level, 'practicing'); // still a single round
  s.roundCount += 1;
  recordAnswer(s, 'value', { solved: true, independent: false, hints: 2 });
  const sum = skillSummary(s, 'value');
  assert.equal(sum.level, 'mastered'); assert.equal(sum.hints, 2); assert.equal(sum.success, 1); assert.ok(sum.independence < 1);
  assert.equal(skillSummary(s, 'order').level, 'new');
});

test('save and load through an adapter', () => {
  let disk = null;
  const adapter = { load: () => disk && JSON.parse(disk), save: (st) => { disk = JSON.stringify(st); return true; } };
  const a = createStore(adapter);
  a.state.character = 'wizard';
  applyRound(a.state, 1, 8, 8);
  a.save();
  const b = createStore(adapter);
  assert.equal(b.state.character, 'wizard');
  assert.equal(b.state.stations[1].best, 1);
  assert.deepEqual(b.state.items, ['collect-crystal', 'item-backpack']);
  b.state.character = 'warrior'; // switching character keeps progress
  b.save();
  assert.equal(createStore(adapter).state.items.length, 2);
});
