// Exam station 105, מבצר הפעולות: column subtraction (borrowing across zeros), column multiplication and
// long division with quotient + remainder. Addition shows up only inside mixed exercises, never as a plain
// column-addition exercise (that is the first world's form).
import { ri, pick, ltr, num, fmt, PLACE_NAMES } from './kit.js';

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

const MONO = 'font-family:ui-monospace,Consolas,monospace;font-size:1.1rem;line-height:1.35;margin:.4rem auto;text-align:left;display:block;width:fit-content';
// The school layout of long division. `blank` shows only the opening: the quotient as "?" and the dividend.
function divLayout(n, d, blank) {
  const s = String(n);
  const w = s.length;
  const gut = String(d).length + 1;
  let start = 0;
  while (start < w - 1 && Number(s.slice(0, start + 1)) < d) start++;
  const at = (text, endCol) => ' '.repeat(gut + endCol + 1 - text.length) + text;
  let cur = Number(s.slice(0, start + 1));
  let q = '';
  let rem = 0;
  const work = [];
  for (let i = start; i < w; i++) {
    if (i > start) cur = rem * 10 + Number(s[i]);
    const k = Math.floor(cur / d);
    const sub = k * d;
    rem = cur - sub;
    q += k;
    work.push(at(String(sub), i), at('‾'.repeat(String(cur).length), i));
    work.push(i < w - 1 ? at((rem === 0 ? '' : String(rem)) + s[i + 1], i + 1) : at(String(rem), i));
  }
  const top = at(blank ? '?'.repeat(q.length) : q, w - 1);
  const lines = [top, `${d}|${s}`, ...(blank ? [] : work)];
  return `<pre dir="ltr" style="${MONO}">${lines.join('\n')}</pre>`;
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

// ---------- long division, answer = quotient and remainder ----------
const DIV_EXAMPLES = { plain: [972, 4], rem: [823, 5], zero: [4215, 4], tens: [1275, 30], two: [3157, 13] };
const hasZeroInside = (q) => /[1-9]0+[1-9]/.test(String(q));

function divisionParts(rng, tier) {
  const kind = tier === 1 ? 'plain' : tier === 3 ? 'two' : pick(rng, ['rem', 'zero', 'tens']);
  let d;
  let q;
  let r = 0;
  if (kind === 'plain') {
    d = ri(rng, 2, 9);
    q = ri(rng, 12, 999);
    if (String(q).includes('0')) return null;
  } else if (kind === 'rem') {
    d = ri(rng, 2, 9);
    q = ri(rng, 12, 999);
    r = ri(rng, 1, d - 1);
  } else if (kind === 'zero') {
    d = ri(rng, 2, 9);
    q = rng() < 0.6 ? ri(rng, 1, 9) * 100 + ri(rng, 1, 9) : ri(rng, 1, 2) * 1000 + ri(rng, 1, 9) * 10 + ri(rng, 0, 9);
    if (q > 9999 || !hasZeroInside(q)) return null;
    r = rng() < 0.6 ? ri(rng, 1, d - 1) : 0;
  } else if (kind === 'tens') {
    d = ri(rng, 2, 9) * 10;
    q = ri(rng, 12, Math.floor(9999 / d) - 1); // a whole-ten divisor divides at most 9,999
    r = rng() < 0.75 ? ri(rng, 1, d - 1) : 0;
  } else {
    d = ri(rng, 12, 99);
    if (d % 10 === 0) return null;
    q = ri(rng, 12, Math.floor(9999 / d) - 1); // a three or four digit dividend, as in the textbook
    if (String(q).includes('0') && rng() < 0.5) return null;
    r = rng() < 0.8 ? ri(rng, 1, d - 1) : 0;
  }
  return { kind, d, q, r, n: d * q + r };
}

function divide(rng, tier) {
  for (;;) {
    const p = divisionParts(rng, tier);
    if (!p || p.n >= 1_000_000 || (tier === 3 && p.n > 9999)) continue;
    const { kind, d, q, r, n } = p;
    const qNoZero = Number(String(q).replace(/0/g, ''));
    const misses = [];
    if (String(q).includes('0')) misses.push({ value: [qNoZero, r], tag: 'ops-div-zero' });
    if (q > 1) misses.push({ value: [q - 1, r + d], tag: 'ops-rem-big' });
    if (r > 0 && r !== q) misses.push({ value: [r, q], tag: 'ops-div-swap' });
    let [en, ed] = DIV_EXAMPLES[kind];
    if (en === n && ed === d) [en, ed] = DIV_EXAMPLES.plain;
    const eq = Math.floor(en / ed);
    const nudge = {
      plain: 'לוקחים ספרות מהצד שמאל עד שהמספר גדול או שווה למחלק, ובודקים כמה פעמים המחלק נכנס בו. כופלים, מחסרים, מורידים ספרה, וחוזרים.',
      rem: 'בכל שלב: כמה פעמים המחלק נכנס? כופלים, מחסרים, מורידים ספרה. בסוף נשארת שארית, והיא תמיד קטנה מהמחלק.',
      zero: 'אם אחרי שמורידים ספרה המספר עדיין קטן מהמחלק, כותבים 0 במנה ומורידים עוד ספרה. כל ספרה שמורידים מקבלת ספרה במנה.',
      tens: 'המחלק עגול, אז אפשר לחשוב כמה עשרות נכנסות. כל שלב: כמה פעמים המחלק נכנס? כופלים, מחסרים, מורידים ספרה. השארית קטנה מהמחלק.',
      two: 'כשהמחלק דו-ספרתי, מתחילים מהספרות הראשונות שמרכיבות מספר גדול או שווה לו. הכפולות של המחלק יעזרו להעריך כמה פעמים הוא נכנס. השארית תמיד קטנה מהמחלק.',
    }[kind];
    return {
      key: `op-div|${n}|${d}`, type: 'pair', labels: ['מנה', 'שארית'], answer: [q, r], misses,
      prompt: 'חשבי בחילוק ארוך. כתבי את המנה ואת השארית (אם אין שארית, כתבי 0).',
      show: ltr(`${fmt(n)} : ${d}`),
      hints: [
        nudge,
        `הכפולות של ${d}: ${ltr([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => fmt(k * d)).join(', '))}. כל ? היא ספרה במנה:` + divLayout(n, d, true),
        `דוגמה: ${ltr(`${fmt(en)} : ${ed}`)}` + divLayout(en, ed, false) + `<p>המנה ${eq} והשארית ${en - eq * ed}.</p>`,
      ],
      solution: divLayout(n, d, false) + `<p>מנה: ${fmt(q)}, שארית: ${r}.</p><p>בדיקה: ${ltr(`${d} × ${fmt(q)} + ${r} = ${fmt(n)}`)}, והשארית ${r} קטנה מ-${d}.</p>`,
    };
  }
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
      const d = tier === 3 ? ri(rng, 12, 49) : ri(rng, 2, 9);
      const qv = tier === 1 ? ri(rng, 12, 99) : tier === 3 ? ri(rng, 12, Math.floor(9999 / d) - 1) : ri(rng, 100, 999); // a two-digit divisor divides at most 9,999
      [a, b, c] = [d * qv, d, tier === 1 ? ri(rng, 20, 900) : ri(rng, 500, 9000)];
      first = qv;
    }
    const answer = sign === '+' ? first + c : first - c;
    const verb = { '×': 'כפל', '−': 'חיסור', ':': 'חילוק' }[op];
    const layout = op === '×' ? mulLayout(a, b, true) : op === '−' ? subLayout(a, b, true) : divLayout(a, b, true);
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
        `בשלב הראשון מחשבים ${verb} (במאונך אם צריך), ובשלב השני רק ${sign === '+' ? 'מוסיפים' : 'מחסירים'} את ${fmt(c)} לתוצאה.`,
        'כך נראה השלב הראשון, וכל □ היא ספרה:' + layout,
        `דוגמה: ${ltr('12 × 3 + 10')}. קודם ${ltr('12 × 3 = 36')}, ואחר כך ${ltr('36 + 10 = 46')}.`,
      ],
      solution: `<p>${ltr(`${fmt(a)} ${op} ${fmt(b)} = ${fmt(first)}`)}</p><p>${ltr(`${fmt(first)} ${sign} ${fmt(c)} = ${fmt(answer)}`)}</p>`,
    };
  }
}

