// Exam station 105, מבצר הפעולות: column subtraction (borrowing across zeros), column multiplication and division by
// splitting (96 : 4 = 80 : 4 + 16 : 4; the class learned no long division). Addition shows up only inside mixed
// exercises, never as a plain column-addition exercise (that is the first world's form).
import { ri, pick, shuffle, ltr, num, fmt, withOptions, divisionAllowed, PLACE_NAMES } from './kit.js';

// ---------- drawings: written-out vertical layouts ----------
function grid(rows, width) {
  const html = rows.map((r) => {
    if (r === 'line') return '<div class="va-line"></div>';
    const cells = String(r.text).padStart(width, ' ').split('').map((ch) => `<span class="va-cell">${ch === ' ' ? '' : ch}</span>`).join('');
    return `<div class="va-row ${r.cls || ''}"><span class="va-sign">${r.sign || ''}</span>${cells}</div>`;
  });
  return `<div class="va" dir="ltr">${html.join('')}</div>`;
}
const boxes = (n) => '□'.repeat(String(n).length);

function subLayout(a, b, blank) {
  const rows = [{ text: a }, { text: b, sign: '−' }, 'line'];
  rows.push({ text: blank ? boxes(a - b) : a - b, cls: 'va-result' });
  return grid(rows, String(a).length);
}

function mulLayout(a, b, blank) {
  const bd = String(b).split('').reverse().map(Number);
  const rows = [{ text: a }, { text: b, sign: '×' }, 'line'];
  bd.forEach((d, i) => {
    const p = a * d;
    rows.push({ text: (blank ? boxes(p) : String(p)) + '0'.repeat(i), sign: i === bd.length - 1 && bd.length > 1 ? '+' : '' });
  });
  if (bd.length > 1) rows.push('line');
  rows.push({ text: blank ? boxes(a * b) : a * b, cls: 'va-result' });
  return grid(rows, String(a * b).length);
}

// ---------- column subtraction ----------
function subTrace(a, b) {
  const da = String(a).split('').reverse().map(Number);
  const db = String(b).split('').reverse().map(Number);
  let borrow = 0;
  return da.map((digit, i) => {
    let top = digit - borrow;
    const bot = db[i] || 0;
    const fromZero = top < 0;
    const borrowed = top < bot;
    if (borrowed) top += 10;
    borrow = borrowed ? 1 : 0;
    return { i, top, bot, res: top - bot, borrowed, fromZero };
  });
}
const subLines = (a, b) => subTrace(a, b).map((c) => `ב${PLACE_NAMES[c.i]}: ${ltr(`${c.top} − ${c.bot} = ${c.res}`)}${c.fromZero ? ' (מאפס אי אפשר לשאול, לכן שואלים מהספרה הבאה והאפס הופך ל-9)' : c.borrowed ? ' (שאלנו 10 מהמקום שמשמאל)' : ''}`).join('<br>');
const zeroCrossings = (a, b) => subTrace(a, b).filter((c) => c.fromZero).length;
const borrowCount = (a, b) => subTrace(a, b).filter((c) => c.borrowed).length;

function subMisses(a, b) {
  const da = String(a).split('').reverse().map(Number);
  const db = String(b).split('').reverse().map(Number);
  const abs = Number(da.map((d, i) => Math.abs(d - (db[i] || 0))).reverse().join(''));
  const noReduce = Number(da.map((d, i) => (d < (db[i] || 0) ? d + 10 : d) - (db[i] || 0)).reverse().join(''));
  return [abs, noReduce].filter((v, i, arr) => v !== a - b && arr.indexOf(v) === i).map((value) => ({ value, tag: 'ops-borrow' }));
}

const SUB_EXAMPLES = { 1: [7342, 2865], 2: [40003, 1958], 3: [90100, 3862] };

