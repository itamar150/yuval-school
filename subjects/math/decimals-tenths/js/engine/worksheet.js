// The teacher's worksheet, word for word (77 items). Item specs are turned into playable items by stations.js.
export const SHEET_TITLE = 'דפי עבודה לחזרה: שברים עשרוניים (העשירית)';
export const SHEET_SUBTITLE = 'ייצוג ציורי, ישר המספרים, המרות, השוואות, השלמת רצפים ובעיות מילוליות';

export const INSTR = {
  1: 'כתבו את המספר העשרוני המתאים לחלק הצבוע בכל ציור',
  2: 'צבעו בכל ציור את החלק המתאים למספר העשרוני הרשום לידו',
  3: 'מתחו קו מכל מספר עשרוני אל המקום המתאים לו על ישר המספרים',
  5: 'הפכו כל מספר עשרוני לשבר פשוט שהמכנה שלו הוא 10',
  6: 'הפכו כל שבר פשוט למספר עשרוני',
  7: 'סמנו את הסימן המתאים (>, < או =) בין כל זוג מספרים',
  8: 'השלימו מספר עשרוני מתאים בכל משבצת כך שיתקבל אי-שוויון נכון',
  9: 'פתרו את הבעיות המילוליות (כתבו תרגיל ותשובה מילולית)',
  10: 'קראו את המילים וכתבו לידן את המספר העשרוני',
  11: 'כתבו במילים את המספרים העשרוניים',
  // not in the worksheet: wording of ours for the "read the arrow" practice item
  read: 'כתבו איזה מספר עשרוני מסומן בחץ על ישר המספרים',
  lf: 'השלימו את המספרים החסרים על ישר המספרים',
};
INSTR[4] = INSTR[3];

const cmp = (a, b) => ({ type: 'cmp', a: { t: a[0], text: a[1] }, b: { t: b[0], text: b[1] } });

// Q1 values are NOT from the sheet (the scan was not legible): our own 8 values, to be replaced when the real ones are known.
const Q1_NOT_FROM_SHEET = [
  { type: 'pic-id', shape: 'strip', t: 4, fill: 'run', seed: 1 },
  { type: 'pic-id', shape: 'strip', t: 7, fill: 'run', seed: 2 },
  { type: 'pic-id', shape: 'rect', t: 3, fill: 'scatter', seed: 3 },
  { type: 'pic-id', shape: 'rect', t: 9, fill: 'scatter', seed: 4 },
  { type: 'pic-id', shape: 'strip', t: 10, fill: 'run', seed: 5 },
  { type: 'pic-id', shape: 'two', t: 12, fill: 'run', seed: 6 },
  { type: 'pic-id', shape: 'two', t: 16, fill: 'scatter', seed: 7 },
  { type: 'pic-id', shape: 'two', t: 20, fill: 'run', seed: 8 },
];

export const SHEET_Q1_NOT_FROM_SHEET = true;

export const WORKSHEET = [
  { q: 1, station: 'pictures', items: Q1_NOT_FROM_SHEET },
  { q: 2, station: 'pictures', items: [
    { type: 'pic-color', t: 6, shape: 'one' }, { type: 'pic-color', t: 3, shape: 'one' },
    { type: 'pic-color', t: 15, shape: 'two' }, { type: 'pic-color', t: 18, shape: 'two' },
  ] },
  { q: 3, part: 'א', station: 'line', items: [5, 14, 2, 19, 8, 12, 3, 17].map((t) => ({ type: 'lp', t })) },
  { q: 4, part: 'ב', station: 'line', items: [1, 13, 9, 18, 4, 11, 7, 16].map((t) => ({ type: 'lp', t })) },
  { q: 5, station: 'fractions', items: [1, 6, 3, 8, 4, 9, 5, 2].map((d) => ({ type: 'd2f', d })) },
  { q: 6, station: 'fractions', items: [2, 7, 5, 9, 1, 6, 4, 8].map((d) => ({ type: 'f2d', d })) },
  { q: 7, station: 'compare', items: [
    cmp([2, '0.2'], [7, '0.7']), cmp([20, '2'], [15, '1.5']), cmp([8, '0.8'], [3, '0.3']), cmp([19, '1.9'], [24, '2.4']),
    cmp([10, '1'], [10, '1.0']), cmp([36, '3.6'], [32, '3.2']), cmp([11, '1.1'], [9, '0.9']), cmp([48, '4.8'], [50, '5']),
    cmp([23, '2.3'], [27, '2.7']), cmp([6, '0.6'], [6, '0.6']),
  ] },
  { q: 8, station: 'between', items: [[2, 5], [13, 17], [7, 11], [25, 29], [18, 22], [31, 34], [6, 9], [47, 51]].map(([a, b]) => ({ type: 'between', a, b })) },
  { q: 9, station: 'problems', items: [
    { type: 'problem', tpl: 1, a: 7, b: 3 }, { type: 'problem', tpl: 2, a: 5, b: 4 }, { type: 'problem', tpl: 3, a: 7, b: 3 },
  ] },
  { q: 10, station: 'words', items: [3, 14, 8, 21, 9, 36].map((t) => ({ type: 'w2n', t })) },
  { q: 11, station: 'words', items: [5, 12, 7, 29, 1, 43].map((t) => ({ type: 'n2w', t })) },
].map((s) => ({ ...s, instruction: INSTR[s.q] }));

// the teacher's phrasing for the three word problems (question 9), shown as statements with {a} {b}
export const PROBLEM_TEXT = {
  1: 'נועם קנה עיפרון ב-{a} ש"ח וסרגל ב-{b} ש"ח. כמה שילם נועם בסך הכול בעד העיפרון והסרגל?',
  2: 'אורכו של סרט אדום הוא {a} מטר, ואורכו של סרט כחול הוא {b} מטר. מהו האורך הכולל של שני הסרטים יחד?',
  3: 'בבקבוק קטן היו {a} ליטר מים. מאיה שתתה {b} ליטר מים. כמה ליטר מים נשארו בבקבוק?',
};
