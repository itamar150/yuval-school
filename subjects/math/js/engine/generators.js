// Question generators for the seven stations. Topics and number ranges follow the school
// review sheet; SHEET holds the sheet's own items and the gen* functions make look-alikes.
import { toWords, fmt } from './hebrewNumbers.js';
import * as V from './visuals.js';

export const ROUND_SIZE = 8;

// ---------- random helpers ----------
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = (rng, arr, k) => shuffle(rng, arr).slice(0, k);
const list = (nums) => nums.map(fmt).join(' , ');
const big = (n) => `<span class="num" dir="ltr">${fmt(n)}</span>`;
const eq = (text) => `<span class="num" dir="ltr">${text}</span>`;

// ---------- station 1: digits <-> words ----------
function wordsToDigits(n, prompt) {
  return {
    station: 1, skill: 'w2d', type: 'number', answer: n,
    prompt: prompt || 'כתבי את המספר בספרות.',
    show: `<span class="words">${toWords(n)}</span>`,
    hints: [
      'קראי את המספר בחלקים: קודם המיליונים, אחר כך האלפים, ובסוף מה שנשאר. לכל חלק יש שלוש ספרות.',
      'כך המספר מתחלק לחלקים. כמה ספרות צריך לכתוב בכל חלק?' + V.groupsHint(n, false),
      `דוגמה: "${toWords(5030200)}" כותבים כך:` + V.groupsHint(5030200, true) + `<p>ביחד: ${big(5030200)}. עכשיו נסי את המספר שלך באותה דרך.</p>`,
    ],
    solution: V.groupsHint(n, true) + `<p>ביחד: ${big(n)}</p>`,
  };
}

function digitsToWords(n, rng) {
  const tokens = toWords(n).split(' ');
  const extras = sample(rng, ['אלף', 'מיליון', 'מאות', 'מאה', 'ועשר', 'אלפים'].filter((w) => !tokens.includes(w)), 2);
  return {
    station: 1, skill: 'd2w', type: 'words', answer: tokens, tiles: shuffle(rng, tokens.concat(extras)),
    prompt: 'בני את המספר במילים. לחצי על המילים לפי הסדר. שימי לב: יש מילים מיותרות!',
    show: big(n),
    hints: [
      'חלקי את המספר לקבוצות של שלוש ספרות, מימין לשמאל: יחידות, אלפים, מיליונים. קוראים כל קבוצה בנפרד.',
      'אלה הקבוצות של המספר:' + V.groupsDigits(n),
      `המספר מתחיל כך: <b>${tokens.slice(0, Math.ceil(tokens.length / 2)).join(' ')}</b> … המשיכי מכאן.`,
    ],
    solution: `<p>קוראים כך: <b>${tokens.join(' ')}</b></p>` + V.groupsHint(n, true),
  };
}

const groupValue = (rng) => pick(rng, [0, 0, ri(rng, 1, 9), ri(rng, 1, 9) * 10, ri(rng, 1, 9) * 100, ri(rng, 11, 99), ri(rng, 101, 999)]);
function genGappy(rng, maxTokens = 99) {
  for (;;) {
    const n = pick(rng, [0, ri(rng, 1, 9), ri(rng, 1, 9), ri(rng, 10, 99), ri(rng, 1, 9) * 100]) * 1_000_000 + groupValue(rng) * 1000 + groupValue(rng);
    if (n >= 10_000 && String(n).includes('0') && toWords(n).split(' ').length <= maxTokens) return n;
  }
}

// ---------- station 2: place value ----------
function valueOfDigit(n, pos) {
  const d = Math.floor(n / 10 ** pos) % 10;
  return {
    station: 2, skill: 'value', type: 'number', answer: d * 10 ** pos, data: { n, pos, d },
    prompt: `מה הערך שהספרה <b>${d}</b> מייצגת במספר?`,
    show: big(n),
    hints: [
      `מצאי באיזה מקום עומדת הספרה ${d}. סופרים מימין: יחידות, עשרות, מאות, אלפים…`,
      'הנה המספר בטבלת המבנה העשרוני:' + V.placeTable(n, pos),
      `דוגמה: במספר ${big(4582)} הספרה 5 עומדת במקום המאות, ולכן הערך שלה הוא ${big(500)}. אצלך הספרה ${d} עומדת במקום ${V.PLACE_OF[pos]}.`,
    ],
    solution: V.placeTable(n, pos) + `<p>הספרה ${d} עומדת במקום ${V.PLACE_OF[pos]}, ולכן הערך שלה הוא ${big(d * 10 ** pos)}.</p>`,
  };
}

