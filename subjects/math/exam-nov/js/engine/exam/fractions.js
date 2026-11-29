// Exam station 111, מאפיית השברים: naming fractions and comparing them, exactly as far as the test goes.
// In scope: which fraction is shaded (circle, rectangle, set), numerator and denominator, the name in words,
// and comparison with the same denominator, the same numerator, against a whole, and whole numbers written
// as fractions. Out of scope (never made here): adding, subtracting, reducing, expanding, and comparing two
// fractions that differ in both numerator and denominator.
import { fractionCircle, fractionRect, fractionSet, stackedFraction as frac } from '../figures.js';
import { ri, pick, sample, shuffle, ltr } from './kit.js';

export const learn = {
  text: `<p>שבר מראה חלק משלם שחולק לחלקים <b>שווים</b>.</p>
    <p>המספר שמתחת לקו הוא <b>המכנה</b>: לכמה חלקים שווים חילקו את השלם. המספר שמעל הקו הוא <b>המונה</b>: כמה חלקים לקחנו.</p>
    <p>קוראים את השבר ${frac(3, 8)} כך: שלוש שמיניות. השמות המיוחדים: ${frac(1, 2)} הוא חצי, ${frac(1, 3)} הוא שליש, ${frac(1, 4)} הוא רבע.</p>
    <p>כשהמכנים זהים, גדול יותר השבר שהמונה שלו גדול. כשהמונים זהים, דווקא המכנה <b>הקטן</b> נותן שבר גדול יותר: חצי גדול משליש.</p>
    <p>כשהמונה והמכנה שווים, מקבלים שלם אחד: ${frac(6, 6).slice(0, -'</span>'.length)}<span>= 1</span></span>.</p>`,
  figure: () => fractionCircle(3, 8).svg,
};

// ---------- names in words: an explicit table ----------
const UNIT = {
  2: ['חצי', 'חצאים'], 3: ['שליש', 'שלישים'], 4: ['רבע', 'רבעים'], 5: ['חמישית', 'חמישיות'], 6: ['שישית', 'שישיות'],
  7: ['שביעית', 'שביעיות'], 8: ['שמינית', 'שמיניות'], 9: ['תשיעית', 'תשיעיות'], 10: ['עשירית', 'עשיריות'],
};
const MASCULINE = new Set([2, 3, 4]);
const COUNT_M = { 2: 'שני', 3: 'שלושה', 4: 'ארבעה', 5: 'חמישה', 6: 'שישה', 7: 'שבעה', 8: 'שמונה', 9: 'תשעה' };
const COUNT_F = { 2: 'שתי', 3: 'שלוש', 4: 'ארבע', 5: 'חמש', 6: 'שש', 7: 'שבע', 8: 'שמונה', 9: 'תשע' };
// 1/2 חצי, 1/5 חמישית, 3/4 שלושה רבעים, 2/5 שתי חמישיות. Defined for 1 <= n <= 9 and 2 <= d <= 10.
export const fractionName = (n, d) => (n === 1 ? UNIT[d][0] : `${(MASCULINE.has(d) ? COUNT_M : COUNT_F)[n]} ${UNIT[d][1]}`);
const unitName = (d) => UNIT[d][0];

// ---------- small helpers ----------
const partsText = (k) => (k === 1 ? 'חלק אחד' : `${k} חלקים`);
const andShaded = (k) => (k === 1 ? 'וחלק אחד צבוע' : `ו-${k} חלקים צבועים`);
const box = (svg, label) => `<div style="text-align:center;margin:4px">${svg}<div>${label}</div></div>`;
const colOf = (items) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">${items.join('')}</div>`;
const rowOf = (items) => `<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:6px">${items.join('')}</div>`;

function draw(shape, n, d, small = false) {
  if (shape === 'circle') return fractionCircle(n, d, { size: small ? 84 : 120 });
  if (shape === 'rect') return fractionRect(n, d, small ? { width: 130, height: 44 } : {});
  return fractionSet(n, d, { perRow: d > 6 ? Math.ceil(d / 2) : d });
}
const SHAPE_WORD = { circle: 'עיגול', rect: 'מלבן', set: 'קבוצת עיגולים' };

// An example of a fraction that shares neither number with the question's fraction.
const EXAMPLES = [[2, 5], [3, 7], [5, 6], [1, 4], [4, 9]];
const exampleOf = (n, d) => EXAMPLES.find(([a, b]) => a !== n && b !== d);

// Wrong fractions: `tagged` first, then `fillers`, never the right value and never twice.
function wrongs(rng, right, tagged, fillers, count = 3) {
  const out = [];
  const seen = new Set([`${right[0]}/${right[1]}`]);
  for (const c of [...tagged, ...shuffle(rng, fillers)]) {
    if (out.length >= count) break;
    if (c.n < 1 || c.d < 1) continue;
    const id = `${c.n}/${c.d}`;
    if (seen.has(id) || c.n * right[1] === right[0] * c.d) continue;
    seen.add(id);
    out.push(c);
  }
  return out;
}

