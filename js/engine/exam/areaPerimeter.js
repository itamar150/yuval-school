// Exam station 112, חוות הגדרות: area and perimeter of rectangles, squares and composite shapes.
// Every picture is drawn to scale from coordinates (figures.js), and the coordinates, the scale and the labels stay in
// `data` so tests can check the geometry. Parallelogram and triangle area wait behind EXTRA_SHAPES until the teacher answers.
import { labelledPolygon, gridFigure, regularPolygon } from '../figures.js';
import { ri, pick, ltr, fmt, withOptions, exampleFor } from './kit.js';

export const EXTRA_SHAPES = false;

export const learn = {
  text: `<p><b>היקף</b> הוא אורך הדרך סביב הצורה: מחברים את האורכים של כל הצלעות. הוא נמדד ביחידות אורך, כמו ס"מ ומטר.</p>
    <p><b>שטח</b> הוא כמה מקום הצורה תופסת: כמה ריבועים של יחידה נכנסים בתוכה. הוא נמדד ביחידות רבועות, כמו סמ"ר ומ"ר.</p>
    <p>במלבן: שטח = אורך × רוחב, והיקף = 2 × (אורך + רוחב). בריבוע כל הצלעות שוות.</p>
    <p>גדר סביב גינה היא <b>היקף</b>, ודשא בתוך הגינה הוא <b>שטח</b>.</p>`,
  figure: () => gridFigure([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]], { cell: 30 }).svg,
};

export const tips = {
  'ap-swap': 'שטח והיקף הם שני דברים שונים. היקף הוא הדרך סביב הצורה, ושטח הוא מה שבתוכה. בדקי מה שואלים.',
  'ap-two-sides': 'במלבן יש ארבע צלעות. כדי למצוא היקף מחברים את כולן: אורך + רוחב + אורך + רוחב, ולא רק שתיים.',
  'ap-forgot-sides': 'בהיקף צריך לעבור על כל הצלעות של הצורה, גם אלה שאין עליהן מספר כתוב, ולא לדלג על אף אחת.',
  'ap-no-half': 'ההיקף כולל כל צלע פעמיים (אורך ורוחב, פעמיים). כדי להגיע לצלע אחת צריך קודם לחלק ב-2 את ההיקף.',
  'ap-half-only': 'חצי מההיקף הוא אורך ועוד רוחב ביחד. כדי למצוא צלע אחת צריך להחסיר ממנו את הצלע שכבר ידועה.',
  'ap-wrong-op': 'שטח הוא אורך כפול רוחב, ולכן כדי למצוא צלע חסרה מחלקים את השטח בצלע הידועה.',
  'ap-unit': 'שטח נמדד ביחידות רבועות (סמ"ר, מ"ר), כי סופרים ריבועים. אורך והיקף נמדדים ביחידות אורך (ס"מ, מטר).',
  'ap-notch': 'צריך להחסיר מהשטח את החלק שחסר בצורה, או לחבר את השטחים של שני המלבנים שמרכיבים אותה.',
  'ap-same-peri': 'שתי צורות עם אותו שטח לא חייבות להיות עם אותו היקף. סופרים את ההיקף של כל צורה בנפרד.',
  'ap-slant': 'הגובה הוא הקטע שמאונך לצלע, עם הסימון של הזווית הישרה. הצלע הנטויה ארוכה מהגובה ולא משמשת לחישוב השטח.',
  'ap-forgot-half': 'שטח משולש הוא חצי משטח מלבן שאורכו הצלע ורוחבו הגובה, ולכן צריך לחלק ב-2.',
};

// ---------- units and small helpers ----------
const CM = { len: 'ס"מ', area: 'סמ"ר' };
const M = { len: 'מטר', area: 'מ"ר' };
const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
const lShape = (W, H, a, u) => [[0, 0], [W, 0], [W, a], [u, a], [u, H], [0, H]];
const uShape = (W, H, s, h) => [[0, 0], [W, 0], [W, H], [W - s, H], [W - s, H - h], [s, H - h], [s, H], [0, H]];
const figData = (f) => ({ points: f.points, scale: f.scale, sides: f.sides, segments: f.segments });
const tidy = (misses, answer) => { const seen = new Set([answer]); return misses.filter((m) => m.value > 0 && !seen.has(m.value) && seen.add(m.value)); };
const times = (a, b, r) => ltr(`${a} × ${b} = ${fmt(r)}`);

// A small grid picture of a w by h rectangle, for hints. Avoids the numbers of the question.
// `avoid` is every number of the question (sides, area, perimeter): the example shares none of them.
function exampleGrid(...avoid) {
  const pool = [[4, 3], [5, 2], [3, 6], [6, 2], [7, 2], [8, 3], [9, 4], [7, 5], [6, 4], [8, 5], [9, 2], [10, 3]];
  const [w, h] = pool.find(([a, b]) => ![a, b, a * b, 2 * (a + b)].some((n) => avoid.includes(n))) || [11, 6];
  const cells = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push([c, r]);
  return { w, h, svg: gridFigure(cells, { cell: 26 }).svg };
}
const exampleText = (e) => `דוגמה על מלבן אחר, ${e.w} על ${e.h}: שטח ${ltr(`${e.w} × ${e.h} = ${e.w * e.h}`)} סמ"ר, והיקף ${ltr(`${e.w} + ${e.h} + ${e.w} + ${e.h} = ${2 * (e.w + e.h)}`)} ס"מ.`;
// Hint 2 for a perimeter question: the walk around another rectangle, every side written once.
const walkAround = (e) => `הולכים סביב המלבן ועוברים על כל ארבע הצלעות, בלי לדלג על אף אחת. למשל במלבן ${e.w} על ${e.h} כותבים את ארבעת האורכים:${labelledPolygon({ points: rect(e.w, e.h), labels: [{ side: 0, text: e.w }, { side: 1, text: e.h }, { side: 2, text: e.w }, { side: 3, text: e.h }], alt: 'מלבן' }).svg}`;
const AREA_NUDGE = 'שטח הוא כמה ריבועים של יחידה נכנסים בתוך הצורה. במלבן מחשבים אותו בכפל: אורך × רוחב.';
const PERI_NUDGE = 'היקף הוא אורך הדרך סביב הצורה. מחברים את האורכים של כל הצלעות, בלי לדלג על אף אחת.';