function subtract(rng, tier) {
  for (;;) {
    let a;
    let b;
    if (tier === 1) {
      a = ri(rng, 2000, 89_999);
      b = ri(rng, 120, Math.min(a - 1, 9999));
      if (String(a).includes('0') || String(b).includes('0')) continue;
    } else if (tier === 2) {
      a = ri(rng, 10_000, 99_999);
      b = ri(rng, 1000, 9999);
    } else {
      const len = pick(rng, [5, 6]);
      a = ri(rng, 10 ** (len - 1), 10 ** len - 1);
      const p = ri(rng, 1, len - 3);
      a = Number(String(a).slice(0, len - 1 - p - 1) + '00' + String(a).slice(len - p));
      b = ri(rng, 1000, 10 ** (len - 1) - 1);
    }
    if (String(a).length < String(b).length || a <= b || String(a).length > 6) continue;
    const z = zeroCrossings(a, b);
    if (tier === 1 && (z !== 0 || borrowCount(a, b) < 1)) continue;
    if (tier === 2 && (z !== 1 || String(a).indexOf('0') === -1)) continue;
    if (tier === 3 && z < 2) continue;
    const answer = a - b;
    const ex = SUB_EXAMPLES[tier];
    return {
      key: `op-sub|${a}|${b}`, type: 'number', answer, misses: subMisses(a, b),
      prompt: pick(rng, ['חשבי את החיסור. אפשר לכתוב אותו במאונך על דף.', 'פתרי בחיסור במאונך.', 'חשבי, ובדקי בסוף בעזרת חיבור.']),
      show: num(a) + ' − ' + num(b),
      hints: [
        'מתחילים מהיחידות. כשהספרה העליונה קטנה מהתחתונה, שואלים 10 מהמקום שמשמאל, והספרה שממנה שאלנו קטנה ב-1. כשהיא 0, אין ממה לשאול, והשאלה ממשיכה עוד שמאלה.',
        'כל □ היא ספרה אחת בתשובה. כתבי את התרגיל כך, והתחילי מימין:' + subLayout(a, b, true),
        `דוגמה: ${ltr(`${fmt(ex[0])} − ${fmt(ex[1])}`)}<br>${subLines(...ex)}<br>התוצאה: ${num(ex[0] - ex[1])}`,
      ],
      solution: subLayout(a, b, false) + `<p>${subLines(a, b)}</p><p>בדיקה: ${ltr(`${fmt(answer)} + ${fmt(b)} = ${fmt(a)}`)}</p>`,
    };
  }
}

// ---------- column multiplication ----------
const digitSum = (n) => String(n).split('').reduce((x, y) => x + Number(y), 0);
function mulLines(a, b) {
  return String(b).split('').reverse().map(Number).map((d, i) => ltr(`${fmt(a)} × ${d}${i ? ' × ' + fmt(10 ** i) : ''} = ${fmt(a * d * 10 ** i)}`)).join('<br>');
}
const MUL_EXAMPLES = { 1: [34, 26], 2: [52, 134], 3: [46, 305] };

function multiply(rng, tier) {
  for (;;) {
    let a;
    let b;
    if (tier === 1) { a = ri(rng, 12, 99); b = ri(rng, 11, 39); } else if (tier === 2) {
      [a, b] = rng() < 0.5 ? [ri(rng, 12, 99), ri(rng, 101, 499)] : [ri(rng, 101, 499), ri(rng, 12, 99)];
    } else { a = ri(rng, 21, 99); b = ri(rng, 1, 9) * 100 + (rng() < 0.5 ? ri(rng, 1, 9) : ri(rng, 1, 9) * 10); }
    if (tier < 3 && String(b).includes('0')) continue;
    const answer = a * b;
    if (answer >= 1_000_000) continue;
    const bNoZero = Number(String(b).replace(/0/g, ''));
    const misses = [a * digitSum(b), a * bNoZero].filter((v, i, arr) => v !== answer && arr.indexOf(v) === i).map((value) => ({ value, tag: 'ops-noshift' }));
    const ex = MUL_EXAMPLES[tier];
    return {
      key: `op-mul|${a}|${b}`, type: 'number', answer, misses,
      prompt: pick(rng, ['חשבי את הכפל. אפשר לכתוב אותו במאונך על דף.', 'פתרי בכפל במאונך.', 'חשבי בכפל במאונך. אל תשכחי להזיז כל שורה.']),
      show: num(a) + ' × ' + num(b),
      hints: [
        'מכפילים את המספר העליון בכל ספרה של התחתון, כל ספרה בנפרד, ומתחילים מהיחידות. כל שורה זזה מקום אחד שמאלה (כותבים 0 בסופה), ואז מחברים את השורות.',
        'כל □ היא ספרה. שימי לב לאפסים שבסוף כל שורה, הם מראים את ההזזה:' + mulLayout(a, b, true),
        `דוגמה: ${ltr(`${fmt(ex[0])} × ${fmt(ex[1])}`)}<br>${mulLines(...ex)}<br>מחברים את השורות. התוצאה: ${num(ex[0] * ex[1])}`,
      ],
      solution: mulLayout(a, b, false) + `<p>${mulLines(a, b)}</p><p>ביחד: ${num(answer)}</p>`,
    };
  }
}