// The right fraction among the wrong ones, shuffled. render(f) gives { label } or { pic }.
function fracOptions(rng, right, wrongList, render) {
  const list = shuffle(rng, [{ ...right, ok: true }, ...wrongList]);
  return {
    options: list.map((f) => ({ ...render(f), ...(f.tag ? { tag: f.tag } : {}) })),
    answer: list.findIndex((f) => f.ok),
    values: list.map((f) => [f.n, f.d]),
  };
}

// ---------- 1. which fraction is shaded ----------
function nameFromPicture(rng, tier) {
  const [lo, hi] = tier === 1 ? [2, 6] : tier === 2 ? [3, 10] : [6, 12];
  const d = ri(rng, lo, hi);
  const n = ri(rng, 1, d - 1);
  const shape = pick(rng, tier === 1 ? ['circle', 'rect'] : ['circle', 'rect', 'set']);
  const fig = draw(shape, n, d);
  const tagged = sample(rng, [{ n: d, d: n, tag: 'fr-mixup' }, { n: d - n, d, tag: 'fr-unshaded' }, { n, d: d - n, tag: 'fr-parts-vs-rest' }], 2);
  const w = wrongs(rng, [n, d], tagged, [{ n: n + 1, d }, { n: n + 2, d }, { n: Math.max(1, n - 1), d }, { n, d: d + 1 }, { n, d: d + 2 }, { n: n + 1, d: d + 1 }]);
  const { options, answer, values } = fracOptions(rng, { n, d }, w, (f) => ({ label: frac(f.n, f.d) }));
  const e = exampleOf(n, d);
  return {
    key: `fr-name|${n}|${d}`, type: 'choice', options, answer,
    prompt: `איזה שבר צבוע ב${SHAPE_WORD[shape]}?`, show: fig.svg,
    data: { shape, n, d, parts: fig.parts, values },
    hints: [
      'כדי לכתוב שבר בודקים שני דברים: לכמה חלקים שווים חולק השלם, וכמה מהחלקים האלה צבועים.',
      `המונה הוא מספר החלקים הצבועים, והמכנה הוא מספר כל החלקים:${frac('צבועים', 'כל החלקים')}`,
      `דוגמה: עיגול חולק ל-${e[1]} חלקים שווים, ${andShaded(e[0])}. כותבים ${frac(e[0], e[1])}: מתחת לקו כמה חלקים יש בסך הכול, ומעל הקו כמה מהם צבועים.`,
    ],
    solution: `${fig.svg}<p>השלם חולק ל-${partsText(d)} שווים, ${andShaded(n)}.</p><p>לכן השבר הוא ${frac(n, d)}.</p>`,
  };
}

// ---------- 2. which picture shows the fraction ----------
function pictureOfFraction(rng, tier) {
  const [lo, hi] = tier === 1 ? [2, 6] : tier === 2 ? [3, 10] : [6, 12];
  const d = ri(rng, lo, hi);
  const n = ri(rng, 1, d - 1);
  const shape = pick(rng, tier === 1 ? ['circle', 'rect'] : ['circle', 'rect', 'set']);
  const tagged = sample(rng, [{ n: d - n, d, tag: 'fr-unshaded' }, { n, d: d + ri(rng, 1, 2), tag: 'fr-count-only' }, { n: n === 1 ? 2 : n - 1, d, tag: 'fr-total-only' }, { n: Math.min(d - 1, n + 1), d, tag: 'fr-total-only' }], 3);
  const w = wrongs(rng, [n, d], tagged, [{ n, d: d + 1 }, { n: n + 1, d: d + 1 }, { n: n + 2, d }]);
  const figs = new Map();
  const { options, answer, values } = fracOptions(rng, { n, d }, w, (f) => {
    const fig = draw(shape, f.n, f.d, true);
    figs.set(`${f.n}/${f.d}`, fig.parts);
    return { pic: fig.svg };
  });
  const e = exampleOf(n, d);
  const one = draw('rect', 1, d, true);
  return {
    key: `fr-pic|${n}|${d}`, type: 'choice', options, answer,
    prompt: `איזה ציור מראה את השבר ${frac(n, d)}?`, show: '',
    data: { shape, n, d, values, optionParts: values.map(([a, b]) => figs.get(`${a}/${b}`)) },
    hints: [
      'המכנה אומר לכמה חלקים שווים חולק הציור, והמונה אומר כמה מהם צבועים. בדקי כל ציור בשני הדברים.',
      `כך נראה שלם שחולק ל-${d} חלקים שווים, כשרק חלק אחד צבוע. כמה חלקים צריך לצבוע כדי להגיע לשבר שבשאלה?${box(one.svg, frac(1, d))}`,
      `דוגמה: כדי לצייר ${frac(e[0], e[1])} מחלקים את הציור ל-${e[1]} חלקים שווים וצובעים ${partsText(e[0])}.`,
    ],
    solution: `<p>${frac(n, d)} פירושו: ${partsText(d)} שווים בשלם, ${andShaded(n)}.</p>${draw(shape, n, d, true).svg}<p>זה הציור הנכון.</p>`,
  };
}