// ---------- rectangles and squares ----------
function rectQuestion(rng, tier) {
  const ask = pick(rng, ['area', 'perimeter']);
  const unit = tier === 1 ? CM : rng() < 0.5 ? CM : M;
  const square = rng() < (tier === 1 ? 0.25 : 0.3);
  const [lo, hi] = tier === 1 ? [2, 9] : tier === 2 ? [6, 25] : [12, 45];
  let w = ri(rng, lo, hi);
  let h = ri(rng, lo, hi);
  while (!square && h === w) h = ri(rng, lo, hi);
  if (square) h = w;
  if (!square && h > w) [w, h] = [h, w];
  const A = w * h;
  const P = 2 * (w + h);
  const answer = ask === 'area' ? A : P;
  const labels = square
    ? [{ side: 0, text: w, tick: 1 }, { side: 1, text: '', tick: 1 }, { side: 2, text: '', tick: 1 }, { side: 3, text: '', tick: 1 }]
    : [{ side: 0, text: w }, { side: 1, text: h }];
  const fig = labelledPolygon({ points: rect(w, h), labels, alt: square ? 'ריבוע' : 'מלבן' });
  const misses = tidy(ask === 'area'
    ? (square ? [{ value: 4 * w, tag: 'ap-swap' }, { value: 2 * w, tag: 'ap-swap' }] : [{ value: P, tag: 'ap-swap' }, { value: w + h, tag: 'ap-swap' }])
    : (square ? [{ value: A, tag: 'ap-swap' }, { value: 2 * w, tag: 'ap-two-sides' }, { value: 3 * w, tag: 'ap-forgot-sides' }] : [{ value: A, tag: 'ap-swap' }, { value: w + h, tag: 'ap-two-sides' }, { value: 2 * w + h, tag: 'ap-forgot-sides' }]), answer);
  const ex = exampleGrid(w, h, A, P);
  const what = ask === 'area' ? 'השטח' : 'ההיקף';
  const intro = square ? `ריבוע שצלעו ${w} ${unit.len}.` : `מלבן שאורכו ${w} ${unit.len} ורוחבו ${h} ${unit.len}.`;
  const solution = ask === 'area'
    ? `<p>${times(w, h, A)} ${unit.area}</p>`
    : `<p>${ltr(square ? `4 × ${w} = ${P}` : `${w} + ${h} + ${w} + ${h} = ${P}`)} ${unit.len}</p>`;
  return {
    key: `ap-rect|${square ? 'sq' : 'rc'}|${ask[0]}|${square ? w : `${w}x${h}`}|${unit === CM ? 'c' : 'm'}`, type: 'number', answer, misses,
    prompt: `${intro} מה ${what} של ${square ? 'הריבוע' : 'המלבן'}, ב${ask === 'area' ? unit.area : unit.len}? (כתבי את המספר בלבד.)`, show: fig.svg,
    data: { measure: ask, unit: unit === CM ? 'cm' : 'm', figure: figData(fig), square },
    hints: [ask === 'area' ? AREA_NUDGE : PERI_NUDGE, ask === 'area' ? `כך אפשר לראות מלבן ${ex.w} על ${ex.h}: ${ex.h} שורות של ${ex.w} ריבועים.${ex.svg}` : walkAround(ex), exampleText(ex)],
    solution,
  };
}

// ---------- a missing side ----------
function missingQuestion(rng, tier) {
  const fromArea = rng() < 0.5;
  const unit = tier === 2 ? CM : rng() < 0.5 ? CM : M;
  const [lo, hi] = tier === 2 ? [3, 12] : [6, 25];
  const known = ri(rng, lo, hi);
  const otherHi = fromArea ? Math.min(hi, 12) : hi; // found by dividing the area, so the answer stays inside the times table
  let other = ri(rng, lo, otherHi);
  while (other === known) other = ri(rng, lo, otherHi);
  const A = known * other;
  const P = 2 * (known + other);
  const fig = labelledPolygon({ points: rect(known, other), labels: [{ side: 0, text: known }, { side: 1, text: '?' }], alt: 'מלבן עם צלע חסרה' });
  const ex = exampleGrid(known, other, A, P);
  return {
    key: `ap-missing|${fromArea ? 'a' : 'p'}|${fromArea ? A : P}|${known}`, type: 'number', answer: other,
    misses: tidy(fromArea ? [{ value: A - known, tag: 'ap-wrong-op' }] : [{ value: P - known, tag: 'ap-no-half' }, { value: P / 2, tag: 'ap-half-only' }], other),
    prompt: fromArea
      ? `שטח המלבן ${A} ${unit.area}. אורך אחת הצלעות ${known} ${unit.len}. מה אורך הצלע שמסומנת בסימן שאלה? כתבי ב${unit.len}.`
      : `היקף המלבן ${P} ${unit.len}. אורך אחת הצלעות ${known} ${unit.len}. מה אורך הצלע שמסומנת בסימן שאלה? כתבי ב${unit.len}.`,
    show: fig.svg,
    data: { measure: 'missing', fromArea, unit: unit === CM ? 'cm' : 'm', figure: figData(fig), given: fromArea ? A : P, unknownSide: 1 },
    hints: [
      fromArea ? 'שטח הוא אורך × רוחב. אם ידועים השטח ואחת הצלעות, אפשר לחלק כדי למצוא את הצלע השנייה.' : 'היקף של מלבן הוא פעמיים (אורך + רוחב). אם מחלקים את ההיקף ב-2 מקבלים אורך ועוד רוחב ביחד.',
      `במלבן ${ex.w} על ${ex.h} השטח הוא ${ex.w * ex.h} והיקפו ${2 * (ex.w + ex.h)}. ${fromArea ? `אם ידוע ששטח ${ex.w * ex.h} ואחת הצלעות ${ex.w}, מחלקים: ${ltr(`${ex.w * ex.h} : ${ex.w} = ${ex.h}`)}.` : `אם ההיקף ${2 * (ex.w + ex.h)}, חצי ממנו הוא ${ex.w + ex.h}. מחסירים את ${ex.w} ומקבלים ${ex.h}.`}${ex.svg}`,
      exampleFor(fromArea ? [
        { of: [24, 4, 6], text: 'דוגמה על מספרים אחרים: שטח 24 וצלע 4. הצלע השנייה היא 24 : 4 = 6.' },
        { of: [30, 5, 6], text: 'דוגמה על מספרים אחרים: שטח 30 וצלע 5. הצלע השנייה היא 30 : 5 = 6.' },
        { of: [36, 9, 4], text: 'דוגמה על מספרים אחרים: שטח 36 וצלע 9. הצלע השנייה היא 36 : 9 = 4.' },
        { of: [42, 14, 3], text: 'דוגמה על מספרים אחרים: שטח 42 וצלע 14. הצלע השנייה היא 42 : 14 = 3.' },
      ] : [
        { of: [18, 2, 9, 7], text: 'דוגמה על מספרים אחרים: היקף 18 וצלע 2. חצי מההיקף הוא 9, והצלע השנייה היא 9 − 2 = 7.' },
        { of: [22, 4, 11, 7], text: 'דוגמה על מספרים אחרים: היקף 22 וצלע 4. חצי מההיקף הוא 11, והצלע השנייה היא 11 − 4 = 7.' },
        { of: [34, 6, 17, 11], text: 'דוגמה על מספרים אחרים: היקף 34 וצלע 6. חצי מההיקף הוא 17, והצלע השנייה היא 17 − 6 = 11.' },
        { of: [26, 3, 13, 10], text: 'דוגמה על מספרים אחרים: היקף 26 וצלע 3. חצי מההיקף הוא 13, והצלע השנייה היא 13 − 3 = 10.' },
      ], [fromArea ? A : P, known, other]),
    ],
    solution: fromArea ? `<p>${ltr(`${A} : ${known} = ${other}`)} ${unit.len}</p>` : `<p>${ltr(`${P} : 2 = ${P / 2}`)}, ואז ${ltr(`${P / 2} − ${known} = ${other}`)} ${unit.len}</p>`,
  };
}