// ---------- division by splitting: 96 : 4 = 80 : 4 + 16 : 4 ----------
// No long division (the teacher: only splitting was taught). The number is split into a round part that the divisor
// divides easily and a small part, each part is divided on its own, and the two results are added.
const splitUnit = (n, d) => d * 10 ** Math.max(1, String(n).length - 2);
// a: the round part (a multiple of d made of whole tens, or hundreds for four digits); b: the rest.
export function splitOf(n, d) {
  const a = Math.floor(n / splitUnit(n, d)) * splitUnit(n, d);
  return { a, b: n - a };
}
const divText = (x, d) => (x % d === 0 ? ltr(`${fmt(x)} : ${d} = ${fmt(x / d)}`) : ltr(`${fmt(x)} : ${d} = ${fmt(Math.floor(x / d))}, שארית ${x % d}`));
// The table of d up to ten times; it stops before the question's own answer, if the answer is one of its entries.
function multiples(d, answer) {
  const table = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => k * d);
  const cut = table.indexOf(answer);
  return ltr((cut < 0 ? table : table.slice(0, cut)).map(fmt).join(', '));
}

// The split drawn as boxes: the whole above, its two parts below, and what each part gives when divided.
function splitFigure(n, d) {
  const { a, b } = splitOf(n, d);
  const box = (flex, text) => `<div style="flex:${flex};border:2px solid currentColor;border-radius:.4rem;padding:.25rem .4rem;margin:.1rem;text-align:center">${text}</div>`;
  const row = (inner) => `<div style="display:flex">${inner}</div>`;
  return `<div dir="ltr" style="max-width:22rem;margin:.5rem auto;text-align:center">${row(box(1, fmt(n)))}${row(box(3, fmt(a)) + box(2, fmt(b)))}${row(box(3, divText(a, d)) + box(2, divText(b, d)))}</div>`;
}
// The same split as lines, for a worked example.
function splitLines(n, d) {
  const { a, b } = splitOf(n, d);
  const qa = a / d;
  const qb = Math.floor(b / d);
  const rest = b % d;
  return `${ltr(`${fmt(n)} = ${fmt(a)} + ${fmt(b)}`)}<br>${divText(a, d)}<br>${divText(b, d)}<br>${ltr(`${fmt(qa)} + ${fmt(qb)} = ${fmt(qa + qb)}`)}${rest ? `, שארית ${rest}` : ''}`;
}

