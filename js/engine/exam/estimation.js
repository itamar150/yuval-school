// Exam station 109, שוק האומדן: rounding and estimating without calculating exactly.
// Rounding to tens / hundreds / thousands (5 and up rounds up), missing digits, estimating a product or a sum,
// "is it bigger than ...", "is this answer reasonable", and which of two expressions is larger.
import * as F from '../figures.js';
import { ri, pick, shuffle, ltr, num, fmt, withOptions } from './kit.js';

export const learn = {
  text: `<p><b>לעגל</b> מספר פירושו להחליף אותו במספר קרוב ועגול יותר. כדי לעגל לעשרות, למאות או לאלפים, מסתכלים על הספרה שמימין למקום העיגול: <b>5 ומעלה</b> — עולים למספר העגול הבא, <b>4 ומטה</b> — נשארים.</p>
    <p>למשל ${ltr('4,837')}: ספרת העשרות היא 3, ולכן ${ltr('4,837 ≈ 4,800')}.</p>
    <p><b>לאמוד</b> פירושו לעגל את המספרים ואז לחשב בקלות: ${ltr('525 × 18 ≈ 500 × 20 = 10,000')}. הסימן ≈ פירושו "בערך שווה".</p>`,
  figure: () => F.numberLine({ min: 4800, max: 4900, step: 50, labelEvery: 1, marks: [{ value: 4837, label: '4,837' }] }).svg,
};

export const tips = {
  'es-direction': 'בדקי לאיזה כיוון מעגלים: הספרה שמימין למקום העיגול היא 5 ומעלה — עולים למספר העגול הבא; היא 4 ומטה — נשארים. כשהספרה היא בדיוק 5, עולים.',
  'es-place': 'שימי לב לאיזה מקום מעגלים (עשרות, מאות או אלפים) ולכמה אפסים צריך בסוף. מספר שעיגלו נכון אבל בגודל שונה פי 10 או פי 100 הוא לא האומדן.',
  'es-compare': 'באומדן לא מחשבים במדויק: מעגלים כל מספר לספרה הראשונה שלו, מחשבים בקלות, ומשווים את התוצאה.',
};

const roundTo = (n, p) => Math.round(n / p) * p;
const PLACES = {
  10: { to: 'לעשרות', near: 'לעשרות הקרובות', digit: 'ספרת האחדות', exA: 3462, exB: 3468, upA: '3,460', upB: '3,470' },
  100: { to: 'למאות', near: 'למאות הקרובות', digit: 'ספרת העשרות', exA: 7241, exB: 7281, upA: '7,200', upB: '7,300' },
  1000: { to: 'לאלפים', near: 'לאלפים הקרובים', digit: 'ספרת המאות', exA: 2380, exB: 2680, upA: '2,000', upB: '3,000' },
};

// The two round numbers around x, with the middle tick, and x itself marked: the visual aid for rounding.
const aroundAid = (x, p) => {
  const lo = Math.floor(x / p) * p;
  return F.numberLine({ min: lo, max: lo + p, step: p / 2, labelEvery: 1, marks: [{ value: x, label: fmt(x) }], width: 450 }).svg;
};
// All the numbers that round to `target`: the range, drawn.
const rangeAid = (target, p) => F.numberLine({ min: target - p, max: target + p, step: p / 2, labelEvery: 1, marks: [{ value: target, label: '≈', color: F.FIG_COLORS.green }], width: 450 }).svg;

function missesOf(answer, list) {
  const seen = new Set([answer]);
  const out = [];
  for (const [value, tag] of list) {
    if (!Number.isFinite(value) || value < 0 || seen.has(value)) continue;
    seen.add(value);
    out.push({ value, tag });
  }
  return out;
}

// ---------- round to tens / hundreds / thousands ----------
const ROUND_SPEC = { 1: { lo: 100, hi: 9999, places: [10, 100] }, 2: { lo: 1000, hi: 99999, places: [10, 100, 1000] }, 3: { lo: 1000, hi: 999999, places: [10, 100, 1000] } };