function digitAtPlace(n, pos) {
  const d = Math.floor(n / 10 ** pos) % 10;
  return {
    station: 2, skill: 'digitAt', type: 'number', answer: d, data: { n, pos, d },
    prompt: `איזו ספרה כתובה במקום <b>${V.PLACE_OF[pos]}</b>?`,
    show: big(n),
    hints: [
      'סופרים את המקומות מימין לשמאל: יחידות, עשרות, מאות, אלפים, עשרות אלפים…',
      'הנה המספר בטבלת המבנה העשרוני. חפשי את העמודה המתאימה:' + V.placeTable(n),
      `דוגמה: במספר ${big(4582)} במקום העשרות כתובה הספרה 8.` + V.placeTable(n, pos),
    ],
    solution: V.placeTable(n, pos) + `<p>במקום ${V.PLACE_OF[pos]} כתובה הספרה ${d}.</p>`,
  };
}

function genPlace(rng) {
  for (;;) {
    const len = ri(rng, 4, 8);
    const n = ri(rng, 10 ** (len - 1), 10 ** len - 1);
    const s = String(n);
    const ok = [...s].map((ch, i) => ({ ch, pos: len - 1 - i })).filter((x) => x.ch !== '0' && s.split(x.ch).length === 2);
    if (ok.length) return { n, pos: pick(rng, ok).pos, len };
  }
}

// ---------- station 3: smallest / largest number from digits ----------
export function smallest(digits) {
  const s = digits.slice().sort((a, b) => a - b);
  const i = s.findIndex((d) => d !== 0);
  if (i > 0) { const [d] = s.splice(i, 1); s.unshift(d); }
  return s.join('');
}
export const largest = (digits) => digits.slice().sort((a, b) => b - a).join('');

function buildNumber(digits, mode) {
  const answer = mode === 'min' ? smallest(digits) : largest(digits);
  const sorted = digits.slice().sort((a, b) => a - b);
  const hasZero = digits.includes(0);
  return {
    station: 3, skill: mode === 'min' ? 'buildMin' : 'buildMax', type: 'digits', answer, tiles: digits.slice(), data: { digits, mode },
    prompt: `בני מכל הספרות את המספר <b>${mode === 'min' ? 'הקטן' : 'הגדול'} ביותר</b> שאפשר. לחצי על הספרות לפי הסדר.`,
    show: '',
    hints: [
      mode === 'min'
        ? 'הספרה השמאלית שווה הכי הרבה. כדי לקבל מספר קטן, שמים משמאל את הספרות הקטנות.'
        : 'הספרה השמאלית שווה הכי הרבה. כדי לקבל מספר גדול, שמים משמאל את הספרות הגדולות.',
      'הנה הספרות מסודרות מהקטנה לגדולה:' + V.digitChips(sorted) + (hasZero && mode === 'min' ? '<p>זכרי: מספר לא מתחיל ב-0.</p>' : ''),
      `דוגמה: מהספרות 5, 0, 3 — הקטן ביותר הוא ${big(305)} (לא 035!), והגדול ביותר הוא ${big(530)}.`,
    ],
    solution: `<p>התשובה: ${big(Number(answer))}</p><p>${mode === 'min'
      ? 'סידרנו את הספרות מהקטנה לגדולה' + (hasZero ? ', ושמנו בהתחלה את הספרה הקטנה ביותר שאינה 0.' : '.')
      : 'סידרנו את הספרות מהגדולה לקטנה.'}</p>`,
  };
}

function genDigits(rng, forceZero) {
  for (;;) {
    const digits = Array.from({ length: ri(rng, 4, 7) }, () => ri(rng, 0, 9));
    if (forceZero) digits[ri(rng, 0, digits.length - 1)] = 0;
    if (new Set(digits).size >= 3 && digits.filter((d) => d === 0).length <= 2) return digits;
  }
}