export const learn = {
  text: `<p><b>חיסור במאונך:</b> מתחילים מהיחידות. אם הספרה העליונה קטנה, שואלים 10 מהמקום שמשמאל. כשיש שם 0, השאלה ממשיכה עוד שמאלה, והאפסים שבדרך הופכים ל-9.</p>
    <p><b>כפל במאונך:</b> מכפילים בכל ספרה בנפרד, וכל שורה זזה מקום אחד שמאלה (כותבים 0 בסופה). בסוף מחברים את השורות.</p>
    <p><b>חילוק ארוך:</b> כמה פעמים נכנס? כופלים, מחסרים, מורידים ספרה. כותבים מנה ושארית. <b>השארית תמיד קטנה מהמחלק</b>, ואפשר לבדוק: ${ltr('מחלק × מנה + שארית = המספר')}.</p>`,
  figure: () => divLayout(1509, 7, false),
};

export const tips = {
  'ops-borrow': 'כשהספרה העליונה קטנה מהתחתונה, שואלים 10 מהמקום שמשמאל, והספרה ששאלנו ממנה קטנה ב-1. כשיש שם 0, שואלים עוד שמאלה, והאפס נהיה 9. לא מחסרים את הקטנה מהגדולה.',
  'ops-noshift': 'בכפל במאונך כל שורה זזה מקום אחד שמאלה (כותבים 0 בסופה), כי הספרה הבאה היא עשרות, אחר כך מאות. בלי ההזזה מחברים שורות שלא באותו מקום.',
  'ops-div-zero': 'כשאחרי הורדת ספרה המספר עדיין קטן מהמחלק, המחלק נכנס 0 פעמים: כותבים 0 במנה ומורידים עוד ספרה. כל ספרה שמורידים מקבלת ספרה במנה.',
  'ops-rem-big': 'השארית תמיד קטנה מהמחלק. אם יצאה שארית שגדולה או שווה למחלק, הוא עוד נכנס פעם אחת, וצריך להגדיל את המנה.',
  'ops-div-swap': 'הסדר חשוב: קודם המנה (כמה פעמים נכנס), ואחר כך השארית (מה שנשאר).',
};

export const generators = [
  { skill: 'op-sub', name: 'חיסור במאונך', tiers: [1, 2, 3], make: subtract },
  { skill: 'op-mul', name: 'כפל במאונך', tiers: [1, 2, 3], make: multiply },
  { skill: 'op-div', name: 'חילוק ארוך', tiers: [1, 2, 3], make: divide },
  { skill: 'op-mixed', name: 'תרגיל משולב', tiers: [1, 2, 3], make: mixed },
];