// ---------- perimeter of a polygon with all its sides given ----------
const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [15, 20, 25], [7, 24, 25]];
function polyQuestion(rng, tier) {
  const unit = rng() < 0.5 ? CM : M;
  const kind = pick(rng, tier === 1 ? ['L', 'tri', 'reg'] : ['L', 'stair', 'tri', 'reg']);
  let pts; let labels; let key; let total; let lens; let solutionExpr; let figExtra = {};
  if (kind === 'L') {
    const W = ri(rng, 4, 9); const H = ri(rng, 4, 9); const a = ri(rng, 2, H - 2); const u = ri(rng, 2, W - 2);
    pts = lShape(W, H, a, u);
    lens = [W, a, W - u, H - a, u, H];
    key = `ap-poly|L|${W},${H},${a},${u}`;
  } else if (kind === 'stair') {
    const xs = [ri(rng, 1, 3), ri(rng, 1, 3), ri(rng, 1, 3)];
    const ys = [ri(rng, 1, 3), ri(rng, 1, 3), ri(rng, 1, 3)];
    const X = xs[0] + xs[1] + xs[2]; const Y = ys[0] + ys[1] + ys[2];
    pts = [[0, 0], [X, 0], [X, ys[0]], [xs[0] + xs[1], ys[0]], [xs[0] + xs[1], ys[0] + ys[1]], [xs[0], ys[0] + ys[1]], [xs[0], Y], [0, Y]];
    lens = [X, ys[0], xs[2], ys[1], xs[1], ys[2], xs[0], Y];
    key = `ap-poly|st|${xs.join('')}${ys.join('')}`;
  } else if (kind === 'tri') {
    const [a, b, c] = pick(rng, tier === 1 ? TRIPLES.slice(0, 4) : TRIPLES);
    pts = [[0, 0], [a, 0], [0, b]];
    lens = [a, c, b];
    key = `ap-poly|tri|${a},${b},${c}`;
  } else {
    const n = pick(rng, tier === 1 ? [5, 6] : [5, 6, 8]);
    const s = ri(rng, 3, 12);
    const k = s / (2 * Math.sin(Math.PI / n));
    pts = regularPolygon(n).map(([x, y]) => [x * k, y * k]);
    lens = Array(n).fill(s);
    key = `ap-poly|reg|${n},${s}`;
    figExtra = { n, s };
  }
  total = lens.reduce((x, y) => x + y, 0);
  const n = pts.length;
  if (kind === 'reg') {
    labels = lens.map((l, i) => ({ side: i, text: i === 0 ? l : '', tick: 1 }));
  } else labels = lens.map((l, i) => ({ side: i, text: l }));
  const fig = labelledPolygon({ points: pts, labels, size: 250, pad: 40, alt: kind === 'tri' ? 'משולש' : 'צורה' });
  const skip = lens[ri(rng, 0, n - 1)];
  const misses = tidy(kind === 'reg' ? [{ value: total - lens[0], tag: 'ap-forgot-sides' }] : [{ value: total - skip, tag: 'ap-forgot-sides' }, { value: total - lens[0] - lens[1], tag: 'ap-forgot-sides' }], total);
  solutionExpr = kind === 'reg' ? `${n} × ${lens[0]} = ${total}` : lens.join(' + ') + ` = ${total}`;
  return {
    key, type: 'number', answer: total, misses,
    prompt: kind === 'reg' ? `בצורה כל ${n} הצלעות שוות באורכן. אורך צלע אחת ${lens[0]} ${unit.len}. מה ההיקף, ב${unit.len}?` : `כל האורכים בציור נתונים ב${unit.len}. מה ההיקף של הצורה, ב${unit.len}?`,
    show: fig.svg,
    data: { measure: 'perimeter', unit: unit === CM ? 'cm' : 'm', figure: figData(fig), kind, ...figExtra },
    hints: [
      kind === 'reg' ? 'כשכל הצלעות שוות אפשר לכפול: מספר הצלעות × אורך צלע אחת.' : 'היקף הוא סכום האורכים של כל הצלעות. אפשר לסמן כל צלע במספר שקיבלת, כדי לא לדלג על אחת.',
      kind === 'reg' ? 'מספר הצלעות שווה למספר הקודקודים. בציור כל הצלעות מסומנות בקו קטן, כלומר הן שוות.' : 'עברי על הצורה לפי סדר, צלע אחרי צלע, והוסיפי כל אורך לסכום. ספרי גם כמה צלעות יש בציור וכמה מספרים חיברת.',
      'דוגמה על צורה אחרת: במשולש שצלעותיו 4, 5 ו-7 ההיקף הוא 4 + 5 + 7 = 16.',
    ],
    solution: `<p>${ltr(solutionExpr)} ${unit.len}</p>`,
  };
}

// ---------- composite shapes: L and U ----------
function lShapeQuestion(rng, tier) {
  const unit = rng() < 0.5 ? CM : M;
  const [lo, hi] = tier === 2 ? [3, 9] : [5, 14];
  const W = ri(rng, lo + 2, hi + 2);
  const H = ri(rng, lo + 2, hi + 2);
  const a = ri(rng, 2, H - 2);
  const u = ri(rng, 2, W - 2);
  const w = W - u; const h = H - a;
  const ask = tier === 2 ? 'area' : pick(rng, ['area', 'perimeter']);
  const area = W * H - w * h;
  const per = 2 * (W + H);
  const full = tier === 2;
  const labels = full ? [W, a, w, h, u, H].map((l, i) => ({ side: i, text: l })) : [{ side: 0, text: W }, { side: 1, text: a }, { side: 4, text: u }, { side: 5, text: H }];
  const fig = labelledPolygon({ points: lShape(W, H, a, u), labels, alt: 'צורה מורכבת' });
  const cut = labelledPolygon({ points: lShape(W, H, a, u), labels, segments: [{ from: [0, a], to: [u, a], dash: true }], alt: 'צורה מורכבת מחולקת לשני מלבנים' });
  const answer = ask === 'area' ? area : per;
  const misses = tidy(ask === 'area' ? [{ value: W * H, tag: 'ap-notch' }, { value: per, tag: 'ap-swap' }] : [{ value: W + H + a + u, tag: 'ap-forgot-sides' }, { value: area, tag: 'ap-swap' }], answer);
  return {
    key: `ap-lsh|${ask[0]}|${W},${H},${a},${u}`, type: 'number', answer, misses,
    prompt: `הצורה מורכבת משני מלבנים. כל האורכים נתונים ב${unit.len}. מה ${ask === 'area' ? 'השטח' : 'ההיקף'} של הצורה, ב${ask === 'area' ? unit.area : unit.len}?`, show: fig.svg,
    data: { measure: ask, unit: unit === CM ? 'cm' : 'm', figure: figData(fig), dims: { W, H, a, u } },
    hints: [
      ask === 'area' ? 'אפשר לחלק את הצורה לשני מלבנים, לחשב שטח לכל אחד, ולחבר. או להשלים למלבן גדול ולהחסיר את החלק שחסר.' : 'ההיקף הוא הדרך סביב כל הצורה. אפשר לחשב אורך של צלעות שלא כתוב עליהן מספר, מתוך האורכים שכן כתובים.',
      `הנה אותה צורה, עם קו מקווקו שמחלק אותה לשני מלבנים:${cut.svg}`,
      ask === 'area' ? 'דוגמה על צורה אחרת: צורה מורכבת ממלבן של 3 על 4 וממלבן של 2 על 2. השטח הוא 12 + 4 = 16.' : 'דוגמה על צורה אחרת: במלבן של 3 על 4 שחסרה לו פינה של 1 על 1, ההיקף נשאר 2 × (3 + 4) = 14, כי הצלעות החדשות משלימות את מה שהוסר.',
    ],
    solution: ask === 'area'
      ? `<p>המלבן התחתון: ${times(W, a, W * a)}. המלבן העליון: ${times(u, h, u * h)}.</p><p>${ltr(`${W * a} + ${u * h} = ${area}`)} ${unit.area}</p>`
      : `<p>הצורה נמצאת בתוך מלבן של ${W} על ${H}, והצלעות שנכנסות פנימה משלימות את מה שחסר. לכן ההיקף כמו של המלבן הגדול.</p><p>${ltr(`2 × (${W} + ${H}) = ${per}`)} ${unit.len}</p>`,
  };
}