// Worked examples for the hints, on numbers of their own: [dividend, divisor] by the kind of question.
const SPLIT_EXAMPLES = {
  two: [[78, 6], [84, 7], [96, 4], [57, 3], [68, 4], [75, 5], [52, 4], [91, 7], [65, 5], [88, 4]],
  three: [[384, 6], [252, 4], [455, 5], [672, 8], [315, 7], [576, 9]],
  four: [[1248, 6], [3552, 8], [2772, 7], [5445, 9], [4068, 4]],
  remTwo: [[79, 6], [85, 4], [93, 7], [58, 3], [87, 5], [94, 8]],
  remThree: [[487, 6], [753, 8], [629, 7], [842, 9]],
};
// Two examples with no number in common with the question's dividend or answer, so a hint never hands them over.
function examplesFor(kind, n, answer) {
  const used = (en, ed) => { const { a, b } = splitOf(en, ed); return [en, a, b, a / ed, Math.floor(b / ed), Math.floor(en / ed)]; };
  const free = SPLIT_EXAMPLES[kind].filter(([en, ed]) => !used(en, ed).some((x) => x >= 10 && (x === n || x === answer)));
  return [free[0], free[1] || free[0]];
}

const SPLIT_NUDGE = 'אפשר לפרק את המספר שמחלקים לשני חלקים: חלק עגול (עשרות שלמות, או מאות שלמות) שהמחלק נכנס בו בקלות, וחלק קטן. מחלקים כל חלק לחוד, ומחברים את שתי התוצאות.';
const REMAINDER_NUDGE = ' כשהמספר לא מתחלק בדיוק, השארית נשארת בחלק הקטן, והיא תמיד קטנה מהמחלק.';

function divisionParts(rng, tier) {
  for (;;) {
    const kind = tier === 1 ? 'two' : pick(rng, tier === 2 ? ['three', 'three', 'remTwo'] : ['four', 'four', 'remThree']);
    const d = ri(rng, 2, 9);
    let q;
    let r = 0;
    if (kind === 'two') q = ri(rng, 11, Math.floor(99 / d));
    else if (kind === 'three') q = ri(rng, Math.ceil(100 / d), Math.floor(999 / d));
    else if (kind === 'four') q = ri(rng, Math.ceil(1000 / d), Math.floor(9999 / d));
    else {
      const top = kind === 'remTwo' ? 99 : 999;
      const lo = kind === 'remTwo' ? 11 : Math.ceil(100 / d);
      const hi = Math.floor((top - 1) / d);
      if (lo > hi) continue;
      q = ri(rng, lo, hi);
      r = rng() < 0.75 ? ri(rng, 1, d - 1) : 0;
    }
    const n = d * q + r;
    if (!divisionAllowed(n, d, tier, { remainder: r > 0 }) || splitOf(n, d).b === 0) continue;
    return { kind, d, q, r, n };
  }
}

// Named mistakes: no two with the same value (the first tag wins), none equal to the answer or not positive.
const uniqueMisses = (list, answer) => list.filter((m, i) => JSON.stringify(m.value) !== JSON.stringify(answer) && [].concat(m.value)[0] > 0 && list.findIndex((x) => JSON.stringify(x.value) === JSON.stringify(m.value)) === i);