// ---------- 3. numerator and denominator ----------
const STORIES = [
  { verb: 'נאכל', text: (n, d) => `עוגה נחתכה ל-${d} חלקים שווים. ${n === 1 ? 'נאכל חלק אחד' : `נאכלו ${n} חלקים`}.` },
  { verb: 'נאכל', text: (n, d) => `פיצה נחתכה ל-${d} משולשים שווים. ${n === 1 ? 'נאכל משולש אחד' : `נאכלו ${n} משולשים`}.` },
  { verb: 'נאכל', text: (n, d) => `חבילת שוקולד כוללת ${d} קוביות שוות. ${n === 1 ? 'נאכלה קובייה אחת' : `נאכלו ${n} קוביות`}.` },
  { verb: 'נשתל', text: (n, d) => `גינה חולקה ל-${d} ערוגות שוות בגודלן. ${n === 1 ? 'נשתלה ערוגה אחת' : `נשתלו ${n} ערוגות`}.` },
  { verb: 'נצבע', text: (n, d) => `סרט ארוך נחתך ל-${d} חלקים שווים. ${n === 1 ? 'נצבע חלק אחד' : `נצבעו ${n} חלקים`}.` },
];

function terms(rng, tier) {
  const [lo, hi] = tier === 1 ? [2, 8] : tier === 2 ? [3, 10] : [4, 12];
  const d = ri(rng, lo, hi);
  const n = ri(rng, 1, d - 1);
  let kind = pick(rng, ['num', 'den']);
  let answer;
  let prompt;
  let show = '';
  let aid = '';
  if (tier === 1) {
    answer = kind === 'num' ? n : d;
    prompt = `מהו ${kind === 'num' ? 'המונה' : 'המכנה'} בשבר ${frac(n, d)}?`;
    aid = frac(n, d);
  } else if (tier === 2) {
    const shape = pick(rng, ['circle', 'rect', 'set']);
    const fig = draw(shape, n, d);
    answer = kind === 'num' ? n : d;
    prompt = `חלק מהחלקים בציור צבועים. מהו ${kind === 'num' ? 'המונה' : 'המכנה'} של השבר שמתאר את החלק הצבוע?`;
    show = fig.svg;
    aid = fig.svg;
  } else {
    kind = pick(rng, ['s-num', 's-den', 'left']);
    const story = pick(rng, STORIES);
    answer = kind === 's-num' ? n : kind === 's-den' ? d : d - n;
    const what = kind === 's-num' ? `המונה של השבר שמתאר את החלק ש${story.verb}` : kind === 's-den' ? `המכנה של השבר שמתאר את החלק ש${story.verb}` : 'המונה של השבר שמתאר את החלק שנשאר';
    prompt = `${story.text(n, d)} מהו ${what}?`;
    aid = draw('rect', n, d).svg;
  }
  const misses = [];
  const add = (value, tag) => { if (value !== answer && !misses.some((m) => m.value === value)) misses.push({ value, tag }); };
  if (kind === 'num' || kind === 's-num') { add(d, 'fr-mixup'); add(d - n, 'fr-unshaded'); }
  else if (kind === 'den' || kind === 's-den') { add(n, 'fr-mixup'); add(d - n, 'fr-unshaded'); }
  else { add(n, 'fr-unshaded'); add(d, 'fr-mixup'); }
  const e = exampleOf(n, d);
  const word = kind.endsWith('num') ? 'המונה' : kind.endsWith('den') ? 'המכנה' : 'המונה';
  const solution = kind === 'left'
    ? `<p>השלם חולק ל-${partsText(d)}, ${n === 1 ? 'ואחד מהם נלקח' : `ו-${n} מהם נלקחו`}. מה שנשאר: ${d} − ${n} = ${d - n}.</p><p>השבר של החלק שנשאר הוא ${frac(d - n, d)}, והמונה שלו ${d - n}.</p>`
    : `<p>${frac(n, d)}: המונה ${n}, המכנה ${d}.</p><p>${word} הוא ${answer}.</p>`;
  return {
    key: `fr-term|${kind}|${n}|${d}`, type: 'number', answer, misses,
    prompt, show,
    data: { kind, n, d },
    hints: [
      'לשבר יש שני מספרים. אחד מהם אומר לכמה חלקים שווים חילקו את השלם, והשני אומר כמה חלקים לוקחים. קודם החליטי מי מהם נשאל.',
      kind === 'left'
        ? `הנה הציור. החלקים הצבועים הם אלה שנלקחו, והלבנים הם אלה שנשארו:${aid}`
        : `המונה הוא המספר שמעל הקו: כמה חלקים לוקחים. המכנה הוא המספר שמתחת לקו: לכמה חלקים חילקו.${frac('המונה', 'המכנה')}`,
      `דוגמה: בשבר ${frac(e[0], e[1])} המונה הוא ${e[0]} והמכנה הוא ${e[1]}.`,
    ],
    solution,
  };
}