function uShapeQuestion(rng) {
  const unit = rng() < 0.5 ? CM : M;
  const s = ri(rng, 2, 4);
  const W = 2 * s + ri(rng, 2, 6);
  const H = ri(rng, 6, 11);
  const h = ri(rng, 2, H - 2);
  const ask = pick(rng, ['area', 'perimeter']);
  const area = W * H - (W - 2 * s) * h;
  const per = 2 * (W + H) + 2 * h;
  // Every length is given or follows from the rectangle: at most one unlabelled horizontal and one unlabelled vertical side.
  // The depth of the slot is written once, on one wall; the equal-marks show the other wall is as long.
  const labels = [{ side: 0, text: W }, { side: 7, text: H }, { side: 2, text: s }, { side: 3, text: h, tick: 1 }, { side: 5, text: '', tick: 1 }, { side: 6, text: s }];
  const fig = labelledPolygon({ points: uShape(W, H, s, h), labels, alt: 'צורה מורכבת' });
  const cut = labelledPolygon({ points: uShape(W, H, s, h), labels, segments: [{ from: [s, H - h], to: [W - s, H - h], dash: true }], alt: 'צורה מורכבת מחולקת' });
  const answer = ask === 'area' ? area : per;
  const misses = tidy(ask === 'area' ? [{ value: W * H, tag: 'ap-notch' }, { value: per, tag: 'ap-swap' }] : [{ value: 2 * (W + H), tag: 'ap-forgot-sides' }, { value: area, tag: 'ap-swap' }], answer);
  return {
    key: `ap-ush|${ask[0]}|${W},${H},${s},${h}`, type: 'number', answer, misses,
    prompt: `בציור צורה מורכבת עם חריץ. כל האורכים נתונים ב${unit.len}. מה ${ask === 'area' ? 'השטח' : 'ההיקף'} של הצורה, ב${ask === 'area' ? unit.area : unit.len}?`, show: fig.svg,
    data: { measure: ask, unit: unit === CM ? 'cm' : 'm', figure: figData(fig), dims: { W, H, s, h } },
    hints: [
      ask === 'area' ? 'אפשר להשלים את הצורה למלבן גדול ולהחסיר את החריץ שבאמצע. מה האורך והרוחב של החריץ?' : 'בהיקף צריך לעבור גם על הצלעות שבתוך החריץ. הן חלק מהדרך סביב הצורה.',
      `הנה אותה צורה עם קו מקווקו בתחתית החריץ:${cut.svg}`,
      ask === 'area' ? 'דוגמה על צורה אחרת: מלבן של 5 על 4 ומחסירים ממנו חריץ של 1 על 2: השטח הוא 20 − 2 = 18.' : 'דוגמה על צורה אחרת: בצורה שבנויה ממלבן של 6 על 5 עם חריץ בעומק 2, ההיקף של המלבן הוא 22, וצריך להוסיף עוד 2 + 2 בגלל שתי דפנות החריץ: 26.',
    ],
    solution: ask === 'area'
      ? `<p>המלבן הגדול: ${times(W, H, W * H)}. החריץ: ${times(W - 2 * s, h, (W - 2 * s) * h)}.</p><p>${ltr(`${W * H} − ${(W - 2 * s) * h} = ${area}`)} ${unit.area}</p>`
      : `<p>ההיקף של המלבן הגדול הוא ${ltr(`2 × (${W} + ${H}) = ${2 * (W + H)}`)}. החריץ מוסיף עוד שתי צלעות שאורכן ${h}.</p><p>${ltr(`${2 * (W + H)} + ${2 * h} = ${per}`)} ${unit.len}</p>`,
  };
}

function lStepsQuestion(rng) {
  const unit = rng() < 0.5 ? CM : M;
  const W = ri(rng, 6, 14);
  const H = ri(rng, 6, 14);
  const a = ri(rng, 2, H - 3);
  const u = ri(rng, 2, W - 2);
  const h = H - a;
  const labels = [{ side: 0, text: W }, { side: 1, text: a }, { side: 4, text: u }, { side: 5, text: H }];
  const fig = labelledPolygon({ points: lShape(W, H, a, u), labels, segments: [{ from: [0, a], to: [u, a], dash: true }], alt: 'צורה מורכבת מחולקת לשני מלבנים' });
  const answer = [W * a, u * h, W * a + u * h];
  return {
    key: `ap-lst|${W},${H},${a},${u}`, type: 'steps',
    steps: [{ prompt: `מה השטח של המלבן התחתון, ב${unit.area}?`, type: 'number' }, { prompt: `מה השטח של המלבן העליון, ב${unit.area}?`, type: 'number' }, { prompt: `מה השטח של כל הצורה, ב${unit.area}?`, type: 'number' }],
    answer,
    prompt: `הקו המקווקו מחלק את הצורה לשני מלבנים. כל האורכים נתונים ב${unit.len}.`, show: fig.svg,
    data: { measure: 'steps', unit: unit === CM ? 'cm' : 'm', figure: figData(fig), dims: { W, H, a, u } },
    hints: [
      'לכל מלבן מחשבים שטח בנפרד, ואחר כך מחברים. בשביל המלבן העליון צריך למצוא את הגובה שלו.',
      'הגובה של המלבן העליון הוא ההפרש בין הגובה של כל הצורה לגובה של המלבן התחתון.',
      'דוגמה על מספרים אחרים: מלבן תחתון 9 על 1 (שטח 9) ומלבן עליון 2 על 5 (שטח 10). השטח של כל הצורה הוא 9 + 10 = 19.',
    ],
    solution: `<p>המלבן התחתון: ${times(W, a, W * a)}.</p><p>הגובה של המלבן העליון: ${ltr(`${H} − ${a} = ${h}`)}. השטח שלו: ${times(u, h, u * h)}.</p><p>ביחד: ${ltr(`${W * a} + ${u * h} = ${answer[2]}`)} ${unit.area}</p>`,
  };
}