function divide(rng, tier) {
  const { kind, d, q, r, n } = divisionParts(rng, tier);
  const { a, b } = splitOf(n, d);
  const withRemainder = kind.startsWith('rem');
  const forgot = a / d;
  const place = a / d / 10 + Math.floor(b / d);
  const [e1, e2] = examplesFor(kind, n, q);
  const base = {
    key: `op-div|${n}|${d}`,
    show: ltr(`${fmt(n)} : ${d}`),
    data: { n, d, a, b },
    hints: [
      SPLIT_NUDGE + (withRemainder ? REMAINDER_NUDGE : ''),
      `הכפולות של ${d}: ${multiples(d, q)}. כך מפרקים לפני שמחלקים ב-${d}, על דוגמה אחרת:` + splitFigure(...e1),
      `דוגמה: ${ltr(`${fmt(e2[0])} : ${e2[1]}`)}<br>${splitLines(...e2)}`,
    ],
  };
  const solution = `<p>${ltr(`${fmt(n)} = ${fmt(a)} + ${fmt(b)}`)}</p><p>${divText(a, d)}<br>${divText(b, d)}</p>`
    + (withRemainder ? `<p>מנה: ${fmt(q)}, שארית: ${r}.</p><p>בדיקה: ${ltr(`${d} × ${fmt(q)} + ${r} = ${fmt(n)}`)}, והשארית ${r} קטנה מ-${d}.</p>` : `<p>${ltr(`${fmt(a / d)} + ${fmt(b / d)} = ${fmt(q)}`)}</p><p>בדיקה: ${ltr(`${d} × ${fmt(q)} = ${fmt(n)}`)}</p>`);
  if (!withRemainder) {
    const misses = uniqueMisses([{ value: forgot, tag: 'ops-split-forgot' }, { value: place, tag: 'ops-split-place' }], q);
    return {
      ...base, type: 'number', answer: q, misses,
      prompt: pick(rng, ['חשבי את החילוק. אפשר לפרק את המספר לשני חלקים שקל לחלק.', 'חשבי בפילוג: פרקי את המספר לשני חלקים, חלקי כל חלק וחברי.']),
      solution,
    };
  }
  const misses = [];
  if (q > 1) misses.push({ value: [q - 1, r + d], tag: 'ops-rem-big' });
  if (r > 0 && r !== q) misses.push({ value: [r, q], tag: 'ops-div-swap' });
  misses.push({ value: [forgot, r], tag: 'ops-split-forgot' }, { value: [place, r], tag: 'ops-split-place' });
  return {
    ...base, type: 'pair', labels: ['מנה', 'שארית'], answer: [q, r],
    misses: uniqueMisses(misses, [q, r]),
    prompt: 'חשבי את החילוק בפילוג. כתבי את המנה ואת השארית (אם אין שארית, כתבי 0).',
    solution,
  };
}

// ---------- which split suits dividing by d ----------
// Pools of (dividend, divisor) per tier: always exact, so both parts divide without a remainder.
function splitQuestionNumbers(rng, tier) {
  for (;;) {
    const d = ri(rng, 2, 9);
    const [lo, hi] = tier === 1 ? [11, Math.floor(99 / d)] : tier === 2 ? [Math.ceil(100 / d), Math.floor(999 / d)] : [Math.ceil(1000 / d), Math.floor(9999 / d)];
    const q = ri(rng, lo, hi);
    const n = d * q;
    if (!divisionAllowed(n, d, tier) || splitOf(n, d).b === 0) continue;
    return { n, d, q };
  }
}
const label = (x, y) => ltr(`${fmt(x)} + ${fmt(y)}`);

function splitPick(rng, tier) {
  for (;;) {
    const { n, d, q } = splitQuestionNumbers(rng, tier);
    const unit = splitUnit(n, d);
    const k = ri(rng, 1, Math.floor(n / unit));
    const a = k * unit;
    const b = n - a;
    if (b <= 0) continue;
    // wrong: the parts add up to n but one of them is not a multiple of d
    const round = 10 ** Math.max(1, String(n).length - 2);
    const notMultiple = [];
    for (let x = round; x < n; x += round) if (x % d !== 0) notMultiple.push(x);
    // wrong: both parts are multiples of d but they do not add up to n
    const off = [-2, -1, 1, 2, 10, -10].map((s) => b + s * d).filter((v) => v > 0 && v !== b);
    if (notMultiple.length < 2 || off.length < 2) continue;
    const wrongX = shuffle(rng, notMultiple).slice(0, rng() < 0.5 ? 2 : 1).map((x) => ({ label: label(Math.max(x, n - x), Math.min(x, n - x)), tag: 'ops-split-part' }));
    const wrongY = shuffle(rng, off).slice(0, 3 - wrongX.length).map((v) => ({ label: label(a, v), tag: 'ops-split-sum' }));
    const wrongs = [...wrongX, ...wrongY].map((w) => w);
    if (new Set([label(a, b), ...wrongs.map((w) => w.label)]).size !== 4) continue;
    const { options, answer } = withOptions(rng, { label: label(a, b) }, wrongs);
    const [e] = examplesFor('two', n, q);
    const ea = splitOf(...e).a;
    const eb = e[0] - ea;
    return {
      key: `op-split-pick|${n}|${d}`, type: 'choice', options, answer,
      prompt: `רוצים לחשב ${ltr(`${fmt(n)} : ${d}`)} בפילוג. איזה פירוק של ${num(n)} לשני חלקים מתאים, כך שכל חלק מתחלק ב-${d} בלי שארית ושני החלקים ביחד נותנים ${num(n)}?`, show: '',
      data: { n, d, a, b },
      hints: [
        'פילוג טוב צריך שני דברים: כל חלק מתחלק במחלק בלי שארית, ושני החלקים ביחד הם בדיוק המספר שמחלקים.',
        `הכפולות של ${d}: ${multiples(d)}. חלק שמתחלק ב-${d} בלי שארית הוא כפולה של ${d}, וגם כפולה כזאת כפול 10 או כפול 100.`,
        `דוגמה: מחלקים ${ltr(`${fmt(e[0])} : ${e[1]}`)}. הפירוק ${label(ea, eb)} מתאים: ${ltr(`${fmt(ea)} : ${e[1]} = ${fmt(ea / e[1])}`)} ו-${ltr(`${fmt(eb)} : ${e[1]} = ${fmt(eb / e[1])}`)}. הפירוק ${label(ea + 1, eb)} לא מתאים כי ביחד הם ${num(e[0] + 1)} ולא ${num(e[0])}.`,
      ],
      solution: `<p>הפירוק ${label(a, b)} מתאים: ${divText(a, d)}<br>${divText(b, d)}</p><p>${ltr(`${fmt(a)} + ${fmt(b)} = ${fmt(n)}`)}, ולכן אפשר לחבר: ${ltr(`${fmt(a / d)} + ${fmt(b / d)} = ${fmt(q)}`)}.</p>`,
    };
  }
}