// ---------- station 4: previous / next ----------
function neighbor(shown, kind) {
  // kind: prev | next | fromPrev (shown is the previous of the secret) | fromNext
  const delta = kind === 'prev' || kind === 'fromNext' ? -1 : 1;
  const prompts = {
    prev: 'מהו המספר <b>הקודם</b> למספר הזה?',
    next: 'מהו המספר <b>העוקב</b> של המספר הזה?',
    fromPrev: 'זהו המספר <b>הקודם</b> למספר הסודי. מהו המספר הסודי?',
    fromNext: 'זהו המספר <b>העוקב</b> של המספר הסודי. מהו המספר הסודי?',
  };
  const answer = shown + delta;
  return {
    station: 4, skill: kind === 'prev' ? 'prev' : kind === 'next' ? 'next' : 'secret', type: 'number', answer, data: { shown, delta },
    prompt: prompts[kind],
    show: big(shown),
    hints: [
      kind.startsWith('from')
        ? 'הקודם קטן ב-1 והעוקב גדול ב-1. אם זה הקודם של המספר הסודי — המספר הסודי גדול ממנו ב-1 (ולהפך).'
        : 'המספר הקודם קטן ב-1. המספר העוקב גדול ב-1.',
      'הנה המספר עם השכנים שלו:' + V.neighbors(shown, delta < 0 ? 'prev' : 'next'),
      `דוגמאות: הקודם ל-${big(4000)} הוא ${big(3999)}. העוקב של ${big(2599)} הוא ${big(2600)}. כשמגיעים ל-0 או ל-9 משתנות כמה ספרות!`,
    ],
    solution: `<p>${eq(`${fmt(shown)} ${delta > 0 ? '+' : '−'} 1 = ${fmt(answer)}`)}</p>`,
  };
}

function genNeighbor(rng) {
  const len = ri(rng, 5, 8);
  const tail = pick(rng, ['0', '00', '000', '9', '99', '999', '']);
  const head = ri(rng, 10 ** (len - tail.length - 1), 10 ** (len - tail.length) - 1);
  const n = Number(String(head) + tail);
  const kind = tail.startsWith('0') ? 'prev' : tail.startsWith('9') ? 'next' : pick(rng, ['prev', 'next']);
  return neighbor(n, kind);
}

// ---------- station 5: ordering ----------
function ordering(nums, rng) {
  const answer = nums.slice().sort((a, b) => a - b);
  let tiles = shuffle(rng, nums);
  if (tiles.every((t, i) => t === answer[i])) tiles = tiles.slice().reverse();
  return {
    station: 5, skill: 'order', type: 'order', answer, tiles,
    prompt: 'סדרי את המספרים <b>מהקטן לגדול</b>. לחצי עליהם לפי הסדר.',
    show: '',
    hints: [
      'משווים משמאל לימין: קודם הספרה במקום הגדול ביותר. אם היא שווה בכל המספרים — עוברים לספרה הבאה.',
      'הנה המספרים זה מתחת לזה. העמודה הצבועה היא המקום הראשון שבו הספרות שונות:' + V.compareTable(nums),
      `המספר הקטן ביותר הוא ${big(answer[0])}. עכשיו מצאי את הקטן ביותר מבין אלה שנשארו.`,
    ],
    solution: `<p>מהקטן לגדול:</p><p class="num" dir="ltr">${list(answer)}</p>`,
  };
}

function genOrdering(rng) {
  for (;;) {
    const prefix = String(ri(rng, 10, 99));
    const pool = [ri(rng, 0, 9), ri(rng, 0, 9), ri(rng, 1, 9), 0];
    const nums = new Set();
    for (let i = 0; i < 40 && nums.size < 5; i++) nums.add(Number(prefix + shuffle(rng, pool).join('')));
    if (nums.size === 5) return ordering([...nums], rng);
  }
}

// ---------- station 6: sequences ----------
function sequence(start, step) {
  const terms = Array.from({ length: 6 }, (_, i) => start + i * step);
  const shown = terms.slice(0, 3);
  const grows = step > 0;
  return {
    station: 6, skill: 'sequence', type: 'sequence', answer: terms.slice(3), data: { shown, step },
    prompt: 'גלי את החוקיות והשלימי את שלושת המספרים הבאים בסדרה.',
    show: '',
    hints: [
      'בדקי מה קורה בין מספר למספר: האם הוא גדל או קטן? ובכמה?',
      'הנה הקפיצות בין המספרים:' + V.seqDiffs(shown),
      `החוקיות: כל מספר ${grows ? 'גדול' : 'קטן'} ב-${big(Math.abs(step))} מהקודם. המספר הבא הוא ${big(terms[3])}. המשיכי באותה דרך.`,
    ],
    solution: `<p>כל מספר ${grows ? 'גדול' : 'קטן'} ב-${big(Math.abs(step))} מהקודם:</p><p class="num" dir="ltr">${list(terms)}</p>`,
  };
}