function roundNumber(rng, tier) {
  const spec = ROUND_SPEC[tier];
  for (;;) {
    const p = pick(rng, spec.places);
    let n;
    const kind = tier === 3 ? pick(rng, ['carry', 'half', 'any', 'any']) : 'any';
    if (kind === 'carry') {
      const big = ri(rng, 1, 99) * pick(rng, [1000, 10000]);
      n = big - ri(rng, 1, p / 2 - 1 || 1);
    } else if (kind === 'half') n = ri(rng, spec.lo / p, Math.floor(spec.hi / p) - 1) * p + p / 2;
    else n = ri(rng, spec.lo, spec.hi);
    if (n < spec.lo || n > spec.hi || n % p === 0) continue;
    if (tier < 3 && n % p === p / 2) continue;
    const answer = roundTo(n, p);
    const lo = Math.floor(n / p) * p;
    const other = answer === lo ? lo + p : lo;
    const wrongPlace = Object.keys(PLACES).map(Number).filter((q) => q !== p).map((q) => [roundTo(n, q), 'es-place']);
    const info = PLACES[p];
    const digit = Math.floor(n / (p / 10)) % 10;
    const useB = n === info.exA;
    const ex = useB ? info.exB : info.exA;
    const exResult = useB ? info.upB : info.upA;
    return {
      key: `es-round|${n}|${p}`, type: 'number', answer,
      prompt: `עגלי את ${num(n)} ${info.near}.`, show: '',
      misses: missesOf(answer, [[other, 'es-direction'], ...wrongPlace]),
      hints: [
        `כדי לעגל ${info.to} מסתכלים על ${info.digit}. אם היא 5 או יותר, עולים למספר העגול הבא. אם היא 4 או פחות, נשארים בקודם.`,
        `המספר ${num(n)} נמצא בין שני מספרים עגולים: ${num(lo)} ו-${num(lo + p)}. הנקודה האמצעית מראה איפה מתחילים לעלות. האם המספר קרוב יותר לשמאל או לימין?` + aroundAid(n, p),
        `דוגמה: ${num(ex)} מעוגל ${info.to}. ${info.digit} היא ${Math.floor(ex / (p / 10)) % 10}, ולכן התוצאה ${exResult}.`,
      ],
      solution: aroundAid(n, p) + `<p>${info.digit} של ${num(n)} היא <b>${digit}</b>. ${digit >= 5 ? 'היא 5 או יותר, ולכן עולים' : 'היא 4 או פחות, ולכן נשארים'}: ${ltr(`${fmt(n)} ≈ ${fmt(answer)}`)}.</p>`,
    };
  }
}

// ---------- a missing digit: what makes the number round to the given value ----------
const withDigit = (digits, pos, d) => Number(digits.map((c, i) => (i === digits.length - 1 - pos ? d : c)).join(''));
function blank(digits, pos, mark) {
  const d = digits.map((c, i) => (i === digits.length - 1 - pos ? mark : c));
  return d.map((ch, i) => (i > 0 && (d.length - i) % 3 === 0 ? ',' : '') + ch).join('');
}
const log10 = (p) => Math.round(Math.log10(p));