// ---------- division by splitting, step by step ----------
function splitSteps(rng, tier) {
  const { n, d, q } = splitQuestionNumbers(rng, tier);
  const { a, b } = splitOf(n, d);
  const qa = a / d;
  const qb = b / d;
  const [, e] = examplesFor(tier === 1 ? 'two' : tier === 2 ? 'three' : 'four', n, q);
  return {
    key: `op-split-steps|${n}|${d}`, type: 'steps',
    steps: [
      { prompt: `חשבי ${ltr(`${fmt(a)} : ${d}`)}`, type: 'number' },
      { prompt: `חשבי ${ltr(`${fmt(b)} : ${d}`)}`, type: 'number' },
      { prompt: `חברי את שתי התוצאות. מה המנה של ${ltr(`${fmt(n)} : ${d}`)}?`, type: 'number' },
    ],
    answer: [qa, qb, q],
    misses: uniqueMisses([{ value: [qa, qb, qa], tag: 'ops-split-forgot' }, { value: [qa / 10, qb, qa / 10 + qb], tag: 'ops-split-place' }], [qa, qb, q]),
    prompt: `מחשבים ${ltr(`${fmt(n)} : ${d}`)} בפילוג: ${ltr(`${fmt(n)} = ${fmt(a)} + ${fmt(b)}`)}. פתרי בשלושה שלבים.`, show: '',
    data: { n, d, a, b },
    hints: [
      'בפילוג מחלקים כל חלק לחוד: קודם החלק העגול, אחר כך החלק הקטן, ובסוף מחברים את שתי התוצאות.',
      `הכפולות של ${d}: ${multiples(d)}. הן עוזרות לחלק את החלק הקטן. כך נראה פילוג על דוגמה אחרת:` + splitFigure(...e),
      `דוגמה: ${ltr(`${fmt(e[0])} : ${e[1]}`)}<br>${splitLines(...e)}`,
    ],
    solution: `<p>${divText(a, d)}</p><p>${divText(b, d)}</p><p>${ltr(`${fmt(qa)} + ${fmt(qb)} = ${fmt(q)}`)}</p><p>בדיקה: ${ltr(`${d} × ${fmt(q)} = ${fmt(n)}`)}</p>`,
  };
}