function stepSize(start, step) {
  const terms = Array.from({ length: 4 }, (_, i) => start + i * step);
  const grows = step > 0;
  return {
    station: 6, skill: 'step', type: 'number', answer: Math.abs(step), data: { terms, step },
    prompt: `בכמה <b>${grows ? 'גדול' : 'קטן'}</b> כל מספר בסדרה מהמספר שלפניו?`,
    show: `<span class="num seq-show" dir="ltr">${list(terms)}</span>`,
    hints: [
      'בחרי שני מספרים סמוכים בסדרה וחשבי את ההפרש ביניהם.',
      `השווי בין שני המספרים הראשונים. העמודה הצבועה היא המקום הראשון שבו הם שונים. בכמה ${grows ? 'גדל' : 'קטן'} המספר?` + V.compareTable(terms.slice(0, 2)),
      `דוגמה: בסדרה ${big(300)} , ${big(350)} , ${big(400)} כל מספר גדול ב-50 מהקודם, כי ${eq('350 − 300 = 50')}.`,
    ],
    solution: V.seqDiffs(terms) + `<p>כל מספר ${grows ? 'גדול' : 'קטן'} ב-${big(Math.abs(step))} מהקודם.</p>`,
  };
}

function genSeq(rng) {
  for (;;) {
    const step = pick(rng, [2, 3, 4, 5, 10, 20, 50, 100, 200, 1000, 1001, 1010, 1100, 2000, 10000, -2, -5, -10, -100, -1000, -10000]);
    const start = ri(rng, 1000, 99999);
    if (start + 5 * step > 0 && start + 5 * step < 1_000_000) return { start, step };
  }
}

// ---------- station 7: column addition ----------
function addition(addends) {
  const sum = addends.reduce((a, b) => a + b, 0);
  return {
    station: 7, skill: addends.length === 2 ? 'add2' : 'add3', type: 'vadd', answer: sum, data: { addends },
    prompt: 'פתרי את תרגיל החיבור במאונך.',
    show: V.vertical(addends),
    hints: [
      'מתחילים מטור היחידות (מימין) ומתקדמים שמאלה. אם הסכום בטור הוא 10 או יותר — כותבים רק את ספרת היחידות ומעבירים 1 לטור הבא.',
      'הנה התרגיל עם ההמרות (הספרות הקטנות למעלה):' + V.vertical(addends, { carry: true }),
      'שתי הספרות הימניות של התוצאה כבר כתובות. המשיכי מהטור הבא:' + V.vertical(addends, { carry: true, result: String(sum).slice(-2) }),
    ],
    solution: V.vertical(addends, { carry: true, result: sum }),
  };
}

function genAddends(rng, count) {
  const cap = count === 2 ? 59999 : 33000;
  return Array.from({ length: count }, (_, i) => (i === 1 && rng() < 0.3 ? ri(rng, 100, 999) : ri(rng, 1000, cap)));
}

// ---------- rounds: every question is generated, so rounds never repeat each other ----------
// The review sheet only defines the kinds of questions and the number ranges.
const keyOf = (q) => JSON.stringify([q.skill, q.prompt, q.show, q.tiles, q.answer]);
export function distinct(count, make) {
  const seen = new Set();
  const out = [];
  for (let i = 0; i < count * 60 && out.length < count; i++) {
    const q = make(out.length);
    const k = keyOf(q);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(q);
  }
  if (out.length < count) throw new Error('could not make enough different questions');
  return out;
}

const genSecret = (rng) => neighbor(genNeighbor(rng).data.shown, pick(rng, ['fromPrev', 'fromNext']));

// "Someone wrote the number in words, but dropped the word 'thousand'": what number did they write?
function genSlip(rng) {
  const m = ri(rng, 1, 9);
  const t = ri(rng, 1, 9) * 100 + ri(rng, 0, 9) * 10;
  return wordsToDigits(m * 1_000_000 + t, `ניר רצה לכתוב ${big(m * 1_000_000 + t * 1000)}, אבל כתב במילים כך. איזה מספר הוא כתב באמת?`);
}

