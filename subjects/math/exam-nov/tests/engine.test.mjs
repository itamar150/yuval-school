import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWords } from '../js/engine/hebrewNumbers.js';
import { makeRound, makeSimilar, makeRng, smallest, largest, ROUND_SIZE, SKILLS_BY_STATION, builders as B } from '../js/engine/generators.js';
import { check, TAG_TIPS } from '../js/engine/diagnose.js';
import { carries } from '../js/engine/visuals.js';
import { newState, applyRound, isUnlocked, recordAnswer, skillSummary, starsFor, createStore, currentStation, sanitize, totalStars, merge, sparkles, isWearable } from '../js/state.js';
import { SKILL_NAMES, STATIONS } from '../js/data/stations.js';
import { ITEMS, WEAR, CHARACTERS } from '../js/assets.js';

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

test('questions built like the review sheet are solved correctly', () => {
  assert.equal(B.valueOfDigit(7000142, 6).answer, 7000000);
  assert.equal(B.valueOfDigit(15275008, 4).answer, 70000);
  assert.equal(B.neighbor(9000070, 'prev').answer, 9000069);
  assert.equal(B.neighbor(15600, 'prev').answer, 15599);
  assert.equal(B.neighbor(18755, 'fromPrev').answer, 18756);
  assert.equal(B.neighbor(6500128, 'fromNext').answer, 6500127);
  assert.deepEqual(B.ordering([650290, 652900, 695020, 650209, 650902], makeRng(1)).answer, [650209, 650290, 650902, 652900, 695020]);
  assert.deepEqual(B.sequence(2992, 2).answer, [2998, 3000, 3002]);
  assert.deepEqual(B.sequence(6173, 1001).answer, [9176, 10177, 11178]);
  assert.deepEqual(B.sequence(55200, -10000).answer, [25200, 15200, 5200]);
  assert.equal(B.addition([108, 15467, 2369]).answer, 17944);
  assert.equal(B.addition([4875, 9634]).answer, 14509);
  assert.equal(B.buildNumber([9, 0, 8, 8, 2, 9, 9], 'min').answer, '2088999');
  assert.equal(B.buildNumber([9, 0, 8, 8, 2, 9, 9], 'max').answer, '9998820');
});

test('rounds are fully generated: no repeated question inside a round, and rounds differ from each other', () => {
  const keyOf = (q) => JSON.stringify([q.skill, q.prompt, q.show, q.tiles, q.answer]);
  for (const st of STATIONS) {
    const seen = new Set();
    let repeated = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeRound(st.id, makeRng(seed * 7919));
      const keys = round.map(keyOf);
      assert.equal(new Set(keys).size, ROUND_SIZE, `station ${st.id} seed ${seed}`);
      for (const k of keys) { if (seen.has(k)) repeated += 1; seen.add(k); }
    }
    assert.ok(repeated <= 2, `station ${st.id}: ${repeated} questions repeated across 40 rounds`);
  }
});

test('station 1 has a "dropped the word thousand" question each round', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const q = makeRound(1, makeRng(seed))[0];
    assert.equal(q.skill, 'w2d');
    assert.ok(q.prompt.includes('אבל כתב במילים כך'));
    const m = Math.floor(q.answer / 1_000_000);
    assert.ok(m >= 1 && m <= 9 && q.answer % 1_000_000 >= 100 && q.answer % 1_000_000 < 1000);
  }
});

test('mistakes are classified by kind', () => {
  const value = B.valueOfDigit(7000142, 6);
  assert.equal(check(value, 7).tag, 'digit-not-value');
  assert.equal(check(value, 700).tag, 'wrong-place');
  const prev = B.neighbor(15600, 'prev');
  assert.equal(check(prev, 15601).tag, 'direction');
  assert.equal(check(prev, 15500).tag, 'borrow');
  const order = B.ordering([650290, 652900, 695020, 650209, 650902], makeRng(7));
  assert.equal(check(order, order.answer.slice().reverse()).tag, 'descending');
  const seq = B.sequence(2992, 2);
  assert.equal(check(seq, [2998, 2910, 2912]).tag, 'crossing');
  assert.equal(check(seq, [2990, 2988, 2986]).tag, 'seq-direction');
  assert.equal(check(seq, [2999, 3002, 3005]).tag, 'wrong-step');
  const add = B.addition([4875, 9634]);
  assert.equal(check(add, 3409).tag, 'carry');
  assert.equal(check(add, 14510).tag, 'other'); // an off-by-one slip is not a carry mistake
  const add3 = B.addition([108, 15467, 2369]);
  assert.equal(check(add3, 15575).tag, 'missing-addend');
  const build = B.buildNumber([3, 0, 5, 7], 'min');
  assert.equal(check(build, '0357').tag, 'leading-zero');
  const w2d = B.wordsToDigits(600000700);
  assert.equal(check(w2d, 600700).tag, 'zeros');
  for (const q of [value, prev, order, seq, add, add3, build, w2d]) assert.equal(check(q, q.answer).tag, null);
  for (const tip of Object.values(TAG_TIPS)) assert.ok(tip.length > 10);
});