// ---------- mixed exercises: two steps, the second one adds or subtracts ----------
function mixed(rng, tier) {
  for (;;) {
    const kind = pick(rng, tier === 1 ? ['mulplus', 'subplus', 'divplus'] : ['mulplus', 'mulminus', 'subplus', 'divplus']);
    let a;
    let b;
    let c;
    let first;
    let sign = '+';
    let op = '×';
    if (kind === 'mulplus' || kind === 'mulminus') {
      [a, b, c] = tier === 1 ? [ri(rng, 12, 49), ri(rng, 2, 9), ri(rng, 20, 900)] : tier === 2 ? [ri(rng, 12, 99), ri(rng, 12, 49), ri(rng, 500, 9000)] : [ri(rng, 101, 499), ri(rng, 12, 99), ri(rng, 1000, 9999)];
      first = a * b;
      if (kind === 'mulminus') { sign = '−'; if (c >= first) continue; }
    } else if (kind === 'subplus') {
      op = '−';
      [a, b, c] = tier === 1 ? [ri(rng, 2000, 9999), ri(rng, 200, 1999), ri(rng, 100, 900)] : tier === 2 ? [ri(rng, 20_000, 99_999), ri(rng, 2000, 9999), ri(rng, 1000, 9999)] : [ri(rng, 100_000, 899_999), ri(rng, 10_000, 99_999), ri(rng, 10_000, 99_999)];
      first = a - b;
      if (first <= 0 || borrowCount(a, b) < 1) continue;
    } else {
      op = ':';
      const d = ri(rng, 2, 9);
      const [lo, hi] = tier === 1 ? [11, Math.floor(99 / d)] : tier === 2 ? [Math.ceil(100 / d), Math.floor(999 / d)] : [Math.ceil(1000 / d), Math.floor(9999 / d)];
      const qv = ri(rng, lo, hi);
      [a, b, c] = [d * qv, d, tier === 1 ? ri(rng, 20, 900) : ri(rng, 500, 9000)];
      first = qv;
      if (!divisionAllowed(a, b, tier) || splitOf(a, b).b === 0) continue;
    }
    const answer = sign === '+' ? first + c : first - c;
    const verb = { '×': 'כפל', '−': 'חיסור', ':': 'חילוק' }[op];
    const [eSplit] = examplesFor(tier === 1 ? 'two' : tier === 2 ? 'three' : 'four', a, first);
    const aid = op === '×' ? 'כך נראה השלב הראשון, וכל □ היא ספרה:' + mulLayout(a, b, true) : op === '−' ? 'כך נראה השלב הראשון, וכל □ היא ספרה:' + subLayout(a, b, true) : 'את החילוק בשלב הראשון מחשבים בפילוג. כך נראה פילוג על דוגמה אחרת:' + splitFigure(...eSplit);
    return {
      key: `op-mixed|${kind}|${a}|${b}|${c}`, type: 'steps',
      steps: [
        { prompt: `שלב ראשון: חשבי ${ltr(`${fmt(a)} ${op} ${fmt(b)}`)}`, type: 'number' },
        { prompt: `שלב שני: ${sign === '+' ? 'הוסיפי' : 'החסירי'} ${num(c)} ${sign === '+' ? 'לתוצאה' : 'מהתוצאה'} של השלב הראשון`, type: 'number' },
      ],
      answer: [first, answer],
      prompt: 'זה תרגיל בשני שלבים. פתרי כל שלב בנפרד.',
      show: ltr(`${fmt(a)} ${op} ${fmt(b)} ${sign} ${fmt(c)}`).replace('class="num"', 'class="num form"'), // long: smaller, may wrap
      hints: [
        `בשלב הראשון מחשבים ${verb} ${op === ':' ? '(בפילוג אם צריך)' : '(במאונך אם צריך)'}, ובשלב השני רק ${sign === '+' ? 'מוסיפים' : 'מחסירים'} את ${fmt(c)} לתוצאה.`,
        aid,
        op === ':' ? `דוגמה: ${ltr('72 : 6 + 10')}. קודם ${ltr('72 : 6 = 12')}, ואחר כך ${ltr('12 + 10 = 22')}.` : `דוגמה: ${ltr('12 × 3 + 10')}. קודם ${ltr('12 × 3 = 36')}, ואחר כך ${ltr('36 + 10 = 46')}.`,
      ],
      solution: `<p>${ltr(`${fmt(a)} ${op} ${fmt(b)} = ${fmt(first)}`)}</p><p>${ltr(`${fmt(first)} ${sign} ${fmt(c)} = ${fmt(answer)}`)}</p>`,
    };
  }
}