const DIGIT_SPEC = { 1: { lens: [3, 4], places: [10, 100] }, 2: { lens: [4, 5], places: [10, 100, 1000] }, 3: { lens: [5, 6], places: [100, 1000] } };
function missingDigit(rng, tier) {
  const spec = DIGIT_SPEC[tier];
  for (;;) {
    const len = pick(rng, spec.lens);
    const p = pick(rng, spec.places);
    const pos = log10(p);
    if (pos > len - 1) continue;
    const up = tier === 1 ? false : rng() < 0.5;
    const digits = Array.from({ length: len }, () => ri(rng, 0, 9));
    digits[0] = ri(rng, 1, 9);
    const leading = pos === len - 1;
    digits[len - 1 - pos] = ri(rng, leading ? 1 : 0, 8);
    digits[len - pos] = up ? ri(rng, 5, 9) : ri(rng, 0, 4);
    const h = digits[len - 1 - pos];
    const u = digits[len - pos];
    const n = Number(digits.join(''));
    const target = roundTo(n, p);
    const solutions = [];
    for (let d = leading ? 1 : 0; d <= 9; d++) if (roundTo(withDigit(digits, pos, d), p) === target) solutions.push(d);
    if (solutions.length !== 1 || solutions[0] !== h) continue;
    const info = PLACES[p];
    const shown = blank(digits, pos, '□');
    const exText = up
      ? `דוגמה: ב-${ltr('8,□67')} מעגלים למאות ל-${ltr('8,500')}. ספרת העשרות היא 6, וזה 5 או יותר, אז עלינו. לכן לפני העיגול ספרת המאות הייתה 4, והמספר ${ltr('8,467')}.`
      : `דוגמה: ב-${ltr('6,□41')} מעגלים למאות ל-${ltr('6,300')}. ספרת העשרות היא 4, וזה פחות מ-5, אז נשארנו באותה ספרת מאות. לכן הספרה החסרה היא 3.`;
    return {
      key: `es-digit|${blank(digits, pos, '#')}|${p}|${target}`, type: 'number', answer: h,
      prompt: `המספר ${ltr(shown)} מעוגל ${info.to} ל-${num(target)}. איזו ספרה כתובה במקום ה-□?`, show: '',
      misses: missesOf(h, [[up ? h + 1 : -1, 'es-direction'], [u, 'es-place']]),
      hints: [
        `${info.digit} היא ${u}. ${up ? 'היא 5 או יותר, ולכן העיגול עולה' : 'היא 4 או פחות, ולכן העיגול נשאר'}. מה זה אומר על הספרה החסרה, לעומת הספרה במספר המעוגל?`,
        `כל המספרים שמעוגלים ${info.to} ל-${num(target)} נמצאים סביב ${num(target)}, בטווח של חצי ${fmt(p)} לכל צד. בדקי איזו ספרה במקום ה-□ מכניסה את המספר לטווח הזה.` + rangeAid(target, p),
        exText,
      ],
      solution: rangeAid(target, p) + `<p>${info.digit} היא ${u}, ${up ? 'וזה 5 או יותר, ולכן עולים: הספרה במקום ה-□ קטנה ב-1 מהספרה של המספר המעוגל' : 'וזה 4 או פחות, ולכן נשארים: הספרה במקום ה-□ זהה לספרה של המספר המעוגל'}.</p><p>הספרה החסרה היא <b>${h}</b>: ${ltr(`${fmt(n)} ≈ ${fmt(target)}`)}.</p>`,
    };
  }
}

// ---------- several digits fit (several answers) ----------
function missingDigits(rng, tier) {
  const spec = DIGIT_SPEC[tier === 2 ? 2 : 3];
  for (;;) {
    const len = pick(rng, [4, 5, 6]);
    const p = pick(rng, spec.places);
    const q = log10(p) - 1;
    if (q >= len - 1) continue;
    const digits = Array.from({ length: len }, () => ri(rng, 0, 9));
    digits[0] = ri(rng, 1, 9);
    const up = rng() < 0.5;
    const base = withDigit(digits, q, 0);
    const down = Math.floor(base / p) * p;
    const target = up ? down + p : down;
    const rights = [];
    for (let d = 0; d <= 9; d++) if (roundTo(withDigit(digits, q, d), p) === target) rights.push(d);
    if (rights.length < 2 || rights.length > 8) continue;
    const info = PLACES[p];
    const shown = blank(digits, q, '□');
    const exText = up
      ? `דוגמה: ב-${ltr('5,3□8')} מעגלים למאות ל-${ltr('5,400')}. כדי שהמספר יעלה למאה הבאה, ספרת העשרות צריכה להיות 5 או יותר: 5, 6, 7, 8, 9.`
      : `דוגמה: ב-${ltr('7,3□2')} מעגלים למאות ל-${ltr('7,300')}. כדי שהמספר יישאר באותה מאה, ספרת העשרות צריכה להיות 4 או פחות: 0, 1, 2, 3, 4.`;
    return {
      key: `es-digits|${blank(digits, q, '#')}|${p}|${target}`, type: 'multi',
      options: Array.from({ length: 10 }, (_, d) => (rights.includes(d) ? { label: String(d) } : { label: String(d), tag: 'es-direction' })),
      answer: rights,
      prompt: `המספר ${ltr(shown)} מעוגל ${info.to} ל-${num(target)}. אילו ספרות אפשר לכתוב במקום ה-□? סמני את כולן.`, show: '',
      hints: [
        `כשמעגלים ${info.to}, הספרה במקום ה-□ היא זו שקובעת אם עולים או נשארים: אם היא 5 או יותר עולים, ואם היא 4 או פחות נשארים.`,
        `המספרים שמעוגלים ${info.to} ל-${num(target)} הם אלה שבטווח סביבו, חצי ${fmt(p)} לכל צד. בדקי אילו ספרות מכניסות את המספר לטווח.` + rangeAid(target, p),
        exText,
      ],
      solution: rangeAid(target, p) + `<p>${up ? 'כדי לעלות' : 'כדי להישאר'} צריך שהספרה במקום ה-□ תהיה ${up ? '5 או יותר' : '4 או פחות'}.</p><p>הספרות: <b>${rights.join(', ')}</b>.</p>`,
    };
  }
}