const ROUNDS = {
  1(rng) {
    const w = distinct(4, (i) => (i === 0 ? genSlip(rng) : wordsToDigits(genGappy(rng))));
    const d = distinct(4, () => digitsToWords(genGappy(rng, 7), rng));
    return w.flatMap((q, i) => [q, d[i]]);
  },
  2(rng) {
    const value = distinct(6, () => { const g = genPlace(rng); return valueOfDigit(g.n, g.pos); });
    const at = distinct(2, () => { const g = genPlace(rng); return digitAtPlace(g.n, ri(rng, 0, g.len - 1)); });
    return value.concat(at);
  },
  3(rng) {
    const plan = shuffle(rng, [['min', true], ['min', true], ['min', true], ['min', false], ['max', true], ['max', false], ['max', false], ['max', false]]);
    return distinct(8, (i) => buildNumber(genDigits(rng, plan[i][1]), plan[i][0]));
  },
  4(rng) {
    const want = shuffle(rng, ['prev', 'prev', 'prev', 'next', 'next', 'next']);
    const six = distinct(6, (i) => { for (;;) { const q = genNeighbor(rng); if (q.skill === want[i]) return q; } });
    return six.concat(distinct(2, () => genSecret(rng)));
  },
  5(rng) {
    return distinct(ROUND_SIZE, () => genOrdering(rng));
  },
  6(rng) {
    const seqs = distinct(6, () => { const g = genSeq(rng); return sequence(g.start, g.step); });
    const steps = distinct(2, () => { const g = genSeq(rng); return stepSize(g.start, g.step); });
    return seqs.concat(steps);
  },
  7(rng) {
    return distinct(4, () => addition(genAddends(rng, 2))).concat(distinct(4, () => addition(genAddends(rng, 3))));
  },
};

// A fresh question of the same kind, used after a worked example.
const SIMILAR = {
  w2d: (rng) => wordsToDigits(genGappy(rng)),
  d2w: (rng) => digitsToWords(genGappy(rng, 7), rng),
  value: (rng) => { const g = genPlace(rng); return valueOfDigit(g.n, g.pos); },
  digitAt: (rng) => { const g = genPlace(rng); return digitAtPlace(g.n, ri(rng, 0, g.len - 1)); },
  buildMin: (rng) => buildNumber(genDigits(rng, rng() < 0.5), 'min'),
  buildMax: (rng) => buildNumber(genDigits(rng, false), 'max'),
  prev: (rng) => { for (;;) { const q = genNeighbor(rng); if (q.skill === 'prev') return q; } },
  next: (rng) => { for (;;) { const q = genNeighbor(rng); if (q.skill === 'next') return q; } },
  secret: (rng) => genSecret(rng),
  order: (rng) => genOrdering(rng),
  sequence: (rng) => { const g = genSeq(rng); return sequence(g.start, g.step); },
  step: (rng) => { const g = genSeq(rng); return stepSize(g.start, g.step); },
  add2: (rng) => addition(genAddends(rng, 2)),
  add3: (rng) => addition(genAddends(rng, 3)),
};

// Exam-world stations (ids 100 and up) are built by js/engine/exam/index.js, which registers itself here
// when it is loaded; `seen` holds the keys of the exam questions she already got.
// The first world's stations make exactly ROUND_SIZE questions.
let exam = null;
export function registerExam(builders) { exam = builders; }
const needExam = () => { if (!exam) throw new Error('the exam world is not loaded (import js/engine/exam/index.js)'); return exam; };

export function makeRound(station, rng = Math.random, seen = []) {
  if (station >= 100) return needExam().makeRound(station, rng, seen);
  const qs = ROUNDS[station](rng);
  if (qs.length !== ROUND_SIZE) throw new Error(`station ${station} produced ${qs.length} questions`);
  return qs;
}

export function makeSimilar(q, rng = Math.random) {
  if (q.station >= 100) return needExam().makeSimilar(q, rng);
  return SIMILAR[q.skill](rng);
}

export const SKILLS_BY_STATION = {
  1: ['w2d', 'd2w'], 2: ['value', 'digitAt'], 3: ['buildMin', 'buildMax'], 4: ['prev', 'next', 'secret'],
  5: ['order'], 6: ['sequence', 'step'], 7: ['add2', 'add3'],
};

// The question builders, exported so tests can build exact questions (for instance the sheet's own items).
export const builders = { wordsToDigits, digitsToWords, valueOfDigit, digitAtPlace, buildNumber, neighbor, ordering, sequence, stepSize, addition };