export const learn = {
  text: `<p><b>חיסור במאונך:</b> מתחילים מהיחידות. אם הספרה העליונה קטנה, שואלים 10 מהמקום שמשמאל. כשיש שם 0, השאלה ממשיכה עוד שמאלה, והאפסים שבדרך הופכים ל-9.</p>
    <p><b>כפל במאונך:</b> מכפילים בכל ספרה בנפרד, וכל שורה זזה מקום אחד שמאלה (כותבים 0 בסופה). בסוף מחברים את השורות.</p>
    <p><b>חילוק בפילוג:</b> מפרקים את המספר שמחלקים לשני חלקים: חלק עגול שהמחלק נכנס בו בקלות, וחלק קטן. מחלקים כל חלק לחוד, ומחברים את שתי התוצאות.</p>
    <p>למשל ${ltr('96 : 4 = 80 : 4 + 16 : 4 = 20 + 4 = 24')}. כשיש שארית, היא נשארת בחלק הקטן והיא תמיד קטנה מהמחלק.</p>`,
  figure: () => splitFigure(96, 4),
};

export const tips = {
  'ops-borrow': 'כשהספרה העליונה קטנה מהתחתונה, שואלים 10 מהמקום שמשמאל, והספרה ששאלנו ממנה קטנה ב-1. כשיש שם 0, שואלים עוד שמאלה, והאפס נהיה 9. לא מחסרים את הקטנה מהגדולה.',
  'ops-noshift': 'בכפל במאונך כל שורה זזה מקום אחד שמאלה (כותבים 0 בסופה), כי הספרה הבאה היא עשרות, אחר כך מאות. בלי ההזזה מחברים שורות שלא באותו מקום.',
  'ops-rem-big': 'השארית תמיד קטנה מהמחלק. אם יצאה שארית שגדולה או שווה למחלק, הוא עוד נכנס פעם אחת, וצריך להגדיל את המנה.',
  'ops-split-part': 'כל אחד משני החלקים צריך להתחלק במחלק בלי שארית. כדי לבדוק, חפשי את החלק ברשימת הכפולות של המחלק.',
  'ops-split-sum': 'שני החלקים ביחד צריכים להיות בדיוק המספר שמחלקים. חברי את שני החלקים ובדקי שמתקבל המספר המקורי.',
  'ops-split-forgot': 'חילקת רק חלק אחד. בפילוג מחלקים את שני החלקים, ורק אחר כך מחברים את שתי התוצאות.',
  'ops-split-place': 'שימי לב למקום: כשמחלקים עשרות מקבלים עשרות. שמונה עשרות חלקי 4 הן שתי עשרות, כלומר 20 ולא 2.',
  'ops-div-swap': 'הסדר חשוב: קודם המנה (כמה פעמים נכנס), ואחר כך השארית (מה שנשאר).',
};

export const generators = [
  { skill: 'op-sub', name: 'חיסור במאונך', tiers: [1, 2, 3], make: subtract },
  { skill: 'op-mul', name: 'כפל במאונך', tiers: [1, 2, 3], make: multiply },
  { skill: 'op-div', name: 'חילוק בפילוג', tiers: [1, 2, 3], make: divide },
  { skill: 'op-split-pick', name: 'בחירת פירוק לחילוק', tiers: [1, 2, 3], make: splitPick },
  { skill: 'op-split-steps', name: 'חילוק בפילוג בשלבים', tiers: [1, 2, 3], make: splitSteps },
  { skill: 'op-mixed', name: 'תרגיל משולב', tiers: [1, 2, 3], make: mixed },
];