// ---------- estimating a product or a sum ----------
const leadOf = (x) => { const k = 10 ** (String(x).length - 1); return Math.round(x / k) * k; };
const tenOf = (x) => 10 ** (String(x).length - 1);
// Far from a half, so that "the nearest round number" is clear to everyone.
const crisp = (x) => x < 10 || (() => { const f = (x % tenOf(x)) / tenOf(x); return f < 0.35 || f > 0.65; })();
const isRound = (x) => x >= 10 && x % tenOf(x) === 0;
const otherWay = (x) => { const k = tenOf(x); const down = Math.floor(x / k) * k; return leadOf(x) === down ? down + k : down; };
const placeWay = (x) => (x >= 10 ? leadOf(x) / 10 : x * 10);
const apply = (op, a, b) => (op === '×' ? a * b : a + b);

const CALC_SHAPES = {
  '×': { 1: [[[12, 98], [3, 9]]], 2: [[[110, 980], [3, 9]], [[110, 980], [12, 98]]], 3: [[[1100, 9800], [12, 98]], [[110, 980], [110, 980]]] },
  '+': { 1: [[[12, 98], [12, 98]]], 2: [[[110, 980], [110, 980]], [[1100, 9800], [110, 980]]], 3: [[[1100, 9800], [1100, 9800]], [[11000, 98000], [1100, 9800]]] },
};
function operandsFor(rng, op, tier) {
  for (;;) {
    const [ra, rb] = pick(rng, CALC_SHAPES[op][tier]);
    const a = ri(rng, ra[0], ra[1]);
    const b = ri(rng, rb[0], rb[1]);
    if (!crisp(a) || !crisp(b) || isRound(a) || isRound(b)) continue;
    if (op === '+' && a === b) continue;
    return [a, b];
  }
}

// Four candidate estimates [value, a', b', tag] around the right one, or null if the right one is not clearly the best.
function estimateOptions(rng, op, a, b) {
  const la = leadOf(a);
  const lb = leadOf(b);
  const right = apply(op, la, lb);
  const exact = apply(op, a, b);
  const wrongs = [];
  if (a >= 10) wrongs.push([otherWay(a), lb, 'es-direction'], [placeWay(a), lb, 'es-place']);
  if (b >= 10) wrongs.push([la, otherWay(b), 'es-direction'], [la, placeWay(b), 'es-place']);
  else wrongs.push([la, placeWay(b), 'es-place']);
  const usable = wrongs.filter(([x, y]) => apply(op, x, y) !== right);
  const picks = shuffle(rng, usable).filter((w, i, arr) => arr.findIndex((v) => apply(op, v[0], v[1]) === apply(op, w[0], w[1])) === i).slice(0, 3);
  if (picks.length < 3) return null;
  if (!picks.some((w) => w[2] === 'es-direction')) return null;
  // Every wrong option must be clearly worse: at least 3 times farther than the right one, and more than 10% off.
  if (!picks.every((w) => { const d = Math.abs(apply(op, w[0], w[1]) - exact); return d >= 3 * Math.abs(right - exact) && d > 0.1 * exact; })) return null;
  return { right: [right, la, lb], wrongs: picks };
}