// ---------- 4. the name in words ----------
function nameCandidates(rng, n, d, proper) {
  const tagged = [];
  if (n >= 2 && n <= 9 && d >= 2 && d <= 9) tagged.push({ n: d, d: n, tag: 'fr-mixup' });
  const others = [];
  for (const k of [-2, -1, 1, 2]) {
    if (d + k >= 2 && d + k <= 10 && (!proper || n < d + k)) others.push({ n, d: d + k });
    if (n + k >= 1 && n + k <= 9 && (!proper || n + k < d)) others.push({ n: n + k, d });
  }
  return { tagged, others };
}

function wordsOfFraction(rng, tier) {
  const improper = tier === 3 && rng() < 0.5;
  const d = ri(rng, 2, tier === 1 ? 6 : improper ? 9 : 10);
  const n = improper ? ri(rng, Math.max(2, d), 9) : ri(rng, 1, d - 1);
  const picture = tier === 2;
  const shape = pick(rng, ['circle', 'rect', 'set']);
  const fig = picture ? draw(shape, n, d) : null;
  const { tagged, others } = nameCandidates(rng, n, d, !improper);
  const list = [];
  const labels = new Set([fractionName(n, d)]);
  for (const c of [...tagged, ...shuffle(rng, others)]) {
    if (list.length >= 3) break;
    const label = fractionName(c.n, c.d);
    if (labels.has(label)) continue;
    labels.add(label);
    list.push({ label, ...(c.tag ? { tag: c.tag } : {}) });
  }
  const all = shuffle(rng, [{ label: fractionName(n, d), ok: true }, ...list]);
  const e = EXAMPLES.find(([a, b]) => a !== n && b !== d);
  const unitFig = fractionRect(1, d, { width: 130, height: 44 });
  const options = all.map(({ ok: _ok, ...o }) => o);
  return {
    key: `fr-words|${n}|${d}`, type: 'choice', options, answer: all.findIndex((o) => o.ok),
    prompt: picture ? `איך קוראים במילים את החלק הצבוע ב${SHAPE_WORD[shape]}?` : `איך קוראים במילים את השבר ${frac(n, d)}?`,
    show: picture ? fig.svg : '',
    data: { n, d, shape: picture ? shape : null, parts: fig ? fig.parts : null },
    hints: [
      'קוראים שבר בשני חלקים: קודם המונה במילים (כמה חלקים), ואחריו שם החלק, שנקבע לפי המכנה (חצאים, שלישים, רבעים, חמישיות…).',
      `כשחילקו שלם ל-${d} חלקים שווים, כל חלק נקרא "${unitName(d)}"${box(unitFig.svg, frac(1, d))}`,
      `דוגמה: ${frac(e[0], e[1])} נקרא "${fractionName(e[0], e[1])}": ${e[0]} חלקים, וכל חלק הוא ${unitName(e[1])}.`,
    ],
    solution: `<p>המכנה ${d}: כל חלק נקרא ${unitName(d)}.</p><p>המונה ${n}: לוקחים ${partsText(n)}.</p><p>${frac(n, d)} נקרא <b>${fractionName(n, d)}</b>.</p>`,
  };
}

