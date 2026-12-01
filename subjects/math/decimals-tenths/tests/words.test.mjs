import test from 'node:test';
import assert from 'node:assert/strict';
import { phrase, wordsOf, makeTiles, distractors, diagnoseWords, isReversal, acceptedRows } from '../js/engine/words.js';
import { mulberry32 } from '../js/engine/rng.js';
import { textOf } from '../js/engine/text.js';

// The table is typed here separately from the implementation: all 59 values 0.1 .. 5.9.
const TABLE = {
  1: 'עשירית אחת', 2: 'שתי עשיריות', 3: 'שלוש עשיריות', 4: 'ארבע עשיריות', 5: 'חמש עשיריות',
  6: 'שש עשיריות', 7: 'שבע עשיריות', 8: 'שמונה עשיריות', 9: 'תשע עשיריות',
  10: 'שלם אחד', 11: 'שלם אחד ועשירית אחת', 12: 'שלם אחד ושתי עשיריות', 13: 'שלם אחד ושלוש עשיריות',
  14: 'שלם אחד וארבע עשיריות', 15: 'שלם אחד וחמש עשיריות', 16: 'שלם אחד ושש עשיריות',
  17: 'שלם אחד ושבע עשיריות', 18: 'שלם אחד ושמונה עשיריות', 19: 'שלם אחד ותשע עשיריות',
  20: 'שניים שלמים', 21: 'שניים שלמים ועשירית אחת', 22: 'שניים שלמים ושתי עשיריות',
  23: 'שניים שלמים ושלוש עשיריות', 24: 'שניים שלמים וארבע עשיריות', 25: 'שניים שלמים וחמש עשיריות',
  26: 'שניים שלמים ושש עשיריות', 27: 'שניים שלמים ושבע עשיריות', 28: 'שניים שלמים ושמונה עשיריות',
  29: 'שניים שלמים ותשע עשיריות',
  30: 'שלושה שלמים', 31: 'שלושה שלמים ועשירית אחת', 32: 'שלושה שלמים ושתי עשיריות',
  33: 'שלושה שלמים ושלוש עשיריות', 34: 'שלושה שלמים וארבע עשיריות', 35: 'שלושה שלמים וחמש עשיריות',
  36: 'שלושה שלמים ושש עשיריות', 37: 'שלושה שלמים ושבע עשיריות', 38: 'שלושה שלמים ושמונה עשיריות',
  39: 'שלושה שלמים ותשע עשיריות',
  40: 'ארבעה שלמים', 41: 'ארבעה שלמים ועשירית אחת', 42: 'ארבעה שלמים ושתי עשיריות',
  43: 'ארבעה שלמים ושלוש עשיריות', 44: 'ארבעה שלמים וארבע עשיריות', 45: 'ארבעה שלמים וחמש עשיריות',
  46: 'ארבעה שלמים ושש עשיריות', 47: 'ארבעה שלמים ושבע עשיריות', 48: 'ארבעה שלמים ושמונה עשיריות',
  49: 'ארבעה שלמים ותשע עשיריות',
  50: 'חמישה שלמים', 51: 'חמישה שלמים ועשירית אחת', 52: 'חמישה שלמים ושתי עשיריות',
  53: 'חמישה שלמים ושלוש עשיריות', 54: 'חמישה שלמים וארבע עשיריות', 55: 'חמישה שלמים וחמש עשיריות',
  56: 'חמישה שלמים ושש עשיריות', 57: 'חמישה שלמים ושבע עשיריות', 58: 'חמישה שלמים ושמונה עשיריות',
  59: 'חמישה שלמים ותשע עשיריות',
};

test('the typed table has 59 entries', () => assert.equal(Object.keys(TABLE).length, 59));

test('phrase matches the typed table for all 59 values', () => {
  for (const [t, expected] of Object.entries(TABLE)) assert.equal(phrase(Number(t)), expected, `t=${t}`);
});

test('binding examples from the spec', () => {
  assert.equal(phrase(3), 'שלוש עשיריות');
  assert.equal(phrase(1), 'עשירית אחת');
  assert.equal(phrase(14), 'שלם אחד וארבע עשיריות');
  assert.equal(phrase(21), 'שניים שלמים ועשירית אחת');
  assert.equal(phrase(36), 'שלושה שלמים ושש עשיריות');
  assert.equal(phrase(12), 'שלם אחד ושתי עשיריות');
  assert.equal(phrase(29), 'שניים שלמים ותשע עשיריות');
  assert.equal(phrase(43), 'ארבעה שלמים ושלוש עשיריות');
  assert.equal(phrase(58), 'חמישה שלמים ושמונה עשיריות');
  assert.equal(phrase(30), 'שלושה שלמים');
  assert.equal(phrase(10), 'שלם אחד');
});

test('no correct phrase contains "אפס"', () => {
  for (let t = 1; t <= 59; t += 1) assert.ok(!phrase(t).includes('אפס'));
});

const sameSeq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