const CALC_EXAMPLE = { '×': 'דוגמה: כדי לאמוד את 38 × 7 מעגלים את 38 ל-40, ומחשבים 40 × 7 = 280.', '+': 'דוגמה: כדי לאמוד את 620 + 280 מעגלים כל מספר למאות: 600 + 300 = 900.' };
function aidFor(a, b) { return a >= 10 ? aroundAid(a, tenOf(a)) : aroundAid(b, tenOf(b)); }

function estimateCalc(rng, tier) {
  for (;;) {
    const op = rng() < 0.5 ? '×' : '+';
    const [a, b] = operandsFor(rng, op, tier);
    const opts = estimateOptions(rng, op, a, b);
    if (!opts) continue;
    const asResult = tier === 3 || (tier === 2 && rng() < 0.5);
    const expr = (x, y) => ltr(`${fmt(x)} ${op} ${fmt(y)}`);
    const label = (x, y) => (asResult ? { label: ltr(fmt(apply(op, x, y))) } : { label: expr(x, y) });
    const right = label(opts.right[1], opts.right[2]);
    const wrongs = opts.wrongs.map(([x, y, tag]) => ({ ...label(x, y), tag }));
    const { options, answer } = withOptions(rng, right, wrongs);
    if (new Set(options.map((o) => o.label)).size < 4) continue;
    const exact = apply(op, a, b);
    const [r, la, lb] = opts.right;
    const first = a >= 10 ? a : b;
    return {
      key: `es-calc|${a}${op === '×' ? 'x' : 'p'}${b}|${asResult ? 'r' : 'e'}`, type: 'choice', options, answer,
      prompt: asResult ? `מהו האומדן הטוב ביותר ל-${expr(a, b)}?` : `איזה חישוב הוא אומדן טוב ל-${expr(a, b)}?`, show: '',
      hints: [
        `לאמוד פירושו לעגל כל מספר לספרה הראשונה שלו ואז לחשב בקלות. עגלי כל אחד מהמספרים בתרגיל.`,
        `הנה המספר ${num(first)} על הישר בין שני מספרים עגולים. הוא קרוב יותר לאחד מהם? כך עושים גם עם המספר השני.` + aidFor(a, b),
        CALC_EXAMPLE[op],
      ],
      solution: `<p>${num(a)} ≈ ${num(la)}${' '}ו-${num(b)} ≈ ${num(lb)}</p><p>${ltr(`${fmt(la)} ${op} ${fmt(lb)} = ${fmt(r)}`)}</p><p>החישוב המדויק הוא ${num(exact)}, והאומדן קרוב אליו.</p>`,
    };
  }
}

// ---------- "is 35 × 42 greater than 1,000?" without calculating ----------
function greaterThan(rng, tier) {
  for (;;) {
    const op = rng() < 0.6 ? '×' : '+';
    const [a, b] = operandsFor(rng, op, tier);
    const exact = apply(op, a, b);
    const est = apply(op, leadOf(a), leadOf(b));
    const ratio = pick(rng, [0.5, 0.6, 1.5, 1.7, 0.4, 2]);
    const T = leadOf(Math.round(exact * ratio));
    const yes = exact > T;
    if (T < 10 || Math.abs(exact - T) / T < 0.25 || (est > T) !== yes || Math.abs(est - T) / T < 0.2) continue;
    const expr = ltr(`${fmt(a)} ${op} ${fmt(b)}`);
    const options = [{ label: `כן, גדול מ-${fmt(T)}` }, { label: `לא, קטן מ-${fmt(T)}` }];
    options[yes ? 1 : 0].tag = 'es-compare';
    return {
      key: `es-gt|${a}${op === '×' ? 'x' : 'p'}${b}|${T}`, type: 'choice', options, answer: yes ? 0 : 1,
      prompt: `האם ${expr} גדול מ-${num(T)}? אפשר לענות בלי לחשב במדויק.`, show: '',
      hints: [
        'לא צריך תוצאה מדויקת. עגלי כל מספר לספרה הראשונה שלו, חשבי בקלות, ובדקי אם התוצאה גדולה מהמספר שבשאלה או קטנה ממנו.',
        `הנה המספר ${num(a >= 10 ? a : b)} על הישר בין שני מספרים עגולים. לאיזה מהם הוא קרוב?` + aidFor(a, b),
        op === '×' ? `דוגמה: האם ${num(19)} × ${num(52)} גדול מ-${num(500)}? ${num(19)} ≈ ${num(20)} ו-${num(52)} ≈ ${num(50)}, ו-${ltr('20 × 50 = 1,000')}. זה הרבה יותר מ-${num(500)}, ולכן כן.` : `דוגמה: האם ${num(620)} + ${num(280)} גדול מ-${num(1500)}? ${ltr('600 + 300 = 900')}. זה הרבה פחות מ-${num(1500)}, ולכן לא.`,
      ],
      solution: `<p>${num(a)} ≈ ${num(leadOf(a))} ו-${num(b)} ≈ ${num(leadOf(b))}.</p><p>${ltr(`${fmt(leadOf(a))} ${op} ${fmt(leadOf(b))} = ${fmt(est)}`)}</p><p>${num(est)} ${yes ? 'גדול' : 'קטן'} מ-${num(T)}, ולכן התשובה: ${yes ? 'כן' : 'לא'}.</p>`,
    };
  }
}