// ---------- 5. from the name to the fraction ----------
function writeFromWords(rng, tier) {
  const improper = tier === 3 && rng() < 0.5;
  const d = ri(rng, 2, tier === 1 ? 6 : improper ? 9 : 10);
  const n = improper ? ri(rng, Math.max(2, d), 9) : ri(rng, 1, d - 1);
  const tagged = [];
  if (n !== d) tagged.push({ n: d, d: n, tag: 'fr-mixup' });
  const fillers = [{ n, d: d + 1 }, { n, d: d + 2 }, { n: n + 1, d }, { n: Math.max(1, n - 1), d }, { n, d: Math.max(2, d - 1) }]
    .filter((f) => improper || f.n < f.d);
  const w = wrongs(rng, [n, d], improper ? tagged : [], improper ? fillers : [...tagged, ...fillers]);
  const { options, answer, values } = fracOptions(rng, { n, d }, w, (f) => ({ label: frac(f.n, f.d) }));
  const e = exampleOf(n, d);
  return {
    key: `fr-write|${n}|${d}`, type: 'choice', options, answer,
    prompt: `איזה שבר נקרא "${fractionName(n, d)}"?`, show: '',
    data: { n, d, values },
    hints: [
      'שם השבר מספר לך שני דברים: המילה האחרונה היא שם החלק (המכנה), והמספר שלפניה הוא כמה חלקים לוקחים (המונה).',
      `כשחילקו שלם ל-${d} חלקים שווים, כל חלק נקרא "${unitName(d)}". כך נראה חלק אחד:${box(fractionRect(1, d, { width: 130, height: 44 }).svg, frac(1, d))}`,
      `דוגמה: "${fractionName(e[0], e[1])}" נכתב ${frac(e[0], e[1])}: ${unitName(e[1])} אומר שחילקו ל-${partsText(e[1])}, ו-${e[0]} אומר כמה לוקחים.`,
    ],
    solution: `<p>"${fractionName(n, d)}": החלקים הם ${unitName(d)}, ולכן המכנה ${d}. לוקחים ${partsText(n)}, ולכן המונה ${n}.</p><p>השבר הוא ${frac(n, d)}.</p>`,
  };
}

// ---------- 6. comparing with < = > ----------
const SIGNS = ['<', '=', '>'];
// The answer buttons show the sign large (css/style.css, .opt .num.sign); in the sentences it is ordinary text size.
const bigSign = (c) => `<span class="num sign" dir="ltr">${c}</span>`;
const signLabel = { '<': bigSign('&lt;'), '=': bigSign('='), '>': bigSign('&gt;') };
const signChar = { '<': '&lt;', '=': '=', '>': '&gt;' };
const signOf = (l, r) => { const x = l[0] * r[1]; const y = r[0] * l[1]; return x < y ? '<' : x > y ? '>' : '='; };

function sameDenominator(rng, tier) {
  const d = ri(rng, tier === 1 ? 3 : 4, tier === 1 ? 8 : tier === 2 ? 12 : 16);
  const [a, b] = sample(rng, Array.from({ length: d - 1 }, (_, i) => i + 1), 2);
  const e = [[2, 6, 9], [1, 4, 7], [3, 5, 11]].find(([x, y, z]) => z !== d && !(x === a && y === b));
  return {
    key: `fr-cmp|sd|${a}|${b}|${d}`, l: [a, d], r: [b, d], tags: {}, shows: [frac(a, d), frac(b, d)],
    aid: colOf([box(fractionRect(a, d).svg, frac(a, d)), box(fractionRect(b, d).svg, frac(b, d))]),
    nudge: 'המכנים זהים, ולכן החלקים בשני השברים באותו גודל. מה צריך להשוות עכשיו?',
    example: `דוגמה: ${frac(e[0], e[2])} ו-${frac(e[1], e[2])} הם שניהם חלקים מאותו גודל. ${partsText(e[1])} הם יותר ${e[0] === 1 ? "מחלק אחד" : `מ-${e[0]} חלקים`}, ולכן ${frac(e[1], e[2])} גדול יותר.`,
    why: `<p>המכנים שווים (${d}), ולכן משווים את המונים: ${a} ${a < b ? 'קטן' : 'גדול'} מ-${b}.</p>`,
  };
}

function sameNumerator(rng, tier) {
  const n = tier === 1 ? 1 : ri(rng, 1, tier === 2 ? 3 : 5);
  const lo = Math.max(2, n + 1);
  const hi = tier === 1 ? 9 : tier === 2 ? 12 : 20;
  const d1 = ri(rng, lo, hi);
  let d2 = tier === 3 && rng() < 0.5 ? d1 + pick(rng, [-2, -1, 1, 2]) : ri(rng, lo, hi);
  while (d2 < lo || d2 > hi || d2 === d1) d2 = ri(rng, lo, hi);
  const small = Math.min(d1, d2);
  const big = Math.max(d1, d2);
  const e = [[1, 3, 5], [2, 5, 9], [1, 4, 6], [3, 7, 10], [2, 3, 8]].find(([x, y, z]) => x !== n && !(y === small && z === big));
  // The wrong sign is the one that calls the fraction with the bigger denominator the bigger fraction.
  const mistaken = d1 > d2 ? '>' : '<';
  return {
    key: `fr-cmp|sn|${n}|${d1}|${d2}`, l: [n, d1], r: [n, d2], tags: { [mistaken]: 'fr-bigger-den' }, shows: [frac(n, d1), frac(n, d2)],
    aid: colOf([box(fractionRect(n, d1).svg, frac(n, d1)), box(fractionRect(n, d2).svg, frac(n, d2))]),
    nudge: 'המונים זהים: לוקחים אותו מספר חלקים משני השלמים. מה שונה? גודל כל חלק. מתי החלקים גדולים יותר: כשמחלקים ליותר חלקים או לפחות חלקים?',
    example: `דוגמה: ${frac(e[0], e[1])} ו-${frac(e[0], e[2])}. כששלם מחולק ל-${e[2]} חלקים, כל חלק קטן יותר מאשר כשהוא מחולק ל-${e[1]} חלקים, ולכן ${frac(e[0], e[1])} גדול יותר.`,
    why: `<p>המונים שווים, ולכן מסתכלים על גודל החלקים. כשמחלקים ל-${big} חלקים כל חלק קטן יותר מאשר כשמחלקים ל-${small} חלקים.</p><p>לכן ${frac(n, small)} גדול מ-${frac(n, big)}.</p>`,
  };
}

