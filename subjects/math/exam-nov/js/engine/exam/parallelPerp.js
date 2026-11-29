// Exam station 103, עיר הפסים: parallel and perpendicular lines.
// Parallel: never meet. Perpendicular: meet at a right angle (90 degrees). Every picture is drawn from coordinates
// (figures.js), turned to a slanted angle, and the coordinates stay in `data` so tests can check them.
import { polygonFigure, regularPolygon, relationsFigure, FIG_COLORS } from '../figures.js';
import { ri, pick, sample, shuffle, withOptions } from './kit.js';
import { drawQuestion, line, solved, staircase } from './draw.js';

export const learn = {
  text: `<p><b>ישרים מקבילים</b> הם ישרים שלא נפגשים אף פעם, גם אם מאריכים אותם בלי סוף. הם תמיד באותו מרחק זה מזה.</p>
    <p><b>ישרים מאונכים</b> נפגשים בזווית ישרה, של 90°.</p>
    <p>האורך של הקטעים והסיבוב של הציור לא משנים: קטעים מקבילים יכולים להיות באורכים שונים, וקטעים מאונכים לא חייבים לעמוד זקוף.</p>
    <p>במלבן ובריבוע יש שני זוגות של צלעות מקבילות, ובטרפז יש זוג אחד בדיוק.</p>`,
  figure: () => relationsFigure().svg,
};

export const tips = {
  'pp-same-length': 'מקבילות זה עניין של כיוון, לא של אורך. שני קטעים מקבילים יכולים להיות קצר וארוך, ושני קטעים באותו אורך לא תמיד מקבילים.',
  'pp-upright': 'מאונכות פירושה שהקטעים נפגשים בזווית ישרה, גם כשהציור מסובב. זווית ישרה נראית כמו פינה של דף בכל סיבוב.',
  'pp-mixup': 'מקבילות: לא נפגשות לעולם. מאונכות: נפגשות בזווית ישרה של 90°. כדאי לבדוק מה מבקשים ולחשוב על שתי ההגדרות.',
  'pp-count-sides': 'סופרים זוגות ולא צלעות. זוג הוא שתי צלעות שמקבילות זו לזו. במלבן 4 צלעות יוצרות 2 זוגות.',
  'pp-trap-two': 'בטרפז רק שתי הצלעות הנקראות בסיסים מקבילות. שתי הצלעות האחרות נפגשות כשמאריכים אותן, ולכן יש זוג אחד בלבד.',
};