// ---------- "Dana got 83,580. Is that reasonable?" ----------
const NAMES = [
  { name: 'דנה', f: true }, { name: 'מיכל', f: true }, { name: 'תמר', f: true }, { name: 'נועה', f: true }, { name: 'רוני', f: true },
  { name: 'יואב', f: false }, { name: 'איתי', f: false }, { name: 'נועם', f: false }, { name: 'אורי', f: false }, { name: 'עידו', f: false },
];
const PLAUS_OPTIONS = [{ label: 'כן, התוצאה סבירה' }, { label: 'לא, התוצאה גדולה מדי', tag: 'es-place' }, { label: 'לא, התוצאה קטנה מדי', tag: 'es-place' }];
const PLAUS_EXAMPLE = { '×': 'דוגמה: מישהו חישב 49 × 11 וקיבל 5,390. האומדן הוא 50 × 10 = 500. התוצאה 5,390 גדולה בערך פי 10 מהאומדן, ולכן היא לא סבירה (כנראה נוסף 0).', '+': 'דוגמה: מישהו חישב 290 + 410 וקיבל 70. האומדן הוא 300 + 400 = 700. התוצאה 70 קטנה בהרבה מהאומדן, ולכן היא לא סבירה.' };

function reasonable(rng, tier) {
  for (;;) {
    const op = rng() < 0.55 ? '×' : '+';
    const [a, b] = operandsFor(rng, op, tier);
    const exact = apply(op, a, b);
    const kind = pick(rng, [0, 1, 2]);
    const claim = kind === 0 ? exact : kind === 1 ? exact * 10 : Math.floor(exact / 10);
    if (claim < 1 || claim > 999_999) continue;
    const who = pick(rng, NAMES);
    const est = apply(op, leadOf(a), leadOf(b));
    const expr = ltr(`${fmt(a)} ${op} ${fmt(b)}`);
    return {
      key: `es-plaus|${a}${op === '×' ? 'x' : 'p'}${b}|${claim}`, type: 'choice', options: PLAUS_OPTIONS.map((o) => ({ ...o })), answer: kind,
      prompt: `${who.name} ${who.f ? 'חישבה' : 'חישב'} ${expr} ${who.f ? 'וקיבלה' : 'וקיבל'} ${num(claim)}. האם התוצאה סבירה?`, show: '',
      hints: [
        'לפני שמחשבים בדיוק, אומדים בערך כמה אמורה לצאת התוצאה. עגלי כל מספר, חשבי, והשוואי לתוצאה שבשאלה.',
        `הנה המספר ${num(a >= 10 ? a : b)} על הישר בין שני מספרים עגולים. לאיזה מהם הוא קרוב? משם מגיעים לאומדן.` + aidFor(a, b),
        PLAUS_EXAMPLE[op],
      ],
      solution: `<p>אומדן: ${ltr(`${fmt(leadOf(a))} ${op} ${fmt(leadOf(b))} = ${fmt(est)}`)}.</p><p>${num(claim)} ${kind === 0 ? `קרוב לאומדן, ולכן התוצאה סבירה. (החישוב המדויק: ${fmt(exact)}.)` : kind === 1 ? 'גדול בערך פי 10 מהאומדן, ולכן התוצאה גדולה מדי.' : 'קטן בערך פי 10 מהאומדן, ולכן התוצאה קטנה מדי.'}</p>`,
    };
  }
}