// ---------- squares on a grid ----------
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const has = (cells, c, r) => cells.some((x) => x[0] === c && x[1] === r);
const perimeterOfCells = (cells) => cells.reduce((s, [c, r]) => s + NEIGHBOURS.filter(([dc, dr]) => !has(cells, c + dc, r + dr)).length, 0);
function hasHole(cells) {
  const cols = Math.max(...cells.map((x) => x[0])) + 2;
  const rows = Math.max(...cells.map((x) => x[1])) + 2;
  const seen = new Set(['-1,-1']);
  const stack = [[-1, -1]];
  while (stack.length) {
    const [c, r] = stack.pop();
    for (const [dc, dr] of NEIGHBOURS) {
      const nc = c + dc; const nr = r + dr;
      if (nc < -1 || nr < -1 || nc > cols || nr > rows || seen.has(`${nc},${nr}`) || has(cells, nc, nr)) continue;
      seen.add(`${nc},${nr}`); stack.push([nc, nr]);
    }
  }
  let empty = 0;
  for (let c = 0; c <= cols - 1; c++) for (let r = 0; r <= rows - 1; r++) if (!has(cells, c, r) && !seen.has(`${c},${r}`)) empty++;
  return empty > 0;
}
function randomPoly(rng, n) {
  for (;;) {
    const raw = [[0, 0]];
    while (raw.length < n) {
      const [c, r] = pick(rng, raw);
      const [dc, dr] = pick(rng, NEIGHBOURS);
      if (!has(raw, c + dc, r + dr)) raw.push([c + dc, r + dr]);
    }
    const c0 = Math.min(...raw.map((x) => x[0]));
    const r0 = Math.min(...raw.map((x) => x[1]));
    const cells = raw.map(([c, r]) => [c - c0, r - r0]);
    if (Math.max(...cells.map((x) => x[0])) > 4 || Math.max(...cells.map((x) => x[1])) > 4 || hasHole(cells)) continue;
    return cells;
  }
}
const signature = (cells) => {
  const rows = Math.max(...cells.map((x) => x[1])) + 1;
  const cols = Math.max(...cells.map((x) => x[0])) + 1;
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (__, c) => (has(cells, c, r) ? 1 : 0)).join('')).join('/');
};
const LTRI = [[0, 0], [0, 1], [1, 1]];
const triFigure = () => gridFigure(LTRI, { cell: 26 }).svg;

function gridQuestion(rng, tier) {
  const ask = pick(rng, ['area', 'perimeter']);
  const cells = randomPoly(rng, tier === 1 ? ri(rng, 4, 6) : ri(rng, 6, 9));
  const fig = gridFigure(cells);
  const area = cells.length;
  const per = perimeterOfCells(cells);
  const answer = ask === 'area' ? area : per;
  return {
    key: `ap-grid|${ask[0]}|${signature(cells)}`, type: 'number', answer,
    misses: tidy([{ value: ask === 'area' ? per : area, tag: 'ap-swap' }], answer),
    prompt: `כל ריבוע ברשת הוא ריבוע של 1 ס"מ על 1 ס"מ. מה ${ask === 'area' ? 'השטח של הצורה, בסמ"ר' : 'ההיקף של הצורה, בס"מ'}?`, show: fig.svg,
    data: { measure: ask, grid: { cells: fig.cells, unit: fig.unit } },
    hints: [
      ask === 'area' ? 'שטח הצורה הוא מספר הריבועים הצבועים. סמני כל ריבוע שספרת, כדי לא לספור אותו פעמיים.' : 'היקף הוא הקו שסביב הצורה. סופרים כמה צלעות של ריבועים קטנים נוגעות בחוץ, וכל אחת היא 1 ס"מ.',
      `הנה צורה אחרת, של 3 ריבועים בצורת פינה: ${ask === 'area' ? 'סופרים 3 ריבועים, ולכן השטח 3 סמ"ר.' : 'מטיילים סביבה וסופרים 8 צלעות קטנות, ולכן ההיקף 8 ס"מ.'}${triFigure()}`,
      'דוגמה: בצורה של 3 ריבועים בצורת פינה השטח הוא 3 סמ"ר וההיקף הוא 8 ס"מ.',
    ],
    solution: `<p>${ask === 'area' ? `יש ${area} ריבועים צבועים, ולכן השטח הוא ${area} סמ"ר.` : `סביב הצורה יש ${per} צלעות של ריבועים קטנים, ולכן ההיקף הוא ${per} ס"מ.`}</p>`,
  };
}

// Three shapes with the same area and different perimeters; which has the biggest (or smallest) perimeter?
function sameAreaQuestion(rng, tier) {
  const n = tier === 2 ? ri(rng, 6, 8) : ri(rng, 8, 10);
  const ask = pick(rng, ['max', 'min']);
  for (let attempt = 0; attempt < 400; attempt++) {
    const shapes = [randomPoly(rng, n), randomPoly(rng, n), randomPoly(rng, n)];
    const pers = shapes.map(perimeterOfCells);
    if (new Set(pers).size !== 3) continue;
    const target = ask === 'max' ? Math.max(...pers) : Math.min(...pers);
    const figs = shapes.map((c) => gridFigure(c, { cell: 24 }));
    const names = ['צורה א', 'צורה ב', 'צורה ג'];
    const right = pers.indexOf(target);
    return {
      key: `ap-same|${n}|${ask}|${pers.slice().sort((x, y) => x - y).join(',')}`, type: 'choice',
      options: figs.map((f, i) => ({ pic: f.svg, label: names[i], ...(i === right ? {} : { tag: 'ap-same-peri' }) })), answer: right,
      prompt: `בכל אחת משלוש הצורות יש ${n} ריבועים, כלומר לשלושתן אותו שטח. לאיזו צורה ההיקף ${ask === 'max' ? 'הגדול' : 'הקטן'} ביותר?`, show: '',
      data: { measure: 'perimeter', n, ask, grids: figs.map((f) => ({ cells: f.cells, unit: f.unit })), perimeters: pers },
      hints: [
        'אותו שטח לא אומר אותו היקף. כדי להשוות צריך לספור את ההיקף של כל צורה בנפרד.',
        `ההיקף הוא מספר הצלעות הקטנות שבחוץ. הנה דוגמה לצורה של 3 ריבועים בצורת פינה, שהיקפה 8:${triFigure()}`,
        'דוגמה על מספרים אחרים: 4 ריבועים בשורה יוצרים היקף 10, ו-4 ריבועים בריבוע של 2 על 2 יוצרים היקף 8. אותו שטח, היקף שונה.',
      ],
      solution: `<p>ההיקפים הם: צורה א ${pers[0]}, צורה ב ${pers[1]}, צורה ג ${pers[2]}.</p><p>ההיקף ה${ask === 'max' ? 'גדול' : 'קטן'} ביותר הוא של <b>${names[right]}</b>.</p>`,
    };
  }
  throw new Error('no three shapes');
}

