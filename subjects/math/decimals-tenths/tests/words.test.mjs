import test from 'node:test';
import assert from 'node:assert/strict';
import { phrase, wordsOf, makeTiles, distractors, diagnoseWords, isReversal } from '../js/engine/words.js';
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

test('distractor rules (masculine tenths, feminine whole, 0.8, W=0)', () => {
  assert.deepEqual(distractors(3), { a: 'שלושה', b: 'אפס' });
  assert.deepEqual(distractors(14), { a: 'וארבעה', b: 'אחת' });
  assert.deepEqual(distractors(12), { a: 'ושניים', b: 'אחת' });
  assert.deepEqual(distractors(1), { a: 'אחד', b: 'אפס' });
  assert.deepEqual(distractors(11), { a: 'אחד', b: 'אחת' });
  assert.deepEqual(distractors(28), { a: 'עשירית', b: 'שתיים' });
  assert.deepEqual(distractors(8), { a: 'עשירית', b: 'אפס' });
  assert.deepEqual(distractors(59), { a: 'ותשעה', b: 'חמש' });
  assert.deepEqual(distractors(36), { a: 'ושישה', b: 'שלוש' });
});

test('diagnosis for each kind of mistake', () => {
  const d = (t, seq) => textOf(diagnoseWords(t, seq).html);
  assert.equal(diagnoseWords(3, wordsOf(3)).ok, true);
  assert.equal(d(3, ['אפס', 'שלוש', 'עשיריות']), "כשאין שלמים לא אומרים 'אפס שלמים'. למשל 0.3 קוראים: שלוש עשיריות.");
  assert.equal(d(3, ['שלושה', 'עשיריות']), 'עשירית היא מילה בלשון נקבה, ולכן אומרים שלוש עשיריות.');
  assert.equal(d(14, ['שלם', 'אחד', 'וארבעה', 'עשיריות']), 'עשירית היא מילה בלשון נקבה, ולכן אומרים ארבע עשיריות.');
  assert.equal(d(23, ['שתיים', 'שלמים', 'ושלוש', 'עשיריות']), 'שלם הוא מילה בלשון זכר, ולכן אומרים שניים שלמים.');
  assert.equal(d(8, ['שמונה', 'עשירית']), 'כשיש יותר מעשירית אחת אומרים עשיריות: שתי עשיריות, שלוש עשיריות…');
  assert.equal(d(14, ['וארבע', 'עשיריות', 'שלם', 'אחד']), "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
  assert.equal(d(14, ['שלם', 'אחד']), "קודם אומרים את השלמים, ואחר כך 'ו' ואת העשיריות.");
  // duplicates (1.1): a swap that keeps the same texts in the wrong place is still diagnosed
  assert.match(d(11, ['שלם', 'אחת', 'ועשירית', 'אחת']), /שלם הוא מילה בלשון זכר/);
  assert.match(d(11, ['שלם', 'אחד', 'ועשירית', 'אחד']), /בלשון נקבה/);
});

test('digit reversal: d.W instead of W.d', () => {
  assert.equal(isReversal(14, 41), true);
  assert.equal(isReversal(23, 32), true);
  assert.equal(isReversal(3, 30), false);
  assert.equal(isReversal(14, 14), false);
  assert.equal(isReversal(14, 15), false);
});