// ---------- which of two expressions is larger, without calculating ----------
function whichLarger(rng, tier) {
  for (;;) {
    const op = rng() < 0.55 ? '×' : '+';
    const [a, b] = operandsFor(rng, op, tier);
    const [c, d] = operandsFor(rng, op, tier);
    const x = apply(op, a, b);
    const y = apply(op, c, d);
    const ex = apply(op, leadOf(a), leadOf(b));
    const ey = apply(op, leadOf(c), leadOf(d));
    if (ex === ey || (ex > ey) !== (x > y)) continue;
    if (Math.max(x, y) / Math.min(x, y) < 1.25 || Math.max(ex, ey) / Math.min(ex, ey) < 1.2) continue;
    const e1 = `${fmt(a)} ${op} ${fmt(b)}`;
    const e2 = `${fmt(c)} ${op} ${fmt(d)}`;
    const firstBigger = x > y;
    const options = [{ label: ltr(e1) }, { label: ltr(e2) }].map((o, i) => (i === (firstBigger ? 0 : 1) ? o : { ...o, tag: 'es-compare' }));
    return {
      key: `es-larger|${[`${a}${op === '×' ? 'x' : 'p'}${b}`, `${c}${op === '×' ? 'x' : 'p'}${d}`].sort().join('|')}`, type: 'choice', options, answer: firstBigger ? 0 : 1,
      prompt: 'איזה ביטוי גדול יותר? אין צורך לחשב במדויק.', show: '',
      hints: [
        'עגלי כל מספר בכל ביטוי לספרה הראשונה שלו, חשבי את שני האומדנים, והשוואי ביניהם.',
        `הנה המספר ${num(a >= 10 ? a : b)} על הישר בין שני מספרים עגולים. לאיזה מהם הוא קרוב? כך עושים בכל אחד מהמספרים.` + aidFor(a, b),
        op === '×' ? 'דוגמה: כדי להשוות בין 48 × 21 לבין 29 × 38, מעגלים: 50 × 20 = 1,000 ו-30 × 40 = 1,200. השני גדול יותר.' : 'דוגמה: כדי להשוות בין 410 + 290 לבין 190 + 320, מעגלים: 400 + 300 = 700 ו-200 + 300 = 500. הראשון גדול יותר.',
      ],
      solution: `<p>${ltr(`${fmt(leadOf(a))} ${op} ${fmt(leadOf(b))} = ${fmt(ex)}`)}<br>${ltr(`${fmt(leadOf(c))} ${op} ${fmt(leadOf(d))} = ${fmt(ey)}`)}</p><p>${firstBigger ? 'הביטוי הראשון' : 'הביטוי השני'} גדול יותר.</p>`,
    };
  }
}

export const generators = [
  { skill: 'es-round', name: 'עיגול לעשרות, מאות ואלפים', tiers: [1, 2, 3], make: roundNumber },
  { skill: 'es-digit', name: 'ספרה חסרה לפי עיגול', tiers: [1, 2, 3], make: missingDigit },
  { skill: 'es-digits', name: 'כל הספרות שמתאימות לעיגול', tiers: [2, 3], make: missingDigits },
  { skill: 'es-calc', name: 'אומדן של תרגיל', tiers: [1, 2, 3], make: estimateCalc },
  { skill: 'es-gt', name: 'גדול מ... בלי לחשב', tiers: [1, 2, 3], make: greaterThan },
  { skill: 'es-plaus', name: 'האם התוצאה סבירה', tiers: [1, 2, 3], make: reasonable },
  { skill: 'es-larger', name: 'איזה ביטוי גדול יותר', tiers: [1, 2, 3], make: whichLarger },
];