// ---------- geometry ----------
const dirOf = (p, q) => [q[0] - p[0], q[1] - p[1]];
// The sharp angle (0 to 90 degrees) between the lines through side i and side j.
function lineAngle(pts, i, j) {
  const n = pts.length;
  const u = dirOf(pts[i], pts[(i + 1) % n]);
  const v = dirOf(pts[j], pts[(j + 1) % n]);
  const a = Math.abs((Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI);
  return a > 90 ? 180 - a : a;
}
const relation = (pts, i, j) => { const a = lineAngle(pts, i, j); return a < 0.01 ? 'par' : Math.abs(a - 90) < 0.01 ? 'perp' : 'none'; };
// Every pair of sides is exactly parallel, exactly perpendicular, or clearly neither: no look-alikes.
const isClear = (pts) => pts.every((_, i) => pts.every((__, j) => {
  if (j <= i) return true;
  const a = lineAngle(pts, i, j);
  return a < 0.01 || Math.abs(a - 90) < 0.01 || (a > 12 && a < 78);
}));
const sidePairs = (pts) => pts.flatMap((_, i) => pts.slice(i + 1).map((__, k) => [i, i + 1 + k]));
const pairsOf = (pts, rel) => sidePairs(pts).filter(([i, j]) => relation(pts, i, j) === rel);
const sideLen = (pts, i) => Math.hypot(...dirOf(pts[i], pts[(i + 1) % pts.length]));
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

// A turn after which no side is within 12 degrees of flat or upright.
function slant(rng, points) {
  for (let tries = 0; tries < 200; tries++) {
    const turn = ri(rng, 12, 78) + 90 * ri(rng, 0, 3);
    const ok = points.every((p, i) => {
      const q = points[(i + 1) % points.length];
      const off = (((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI + turn) % 90 + 90) % 90;
      return off > 12 && off < 78;
    });
    if (ok) return turn;
  }
  return ri(rng, 12, 78);
}

// ---------- the shapes ----------
// code -> { name, in (with the "ב" prefix), make(rng) }. All of them pass isClear (retried until they do).
const RAW = {
  sq: { name: 'ריבוע', in: 'בריבוע', make: (rng) => { const s = ri(rng, 3, 6); return [[0, 0], [s, 0], [s, s], [0, s]]; } },
  rc: { name: 'מלבן', in: 'במלבן', make: (rng) => { const w = ri(rng, 5, 8); const h = ri(rng, 2, w - 2); return [[0, 0], [w, 0], [w, h], [0, h]]; } },
  pg: {
    name: 'מקבילית', in: 'במקבילית',
    make: (rng) => { const w = ri(rng, 4, 7); const h = ri(rng, 2, 4); const k = ri(rng, 1, 3); return Math.abs(Math.hypot(k, h) - w) < 1 ? null : [[0, 0], [w, 0], [w + k, h], [k, h]]; },
  },
  rh: { name: 'מעוין', in: 'במעוין', make: (rng) => { const a = ri(rng, 4, 6); const b = ri(rng, 2, 3); return b / a > 0.67 ? null : [[-a, 0], [0, -b], [a, 0], [0, b]]; } },
  tz: {
    name: 'טרפז', in: 'בטרפז',
    make: (rng) => { const w1 = ri(rng, 6, 9); const w2 = ri(rng, 2, w1 - 3); const h = ri(rng, 2, 4); const x = ri(rng, 0, w1 - w2); return [[0, 0], [w1, 0], [x + w2, h], [x, h]]; },
  },
  rt: {
    name: 'טרפז ישר-זווית', in: 'בטרפז ישר-זווית',
    make: (rng) => { const w1 = ri(rng, 6, 9); const w2 = ri(rng, 2, w1 - 3); const h = ri(rng, 2, 4); return [[0, 0], [w1, 0], [w2, h], [0, h]]; },
  },
  hs: {
    name: 'מחומש בצורת בית', in: 'במחומש בצורת בית',
    make: (rng) => { const w = ri(rng, 4, 6); const h = ri(rng, 2, 3); const x = ri(rng, 1, w - 1); const r = ri(rng, 2, 3); return [[0, 0], [w, 0], [w, h], [x, h + r], [0, h]]; },
  },
  gq: {
    name: 'מרובע', in: 'במרובע שבציור',
    make: (rng) => {
      const pts = Array.from({ length: 4 }, () => [ri(rng, 0, 9), ri(rng, 0, 9)]);
      const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
      const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
      pts.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
      const signs = pts.map((p, i) => cross(p, pts[(i + 1) % 4], pts[(i + 2) % 4]));
      if (!signs.every((s) => s > 6)) return null;
      return pairsOf(pts, 'par').length || pairsOf(pts, 'perp').length ? null : pts;
    },
  },
  kt: { name: 'דלתון', in: 'בדלתון', make: (rng) => { const w = ri(rng, 2, 4); const t = ri(rng, 3, 5); const b = ri(rng, 1, 2); return [[0, t], [w, 0], [0, -b], [-w, 0]]; } },
  hx: { name: 'משושה משוכלל', in: 'במשושה משוכלל', make: () => regularPolygon(6) },
  p5: { name: 'מחומש משוכלל', in: 'במחומש משוכלל', make: () => regularPolygon(5) },
  L: {
    name: 'צורה מורכבת', in: 'בצורה המורכבת',
    make: (rng) => { const W = ri(rng, 5, 8); const H = ri(rng, 5, 8); const a = ri(rng, 2, H - 2); const u = ri(rng, 2, W - 2); return [[0, 0], [W, 0], [W, a], [u, a], [u, H], [0, H]]; },
  },
};
// [parallel pairs, perpendicular pairs] each shape must have exactly: a drawn trapezoid is never accidentally a right trapezoid, a house roof is never a right angle.
const FACTS = { sq: [2, 4], rc: [2, 4], pg: [2, 0], rh: [2, 0], tz: [1, 0], rt: [1, 2], hs: [1, 2], gq: [0, 0], kt: [0, 0], hx: [3, 0], p5: [0, 0], L: [6, 9] };
export function makeShape(rng, code) {
  for (let i = 0; i < 6000; i++) {
    const pts = RAW[code].make(rng);
    if (pts && isClear(pts) && pairsOf(pts, 'par').length === FACTS[code][0] && pairsOf(pts, 'perp').length === FACTS[code][1]) return pts;
  }
  throw new Error(`no clear shape for ${code}`);
}
const POOL = { 1: ['sq', 'rc', 'pg', 'tz'], 2: ['sq', 'rc', 'pg', 'tz', 'rh', 'rt', 'hs', 'gq'], 3: ['sq', 'rc', 'pg', 'tz', 'rh', 'rt', 'hs', 'gq', 'kt', 'hx', 'p5', 'L'] };
const REL_TEXT = { par: 'מקבילות', perp: 'מאונכות', none: 'לא מקבילות ולא מאונכות' };

// A shape with two coloured sides (red i, blue j), turned to a slant.
function drawPair(rng, pts, i, j, size = 190) {
  const n = pts.length;
  const fig = polygonFigure({
    points: pts, rotate: slant(rng, pts), size, labels: false,
    segments: [{ from: i, to: (i + 1) % n, color: FIG_COLORS.red, width: 5.5 }, { from: j, to: (j + 1) % n, color: FIG_COLORS.blue, width: 5.5 }],
  });
  return fig;
}
function drawPlain(rng, pts, size = 190) {
  return polygonFigure({ points: pts, rotate: slant(rng, pts), size, labels: false });
}

// ---------- hints shared by the topic ----------
const DEFS = 'מקבילות הן צלעות שלא נפגשות אף פעם, גם אם מאריכים אותן. מאונכות הן צלעות שנפגשות בזווית ישרה, של 90°. הסיבוב של הציור והאורך של הצלעות לא משנים את התשובה.';
const THREE_CASES = 'הנה שלושה מצבים אפשריים: ישרים מקבילים, ישרים מאונכים, וישרים שאינם מקבילים ואינם מאונכים:';
const hintFigure = () => `${THREE_CASES}${relationsFigure().svg}`;
const exampleOther = (code) => (code === 'hs'
  ? 'דוגמה בצורה אחרת: במקבילית שתי הצלעות הנגדיות מקבילות, ושתי צלעות סמוכות נפגשות בזווית שאינה ישרה, ולכן הן לא מקבילות ולא מאונכות.'
  : 'דוגמה בצורה אחרת: בבית (מחומש עם גג) שני הקירות מקבילים זה לזה, הרצפה והקיר מאונכים, והגג והקיר לא מקבילים ולא מאונכים.');

// The tag for choosing `chosen` when the truth is `truth`. equal: the two sides have the same length.
function pairTag(truth, chosen, equalLengths) {
  if (truth === 'par' && chosen === 'none' && !equalLengths) return 'pp-same-length';
  if (truth === 'none' && chosen === 'par' && equalLengths) return 'pp-same-length';
  if (truth === 'perp' && chosen === 'none') return 'pp-upright';
  return 'pp-mixup';
}
const sameLength = (pts, i, j) => Math.abs(sideLen(pts, i) - sideLen(pts, j)) < 0.05 * Math.max(sideLen(pts, i), sideLen(pts, j));

// ---------- the red and blue sides: parallel, perpendicular, or neither ----------
function pickPair(rng, pts, wantRel) {
  const pool = pairsOf(pts, wantRel);
  return pick(rng, pool);
}
function pairQuestion(rng, tier) {
  const code = pick(rng, POOL[tier]);
  const pts = makeShape(rng, code);
  const present = ['par', 'perp', 'none'].filter((r) => pairsOf(pts, r).length);
  const rel = pick(rng, present);
  const [i, j] = pickPair(rng, pts, rel);
  const fig = drawPair(rng, pts, i, j);
  const eq = sameLength(pts, i, j);
  const { options, answer } = withOptions(rng, { label: REL_TEXT[rel] }, ['par', 'perp', 'none'].filter((r) => r !== rel).map((r) => ({ label: REL_TEXT[r], tag: pairTag(rel, r, eq) })));
  const why = {
    par: 'אם נמשיך את שתי הצלעות הן לעולם לא ייפגשו, ולכן הן מקבילות.',
    perp: 'שתי הצלעות נפגשות (או ייפגשו אם נאריך אותן) בזווית ישרה של 90°, ולכן הן מאונכות.',
    none: 'שתי הצלעות נפגשות (או ייפגשו אם נאריך אותן), אבל לא בזווית ישרה. לכן הן לא מקבילות ולא מאונכות.',
  }[rel];
  return {
    key: `pp-pair|${code}|${i}${j}`, type: 'choice', options, answer,
    prompt: 'מה נכון לגבי הצלע האדומה והצלע הכחולה?', show: fig.svg,
    data: { code, rel, sides: [i, j], points: fig.points, red: fig.segments[0], blue: fig.segments[1] },
    hints: [DEFS, hintFigure(), exampleOther(code)],
    solution: `<p>${why}</p><p>בציור יש ${RAW[code].name}.</p>`,
  };
}

// ---------- pick the picture ----------
function whichQuestion(rng, tier) {
  const target = pick(rng, ['par', 'perp']);
  const others = ['par', 'perp', 'none'].filter((r) => r !== target);
  const codes = shuffle(rng, POOL[tier]);
  const cards = [];
  const tryCard = (rel) => {
    for (const code of codes) {
      if (cards.some((c) => c.code === code)) continue;
      const pts = makeShape(rng, code);
      const pool = pairsOf(pts, rel);
      if (!pool.length) continue;
      const [i, j] = pick(rng, pool);
      const fig = drawPair(rng, pts, i, j, 150);
      const card = { code, rel, i, j, fig, pts };
      cards.push(card);
      return card;
    }
    throw new Error('no card');
  };
  const right = tryCard(target);
  const wrongs = [others[0], others[1], pick(rng, others)].map((r) => tryCard(r));
  const placed = shuffle(rng, [right, ...wrongs]);
  const names = { par: 'מקבילות', perp: 'מאונכות' };
  return {
    key: `pp-which|${target}|${right.code}${right.i}${right.j}|${wrongs.map((c) => c.code).sort().join(',')}`, type: 'choice',
    options: placed.map((c, idx) => ({ pic: c.fig.svg, label: `ציור ${idx + 1}`, ...(c === right ? {} : { tag: pairTag(target, c.rel, sameLength(c.pts, c.i, c.j)) }) })),
    answer: placed.indexOf(right),
    prompt: `באיזה ציור הצלע האדומה והצלע הכחולה ${names[target]}?`, show: '',
    data: { target, cards: placed.map((c) => ({ code: c.code, rel: c.rel, sides: [c.i, c.j], points: c.fig.points, red: c.fig.segments[0], blue: c.fig.segments[1] })) },
    hints: [DEFS, hintFigure(), 'דוגמה על צורות אחרות: במלבן הצלעות הנגדיות מקבילות ושתי צלעות סמוכות מאונכות. בטרפז רק שתי הצלעות הנקראות בסיסים מקבילות.'],
    solution: `<p>בציור מספר ${placed.indexOf(right) + 1}: הצלעות הצבעוניות ${names[target]}.</p><p>בשאר הציורים היחס בין הצלעות הצבעוניות הוא אחר, גם כשהן נראות באותו אורך או עומדות זקוף.</p>`,
  };
}

// ---------- how many pairs ----------
const COUNT_SHAPES = {
  par: { 1: ['sq', 'rc', 'pg', 'tz'], 2: ['sq', 'rc', 'pg', 'tz', 'rh', 'rt', 'hs', 'gq'], 3: ['tz', 'rt', 'hs', 'gq', 'kt', 'hx', 'p5', 'rh'] }, // no L shape: counting its pairs is ambiguous
  perp: { 1: ['sq', 'rc', 'pg', 'tz'], 2: ['sq', 'rc', 'rt', 'hs', 'pg', 'rh', 'gq'], 3: ['rt', 'hs', 'rc', 'kt', 'hx', 'tz'] },
};
function countQuestion(rng, tier) {
  const kind = pick(rng, ['par', 'perp']);
  const code = pick(rng, COUNT_SHAPES[kind][tier]);
  const pts = makeShape(rng, code);
  const fig = drawPlain(rng, pts);
  const answer = pairsOf(pts, kind).length;
  const sides = pts.length;
  const raw = [];
  if (kind === 'par' && (code === 'tz' || code === 'rt')) raw.push({ value: 2, tag: 'pp-trap-two' });
  if (kind === 'par' && code === 'hs') raw.push({ value: 2, tag: 'pp-mixup' });
  if (answer > 0) raw.push({ value: answer * 2, tag: 'pp-count-sides' });
  const misses = raw.filter((m, i) => m.value !== answer && raw.findIndex((x) => x.value === m.value) === i);
  const word = kind === 'par' ? 'מקבילות' : 'מאונכות';
  const solved = kind === 'par'
    ? { sq: 'הצלעות הנגדיות מקבילות: למעלה ולמטה, וגם ימין ושמאל.', rc: 'הצלעות הנגדיות מקבילות: למעלה ולמטה, וגם ימין ושמאל.', pg: 'בכל זוג של צלעות נגדיות הצלעות מקבילות.', rh: 'בכל זוג של צלעות נגדיות הצלעות מקבילות.', tz: 'רק שני הבסיסים מקבילים. שתי הצלעות האחרות נפגשות כשמאריכים אותן.', rt: 'רק שני הבסיסים מקבילים.', hs: 'רק שני הקירות מקבילים. שתי צלעות הגג אינן מקבילות לאף צלע.', gq: 'אין במרובע הזה צלעות שמקבילות זו לזו.', kt: 'בדלתון אין צלעות מקבילות.', hx: 'במשושה משוכלל כל צלע מקבילה לצלע שממול.', p5: 'במחומש משוכלל אין צלעות מקבילות.', L: 'בכל כיוון (אופקי ואנכי) יש 3 צלעות, וכל שתיים מהן הן זוג מקביל: 3 + 3.' }[code]
    : { sq: 'כל צלע אופקית מאונכת לכל צלע אנכית: 2 × 2.', rc: 'כל צלע אופקית מאונכת לכל צלע אנכית: 2 × 2.', rt: 'הצלע הישרה מאונכת לשני הבסיסים.', hs: 'כל אחד משני הקירות מאונך לרצפה.', pg: 'אין זוג צלעות שנפגשות בזווית ישרה.', rh: 'אין זוג צלעות שנפגשות בזווית ישרה.', gq: 'אין זוג צלעות שנפגשות בזווית ישרה.', kt: 'אין זוג צלעות שנפגשות בזווית ישרה.', hx: 'אין זוג צלעות שנפגשות בזווית ישרה.', tz: 'אין זוג צלעות שנפגשות בזווית ישרה.' }[code];
  return {
    key: `pp-count|${kind}|${code}`, type: 'number', answer, misses,
    prompt: `כמה זוגות של צלעות ${word} יש ${RAW[code].in}? (זוג הוא שתי צלעות)`, show: fig.svg,
    data: { code, kind, points: fig.points, sides },
    hints: [
      kind === 'par' ? 'קודם מצאי צלעות שהולכות באותו כיוון ולא ייפגשו לעולם. אחר כך ספרי כל שתי צלעות כזוג אחד, ולא כל צלע בנפרד.' : 'חפשי פינות שנראות כמו פינה של דף, או צלעות שחותכות זו את זו בזווית ישרה. ספרי זוגות של צלעות, לא פינות בלבד.',
      hintFigure(),
      kind === 'par' ? 'דוגמה בצורה אחרת: במדף עם שלוש קורות אופקיות יש שלוש צלעות באותו כיוון, והן יוצרות 3 זוגות מקבילים.' : 'דוגמה בצורה אחרת: בדף נייר מלבני כל פינה היא זווית ישרה, והצלעות שיוצרות אותה הן זוג מאונך.',
    ],
    solution: `<p>${solved}</p><p>בסך הכול <b>${answer === 1 ? 'זוג אחד' : `${answer} זוגות`}</b>.</p>`,
  };
}

// ---------- true or false ----------
const TF = [
  { id: 'par-meet', text: 'ישרים מקבילים לא נפגשים אף פעם, גם אם ממשיכים אותם.', truth: true, tiers: [1, 2], why: 'זאת ההגדרה של ישרים מקבילים.', ex: 'דוגמה: שני פסי הברזל של מסילת רכבת ישרה לא ייפגשו, גם אם המסילה תימשך מאות קילומטרים.' },
  { id: 'perp-90', text: 'ישרים מאונכים נפגשים בזווית של 90°.', truth: true, tiers: [1, 2], why: 'זאת ההגדרה של ישרים מאונכים.', ex: 'דוגמה: הפינה של דף נייר היא 90°, ולכן שני הקצוות שיוצרים אותה מאונכים.' },
  { id: 'par-equal', text: 'שני קטעים מקבילים הם תמיד באותו אורך.', truth: false, tag: 'pp-same-length', tiers: [1, 2, 3], why: 'קטעים מקבילים יכולים להיות קצרים וארוכים. מקבילות קובעת כיוון, לא אורך.', ex: 'דוגמה: שני פסי הברזל של מסילה אינם חייבים להיות באותו אורך כדי להיות מקבילים. מה שחשוב הוא שהם לא נפגשים.' },
  { id: 'perp-upright', text: 'קטע מאונך לקטע אחר רק אם אחד מהם עומד זקוף והשני שוכב.', truth: false, tag: 'pp-upright', tiers: [1, 2, 3], why: 'אפשר לסובב שני קטעים מאונכים לכל כיוון, והם יישארו מאונכים כל עוד הם נפגשים בזווית ישרה.', ex: 'דוגמה: אם מסובבים דף נייר מלבני על השולחן, הפינות שלו נשארות ישרות.' },
  { id: 'rect-adj-perp', text: 'במלבן כל שתי צלעות סמוכות מאונכות זו לזו.', truth: true, tiers: [1, 2], why: 'כל הזוויות במלבן ישרות, ולכן שתי צלעות שנפגשות בקודקוד מאונכות.', ex: 'דוגמה: בדף נייר מלבני כל פינה היא זווית ישרה.' },
  { id: 'sq-two-par', text: 'בריבוע יש שני זוגות של צלעות מקבילות.', truth: true, tiers: [1, 2], why: 'בריבוע הצלעות העליונה והתחתונה מקבילות, והצלעות הימנית והשמאלית מקבילות.', ex: 'דוגמה: במלבן יש גם שני זוגות מקבילים, ובטרפז רק זוג אחד.' },
  { id: 'rect-one-par', text: 'במלבן יש זוג אחד בלבד של צלעות מקבילות.', truth: false, tiers: [1, 2], why: 'במלבן יש שני זוגות של צלעות מקבילות, כי גם העליונה מקבילה לתחתונה וגם הימנית לשמאלית.', ex: 'דוגמה: בטרפז לעומת זאת יש זוג אחד בלבד.' },
  { id: 'opp-rect', text: 'במלבן כל שתי צלעות נגדיות מקבילות.', truth: true, tiers: [1, 2], why: 'צלעות נגדיות במלבן לעולם לא נפגשות.', ex: 'דוגמה: גם במקבילית צלעות נגדיות מקבילות.' },
  { id: 'acute-perp', text: 'ישרים שנפגשים בזווית חדה הם מאונכים.', truth: false, tiers: [1, 2], why: 'מאונכים נפגשים בזווית ישרה בלבד, של 90°. זווית חדה קטנה מ-90°.', ex: 'דוגמה: מחוגי השעון בשעה אחת נפגשים בזווית של 30°. הם לא מאונכים.' },
  { id: 'trap-one', text: 'בטרפז יש בדיוק זוג אחד של צלעות מקבילות.', truth: true, tiers: [2, 3], why: 'בטרפז שני הבסיסים מקבילים, ושתי הצלעות האחרות נפגשות כשמאריכים אותן.', ex: 'דוגמה: במקבילית לעומת זאת יש שני זוגות.' },
  { id: 'trap-two', text: 'בטרפז יש שני זוגות של צלעות מקבילות.', truth: false, tag: 'pp-trap-two', tiers: [2, 3], why: 'בטרפז יש זוג אחד בלבד של צלעות מקבילות. שני זוגות יש במקבילית, במלבן, במעוין ובריבוע.', ex: 'דוגמה: במקבילית יש שני זוגות, ולכן היא אינה טרפז.' },
  { id: 'pg-no-perp', text: 'במקבילית שאינה מלבן אין אף זוג צלעות מאונכות.', truth: true, tiers: [2, 3], why: 'אם במקבילית אחת הזוויות ישרה, כל הזוויות ישרות והיא מלבן. לכן במקבילית רגילה אין צלעות מאונכות.', ex: 'דוגמה: אם דוחפים מלבן מצד אחד עד שהוא נטוי, מתקבלת מקבילית, והפינות שלה כבר לא ישרות.' },
  { id: 'quad-par', text: 'בכל מרובע יש לפחות זוג אחד של צלעות מקבילות.', truth: false, tiers: [2, 3], why: 'יש מרובעים שאין בהם אף זוג צלעות מקבילות, למשל דלתון.', ex: 'דוגמה: במשולש לעולם אין צלעות מקבילות.' },
  { id: 'rh-two', text: 'במעוין יש שני זוגות של צלעות מקבילות.', truth: true, tiers: [2, 3], why: 'מעוין הוא מקבילית שכל צלעותיה שוות, ולכן צלעותיו הנגדיות מקבילות.', ex: 'דוגמה: ריבוע הוא מעוין מיוחד, וגם בו שני זוגות.' },
  { id: 'tri-par', text: 'במשולש יש תמיד זוג אחד של צלעות מקבילות.', truth: false, tiers: [2, 3], why: 'שתי צלעות של משולש נפגשות בקודקוד, ולכן אף שתי צלעות של משולש אינן מקבילות.', ex: 'דוגמה: שני להבי מספריים נפגשים בציר ולכן לא מקבילים.' },
  { id: 'par-and-perp', text: 'שני קטעים יכולים להיות גם מקבילים וגם מאונכים בו זמנית.', truth: false, tiers: [3], why: 'מקבילים לעולם לא נפגשים, ומאונכים נפגשים בזווית ישרה. אי אפשר שיתקיימו שניהם יחד.', ex: 'דוגמה: מחוגי השעון בשעה 3:00 מאונכים, ולכן הם לא מקבילים.' },
  { id: 'two-perp-par', text: 'אם שני קטעים מאונכים לאותו קטע שלישי, הם מקבילים זה לזה.', truth: true, tiers: [3], why: 'שני הקטעים עומדים באותו כיוון מול הקטע השלישי, ולכן אף פעם לא ייפגשו. כך הצלעות העליונה והתחתונה של מלבן מקבילות: שתיהן מאונכות לצלע הצדדית.', ex: 'דוגמה: שני עמודי תאורה זקופים לאורך אותו כביש ישר מקבילים זה לזה.' },
  { id: 'rt-pairs', text: 'בטרפז ישר-זווית יש זוג אחד של צלעות מקבילות, ושני זוגות של צלעות מאונכות.', truth: true, tiers: [3], why: 'הצלע הישרה מאונכת לשני הבסיסים, וכך נוצרים שני זוגות מאונכים. שני הבסיסים הם הזוג המקביל.', ex: 'דוגמה: בבית עם גג שטוח, הקיר מאונך לרצפה ולתקרה.' },
  { id: 'sq-perp-four', text: 'בריבוע יש 4 זוגות של צלעות מאונכות.', truth: true, tiers: [3], why: 'כל אחת משתי הצלעות האופקיות מאונכת לכל אחת משתי הצלעות האנכיות: 2 × 2 = 4 זוגות.', ex: 'דוגמה: במלבן גם יש 4 זוגות מאונכים.' },
  { id: 'hex-three', text: 'במשושה משוכלל יש 3 זוגות של צלעות מקבילות.', truth: true, tiers: [3], why: 'כל צלע במשושה משוכלל מקבילה לצלע שממול לה, ויש 6 צלעות, כלומר 3 זוגות.', ex: 'דוגמה: בתיבה חסרת מכסה, כל קצה מקביל לקצה שממול לו.' },
  { id: 'pent-none', text: 'במחומש משוכלל אין אף זוג צלעות מקבילות.', truth: true, tiers: [3], why: 'במחומש משוכלל כל שתי צלעות נפגשות כשמאריכים אותן, ולכן אין בו צלעות מקבילות.', ex: 'דוגמה: במשושה משוכלל, לעומת זאת, כל צלע מקבילה לצלע שממול.' },
  { id: 'par-distance', text: 'שני קטעים מקבילים נמצאים באותו מרחק זה מזה לכל אורכם.', truth: true, tiers: [3], why: 'מקבילים לא מתקרבים ולא מתרחקים, ולכן לא ייפגשו לעולם.', ex: 'דוגמה: שורות במחברת באותו מרחק זו מזו, ולכן לא נפגשות.' },
];
function tfQuestion(rng, tier) {
  const s = pick(rng, TF.filter((x) => x.tiers.includes(tier)));
  const options = [{ label: 'נכון', ...(!s.truth ? { tag: s.tag || 'pp-mixup' } : {}) }, { label: 'לא נכון' }];
  return {
    key: `pp-tf|${s.id}`, type: 'choice', options, answer: s.truth ? 0 : 1,
    prompt: 'האם המשפט נכון?', show: `<p class="statement">${s.text}</p>`,
    data: { id: s.id, truth: s.truth },
    hints: [`בדקי את המשפט מול ההגדרות. ${DEFS}`, hintFigure(), s.ex],
    solution: `<p>${s.truth ? 'המשפט נכון.' : 'המשפט לא נכון.'}</p><p>${s.why}</p>`,
  };
}

// ---------- everyday examples ----------
const LIFE = {
  par: ['שני פסי הברזל של מסילת רכבת ישרה', 'שורות הכתיבה במחברת', 'שתי הצלעות הארוכות של סרגל', 'שני קווי הצד הארוכים במגרש כדורגל', 'שני עמודי הברזל הזקופים של שער', 'המדפים בספרייה, אחד מעל השני', 'שתי הקורות הארוכות של סולם', 'שני קצוות של מזרן, זה מול זה'],
  perp: ['פינה של דף נייר מלבני', 'שני רחובות שנפגשים בפינה ישרה', 'מחוגי השעון בשעה 3:00', 'מחוגי השעון בשעה 9:00', 'עמוד דגל זקוף והרצפה שהוא עומד עליה', 'שתי צלעות סמוכות של לוח שחמט', 'הקיר והרצפה בפינת החדר', 'שני קצוות סמוכים של חלון מלבני'],
  none: ['מחוגי השעון בשעה 2:00', 'מחוגי השעון בשעה 4:00', 'מחוגי השעון בשעה 1:00', 'מחוגי השעון בשעה 5:00', 'שני להבי המספריים כשהם פתוחים מעט', 'שתי רגליים של מחוגה פתוחה מעט'],
};
const LIFE_Q = { par: 'איזה מהמצבים מראה קווים מקבילים?', perp: 'איזה מהמצבים מראה קווים מאונכים?', none: 'איזה מהמצבים מראה קווים שאינם מקבילים ואינם מאונכים?' };
const LIFE_EX = { par: 'דוגמה: שני קצוות נגדיים של דלת מלבנית הם מקבילים, כי הם לא ייפגשו אף פעם.', perp: 'דוגמה: פינה של ארון היא פינה ישרה, ולכן שני הקצוות שנפגשים בה מאונכים.', none: 'דוגמה: מחוגי השעון בשעה 10:00 נפגשים בזווית של 60°, זווית שאינה ישרה, והם גם נפגשים, ולכן אינם מקבילים.' };
function lifeQuestion(rng, tier) {
  const kind = tier === 1 ? pick(rng, ['par', 'perp']) : pick(rng, ['par', 'perp', 'none']);
  const idx = ri(rng, 0, LIFE[kind].length - 1);
  const rest = Object.entries(LIFE).filter(([k]) => k !== kind).flatMap(([k, list]) => list.map((text) => ({ text, k })));
  const wrongs = sample(rng, rest, 3).map((w) => ({ label: w.text, tag: kind === 'perp' && w.k === 'none' ? 'pp-upright' : 'pp-mixup' }));
  const { options, answer } = withOptions(rng, { label: LIFE[kind][idx] }, wrongs);
  return {
    key: `pp-life|${kind}|${idx}`, type: 'choice', options, answer,
    prompt: LIFE_Q[kind], show: '',
    data: { kind, idx },
    hints: [DEFS, hintFigure(), LIFE_EX[kind]],
    solution: `<p>${LIFE[kind][idx]}: ${kind === 'par' ? 'הקווים לא נפגשים לעולם, ולכן הם מקבילים.' : kind === 'perp' ? 'הקווים נפגשים בזווית ישרה, ולכן הם מאונכים.' : 'הקווים נפגשים, אבל לא בזווית ישרה, ולכן הם לא מקבילים ולא מאונכים.'}</p>`,
  };
}

// ---------- mark every figure that ... ----------
const MULTI_KINDS = {
  haspar: { prompt: 'בחרי את כל הצורות שיש בהן לפחות זוג אחד של צלעות מקבילות.', has: (pts) => pairsOf(pts, 'par').length > 0 },
  nopar: { prompt: 'בחרי את כל הצורות שאין בהן אף זוג צלעות מקבילות.', has: (pts) => pairsOf(pts, 'par').length === 0 },
  hasperp: { prompt: 'בחרי את כל הצורות שיש בהן לפחות זוג אחד של צלעות מאונכות.', has: (pts) => pairsOf(pts, 'perp').length > 0 },
};
function multiQuestion(rng, tier) {
  const kindName = pick(rng, tier === 2 ? ['hasperp', 'nopar'] : Object.keys(MULTI_KINDS));
  const kind = MULTI_KINDS[kindName];
  for (let attempt = 0; attempt < 200; attempt++) {
    const codes = sample(rng, POOL[tier], 5);
    const shapes = codes.map((code) => ({ code, pts: makeShape(rng, code) }));
    const rights = shapes.filter((s) => kind.has(s.pts));
    if (rights.length < 1 || rights.length > 3) continue;
    const cards = shapes.map((s) => ({ ...s, fig: drawPlain(rng, s.pts, 130), right: kind.has(s.pts) }));
    return {
      key: `pp-multi|${kindName}|${codes.slice().sort().join(',')}`, type: 'multi',
      options: cards.map((c, i) => ({ pic: c.fig.svg, label: `ציור ${i + 1}` })),
      answer: cards.map((c, i) => (c.right ? i : -1)).filter((i) => i >= 0),
      prompt: kind.prompt, show: '',
      data: { kind: kindName, cards: cards.map((c) => ({ code: c.code, points: c.fig.points })) },
      hints: [DEFS, hintFigure(), 'דוגמה על צורות אחרות: במקבילית ובמעוין יש שני זוגות של צלעות מקבילות. במשולש אין אף זוג.'],
      solution: `<p>הציורים המתאימים: ${cards.map((c, i) => (c.right ? i + 1 : null)).filter(Boolean).join(', ')}.</p><p>בכל ציור בודקים את הצלעות: מי הולכת באותו כיוון כמו צלע אחרת, ומי נפגשת עם צלע אחרת בפינה ישרה.</p>`,
    };
  }
  throw new Error('no multi question');
}

// ---------- drawing on a dot grid: a parallel or a perpendicular to the red line ----------
const DG = { cols: 8, rows: 6 };
const inGrid = ([x, y]) => x >= 0 && x <= DG.cols && y >= 0 && y <= DG.rows;
const DRAW_DIRS = { 1: [[1, 0], [0, 1]], 2: [[1, 1], [1, -1]], 3: [[2, 1], [1, 2], [2, -1], [1, -2], [3, 1], [1, 3], [3, -1], [1, -3], [3, 2], [2, 3]] };
const DRAW_LEN = { 1: [2, 5], 2: [2, 3], 3: [1, 2] };
const crossOf = (u, v) => u[0] * v[1] - u[1] * v[0];

// "3 across and 2 down", for a segment read from its left end to its right end.
function stepsText([x1, y1, x2, y2]) {
  const [dx, dy] = x2 > x1 || (x2 === x1 && y2 > y1) ? [x2 - x1, y2 - y1] : [x1 - x2, y1 - y2];
  const cells = (n) => (n === 1 ? 'משבצת אחת' : `${n} משבצות`);
  const across = dx ? `${cells(dx)} ימינה` : '';
  const vertical = dy > 0 ? `${cells(dy)} למטה` : dy < 0 ? `${cells(-dy)} למעלה` : '';
  // "ו" joins straight onto a word and takes a hyphen before a digit
  return across && vertical ? `${across} ${/^\d/.test(vertical) ? 'ו-' : 'ו'}${vertical}` : across || vertical;
}

function redOnGrid(rng, tier) {
  for (;;) {
    const d = pick(rng, DRAW_DIRS[tier]);
    const k = ri(rng, ...DRAW_LEN[tier]);
    const v = [d[0] * k, d[1] * k];
    const A = [ri(rng, 0, DG.cols), ri(rng, 0, DG.rows)];
    const B = [A[0] + v[0], A[1] + v[1]];
    if (inGrid(B)) return { d, k, v, A, B };
  }
}

function drawParallel(rng, tier) {
  for (;;) {
    const { d, v, A, B } = redOnGrid(rng, tier);
    const len = Math.hypot(...v);
    let P = null;
    let example = null;
    if (tier < 3) {
      P = [ri(rng, 0, DG.cols), ri(rng, 0, DG.rows)];
      if (crossOf([P[0] - A[0], P[1] - A[1]], d) === 0) continue;
      const end = [P[0] + v[0], P[1] + v[1]];
      const back = [P[0] - v[0], P[1] - v[1]];
      example = inGrid(end) ? line(...P, ...end) : inGrid(back) ? line(...P, ...back) : null;
    } else {
      for (const s of [1, -1, 2, -2, 3, -3]) {
        const Q = [A[0] - d[1] * s, A[1] + d[0] * s];
        const R = [Q[0] + v[0], Q[1] + v[1]];
        if (inGrid(Q) && inGrid(R)) { example = line(...Q, ...R); break; }
      }
    }
    if (!example) continue;
    const red = line(...A, ...B);
    return drawQuestion({
      key: `pp-dr-par|${A.join(',')},${B.join(',')}|${P ? P.join(',') : '-'}`, cols: DG.cols, rows: DG.rows, fixed: [red], marks: P ? [{ at: P, color: FIG_COLORS.blue }] : [],
      prompt: P ? 'סרטטי קו אחד מקביל לקטע האדום, שעובר דרך הנקודה הכחולה. אורכו לפחות כאורך הקטע האדום.' : 'סרטטי קו אחד מקביל לקטע האדום. הוא צריך להיות במקום אחר, לא על אותו קו, ואורכו לפחות כאורך הקטע האדום.',
      goal: { kind: 'line', rel: 'par', dir: d, through: P, given: red, minLen: len }, example: [example],
      hints: (pic) => [
        'קווים מקבילים הולכים באותו כיוון ולא נפגשים לעולם. על הרשת מסרטטים מקביל כשמתקדמים באותם צעדים בדיוק.',
        `הקטע האדום מתקדם ${stepsText(red)}. הנה המדרגות שלו:${pic(staircase(red))}`,
        P ? `מהנקודה הכחולה מתקדמים באותם צעדים: ${stepsText(red)}, ומחברים.` : `בוחרים נקודת התחלה כלשהי שאינה על הקו האדום, ומתקדמים משם באותם צעדים: ${stepsText(red)}.`,
      ],
      solution: (pic) => `<p>הקו המקביל מתקדם באותם צעדים כמו הקטע האדום: ${stepsText(red)}.</p>${pic(solved([example]))}`,
    });
  }
}

function drawPerpendicular(rng, tier) {
  for (;;) {
    const { d, k, A, B } = redOnGrid(rng, tier);
    const t = ri(rng, 0, k);
    const P = [A[0] + d[0] * t, A[1] + d[1] * t];
    const w = [-d[1], d[0]];
    const s = Math.ceil(2 / Math.hypot(...w) - 1e-9);
    const up = [P[0] + w[0] * s, P[1] + w[1] * s];
    const down = [P[0] - w[0] * s, P[1] - w[1] * s];
    const example = inGrid(up) ? line(...P, ...up) : inGrid(down) ? line(...P, ...down) : null;
    if (!example) continue;
    const red = line(...A, ...B);
    return drawQuestion({
      key: `pp-dr-perp|${A.join(',')},${B.join(',')}|${P.join(',')}`, cols: DG.cols, rows: DG.rows, fixed: [red], marks: [{ at: P, color: FIG_COLORS.blue }],
      prompt: 'הנקודה הכחולה נמצאת על הקטע האדום. סרטטי קו אחד מאונך לקטע האדום, שעובר דרך הנקודה הכחולה. אורכו לפחות כאורך שתי משבצות.',
      goal: { kind: 'line', rel: 'perp', dir: d, through: P, minLen: 2 }, example: [example],
      hints: (pic) => [
        'קווים מאונכים נפגשים בזווית ישרה של 90°, כמו הפינה של דף.',
        `הקטע האדום מתקדם ${stepsText(red)}. הנה המדרגות שלו. כדי לקבל מאונך מחליפים בין מספר הצעדים לרוחב לבין מספר הצעדים לגובה, ואחד מהם הופך כיוון:${pic(staircase(red))}`,
        'דוגמה: אם קטע מתקדם 2 משבצות ימינה ו-1 למטה, קו מאונך אליו מתקדם 1 משבצת ימינה ו-2 משבצות למעלה (או 1 שמאלה ו-2 למטה).',
      ],
      solution: (pic) => `<p>הקו המאונך מתקדם ${stepsText(example)}, והוא נפגש עם הקטע האדום בזווית ישרה בנקודה הכחולה:</p>${pic(solved([example]))}`,
    });
  }
}

export const generators = [
  { skill: 'pp-pair', name: 'מקבילות או מאונכות בציור', tiers: [1, 2, 3], make: pairQuestion },
  { skill: 'pp-which', name: 'באיזה ציור הצלעות מקבילות או מאונכות', tiers: [2, 3], make: whichQuestion },
  { skill: 'pp-count', name: 'ספירת זוגות מקבילות ומאונכות', tiers: [1, 2, 3], make: countQuestion },
  { skill: 'pp-tf', name: 'נכון או לא נכון על מקבילות ומאונכות', tiers: [1, 2, 3], make: tfQuestion },
  { skill: 'pp-life', name: 'מקבילות ומאונכות בחיים', tiers: [1, 2, 3], make: lifeQuestion },
  { skill: 'pp-multi', name: 'סימון צורות לפי צלעות מקבילות ומאונכות', tiers: [2, 3], make: multiQuestion },
  { skill: 'pp-dr-par', name: 'סרטוט קו מקביל', tiers: [1, 2, 3], draw: true, make: drawParallel },
  { skill: 'pp-dr-perp', name: 'סרטוט קו מאונך', tiers: [1, 2, 3], draw: true, make: drawPerpendicular },
];
