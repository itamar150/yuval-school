import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKSHEET, SHEET_TITLE, SHEET_SUBTITLE } from '../js/engine/worksheet.js';
import { STATIONS, worksheetRound, solution, evaluate, worksheetCount } from '../js/engine/stations.js';
import { textOf } from '../js/engine/text.js';
import { phrase } from '../js/engine/words.js';
import { fmt } from '../js/engine/tenths.js';

// Typed separately from worksheet.js, straight from the spec (section ב.7).
const HEADINGS = {
  1: 'כתבו את המספר העשרוני המתאים לחלק הצבוע בכל ציור',
  2: 'צבעו בכל ציור את החלק המתאים למספר העשרוני הרשום לידו',
  3: 'מתחו קו מכל מספר עשרוני אל המקום המתאים לו על ישר המספרים',
  4: 'מתחו קו מכל מספר עשרוני אל המקום המתאים לו על ישר המספרים',
  5: 'הפכו כל מספר עשרוני לשבר פשוט שהמכנה שלו הוא 10',
  6: 'הפכו כל שבר פשוט למספר עשרוני',
  7: 'סמנו את הסימן המתאים (>, < או =) בין כל זוג מספרים',
  8: 'השלימו מספר עשרוני מתאים בכל משבצת כך שיתקבל אי-שוויון נכון',
  9: 'פתרו את הבעיות המילוליות (כתבו תרגיל ותשובה מילולית)',
  10: 'קראו את המילים וכתבו לידן את המספר העשרוני',
  11: 'כתבו במילים את המספרים העשרוניים',
};
const COUNTS = { 1: 8, 2: 4, 3: 8, 4: 8, 5: 8, 6: 8, 7: 10, 8: 8, 9: 3, 10: 6, 11: 6 };

test('title and subtitle', () => {
  assert.equal(SHEET_TITLE, 'דפי עבודה לחזרה: שברים עשרוניים (העשירית)');
  assert.equal(SHEET_SUBTITLE, 'ייצוג ציורי, ישר המספרים, המרות, השוואות, השלמת רצפים ובעיות מילוליות');
});

test('77 items, with the teacher headings word for word', () => {
  let total = 0;
  for (const g of WORKSHEET) {
    assert.equal(g.instruction, HEADINGS[g.q], `q${g.q}`);
    assert.equal(g.items.length, COUNTS[g.q], `q${g.q} count`);
    total += g.items.length;
  }
  assert.equal(total, 77);
  assert.equal(STATIONS.reduce((n, s) => n + worksheetCount(s.id), 0), 77);
  for (const st of STATIONS) for (const it of worksheetRound(st.id)) assert.equal(it.instruction, HEADINGS[it.q]);
});

test('every worksheet item accepts its correct answer', () => {
  for (const st of STATIONS) {
    for (const it of worksheetRound(st.id)) {
      for (let p = 0; p < it.phases; p += 1) assert.equal(evaluate(it, solution(it, p), p).status, 'correct', `q${it.q} ${it.key}`);
    }
  }
});

test('question 3 and 4 are one station with two parts', () => {
  const items = worksheetRound('line');
  assert.equal(items.length, 16);
  assert.deepEqual(items.slice(0, 8).map((i) => fmt(i.t)), ['0.5', '1.4', '0.2', '1.9', '0.8', '1.2', '0.3', '1.7']);
  assert.deepEqual(items.slice(8).map((i) => fmt(i.t)), ['0.1', '1.3', '0.9', '1.8', '0.4', '1.1', '0.7', '1.6']);
  assert.deepEqual([items[0].part, items[8].part], ['א', 'ב']);
});

test('questions 5, 6, 8, 10, 11 values', () => {
  assert.deepEqual(worksheetRound('fractions').slice(0, 8).map((i) => i.d), [1, 6, 3, 8, 4, 9, 5, 2]);
  assert.deepEqual(worksheetRound('fractions').slice(8).map((i) => i.d), [2, 7, 5, 9, 1, 6, 4, 8]);
  assert.deepEqual(worksheetRound('between').map((i) => `${fmt(i.a)}<${fmt(i.b)}`), ['0.2<0.5', '1.3<1.7', '0.7<1.1', '2.5<2.9', '1.8<2.2', '3.1<3.4', '0.6<0.9', '4.7<5.1']);
  const q10 = worksheetRound('words').filter((i) => i.q === 10);
  assert.deepEqual(q10.map((i) => phrase(i.t)), ['שלוש עשיריות', 'שלם אחד וארבע עשיריות', 'שמונה עשיריות', 'שניים שלמים ועשירית אחת', 'תשע עשיריות', 'שלושה שלמים ושש עשיריות']);
  const q11 = worksheetRound('words').filter((i) => i.q === 11);
  assert.deepEqual(q11.map((i) => fmt(i.t)), ['0.5', '1.2', '0.7', '2.9', '0.1', '4.3']);
  assert.equal(phrase(29), 'שניים שלמים ותשע עשיריות');
});

test('question 7: ten pairs and their signs', () => {
  const expected = [['0.2', '0.7', '<'], ['2', '1.5', '>'], ['0.8', '0.3', '>'], ['1.9', '2.4', '<'], ['1', '1.0', '='], ['3.6', '3.2', '>'], ['1.1', '0.9', '>'], ['4.8', '5', '<'], ['2.3', '2.7', '<'], ['0.6', '0.6', '=']];
  const items = worksheetRound('compare');
  assert.deepEqual(items.map((i) => [i.a.text, i.b.text, solution(i)]), expected);
});

test('question 9: teacher wording and the three answers', () => {
  const items = worksheetRound('problems');
  assert.equal(items.length, 3);
  const T = (i) => textOf(i.story);
  assert.equal(T(items[0]), 'נועם קנה עיפרון ב-0.7 ש"ח וסרגל ב-0.3 ש"ח. כמה שילם נועם בסך הכול בעד העיפרון והסרגל?');
  assert.equal(T(items[1]), 'אורכו של סרט אדום הוא 0.5 מטר, ואורכו של סרט כחול הוא 0.4 מטר. מהו האורך הכולל של שני הסרטים יחד?');
  assert.equal(T(items[2]), 'בבקבוק קטן היו 0.7 ליטר מים. מאיה שתתה 0.3 ליטר מים. כמה ליטר מים נשארו בבקבוק?');
  assert.deepEqual(items.map((i) => [i.op, fmt(i.r)]), [['+', '1'], ['+', '0.9'], ['-', '0.4']]);
  assert.equal(textOf(items[0].options.find((o) => o.kind === 'correct').html), 'נועם שילם בסך הכול 1 ש"ח.');
  assert.equal(textOf(items[1].options.find((o) => o.kind === 'correct').html), 'האורך הכולל של שני הסרטים הוא 0.9 מטר.');
  assert.equal(textOf(items[2].options.find((o) => o.kind === 'correct').html), 'בבקבוק נשארו 0.4 ליטר מים.');
});

test('question 1 is marked as not from the sheet', async () => {
  const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../js/engine/worksheet.js', import.meta.url), 'utf8'));
  assert.match(src, /NOT from the sheet/);
});

test('every worksheet item shows no stray "1.0"', () => {
  for (const st of STATIONS) for (const it of worksheetRound(st.id)) {
    if (it.type === 'cmp') continue; // 1.0 is the point of that item
    assert.ok(!/\b\d\.0\b/.test(textOf(it.instruction)));
  }
});