// ---------- real life ----------
const CONTEXT = {
  area: ['מכסים את רצפת החדר בשטיח אחד שלם', 'זורעים דשא בכל החצר', 'צובעים קיר שלם', 'מרצפים את המרפסת באריחים', 'מכסים את שולחן המטבח במפה שלמה', 'שותלים פרחים על כל האדמה של הערוגה', 'מורחים קרם על כל פני העוגה', 'מכסים את פני המגרש בדשא סינתטי'],
  perimeter: ['מקיפים את החצר בגדר', 'מדביקים סרט נצנצים סביב לוח המודעות', 'תולים שרשרת אורות סביב הגינה', 'מדביקים מסגרת עץ סביב תמונה', 'רצים הקפה אחת סביב המגרש', 'תופרים סרט קישוט בקצה המפה', 'צובעים קו לבן לאורך שפת המגרש', 'פורסים רשת סביב הבריכה'],
};
function contextQuestion(rng) {
  const kind = pick(rng, ['area', 'perimeter']);
  const idx = ri(rng, 0, CONTEXT[kind].length - 1);
  const truth = kind === 'area' ? 'שטח' : 'היקף';
  const other = kind === 'area' ? 'היקף' : 'שטח';
  const { options, answer } = withOptions(rng, { label: truth }, [{ label: other, tag: 'ap-swap' }]);
  const ex = exampleGrid(0, 0);
  return {
    key: `ap-ctx|${kind[0]}|${idx}`, type: 'choice', options, answer,
    prompt: `${CONTEXT[kind][idx]}. מה מחשבים: שטח או היקף?`, show: '',
    data: { kind, idx },
    hints: [
      'שאלי את עצמך: האם צריך לכסות את כל הפנים של הצורה, או ללכת רק סביב הקצה שלה?',
      `כיסוי כל הפנים הוא שטח, כמו ריבועי האריחים שמכסים את המלבן. הליכה סביב הקצה היא היקף.${ex.svg}`,
      'דוגמה: צביעת כל הדלת היא שטח. הדבקת סרט בשולי הדלת היא היקף.',
    ],
    solution: `<p>${CONTEXT[kind][idx]}: ${kind === 'area' ? 'מכסים את כל הפנים של הצורה, ולכן מחשבים שטח.' : 'הולכים סביב הקצה של הצורה, ולכן מחשבים היקף.'}</p>`,
  };
}

const STORIES = [
  { kind: 'area', unit: M, text: (w, h) => `בגינה מלבנית שאורכה ${w} מטר ורוחבה ${h} מטר רוצים לזרוע דשא בכל הגינה. כמה מ"ר של דשא צריך?` },
  { kind: 'area', unit: M, text: (w, h) => `קיר מלבני רחב ${w} מטר וגבוה ${h} מטר. כמה מ"ר צריך לצבוע?` },
  { kind: 'area', unit: CM, text: (w, h) => `מדבקה מלבנית באורך ${w} ס"מ וברוחב ${h} ס"מ. מה השטח שהיא מכסה, בסמ"ר?` },
  { kind: 'perimeter', unit: M, text: (w, h) => `חוות סוסים מלבנית שאורכה ${w} מטר ורוחבה ${h} מטר צריכה גדר מסביב לכל החווה. כמה מטרים של גדר צריך?` },
  { kind: 'perimeter', unit: CM, text: (w, h) => `מסגרת עץ מקיפה תמונה מלבנית שאורכה ${w} ס"מ ורוחבה ${h} ס"מ. מה האורך של העץ שצריך, בס"מ?` },
  { kind: 'perimeter', unit: M, text: (w, h) => `מסלול ריצה מלבני סביב מגרש באורך ${w} מטר וברוחב ${h} מטר. כמה מטרים רצים בהקפה אחת?` },
];
function storyQuestion(rng, tier) {
  const t = ri(rng, 0, STORIES.length - 1);
  const s = STORIES[t];
  const [lo, hi] = tier === 2 ? [5, 18] : [12, 40];
  let w = ri(rng, lo + 2, hi + 2);
  let h = ri(rng, lo, hi);
  while (h === w) h = ri(rng, lo, hi);
  if (h > w) [w, h] = [h, w];
  const A = w * h; const P = 2 * (w + h);
  const answer = s.kind === 'area' ? A : P;
  const fig = labelledPolygon({ points: rect(w, h), labels: [{ side: 0, text: w }, { side: 1, text: h }], alt: 'מלבן' });
  const ex = exampleGrid(w, h, A, P);
  return {
    key: `ap-story|${t}|${w}x${h}`, type: 'number', answer,
    misses: tidy(s.kind === 'area' ? [{ value: P, tag: 'ap-swap' }, { value: w + h, tag: 'ap-swap' }] : [{ value: A, tag: 'ap-swap' }, { value: w + h, tag: 'ap-two-sides' }], answer),
    prompt: s.text(w, h), show: fig.svg,
    data: { measure: s.kind, unit: s.unit === CM ? 'cm' : 'm', figure: figData(fig) },
    hints: [s.kind === 'area' ? `קודם החליטי אם צריך שטח או היקף: כאן מכסים את כל הפנים. ${AREA_NUDGE}` : `קודם החליטי אם צריך שטח או היקף: כאן הולכים סביב הצורה. ${PERI_NUDGE}`, s.kind === 'area' ? `${ex.h} שורות של ${ex.w} ריבועים נותנות מלבן ${ex.w} על ${ex.h}.${ex.svg}` : walkAround(ex), exampleText(ex)],
    solution: s.kind === 'area' ? `<p>${times(w, h, A)} ${s.unit.area}</p>` : `<p>${ltr(`${w} + ${h} + ${w} + ${h} = ${P}`)} ${s.unit.len}</p>`,
  };
}

const UNIT_ITEMS = {
  area: [['שטח של דף במחברת', CM.area], ['שטח של בול דואר', CM.area], ['שטח של כרטיס אשראי', CM.area], ['שטח של כיסוי טלפון', CM.area], ['שטח של מגרש כדורגל', M.area], ['שטח של רצפת הסלון', M.area], ['שטח של חצר בית הספר', M.area], ['שטח של בריכת שחייה', M.area], ['שטח של חניון', M.area], ['שטח של מגרש כדורסל', M.area]],
  length: [['היקף של מחברת', CM.len], ['היקף של בול דואר', CM.len], ['אורך הסרט שמקיף תמונה', CM.len], ['היקף של כרטיס אשראי', CM.len], ['היקף של מגרש כדורגל', M.len], ['אורך הגדר שמקיפה גינה', M.len], ['היקף של חצר בית הספר', M.len], ['אורך החוט שמקיף חניון', M.len], ['היקף של בריכת שחייה', M.len], ['אורך הרשת שמקיפה מגרש כדורסל', M.len]],
};
function unitQuestion(rng) {
  const kind = pick(rng, ['area', 'length']);
  const idx = ri(rng, 0, UNIT_ITEMS[kind].length - 1);
  const [what, unit] = UNIT_ITEMS[kind][idx];
  const all = [CM.len, CM.area, M.len, M.area];
  const { options, answer } = withOptions(rng, { label: unit }, all.filter((x) => x !== unit).map((label) => ({ label, tag: 'ap-unit' })));
  return {
    key: `ap-unit|${kind[0]}|${idx}`, type: 'choice', options, answer,
    prompt: `באיזו יחידה מודדים: ${what}?`, show: '',
    data: { kind, unit },
    hints: [
      'קודם שאלי אם מודדים שטח או אורך. שטח נמדד ביחידות רבועות (סמ"ר, מ"ר), ואורך או היקף ביחידות אורך (ס"מ, מטר).',
      `סמ"ר אחד הוא ריבוע שצלעו 1 ס"מ, בדיוק כמו ריבוע אחד ברשת:${gridFigure([[0, 0]], { cell: 40 }).svg}`,
      'אחר כך שאלי אם הדבר קטן, כמו דף, או גדול, כמו מגרש. דברים קטנים נמדדים בס"מ ודברים גדולים במטרים.',
    ],
    solution: `<p>${what}: ${kind === 'area' ? 'זה שטח, ולכן היחידה היא רבועה' : 'זה אורך או היקף, ולכן היחידה היא יחידת אורך'}: <b>${unit}</b>.</p>`,
  };
}