function againstOne(rng, tier) {
  const b = ri(rng, 2, tier === 1 ? 8 : tier === 2 ? 10 : 12);
  const rel = pick(rng, ['eq', 'less', 'more']);
  const a = rel === 'eq' ? b : rel === 'less' ? ri(rng, 1, b - 1) : ri(rng, b + 1, 2 * b - 1);
  const flip = tier > 1 && rng() < 0.5;
  const f = [a, b];
  const one = [1, 1];
  const smallerSign = flip ? '>' : '<';
  const tags = rel === 'eq' ? { [smallerSign]: 'fr-whole-smaller' } : rel === 'more' ? { [smallerSign]: 'fr-over-one' } : {};
  const dd = [4, 7, 9].find((x) => x !== b);
  const aid = a <= b
    ? colOf([box(fractionRect(a, b).svg, frac(a, b)), box(fractionRect(1, 1).svg, '1')])
    : colOf([box(fractionRect(b, b).svg, frac(b, b)), box(fractionRect(a - b, b).svg, `${frac(a - b, b)} <span class="num" dir="ltr">(${frac(a, b)} = 1 + ${frac(a - b, b)})</span>`)]);
  const why = rel === 'eq' ? `<p>כל ${partsText(b)} של השלם צבועים: זה שלם אחד. לכן ${frac(a, b)} שווה ל-1.</p>`
    : rel === 'less' ? `<p>יש ${partsText(a)} מתוך ${b}, ו${b - a === 1 ? 'חסר עוד חלק אחד' : `חסרים עוד ${b - a} חלקים`} כדי להשלים שלם. לכן ${frac(a, b)} קטן מ-1.</p>`
      : `<p>${partsText(b)} הם שלם אחד, ויש ${partsText(a)}: שלם אחד ועוד ${partsText(a - b)}. לכן ${frac(a, b)} גדול מ-1.</p>`;
  return {
    key: `fr-cmp|one|${a}|${b}|${flip ? 'r' : 'l'}`, l: flip ? one : f, r: flip ? f : one, tags,
    shows: flip ? ['1', frac(a, b)] : [frac(a, b), '1'],
    aid, why,
    nudge: 'שלם אחד שווה לשבר שהמונה והמכנה שלו שווים. כמה חלקים צריך כדי להרכיב שלם כשמחלקים למספר החלקים שבשבר, ואיפה השבר ביחס לכמות הזאת?',
    example: `דוגמה: ${frac(dd, dd)} שווה ל-1, ${frac(dd - 2, dd)} קטן מ-1, ו-${frac(dd + 2, dd)} גדול מ-1. מה קובע? האם המונה קטן מהמכנה, שווה לו או גדול ממנו.`,
  };
}