test('tiles: exactly 2 distractors, correct words all present, a distractor never makes the correct row', () => {
  for (let t = 1; t <= 59; t += 1) {
    const { tiles, correct } = makeTiles(t, mulberry32(t));
    assert.deepEqual(correct, wordsOf(t));
    assert.equal(tiles.length, correct.length + 2, `t=${t}`);
    const counts = new Map();
    for (const x of tiles) counts.set(x.text, (counts.get(x.text) || 0) + 1);
    const need = new Map();
    for (const w of correct) need.set(w, (need.get(w) || 0) + 1);
    for (const [w, n] of need) assert.ok((counts.get(w) || 0) >= n, `t=${t} missing ${w}`);
    const { a, b } = distractors(t);
    assert.ok(a && b);
    for (const d of [a, b]) {
      for (let i = 0; i < correct.length; i += 1) {
        if (correct[i] === d) continue;
        const row = correct.slice(); row[i] = d;
        assert.ok(!sameSeq(row, correct), `t=${t} d=${d} i=${i}`);
      }
      for (let i = 0; i <= correct.length; i += 1) {
        const row = correct.slice(); row.splice(i, 0, d);
        assert.ok(!sameSeq(row, correct));
      }
    }
  }
});

test('distractors are counting mistakes in the right grammatical form, never the other gender of a right word', () => {
  const pick = (t) => { const { a, b } = distractors(t); return { a, b }; };
  assert.deepEqual(pick(25), { a: 'שלושה', b: 'ושש' });
  assert.deepEqual(pick(3), { a: 'שניים', b: 'ארבע' });
  assert.deepEqual(pick(1), { a: 'שניים', b: 'שלוש' });
  assert.deepEqual(pick(11), { a: 'שניים', b: 'ושלוש' });
  assert.deepEqual(pick(29), { a: 'שלושה', b: 'וארבע' });
  assert.deepEqual(pick(59), { a: 'שישה', b: 'ושתי' });
  // every form (masculine and feminine, with and without 'ו') of each digit
  const FORMS = {
    1: ['אחד', 'אחת'], 2: ['שניים', 'שתיים', 'שתי'], 3: ['שלושה', 'שלוש'], 4: ['ארבעה', 'ארבע'], 5: ['חמישה', 'חמש'],
    6: ['שישה', 'שש'], 7: ['שבעה', 'שבע'], 8: ['שמונה'], 9: ['תשעה', 'תשע'],
  };
  const digitOf = (w) => Number(Object.keys(FORMS).find((k) => FORMS[k].includes(w.replace(/^ו/, ''))));
  for (let t = 1; t <= 59; t += 1) {
    if (t % 10 === 0) continue;
    const W = Math.floor(t / 10), d = t % 10;
    const { a, b, wholeCount, tenthCount } = distractors(t);
    assert.equal(digitOf(a), wholeCount, `t=${t} a=${a}`);
    assert.equal(digitOf(b), tenthCount, `t=${t} b=${b}`);
    for (const n of [wholeCount, tenthCount]) assert.ok(n !== W && n !== d, `t=${t}: ${n} is a digit of the number`);
    assert.notEqual(wholeCount, tenthCount, `t=${t}`);
    assert.equal(b.startsWith('ו'), W > 0, `t=${t} b=${b}`);
  }
});

test('diagnosis talks about the digits, never about grammar', () => {
  const d = (t, seq) => textOf(diagnoseWords(t, seq).html);
  assert.equal(diagnoseWords(3, wordsOf(3)).ok, true);
  assert.equal(d(25, ['שלושה', 'שלמים', 'וחמש', 'עשיריות']), 'משמאל לנקודה יש 2, ולכן אומרים שניים שלמים.');
  assert.equal(d(25, ['שניים', 'שלמים', 'ושש', 'עשיריות']), 'מימין לנקודה יש 5, ולכן אומרים חמש עשיריות.');
  assert.equal(d(3, ['שניים', 'שלוש', 'עשיריות']), 'משמאל לנקודה יש 0, אז אין שלמים. מתחילים ישר מהעשיריות.');
  assert.equal(d(3, ['ארבע', 'עשיריות']), 'מימין לנקודה יש 3, ולכן אומרים שלוש עשיריות.');
  assert.equal(d(14, ['וארבע', 'עשיריות', 'שלם', 'אחד']), "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
  assert.equal(d(14, ['שלם', 'אחד']), "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
  for (let t = 1; t <= 59; t += 1) {
    if (t % 10 === 0) continue;
    const { a, b } = distractors(t);
    for (const row of [[a, ...wordsOf(t).slice(1)], [b], wordsOf(t).slice().reverse()].filter((r) => !diagnoseWords(t, r).ok)) {
      assert.doesNotMatch(d(t, row), /לשון|זכר|נקבה/, `t=${t}`);
    }
  }
});

test('digit reversal: d.W instead of W.d', () => {
  assert.equal(isReversal(14, 41), true);
  assert.equal(isReversal(23, 32), true);
  assert.equal(isReversal(3, 30), false);
  assert.equal(isReversal(14, 14), false);
  assert.equal(isReversal(14, 15), false);
});

test('the same number in another word order is accepted (1 whole, 0.1), and every accepted row is buildable from the tiles', () => {
  assert.equal(diagnoseWords(11, ['אחד', 'שלם', 'ועשירית', 'אחת']).ok, true);
  assert.equal(diagnoseWords(14, ['אחד', 'שלם', 'וארבע', 'עשיריות']).ok, true);
  assert.equal(diagnoseWords(1, ['אחת', 'עשירית']).ok, true);
  assert.equal(diagnoseWords(14, ['שלם', 'אחד', 'וארבע', 'עשיריות']).ok, true);
  assert.equal(diagnoseWords(25, ['שלמים', 'שניים', 'וחמש', 'עשיריות']).ok, false);
  for (let t = 1; t <= 59; t += 1) {
    if (t % 10 === 0) continue;
    const pool = wordsOf(t).slice().sort().join('|');
    for (const r of acceptedRows(t)) assert.equal(r.slice().sort().join('|'), pool, `t=${t}`);
  }
});