// ---------- is the fence long enough? ----------
function fenceQuestion(rng, tier) {
  const s = ri(rng, 6, tier === 2 ? 10 : 12); // the side comes from the area, so it stays inside the times table
  const A = s * s;
  const need = 4 * s;
  const enough = rng() < 0.5;
  const F = enough ? need + ri(rng, 1, Math.min(9, A - need - 1)) : need - ri(rng, 1, 6);
  const swapSays = F >= A;
  const truth = enough;
  const { options, answer } = withOptions(rng, { label: truth ? 'כן, הגדר מספיקה' : 'לא, הגדר לא מספיקה' }, [{ label: truth ? 'לא, הגדר לא מספיקה' : 'כן, הגדר מספיקה', ...(swapSays !== truth ? { tag: 'ap-swap' } : {}) }]);
  return {
    key: `ap-fence|${s}|${F}`, type: 'choice', options, answer,
    prompt: `גינה בצורת ריבוע, ושטחה ${A} מ"ר. יש גדר באורך ${F} מטר. האם הגדר מספיקה כדי להקיף את כל הגינה?`, show: '',
    data: { side: s, area: A, fence: F, enough },
    hints: [
      'כדי להקיף את הגינה צריך גדר באורך ההיקף. השטח מראה כמה מקום יש בתוך הגינה, ולא כמה גדר צריך.',
      `קודם מוצאים את אורך הצלע של הריבוע: איזה מספר כפול עצמו נותן את השטח? אחר כך מחשבים היקף.${gridFigure([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], { cell: 26 }).svg}`,
      'דוגמה על מספרים אחרים: גינה ריבועית ששטחה 9 מ"ר. הצלע היא 3, כי 3 × 3 = 9. ההיקף הוא 4 × 3 = 12 מטר, ולכן גדר של 13 מטר מספיקה.',
    ],
    solution: `<p>הצלע: ${ltr(`${s} × ${s} = ${A}`)}, ולכן אורך הצלע ${s} מטר.</p><p>ההיקף: ${ltr(`4 × ${s} = ${need}`)} מטר.</p><p>${enough ? `גדר של ${F} מטר גדולה מ-${need}, ולכן היא מספיקה.` : `גדר של ${F} מטר קטנה מ-${need}, ולכן היא לא מספיקה.`}</p>`,
  };
}

function fenceStepsQuestion(rng) {
  const known = ri(rng, 6, 16);
  let other = ri(rng, 4, 12);
  while (other >= known) other = ri(rng, 4, 12); // the known side is the length, so it is the longer one
  const A = known * other;
  const P = 2 * (known + other);
  const enough = rng() < 0.5;
  const F = enough ? P + ri(rng, 1, 6) : P - ri(rng, 1, 6);
  const options = [{ label: 'כן' }, { label: 'לא' }];
  return {
    key: `ap-fence2|${A}|${known}|${F}`, type: 'steps',
    steps: [
      { prompt: 'מה הרוחב של המגרש, במטרים?', type: 'number' },
      { prompt: 'כמה מטרים של גדר דרושים כדי להקיף את כל המגרש?', type: 'number' },
      { prompt: `האם גדר באורך ${F} מטר מספיקה?`, type: 'choice', options },
    ],
    answer: [other, P, enough ? 0 : 1],
    prompt: `מגרש מלבני שטחו ${A} מ"ר ואורכו ${known} מטר.`, show: '',
    data: { area: A, length: known, width: other, fence: F, perimeter: P },
    hints: [
      'קודם מוצאים את הרוחב מתוך השטח והאורך. אחר כך מחשבים את ההיקף ומשווים לאורך הגדר.',
      'שטח = אורך × רוחב, ולכן הרוחב הוא השטח חלקי האורך. אחרי שיש אורך ורוחב, היקף = 2 × (אורך + רוחב).',
      'דוגמה על מספרים אחרים: שטח 18 ואורך 6. הרוחב 18 : 6 = 3, וההיקף 2 × (6 + 3) = 18. גדר של 17 מטר לא מספיקה.',
    ],
    solution: `<p>הרוחב: ${ltr(`${A} : ${known} = ${other}`)} מטר.</p><p>ההיקף: ${ltr(`2 × (${known} + ${other}) = ${P}`)} מטר.</p><p>${enough ? `${F} גדול מ-${P}, ולכן הגדר מספיקה.` : `${F} קטן מ-${P}, ולכן הגדר לא מספיקה.`}</p>`,
  };
}

function squareStepsQuestion(rng, tier) {
  const fromPerimeter = rng() < 0.5;
  // From the area she has to find the number that times itself gives it, so the side stays inside the times table. Dividing a perimeter by 4 can go higher.
  const s = fromPerimeter ? ri(rng, tier === 2 ? 3 : 7, tier === 2 ? 12 : 25) : ri(rng, tier === 2 ? 3 : 7, tier === 2 ? 10 : 12);
  const fig = labelledPolygon({ points: rect(s, s), labels: [{ side: 0, text: '?', tick: 1 }, { side: 1, text: '', tick: 1 }, { side: 2, text: '', tick: 1 }, { side: 3, text: '', tick: 1 }], alt: 'ריבוע' });
  const ex = s === 3 ? 4 : 3;
  return {
    key: `ap-sqs|${fromPerimeter ? 'p' : 'a'}|${s}`, type: 'steps',
    steps: [{ prompt: 'מה אורך הצלע של הריבוע?', type: 'number' }, { prompt: fromPerimeter ? 'מה השטח של הריבוע?' : 'מה ההיקף של הריבוע?', type: 'number' }],
    answer: [s, fromPerimeter ? s * s : 4 * s],
    prompt: fromPerimeter ? `היקף הריבוע ${4 * s} ס"מ.` : `שטח הריבוע ${s * s} סמ"ר.`, show: fig.svg,
    data: { measure: 'steps', figure: figData(fig), fromPerimeter, side: s },
    hints: [
      fromPerimeter ? 'לריבוע ארבע צלעות שוות. אם מחלקים את ההיקף ב-4 מקבלים צלע אחת.' : 'שטח ריבוע הוא צלע × צלע. חפשי איזה מספר כפול עצמו נותן את השטח.',
      `ריבוע שצלעו ${ex} מורכב מ-${ex} שורות של ${ex} ריבועים: שטחו ${ex * ex}, והיקפו ${4 * ex}.${gridFigure(Array.from({ length: ex * ex }, (_, i) => [i % ex, Math.floor(i / ex)]), { cell: 26 }).svg}`,
      fromPerimeter ? `דוגמה על מספרים אחרים: היקף 8. הצלע ${ltr('8 : 4 = 2')} והשטח ${ltr('2 × 2 = 4')}.` : `דוגמה על מספרים אחרים: שטח 4. הצלע 2 כי ${ltr('2 × 2 = 4')}, וההיקף ${ltr('4 × 2 = 8')}.`,
    ],
    solution: fromPerimeter
      ? `<p>${ltr(`${4 * s} : 4 = ${s}`)} ס"מ.</p><p>${times(s, s, s * s)} סמ"ר</p>`
      : `<p>${ltr(`${s} × ${s} = ${s * s}`)}, ולכן הצלע ${s} ס"מ.</p><p>${ltr(`4 × ${s} = ${4 * s}`)} ס"מ</p>`,
  };
}