function wholeAsFraction(rng, tier) {
  const kind = pick(rng, tier === 2 ? ['over1', 'self'] : ['over1', 'self', 'wholes']);
  const flip = tier > 1 && rng() < 0.5;
  const w = ri(rng, 2, tier === 2 ? 9 : 12);
  const fracSign = flip ? '>' : '<';
  let f; let g; let fShow; let gShow; let tags; let aid; let why; let example; let nudge;
  if (kind === 'over1') {
    f = [w, 1]; g = [w, 1]; fShow = frac(w, 1); gShow = String(w);
    aid = rowOf(Array.from({ length: w }, () => fractionRect(1, 1, { width: 34, height: 30 }).svg));
    tags = { [fracSign]: 'fr-whole-smaller' };
    why = `<p>המכנה 1 אומר שכל חלק הוא שלם אחד. ${frac(w, 1)} הם ${w} שלמים, כלומר ${w}.</p>`;
    nudge = 'שבר שהמכנה שלו 1 לא מחלק את השלם בכלל, אלא סופר שלמים. כמה שלמים יש בשבר הזה?';
    const ex = [4, 9].find((x) => x !== w);
    example = `דוגמה: ${frac(ex, 1)} הם ${ex} חלקים, וכל חלק הוא שלם אחד, לכן ${frac(ex, 1)} שווה ל-${ex}.`;
  } else if (kind === 'self') {
    f = [w, w]; g = [w, 1]; fShow = frac(w, w); gShow = String(w);
    aid = box(fractionRect(w, w).svg, `${frac(w, w)}: כל ${w} החלקים צבועים, וזה שלם אחד`);
    tags = { '=': 'fr-one-not-n' };
    why = `<p>${frac(w, w)} פירושו ${partsText(w)} מתוך ${w}: כל השלם, כלומר 1. והמספר ${w} גדול מ-1.</p>`;
    nudge = 'כשהמונה והמכנה שווים, כל חלקי השלם צבועים. כמה שלמים זה? ואיך זה מתייחס למספר שבצד השני?';
    const ex = [5, 8].find((x) => x !== w);
    example = `דוגמה: ${frac(ex, ex)} שווה ל-1, ולא ל-${ex}. ${ex} שלמים הם הרבה יותר משלם אחד.`;
  } else {
    const m = pick(rng, [w - 1, w + 1, w + 2].filter((x) => x >= 2));
    f = [w, 1]; g = [m, 1]; fShow = frac(w, 1); gShow = String(m);
    aid = '';
    tags = {};
    why = `<p>${frac(w, 1)} שווה ל-${w}, ולכן משווים בין ${w} ל-${m}.</p>`;
    nudge = 'שבר עם מכנה 1 הוא מספר שלם. כתבי אותו כמספר רגיל, ואז השווי בין שני מספרים שלמים.';
    const ex = [6, 9].find((x) => x !== w && x !== m);
    example = `דוגמה: ${frac(ex, 1)} שווה ל-${ex}, ולכן הוא קטן מ-${ex + 3} וגדול מ-${ex - 2}.`;
  }
  return {
    key: `fr-cmp|wh|${kind}|${w}|${g[0]}|${flip ? 'r' : 'l'}`, l: flip ? g : f, r: flip ? f : g, tags,
    shows: flip ? [gShow, fShow] : [fShow, gShow],
    aid, why, nudge, example,
  };
}

function compare(rng, tier) {
  const kinds = tier === 1 ? [sameDenominator, sameDenominator, sameNumerator, againstOne, againstOne]
    : tier === 2 ? [sameDenominator, sameNumerator, againstOne, wholeAsFraction]
      : [sameDenominator, sameNumerator, sameNumerator, againstOne, wholeAsFraction, wholeAsFraction];
  const c = pick(rng, kinds)(rng, tier);
  const answerSign = signOf(c.l, c.r);
  const options = SIGNS.map((s) => ({ label: signLabel[s], ...(c.tags[s] && s !== answerSign ? { tag: c.tags[s] } : {}) }));
  return {
    key: c.key, type: 'choice', options, answer: SIGNS.indexOf(answerSign),
    prompt: `איזה סימן מתאים: ${ltr('&lt;')}, ${ltr('=')} או ${ltr('&gt;')}?`,
    show: `<div style="font-size:1.5em;text-align:center" dir="ltr">${c.shows[0]} <b>?</b> ${c.shows[1]}</div>`,
    data: { kind: c.key.split('|')[1], l: c.l, r: c.r },
    hints: [c.nudge, c.aid || 'כתבי כל צד כמספר רגיל, ואז השווי בין המספרים.', c.example],
    solution: `${c.aid}${c.why}<p>${ltr(`${c.shows[0]} ${signChar[answerSign]} ${c.shows[1]}`)}</p>`,
  };
}