test('60% unlocks and dresses the character, 80% adds to the collection, 100% adds a sparkle, nothing is lost', () => {
  const s = newState();
  assert.equal(isUnlocked(s, 1), true);
  assert.equal(isUnlocked(s, 2), false);
  let r = applyRound(s, 1, 4, 8); // 50%
  assert.equal(r.passed, false); assert.equal(isUnlocked(s, 2), false); assert.equal(r.unlockedNext, null);
  r = applyRound(s, 1, 5, 8); // 62.5%
  assert.equal(r.passed, true); assert.equal(r.unlockedNext, 2); assert.equal(isUnlocked(s, 2), true); assert.deepEqual(r.newItems, ['item-backpack']); assert.equal(r.newSparkle, null);
  r = applyRound(s, 1, 7, 8); // 87.5%
  assert.deepEqual(r.newItems, ['collect-crystal']); assert.equal(r.stars, 2); assert.equal(r.unlockedNext, null);
  r = applyRound(s, 1, 8, 8);
  assert.deepEqual(r.newItems, []); assert.equal(r.stars, 3); assert.equal(r.newSparkle, STATIONS[0].color); assert.deepEqual(sparkles(s), [STATIONS[0].color]);
  assert.equal(applyRound(s, 1, 8, 8).newSparkle, null);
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
  for (const st of STATIONS) { assert.ok(ITEMS[st.bonus]); assert.ok(WEAR[st.wear] && isWearable(st.wear)); assert.ok(!isWearable(st.bonus)); }
  assert.equal(new Set(STATIONS.flatMap((st) => [st.wear, st.bonus])).size, 14);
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
  assert.deepEqual(b.state.items, ['item-backpack', 'collect-crystal']);
  b.state.character = 'warrior'; // switching character keeps progress
  b.save();
  assert.equal(createStore(adapter).state.items.length, 2);
});

test('damaged saves are repaired instead of breaking the game', () => {
  const bad = [null, 5, 'abc', [], {}, { v: 99 }, { v: 1, character: 'doesNotExist' }, { v: 1, character: 'wizard', stations: null },
    { v: 1, character: 'wizard', stage: 99 }, { v: 1, character: 'wizard', stage: null }, { v: 1, stations: { 1: { best: 'abc' } } },
    { v: 1, character: 'warrior', items: null, skills: null }, { v: 1, items: ['nope', 'collect-star', 'collect-star'], skills: { value: 7 } }];
  for (const save of bad) {
    const s = sanitize(save);
    assert.ok(s.character === null || s.character === 'wizard' || s.character === 'warrior');
    assert.ok([1, 2, 3].includes(s.stage));
    assert.ok(Array.isArray(s.items) && s.items.every((id) => ITEMS[id]));
    assert.ok(totalStars(s) >= 0 && currentStation(s) >= 1);
    assert.equal(skillSummary(s, 'value').level === 'mastered', false);
  }
  assert.deepEqual(sanitize(bad[12]).items, ['collect-star']);
  assert.equal(sanitize({ v: 1, character: 'doesNotExist' }).character, null);
  const good = newState(); good.character = 'wizard'; applyRound(good, 1, 8, 8); good.settings.flatMap = true;
  recordAnswer(good, 'w2d', { solved: true, independent: true, hints: 0 });
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(good))), good);
});

test('check never throws and never accepts input of the wrong shape', () => {
  for (const st of STATIONS) {
    for (const q of makeRound(st.id, makeRng(3))) {
      for (const input of [null, undefined, NaN, -1, 5, '', 'abc', [], [1], {}, '9'.repeat(40)]) {
        const res = check(q, input);
        if (res.correct) assert.deepEqual(input, q.answer);
      }
    }
  }
});

test('two devices: merging keeps everything either one earned', () => {
  const a = newState(); a.code = '0420'; a.character = 'wizard';
  applyRound(a, 1, 8, 8); applyRound(a, 2, 5, 8); recordAnswer(a, 'value', { solved: true, independent: true, hints: 0 }); a.updatedAt = 100;
  const b = newState(); b.code = '0420'; b.character = 'warrior';
  applyRound(b, 1, 3, 8); applyRound(b, 2, 7, 8); applyRound(b, 3, 6, 8); b.updatedAt = 200;
  for (const m of [merge(a, b), merge(b, a)]) {
    assert.equal(m.code, '0420');
    assert.equal(m.character, 'warrior'); // the most recent device decides the character
    assert.equal(m.stations[1].best, 1); assert.equal(m.stations[2].best, 7 / 8); assert.equal(m.stations[3].best, 6 / 8);
    assert.equal(m.stage, 2);
    for (const id of ['item-backpack', 'collect-crystal', 'item-power-crystal', 'collect-star', 'item-scarf']) assert.ok(m.items.includes(id), id);
    assert.equal(m.skills.value.answered, 1);
    assert.equal(merge(m, m).items.length, m.items.length);
  }
});

test('an old save earns the rewards of its scores', () => {
  const old = { v: 1, character: 'wizard', stations: { 1: { best: 1, plays: 2 }, 2: { best: 0.625, plays: 1 } }, items: ['collect-crystal', 'item-backpack', 'item-power-crystal'] };
  const s = sanitize(old);
  assert.deepEqual(s.items.slice().sort(), ['collect-crystal', 'item-backpack', 'item-power-crystal'].sort());
  assert.deepEqual(sparkles(s), [STATIONS[0].color]);
  assert.equal(sanitize({ v: 1, code: '12345' }).code, null);
  assert.equal(sanitize({ v: 1, code: '0007' }).code, '0007');
});

test('every worn item has an anchor on every character stage', () => {
  for (const c of Object.values(CHARACTERS)) {
    assert.equal(c.anchors.length, 3);
    for (const a of c.anchors) for (const w of Object.values(WEAR)) assert.ok(Array.isArray(a[w.at]) && a[w.at].length === 2, `${c.id} ${w.at}`);
  }
});