// ---------- parallelogram and triangle (off until the teacher answers: EXTRA_SHAPES) ----------
const KHS = [[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [6, 8, 10], [8, 6, 10], [9, 12, 15]]; // [offset k, height h, slanted side]
function parallelogramQuestion(rng, tier) {
  const [k, h, sl] = pick(rng, tier === 2 ? KHS.slice(0, 4) : KHS);
  const b = ri(rng, k + 2, k + 9);
  const answer = b * h;
  const labels = [{ side: 0, text: b }, { side: 1, text: sl }];
  const fig = labelledPolygon({
    points: [[0, 0], [b, 0], [b + k, h], [k, h]], labels,
    segments: [{ from: [k, h], to: [k, 0], dash: true, text: h }], rights: [{ at: [k, 0], u: [1, 0], v: [0, 1] }], alt: 'מקבילית עם גובה',
  });
  return {
    key: `ap-para|${b}|${h}|${sl}`, type: 'number', answer,
    misses: tidy([{ value: b * sl, tag: 'ap-slant' }, { value: 2 * (b + sl), tag: 'ap-swap' }], answer),
    prompt: 'בציור מקבילית. הקו המקווקו הוא הגובה לצלע התחתונה. כל האורכים בס"מ. מה שטח המקבילית, בסמ"ר?', show: fig.svg,
    data: { measure: 'parallelogram', figure: figData(fig), base: b, height: h, slant: sl },
    hints: [
      'שטח מקבילית הוא צלע כפול הגובה אל אותה צלע. הגובה מאונך לצלע, והוא מסומן בזווית ישרה.',
      'אפשר לחתוך את המשולש שבקצה ולהזיז אותו לצד השני, וכך מקבלים מלבן באותו שטח, שאורכו הצלע ורוחבו הגובה.',
      'דוגמה על מספרים אחרים: מקבילית עם צלע 10 וגובה 4 אליה, השטח שלה הוא 10 × 4 = 40. הצלע הנטויה לא משמשת לחישוב.',
    ],
    solution: `<p>${times(b, h, answer)} סמ"ר</p><p>הצלע הנטויה (${sl}) לא נחוצה לחישוב השטח.</p>`,
  };
}
const TRI_GROUPS = [{ h: 8, legs: { 6: 10, 15: 17 } }, { h: 12, legs: { 5: 13, 9: 15, 16: 20 } }, { h: 15, legs: { 8: 17, 20: 25 } }, { h: 20, legs: { 15: 25, 21: 29 } }, { h: 24, legs: { 7: 25, 10: 26 } }];
function triangleQuestion(rng, tier) {
  const g = pick(rng, tier === 2 ? TRI_GROUPS.slice(0, 2) : TRI_GROUPS);
  const legs = Object.keys(g.legs).map(Number);
  const f1 = pick(rng, legs);
  const f2 = pick(rng, legs);
  const b = f1 + f2;
  const answer = (b * g.h) / 2;
  const fig = labelledPolygon({
    points: [[0, 0], [b, 0], [f1, g.h]], labels: [{ side: 0, text: b }, { side: 1, text: g.legs[f2] }, { side: 2, text: g.legs[f1] }],
    segments: [{ from: [f1, g.h], to: [f1, 0], dash: true, text: g.h }], rights: [{ at: [f1, 0], u: [1, 0], v: [0, 1] }], alt: 'משולש עם גובה', size: 260,
  });
  return {
    key: `ap-tri|${b}|${g.h}|${f1}`, type: 'number', answer,
    misses: tidy([{ value: b * g.h, tag: 'ap-forgot-half' }, { value: (b * g.legs[f2]) / 2, tag: 'ap-slant' }], answer),
    prompt: 'בציור משולש. הקו המקווקו הוא הגובה לצלע התחתונה. כל האורכים בס"מ. מה שטח המשולש, בסמ"ר?', show: fig.svg,
    data: { measure: 'triangle', figure: figData(fig), base: b, height: g.h },
    hints: [
      'שטח משולש הוא צלע × הגובה אליה, ואז חלקי 2. הגובה מאונך לצלע ומסומן בזווית ישרה.',
      'שני משולשים כאלה יוצרים מלבן שאורכו הצלע ורוחבו הגובה, ולכן משולש אחד הוא חצי ממנו.',
      'דוגמה על מספרים אחרים: משולש עם צלע 10 וגובה 6 אליה: שטחו 10 × 6 = 60, ואז 60 : 2 = 30.',
    ],
    solution: `<p>${ltr(`${b} × ${g.h} = ${b * g.h}`)}, ואז ${ltr(`${b * g.h} : 2 = ${answer}`)} סמ"ר.</p>`,
  };
}

// ---------- the topic ----------
const baseGenerators = [
  { skill: 'ap-rect', name: 'שטח והיקף של מלבן וריבוע', tiers: [1, 2, 3], make: rectQuestion },
  { skill: 'ap-missing', name: 'צלע חסרה לפי שטח או היקף', tiers: [2, 3], make: missingQuestion },
  { skill: 'ap-poly', name: 'היקף של מצולע', tiers: [1, 2], make: polyQuestion },
  { skill: 'ap-lsh', name: 'שטח והיקף של צורה מורכבת משני מלבנים', tiers: [2, 3], make: lShapeQuestion },
  { skill: 'ap-ush', name: 'שטח והיקף של צורה עם חריץ', tiers: [3], make: uShapeQuestion },
  { skill: 'ap-lst', name: 'שטח של צורה מורכבת בשלבים', tiers: [3], make: lStepsQuestion },
  { skill: 'ap-grid', name: 'שטח והיקף על רשת', tiers: [1, 2], make: gridQuestion },
  { skill: 'ap-same', name: 'אותו שטח, היקף שונה', tiers: [2, 3], make: sameAreaQuestion },
  { skill: 'ap-ctx', name: 'שטח או היקף בחיים', tiers: [1, 2], make: contextQuestion },
  { skill: 'ap-story', name: 'בעיות מילוליות של שטח והיקף', tiers: [2, 3], make: storyQuestion },
  { skill: 'ap-unit', name: 'יחידה נכונה לשטח או להיקף', tiers: [1, 2], make: unitQuestion },
  { skill: 'ap-fence', name: 'האם הגדר מספיקה', tiers: [2, 3], make: fenceQuestion },
  { skill: 'ap-fence2', name: 'האם הגדר מספיקה בשלבים', tiers: [3], make: fenceStepsQuestion },
  { skill: 'ap-sqs', name: 'ריבוע בשלבים', tiers: [2, 3], make: squareStepsQuestion },
];
// Parallelogram and triangle area. Switched off by EXTRA_SHAPES at the top of the file; tests can use them directly.
export const extraGenerators = [
  { skill: 'ap-para', name: 'שטח מקבילית', tiers: [2, 3], make: parallelogramQuestion },
  { skill: 'ap-tri', name: 'שטח משולש', tiers: [2, 3], make: triangleQuestion },
];
export const generators = EXTRA_SHAPES ? [...baseGenerators, ...extraGenerators] : baseGenerators;