// ---------- 7. the biggest or the smallest ----------
function biggest(rng, tier) {
  const ask = pick(rng, ['max', 'min']);
  const kind = pick(rng, ['sd', 'sn']);
  const count = tier === 2 ? 3 : 4;
  let items;
  let key;
  let tagIdx = -1;
  if (kind === 'sd') {
    const d = ri(rng, count + 2, tier === 2 ? 12 : 15);
    const nums = sample(rng, Array.from({ length: d - 1 }, (_, i) => i + 1), count);
    items = nums.map((x) => [x, d]);
    key = `fr-big|sd|${ask}|${nums.slice().sort((a, b) => a - b).join(',')}|${d}`;
  } else {
    const n = ri(rng, 1, tier === 2 ? 3 : 4);
    const dens = sample(rng, Array.from({ length: 14 - n - 1 }, (_, i) => i + n + 1), count);
    items = dens.map((x) => [n, x]);
    key = `fr-big|sn|${ask}|${n}|${dens.slice().sort((a, b) => a - b).join(',')}`;
  }
  const value = (f) => f[0] / f[1];
  const order = items.map((f, i) => i).sort((i, j) => items[i][0] * items[j][1] - items[j][0] * items[i][1]);
  const answer = ask === 'max' ? order[order.length - 1] : order[0];
  if (kind === 'sn') tagIdx = ask === 'max' ? order[0] : order[order.length - 1];
  const options = items.map((f, i) => ({ label: frac(f[0], f[1]), ...(i === tagIdx ? { tag: 'fr-bigger-den' } : {}) }));
  const ex = kind === 'sd' ? `דוגמה: ${frac(2, 9)}, ${frac(7, 9)} ו-${frac(4, 9)}. כולם תשיעיות, ולכן הגדול הוא זה שיש בו הכי הרבה תשיעיות: ${frac(7, 9)}.`
    : `דוגמה: ${frac(1, 3)}, ${frac(1, 8)} ו-${frac(1, 5)}. בכולם לוקחים חלק אחד, והחלק הגדול ביותר הוא כשמחלקים למספר החלקים הקטן ביותר: ${frac(1, 3)} הוא הגדול.`;
  const rects = colOf(items.map((f) => box(fractionRect(f[0], f[1], { width: 170, height: 40 }).svg, frac(f[0], f[1]))));
  return {
    key, type: 'choice', options, answer,
    prompt: `איזה שבר הוא ה${ask === 'max' ? 'גדול' : 'קטן'} ביותר?`, show: '',
    data: { kind, ask, items, values: items.map(value) },
    hints: [
      kind === 'sd' ? 'כל השברים כאן עם אותו מכנה, כלומר חלקים באותו גודל. מה מבדיל ביניהם?' : 'בכל השברים כאן המונה זהה, כלומר לוקחים אותו מספר חלקים. מה מבדיל ביניהם? גודל החלקים.',
      `הציור מראה את כל השברים, כולם על שלם באותו גודל:${rects}`,
      ex,
    ],
    solution: `${rects}<p>${kind === 'sd' ? 'המכנים זהים, לכן משווים מונים.' : 'המונים זהים, ולכן כשהמכנה גדול יותר החלקים קטנים יותר.'}</p><p>ה${ask === 'max' ? 'גדול' : 'קטן'} ביותר הוא ${frac(items[answer][0], items[answer][1])}.</p>`,
  };
}

export const generators = [
  { skill: 'fr-name', name: 'שם השבר מציור', tiers: [1, 2, 3], make: nameFromPicture },
  { skill: 'fr-pic', name: 'בחירת ציור לשבר', tiers: [1, 2, 3], make: pictureOfFraction },
  { skill: 'fr-term', name: 'מונה ומכנה', tiers: [1, 2, 3], make: terms },
  { skill: 'fr-words', name: 'קריאת שבר במילים', tiers: [1, 2, 3], make: wordsOfFraction },
  { skill: 'fr-write', name: 'כתיבת שבר לפי שמו', tiers: [1, 2, 3], make: writeFromWords },
  { skill: 'fr-cmp', name: 'השוואת שברים', tiers: [1, 2, 3], make: compare },
  { skill: 'fr-big', name: 'השבר הגדול או הקטן ביותר', tiers: [2, 3], make: biggest },
];

export const tips = {
  'fr-mixup': 'המונה והמכנה התחלפו. המכנה (למטה) הוא מספר החלקים השווים בשלם, והמונה (למעלה) הוא כמה מהם לוקחים.',
  'fr-unshaded': 'ספרת את החלקים הלא צבועים. השבר מתאר את החלקים הצבועים, ולכן המונה הוא מספר החלקים הצבועים.',
  'fr-parts-vs-rest': 'המכנה הוא מספר כל החלקים בשלם, ולא רק מספר החלקים הלא צבועים. ספרי את כל החלקים, צבועים וגם לא צבועים.',
  'fr-count-only': 'מספר החלקים הצבועים נכון, אבל גם מספר כל החלקים חייב להתאים לשבר. בדקי שוב לכמה חלקים חולק הציור.',
  'fr-total-only': 'מספר כל החלקים נכון, אבל כמה מהם צבועים? המונה צריך להתאים בדיוק.',
  'fr-bigger-den': 'כשהמונים זהים, מכנה גדול נותן חלקים קטנים יותר. שליש גדול מחמישית, ולכן ככל שהמכנה גדול יותר השבר קטן יותר.',
  'fr-whole-smaller': 'שבר יכול להיות שווה לשלם. כשהמונה והמכנה שווים מקבלים 1, ושבר עם מכנה 1 שווה למספר השלם שבמונה.',
  'fr-over-one': 'כשהמונה גדול מהמכנה, יש יותר ממלוא השלם. לכן שבר כזה גדול מ-1.',
  'fr-one-not-n': 'שבר שהמונה והמכנה שלו שווים (למשל 6/6) שווה ל-1, לא למספר עצמו. 6 שלמים הם הרבה יותר משלם אחד.',
};
