// Exam station 110, מגרש הדגלים: diagonals of polygons.
// A diagonal joins two corners that are not on the same side. Every picture is drawn from coordinates
// (figures.js), turned to a slanted angle, and the coordinates stay in `data` so tests can check them.
import { polygonFigure, regularPolygon, pointInPolygon, FIG_COLORS } from '../figures.js';
import { ri, pick, sample, shuffle, ltr, withOptions } from './kit.js';
import { drawQuestion, line, solved, guide, SYMMETRIES } from './draw.js';

// ---------- facts about diagonals of quadrilaterals (from the textbook) ----------
export const QUAD_NAMES = { parallelogram: 'מקבילית', rectangle: 'מלבן', rhombus: 'מעוין', square: 'ריבוע', kite: 'דלתון' };
// bisect: the diagonals cut each other in half. equal: the diagonals have the same length. perp: they cross at a right angle.
// one: one diagonal cuts the other in half (the kite). A property missing from a row is not asked about.
export const QUAD_FACTS = {
  parallelogram: { bisect: true, equal: false, perp: false },
  rectangle: { bisect: true, equal: true, perp: false },
  rhombus: { bisect: true, equal: false, perp: true },
  square: { bisect: true, equal: true, perp: true },
  kite: { bisect: false, equal: false, one: true },
};
const PROP_TEXT = { bisect: 'חוצים זה את זה', equal: 'שווים באורכם', perp: 'מאונכים זה לזה' };
// "האלכסונים חוצים זה את זה וגם מאונכים זה לזה" for the properties a shape always has
const alwaysOf = (shape) => 'האלכסונים ' + ['bisect', 'equal', 'perp'].filter((p) => QUAD_FACTS[shape][p]).map((p) => PROP_TEXT[p]).join(' וגם ');
const ARTICLE = { parallelogram: 'במקבילית', rectangle: 'במלבן', rhombus: 'במעוין', square: 'בריבוע', kite: 'בדלתון' };

export const learn = {
  text: `<p><b>אלכסון</b> במצולע הוא קטע שמחבר שני קודקודים שאינם על אותה צלע.</p>
    <p>קטע שמחבר שני קודקודים שכנים הוא צלע, לא אלכסון. וקטע שאחד מקצותיו באמצע צלע גם הוא אינו אלכסון.</p>
    <p>בכל מרובע יש 2 אלכסונים. במקבילית האלכסונים חוצים זה את זה (כל אחד עובר דרך האמצע של השני), במלבן הם גם שווים, במעוין הם גם מאונכים, ובריבוע כל אלה יחד. בדלתון אחד האלכסונים חוצה את השני.</p>`,
  figure: () => exampleFigure(false),
};

// ---------- shapes ----------
// Each shape is a list of corners [x, y] in order around the shape.
const NAMED = {
  rectangle: (rng) => { const w = ri(rng, 4, 7); const h = ri(rng, 2, w - 1); return [[0, 0], [w, 0], [w, h], [0, h]]; },
  parallelogram: (rng) => {
    for (;;) {
      const w = ri(rng, 4, 7); const h = ri(rng, 2, 4); const k = ri(rng, 1, 3);
      if (w * w !== k * k + h * h) return [[0, 0], [w, 0], [w + k, h], [k, h]]; // not a rhombus
    }
  },
  rhombus: (rng) => { const a = ri(rng, 3, 6); const b = ri(rng, 2, a - 1); return [[-a, 0], [0, -b], [a, 0], [0, b]]; },
  square: (rng) => { const s = ri(rng, 3, 6); return [[0, 0], [s, 0], [s, s], [0, s]]; },
  kite: (rng) => {
    for (;;) {
      const w = ri(rng, 2, 4); const t = ri(rng, 3, 5); const b = ri(rng, 1, 2);
      if (t + b !== 2 * w) return [[0, t], [w, 0], [0, -b], [-w, 0]]; // diagonals of different lengths
    }
  },
};
// Two concave shapes: a dart (4 corners) and a block arrow (7 corners).
const DART = [[0, 0], [4, -3], [2, 0], [4, 3]];
const ARROW = [[0, 0.8], [3, 0.8], [3, 0], [5.5, 1.5], [3, 3], [3, 2.2], [0, 2.2]];

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function convexPolygon(rng, n) {
  for (;;) {
    const pts = Array.from({ length: n }, (_, i) => {
      const a = ((i + (rng() - 0.5) * 0.5) * 2 * Math.PI) / n;
      const r = 0.7 + 0.4 * rng();
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    const signs = pts.map((p, i) => cross(p, pts[(i + 1) % n], pts[(i + 2) % n]));
    const longEnough = pts.every((p, i) => Math.hypot(p[0] - pts[(i + 1) % n][0], p[1] - pts[(i + 1) % n][1]) > 0.35);
    if (signs.every((s) => s > 0.05) && longEnough) return pts;
  }
}
const CODES = { 4: 'q4', 5: 'p5', 6: 'h6', 7: 'g7', 8: 'o8', 9: 'e9', 10: 'd10' };
function randomShape(rng, n) { return { code: CODES[n], points: convexPolygon(rng, n), concave: false }; }

// A slanted angle: never close to a multiple of 90 degrees, so no shape stands "straight".
// For a shape: a turn after which none of its sides is within 12 degrees of flat or upright.
function slant(rng, points) {
  for (let tries = 0; tries < 200; tries++) {
    const turn = ri(rng, 12, 78) + 90 * ri(rng, 0, 3);
    if (!points) return turn;
    const ok = points.every((p, i) => {
      const q = points[(i + 1) % points.length];
      const off = (((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI + turn) % 90 + 90) % 90;
      return off > 12 && off < 78;
    });
    if (ok) return turn;
  }
  return ri(rng, 12, 78);
}

const adjacent = (n, i, j) => (j - i + n) % n === 1 || (i - j + n) % n === 1;
const diagonalPairs = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!adjacent(n, i, j)) out.push([i, j]); return out; };
// For a concave shape only the diagonals that run inside it are used in pictures. A segment that runs
// along a side of the shape (through two collinear corners) does not count as inside.
const distToSide = ([x, y], [a, b]) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
};
function runsInside(points, i, j) {
  for (let t = 1; t <= 9; t++) {
    const f = t / 10;
    const p = [points[i][0] + (points[j][0] - points[i][0]) * f, points[i][1] + (points[j][1] - points[i][1]) * f];
    if (!pointInPolygon(p, points)) return false;
    if (points.some((q, k) => distToSide(p, [q, points[(k + 1) % points.length]]) < 0.05)) return false;
  }
  return true;
}

// A red segment of the given kind on a shape, drawn as a picture card.
// kind: diagonal | side | midline (between the middles of two sides) | vmid (corner to the middle of a side)
function segmentOf(rng, shape, kind) {
  const n = shape.points.length;
  if (kind === 'diagonal') {
    const pairs = diagonalPairs(n).filter(([i, j]) => !shape.concave || runsInside(shape.points, i, j));
    const [i, j] = pick(rng, pairs);
    return { from: i, to: j };
  }
  if (kind === 'side') { const i = ri(rng, 0, n - 1); return { from: i, to: (i + 1) % n }; }
  if (kind === 'midline') {
    const i = ri(rng, 0, n - 1);
    const j = (i + ri(rng, 2, n - 2)) % n;
    return { from: { mid: [i, (i + 1) % n] }, to: { mid: [j, (j + 1) % n] } };
  }
  const i = ri(rng, 0, n - 1);
  const j = (i + ri(rng, 1, n - 2)) % n;
  return { from: i, to: { mid: [j, (j + 1) % n] } };
}

function drawn(rng, shape, kind, { size = 150 } = {}) {
  const s = segmentOf(rng, shape, kind);
  const fig = polygonFigure({ points: shape.points, rotate: slant(rng, shape.points), size, segments: [{ from: s.from, to: s.to, color: FIG_COLORS.red }] });
  return { fig, kind, code: shape.code, seg: s, data: { kind, code: shape.code, points: fig.points, segment: fig.segments[0] } };
}

// Which shapes appear on picture cards: more kinds of shapes in the harder tiers.
const cardShape = (rng, tier) => randomShape(rng, pick(rng, tier === 1 ? [4, 5] : [4, 5, 6, 7]));
const arrowShape = () => ({ code: 'arrow', points: ARROW, concave: true });
const dartShape = () => ({ code: 'dart', points: DART, concave: true });

const WHICH_HINTS = [
  'אלכסון מחבר שני קודקודים שאינם שכנים. כלומר שני הקצוות של הקטע חייבים להיות קודקודים, ושני הקודקודים לא יושבים על אותה צלע.',
  null,
  'קטע בין שני קודקודים שכנים הוא צלע. קטע שאחד הקצוות שלו באמצע צלע אינו אלכסון, גם אם הוא עובר בתוך הצורה.',
];

function exampleFigure(withNames) {
  const hex = polygonFigure({ points: regularPolygon(6).map(([x, y]) => [x * 1.1, y * 0.85]), rotate: 24, size: 180, segments: [{ from: 0, to: 3, color: FIG_COLORS.red }, { from: 0, to: 1, color: FIG_COLORS.blue }] });
  return hex.svg + (withNames ? '<p>האדום מחבר שני קודקודים שאינם שכנים: אלכסון. הכחול מחבר שני קודקודים שכנים: צלע.</p>' : '');
}

// ---------- which picture has a diagonal as its red segment ----------
const tagOfCard = (c) => (c.kind === 'side' ? 'side-as-diagonal' : 'midline-as-diagonal');
// Picture cards as choice options. The cards' coordinates go to `data`, the options keep only the picture.
const cardOption = (c, i, tag) => ({ pic: c.fig.svg, label: `ציור ${i + 1}`, ...(tag ? { tag } : {}) });

function which(rng, tier) {
  const wrongKinds = tier === 1 ? ['side', 'midline', 'side'] : ['side', 'midline', 'vmid'];
  const arrowIsRight = tier === 3 && rng() < 0.5;
  const right = drawn(rng, arrowIsRight ? arrowShape() : cardShape(rng, tier), 'diagonal');
  const wrongs = wrongKinds.map((kind) => drawn(rng, cardShape(rng, tier), kind));
  if (tier === 3 && !arrowIsRight) wrongs[0] = drawn(rng, arrowShape(), 'side');
  const placed = shuffle(rng, [right, ...wrongs]);
  return {
    key: `dg-which|${right.code}:${right.seg.from}-${right.seg.to}|${wrongKinds.slice().sort().join(',')}${tier === 3 ? ',arrow' : ''}`, type: 'choice',
    options: placed.map((c, i) => cardOption(c, i, c === right ? null : tagOfCard(c))), answer: placed.indexOf(right),
    prompt: 'באיזה ציור הקטע האדום הוא אלכסון?', show: '',
    data: { cards: placed.map((c) => c.data) },
    hints: [WHICH_HINTS[0], exampleFigure(true), WHICH_HINTS[2]],
    solution: `<p>בציור ${placed.indexOf(right) + 1} הקטע האדום מחבר שני קודקודים שאינם שכנים, ולכן הוא אלכסון.</p><p>בשאר הציורים הקטע האדום הוא צלע, או שהוא מגיע לאמצע של צלע, ולכן אינו אלכסון.</p>`,
  };
}

// ---------- pick every picture whose red segment is a diagonal ----------
function whichMany(rng, tier) {
  const rights = ri(rng, 2, 3);
  const kinds = shuffle(rng, [...Array(rights).fill('diagonal'), ...sample(rng, ['side', 'midline', 'vmid', 'side', 'midline'], 5 - rights)]);
  const cards = kinds.map((kind, idx) => {
    const concave = tier === 3 && idx === 0 && rng() < 0.6;
    if (!concave) return drawn(rng, cardShape(rng, tier), kind, { size: 130 });
    return kind === 'diagonal' ? drawn(rng, arrowShape(), 'diagonal', { size: 130 }) : drawn(rng, dartShape(), 'side', { size: 130 });
  });
  return {
    key: `dg-multi|${cards.map((c) => `${c.code}:${c.kind[0]}`).join(',')}`, type: 'multi',
    options: cards.map((c, i) => cardOption(c, i, c.kind === 'diagonal' ? null : tagOfCard(c))),
    answer: cards.map((c, i) => (c.kind === 'diagonal' ? i : -1)).filter((i) => i >= 0),
    prompt: 'בחרי את כל הציורים שבהם הקטע האדום הוא אלכסון.', show: '',
    data: { cards: cards.map((c) => c.data) },
    hints: [WHICH_HINTS[0], exampleFigure(true), WHICH_HINTS[2]],
    solution: `<p>הציורים שבהם הקטע האדום מחבר שני קודקודים שאינם שכנים: ${cards.map((c, i) => (c.kind === 'diagonal' ? i + 1 : null)).filter(Boolean).join(', ')}.</p><p>בשאר הציורים הקטע האדום הוא צלע או שהוא מגיע לאמצע של צלע.</p>`,
  };
}

// ---------- what is the red segment: a diagonal, a side, or neither? ----------
function kindOf(rng, tier) {
  const kinds = tier === 1 ? ['diagonal', 'side'] : ['diagonal', 'side', 'midline', 'vmid'];
  const kind = pick(rng, kinds);
  const shape = tier === 3 ? (rng() < 0.5 ? arrowShape() : dartShape()) : tier === 2 ? randomShape(rng, pick(rng, [5, 6])) : randomShape(rng, pick(rng, [4, 5]));
  const useKind = shape.concave && (kind === 'midline' || kind === 'vmid') ? 'side' : kind;
  const d = drawn(rng, shape, useKind, { size: 190 });
  const truth = useKind === 'diagonal' ? 0 : useKind === 'side' ? 1 : 2;
  const names = ['אלכסון', 'צלע של המצולע', 'לא אלכסון ולא צלע'];
  const wrongTag = (idx) => (idx === 0 ? (useKind === 'side' ? 'side-as-diagonal' : 'midline-as-diagonal') : 'kind-mixup');
  const { options, answer } = withOptions(rng, { label: names[truth] }, [0, 1, 2].filter((x) => x !== truth).map((x) => ({ label: names[x], tag: wrongTag(x) })));
  return {
    key: `dg-kind|${d.code}|${useKind[0]}|${d.seg.from?.mid ? 'm' : d.seg.from}-${d.seg.to?.mid ? 'm' : d.seg.to}`, type: 'choice', options, answer,
    prompt: 'מה הקטע האדום בציור?', show: d.fig.svg,
    data: { cards: [d.data] },
    hints: [WHICH_HINTS[0], exampleFigure(true), WHICH_HINTS[2]],
    solution: useKind === 'diagonal' ? '<p>הקטע האדום מחבר שני קודקודים שאינם שכנים, ולכן הוא אלכסון.</p>'
      : useKind === 'side' ? '<p>הקטע האדום מחבר שני קודקודים שכנים, ולכן הוא צלע ולא אלכסון.</p>'
        : '<p>לפחות אחד הקצוות של הקטע האדום הוא באמצע צלע ולא בקודקוד, ולכן הוא אינו אלכסון.</p>',
  };
}

// ---------- how many diagonals does the polygon have? ----------
const diagonalSegs = (n, only) => diagonalPairs(n).filter(([i, j]) => only === undefined || i === only || j === only).map(([i, j]) => ({ from: i, to: j }));
// The corner whose diagonals are drawn is marked with a blue dot, so the text can say "the blue corner".
const blueCorner = { at: 0, color: FIG_COLORS.blue, r: 7 };
function count(rng, tier) {
  // convex shapes only: in a concave one a diagonal can lie outside the shape, and whether it counts is not what this question asks
  const n = pick(rng, tier === 1 ? [4, 5] : tier === 2 ? [5, 6] : [6, 7, 8]);
  const shape = randomShape(rng, n);
  const rot = slant(rng, shape.points);
  const fig = polygonFigure({ points: shape.points, rotate: rot, size: 190 });
  const answer = (n * (n - 3)) / 2;
  const misses = [{ value: n, tag: 'count-sides' }, { value: n - 3, tag: 'one-vertex' }];
  const named = misses.filter((m, i) => m.value !== (n * (n - 3)) / 2 && misses.findIndex((x) => x.value === m.value) === i);
  const first = polygonFigure({ points: shape.points, rotate: rot, size: 190, segments: diagonalSegs(n, 0), dots: [blueCorner] });
  const all = polygonFigure({ points: shape.points, rotate: rot, size: 190, segments: diagonalSegs(n).map((sg) => ({ ...sg, width: 2.5 })) });
  return {
    key: `dg-count|${n}`, type: 'number', answer, misses: named,
    prompt: 'כמה אלכסונים יש במצולע?', show: fig.svg,
    data: { n, points: fig.points, concave: false },
    hints: [
      'אלכסון מחבר שני קודקודים שאינם שכנים. אפשר לספור אותם קודקוד אחר קודקוד, ולא לספור אותו אלכסון פעמיים.',
      `הנה האלכסונים שיוצאים מהקודקוד הכחול בלבד. אחר כך עוברים לקודקוד הבא, וכך הלאה, בלי לחזור על אלכסון שכבר נספר.${first.svg}`,
      `${n === 5 ? 'דוגמה על צורה אחרת: במשושה יוצאים 3 אלכסונים מכל קודקוד. ' + ltr('6 × 3 = 18') + ', אבל כל אלכסון נספר פעמיים, פעם מכל קצה שלו, ולכן ' + ltr('18 : 2 = 9') + ' אלכסונים. ' : 'דוגמה: במחומש יוצאים 2 אלכסונים מכל קודקוד. ' + ltr('5 × 2 = 10') + ', אבל כל אלכסון נספר פעמיים, פעם מכל קצה שלו, ולכן ' + ltr('10 : 2 = 5') + ' אלכסונים. '}`,
    ],
    solution: `<p>מכל קודקוד ${n - 3 === 1 ? 'יוצא אלכסון אחד' : `יוצאים ${n - 3} אלכסונים`}, ויש ${n} קודקודים: ${ltr(`${n} × ${n - 3} = ${n * (n - 3)}`)}. כל אלכסון נספר פעמיים, פעם מכל קצה שלו, ולכן ${ltr(`${n * (n - 3)} : 2 = ${answer}`)}.</p><p>ביחד <b>${answer}</b> אלכסונים.</p>${all.svg}`,
  };
}

// ---------- diagonals from one corner: n - 3 ----------
function fromVertex(rng, tier) {
  const n = pick(rng, tier === 1 ? [4, 5, 6] : tier === 2 ? [6, 7, 8] : [8, 9, 10]);
  const withFigure = n <= 10;
  const shape = withFigure ? randomShape(rng, n) : null;
  const answer = n - 3;
  const demo = n === 7 ? 11 : 7;
  const rot = withFigure ? slant(rng, shape.points) : 0;
  const fig = withFigure ? polygonFigure({ points: shape.points, rotate: rot, size: 180 }) : null;
  const solved = withFigure ? polygonFigure({ points: shape.points, rotate: rot, size: 180, segments: diagonalSegs(n, 0), dots: [blueCorner] }) : null;
  return {
    key: `dg-vertex|${n}`, type: 'number', answer,
    misses: [{ value: n - 1, tag: 'vertex-all' }, { value: n - 2, tag: 'vertex-all' }, { value: n, tag: 'count-sides' }].filter((m) => m.value !== answer),
    prompt: `במצולע יש ${n} צלעות. כמה אלכסונים יוצאים מקודקוד אחד שלו?`, show: fig ? fig.svg : '',
    data: { n },
    hints: [
      'מקודקוד אחד אפשר לחבר לכל קודקוד אחר, חוץ מעצמו וחוץ משני השכנים שלו, כי אליהם מגיעות צלעות.',
      `מספר הקודקודים שווה למספר הצלעות. מתוכם מורידים 3: הקודקוד עצמו ועוד שני שכניו. מה שנשאר הוא מספר האלכסונים. למשל במצולע עם ${demo} קודקודים נשארים ${ltr(`${demo} − 3 = ${demo - 3}`)}.`,
      n === 5 ? 'דוגמה על צורה אחרת: במשושה יש 6 קודקודים. מקודקוד אחד לא מחברים אותו לעצמו ולא לשני השכנים שלו, ולכן נשארים 3 קודקודים שאליהם יוצאים אלכסונים: 3 אלכסונים.' : 'דוגמה: במחומש יש 5 קודקודים. מקודקוד אחד לא מחברים אותו לעצמו ולא לשני השכנים שלו, ולכן נשארים 2 קודקודים שאליהם יוצאים אלכסונים: 2 אלכסונים.',
    ],
    solution: `${solved ? `${solved.svg}<p>האלכסונים שיוצאים מהקודקוד הכחול מסומנים באדום.</p>` : ''}<p>${ltr(`${n} − 3 = ${answer}`)}</p>`,
  };
}

// ---------- the other way round: from one corner k diagonals leave; how many sides? ----------
function sidesFromDiagonals(rng) {
  const k = ri(rng, 3, 7);
  const n = k + 3;
  return {
    key: `dg-sides|${k}`, type: 'number', answer: n,
    misses: [{ value: k, tag: 'vertex-all' }, { value: k + 1, tag: 'vertex-all' }, { value: k + 2, tag: 'vertex-all' }],
    prompt: `במצולע מסוים יוצאים מקודקוד אחד ${k} אלכסונים. כמה צלעות יש לו?`, show: '',
    hints: [
      'מקודקוד אחד אלכסונים יוצאים לכל הקודקודים חוץ מהקודקוד עצמו ושני השכנים שלו.',
      `לכן מספר הקודקודים גדול ב-3 ממספר האלכסונים שיוצאים מקודקוד אחד: ${k} אלכסונים וגם 3 קודקודים שלא מחברים אליהם.`,
      'דוגמה: אם יוצאים 2 אלכסונים, יש 2 + 3 = 5 קודקודים, כלומר מחומש.',
    ],
    solution: `<p>${ltr(`${k} + 3 = ${n}`)}</p><p>למצולע יש ${n} צלעות, וכמובן גם ${n} קודקודים.</p>`,
  };
}

// ---------- properties of the diagonals of quadrilaterals ----------
const NAME_ORDER = ['parallelogram', 'rectangle', 'rhombus', 'square', 'kite'];
const propSentence = (shape, prop) => (prop === 'one' ? `${ARTICLE[shape]} תמיד אחד האלכסונים חוצה את השני.` : `${ARTICLE[shape]} האלכסונים תמיד ${PROP_TEXT[prop]}.`);
// How to check a property on a drawing, without saying whether the shape has it.
const CHECK_TEXT = {
  bisect: 'איך בודקים: מחפשים את הנקודה שבה האלכסונים נפגשים. אם היא באמצע של כל אחד משניהם, הם חוצים זה את זה. אם היא באמצע של אחד בלבד, לא.',
  equal: 'איך בודקים: משווים את האורך של שני האלכסונים, בסרגל או לפי הסימונים שבציור שברמז הקודם.',
  perp: 'איך בודקים: מצמידים פינה של דף לנקודה שבה האלכסונים נפגשים. אם שני האלכסונים נצמדים לשתי צלעות הפינה, הם מאונכים.',
  one: 'איך בודקים: בנקודה שבה האלכסונים נפגשים בודקים כל אלכסון בנפרד, ושואלים אם היא באמצע שלו.',
};
const TRUE_FALSE_TAG = { equal: 'equal-always', perp: 'perp-always', bisect: 'bisect-always' };

// A quadrilateral with both diagonals (the red one and the blue one) and a dot where they meet. Ticks show equal halves.
const quadShape = (rng, name) => { const pts = NAMED[name](rng); return { pts, rot: slant(rng, pts) }; };
function quadFigure({ pts, rot }, name, ticks) {
  const m = { cross: [0, 2, 1, 3] };
  const seg = (from, to, color, tick = 0) => ({ from, to, color, tick });
  // Ticks mark the equal halves: the two halves of the red diagonal (corners 0 and 2), and of the blue one (corners 1 and 3).
  const t = { parallelogram: [1, 2], rhombus: [1, 2], rectangle: [1, 1], square: [1, 1], kite: [0, 1] }[name];
  const R = FIG_COLORS.red;
  const B = FIG_COLORS.blue;
  const segs = ticks ? [seg(0, m, R, t[0]), seg(m, 2, R, t[0]), seg(1, m, B, t[1]), seg(m, 3, B, t[1])] : [seg(0, 2, R), seg(1, 3, B)];
  return polygonFigure({ points: pts, rotate: rot, size: 190, segments: segs, dots: [{ at: m, color: FIG_COLORS.line, r: 5.5 }] });
}

function property(rng, tier) {
  const shapes = tier === 1 ? ['rectangle', 'square'] : tier === 2 ? ['parallelogram', 'rhombus', 'rectangle'] : ['kite', 'rhombus', 'parallelogram'];
  const shape = pick(rng, shapes);
  const props = shape === 'kite' ? ['bisect', 'one', 'equal'] : tier === 1 ? ['bisect', 'equal'] : ['bisect', 'equal', 'perp'];
  const prop = pick(rng, props);
  const truth = QUAD_FACTS[shape][prop];
  const fig = quadFigure(quadShape(rng, shape), shape, true);
  const options = [{ label: 'נכון' }, { label: 'לא נכון' }];
  if (!truth) options[0].tag = TRUE_FALSE_TAG[prop] || 'other';
  return {
    key: `dg-prop|${shape}|${prop}`, type: 'choice', options, answer: truth ? 0 : 1,
    prompt: 'האם המשפט נכון?', show: `<p class="statement">${propSentence(shape, prop)}</p>`,
    data: { shape, prop, truth },
    hints: [
      'חשבי על הציור של הצורה עם שני האלכסונים. מה קורה בנקודה שבה הם נפגשים, ומה אורכם?',
      `הנה ${QUAD_NAMES[shape]} עם האלכסונים שלו, האדום והכחול. הסימונים הקצרים מראים קטעים שווים:${fig.svg}`,
      CHECK_TEXT[prop],
    ],
    solution: `<p>${truth ? 'המשפט נכון.' : 'המשפט אינו נכון.'}</p><p>ב${QUAD_NAMES[shape]}: ` + (shape === 'kite' ? 'אחד האלכסונים חוצה את השני, אבל הם לא חוצים זה את זה, ולא תמיד שווים.' : alwaysOf(shape) + '.') + `</p>${fig.svg}`,
  };
}

// ---------- which quadrilateral has these properties? ----------
const SHAPE_SETS = [['bisect', 'perp'], ['bisect', 'equal'], ['equal', 'perp'], ['bisect', 'equal', 'perp']];
function whichShape(rng) {
  const props = pick(rng, SHAPE_SETS);
  const fits = (s) => props.every((p) => QUAD_FACTS[s][p]);
  const candidates = NAME_ORDER.filter((s) => fits(s));
  const right = candidates[0];
  const pool = NAME_ORDER.filter((s) => !fits(s));
  const wrongs = sample(rng, pool, 3);
  const { options, answer } = withOptions(rng, { label: QUAD_NAMES[right] }, wrongs.map((s) => ({ label: QUAD_NAMES[s], tag: 'shape-mixup' })));
  return {
    key: `dg-shape|${props.join('+')}|${right}`, type: 'choice', options, answer,
    prompt: `באיזה מרובע האלכסונים ${props.map((p) => PROP_TEXT[p]).join(' וגם ')}?`, show: '',
    data: { props, right, offered: options.map((o) => o.label) },
    hints: [
      'עברי על המרובעים: מקבילית, מלבן, מעוין, ריבוע ודלתון. לכל אחד יש תכונות משלו לאלכסונים.',
      'מקבילית: חוצים זה את זה. מלבן: חוצים זה את זה ושווים. מעוין: חוצים זה את זה ומאונכים. ריבוע: כל התכונות יחד. דלתון: אחד חוצה את השני.',
      'בדקי כל אפשרות מול כל התכונות שבשאלה. צריך שכולן יתקיימו.',
    ],
    solution: `<p>${QUAD_NAMES[right]}: ${alwaysOf(right)}.</p>`,
  };
}

// ---------- half a diagonal ----------
// The red diagonal joins corners 0 and 2, the blue one corners 1 and 3. ask: AM, CM (from the meeting point to an end of the red
// diagonal), BM, DM (to an end of the blue one), BD (the whole blue diagonal). The child sees no letters; the names stay in data.
const WHERE = 'מה האורך מנקודת המפגש של האלכסונים עד קצה האלכסון';
function half(rng, tier) {
  const name = pick(rng, tier === 1 ? ['parallelogram', 'rectangle', 'rhombus', 'square'] : ['rectangle', 'square']);
  const len = 2 * ri(rng, tier === 1 ? 3 : 5, tier === 1 ? 10 : 30);
  const ask = tier === 1 ? pick(rng, ['AM', 'CM']) : pick(rng, ['BM', 'DM', 'BD', 'CM']);
  const answer = ask === 'BD' ? len : len / 2;
  const shape = quadShape(rng, name);
  const fig = quadFigure(shape, name, false);
  const solved = quadFigure(shape, name, true);
  const redHalf = ask === 'AM' || ask === 'CM';
  const question = ask === 'BD' ? 'מה האורך של האלכסון הכחול?' : `${WHERE} ${redHalf ? 'האדום' : 'הכחול'}?`;
  const third = ask === 'BD' ? `ב${QUAD_NAMES[name]} שני האלכסונים שווים באורכם, ולכן האלכסון הכחול שווה לאדום.`
    : redHalf ? 'הקטע מנקודת המפגש עד קצה האלכסון האדום הוא חצי מהאלכסון האדום: מחלקים ב-2.'
      : `ב${QUAD_NAMES[name]} האלכסונים שווים, ולכן האלכסון הכחול שווה לאדום. והקטע עד קצה הכחול הוא חצי ממנו.`;
  return {
    key: `dg-half|${name}|${ask}|${len}`, type: 'number', answer,
    misses: ask === 'BD' ? [{ value: len / 2, tag: 'half-wrong' }] : [{ value: len, tag: 'half-forgot' }, { value: len * 2, tag: 'half-forgot' }],
    prompt: `${ARTICLE[name]} האלכסונים נפגשים בנקודה שבציור. האלכסון האדום אורכו ${len} ס"מ. ${question}`, show: fig.svg,
    data: { shape: name, ask, len, points: fig.points },
    hints: [
      `ב${QUAD_NAMES[name]} האלכסונים חוצים זה את זה, ולכן נקודת המפגש היא האמצע של כל אלכסון.`,
      `הנה הציור עם הקטעים השווים מסומנים:${solved.svg}`,
      third,
    ],
    solution: `${solved.svg}<p>${ask === 'BD' ? `האלכסון הכחול שווה לאדום: ${len} ס"מ.` : redHalf ? `${ltr(`${len} : 2 = ${answer}`)} ס"מ.` : `האלכסון הכחול שווה לאדום: ${len} ס"מ, ולכן החצי שלו הוא ${ltr(`${len} : 2 = ${answer}`)} ס"מ.`}</p>`,
  };
}

// ---------- a rectangle or rhombus in steps ----------
function stepsDiagonals(rng) {
  const rect = rng() < 0.5;
  const name = rect ? 'rectangle' : 'rhombus';
  // In the rhombus picture the red diagonal is the long one, so its length must be the larger.
  const first = 2 * ri(rng, 4, 25);
  const second = 2 * ri(rng, 3, 20);
  const len = rect ? first : Math.max(first, second) + (first === second ? 2 : 0);
  const other = rect ? second : Math.min(first, second);
  const shape = quadShape(rng, name);
  const fig = quadFigure(shape, name, false);
  const solved = quadFigure(shape, name, true);
  const correct = rect ? 'חוצים זה את זה' : 'מאונכים זה לזה';
  const { options, answer } = withOptions(rng, { label: correct }, (rect ? ['מאונכים זה לזה', 'קטנים מהצלעות'] : ['שווים באורכם', 'מקבילים זה לזה']).map((label) => ({ label })));
  const steps = rect
    ? [{ prompt: 'מה האורך של האלכסון הכחול?', type: 'number' }, { prompt: `${WHERE} הכחול?`, type: 'number' }, { prompt: 'מה עוד נכון תמיד באלכסוני מלבן?', type: 'choice', options }]
    : [{ prompt: `${WHERE} האדום?`, type: 'number' }, { prompt: `${WHERE} הכחול?`, type: 'number' }, { prompt: 'מה נכון תמיד באלכסוני מעוין (בנוסף לכך שהם חוצים זה את זה)?', type: 'choice', options }];
  return {
    key: `dg-steps|${name}|${len}${rect ? '' : '|' + other}`, type: 'steps', steps,
    answer: rect ? [len, len / 2, answer] : [len / 2, other / 2, answer],
    prompt: rect ? `ב${QUAD_NAMES[name]} האלכסונים נפגשים בנקודה שבציור. האלכסון האדום אורכו ${len} ס"מ.` : `במעוין האלכסונים נפגשים בנקודה שבציור. האלכסון האדום אורכו ${len} ס"מ, והאלכסון הכחול אורכו ${other} ס"מ.`,
    show: fig.svg,
    data: { shape: name, len, other, points: fig.points },
    hints: [
      `ב${QUAD_NAMES[name]} האלכסונים חוצים זה את זה, ולכן נקודת המפגש היא האמצע של כל אחד מהם.`,
      `הנה הציור עם הקטעים השווים מסומנים:${solved.svg}`,
      rect ? 'במלבן שני האלכסונים שווים באורכם. מצאי קודם את אורך האלכסון הכחול, ואחר כך חצי ממנו.' : 'במעוין האלכסונים אינם שווים. כל אחד נחצה לשניים בנפרד.',
    ],
    solution: `${solved.svg}<p>${rect ? `האלכסון הכחול שווה לאדום: ${len}. החצי שלו: ${len / 2}.` : `מנקודת המפגש עד קצה האדום: ${len / 2}. עד קצה הכחול: ${other / 2}.`}</p><p>${rect ? 'באלכסוני מלבן: חוצים זה את זה, ושווים באורכם.' : 'באלכסוני מעוין: חוצים זה את זה וגם מאונכים זה לזה.'}</p>`,
  };
}

// ---------- drawing on a dot grid ----------
// Shapes on whole grid points, with no three corners on one line. Turned and flipped at random.
const LATTICE = {
  rect: [[0, 0], [5, 0], [5, 3], [0, 3]], para: [[0, 3], [3, 3], [5, 0], [2, 0]], trap: [[0, 3], [5, 3], [4, 0], [1, 0]], kite: [[2, 0], [4, 2], [2, 5], [0, 2]],
  house: [[0, 3], [0, 1], [2, 0], [4, 1], [4, 3]], pent: [[1, 0], [4, 0], [5, 2], [2, 4], [0, 2]],
  hex: [[1, 0], [3, 0], [4, 2], [3, 4], [1, 4], [0, 2]], hex2: [[0, 1], [2, 0], [4, 1], [4, 3], [2, 4], [0, 3]],
};
export const LATTICE_SHAPES = LATTICE;
const LATTICE_TIER = { 1: ['rect', 'para', 'trap', 'kite'], 2: ['house', 'pent'], 3: ['hex', 'hex2'] };
const GRID = { cols: 7, rows: 6 };
const POLYGON_WORD = { 4: 'מרובע', 5: 'מחומש', 6: 'משושה' };

function latticeShape(rng, code) {
  const sym = ri(rng, 0, 7);
  const turned = LATTICE[code].map(SYMMETRIES[sym]);
  const minX = Math.min(...turned.map((p) => p[0]));
  const minY = Math.min(...turned.map((p) => p[1]));
  const w = Math.max(...turned.map((p) => p[0])) - minX;
  const h = Math.max(...turned.map((p) => p[1])) - minY;
  const ox = ri(rng, 0, GRID.cols - w);
  const oy = ri(rng, 0, GRID.rows - h);
  return { pts: turned.map(([x, y]) => [x - minX + ox, y - minY + oy]), sym, at: `${ox},${oy}` };
}

const DRAW_HOW = 'אלכסון מחבר שני קודקודים שאינם על אותה צלע. צלעות של המצולע אינן אלכסונים, ולכן לא מסרטטים אותן.';

function drawAllDiagonals(rng, tier) {
  const code = pick(rng, LATTICE_TIER[tier]);
  const { pts, sym, at } = latticeShape(rng, code);
  const n = pts.length;
  const diags = diagonalPairs(n).map(([i, j]) => line(...pts[i], ...pts[j]));
  const sides = pts.map((p, i) => line(...p, ...pts[(i + 1) % n]));
  const first = diagonalPairs(n).filter(([i]) => i === 0).map(([i, j]) => line(...pts[i], ...pts[j]));
  return drawQuestion({
    key: `dg-dr-all|${code}|${sym}|${at}`, cols: GRID.cols, rows: GRID.rows, shape: pts,
    prompt: `בציור יש ${POLYGON_WORD[n]} על רשת נקודות. סרטטי את כל האלכסונים שלו.`,
    goal: { kind: 'set', segs: diags, sides }, example: diags,
    hints: (pic) => [
      DRAW_HOW,
      `התחילי מקודקוד אחד וחברי אותו לכל קודקוד שאינו שכן שלו. הנה האלכסונים שיוצאים מקודקוד אחד:${pic(guide(first))}`,
      `במרובע יש 2 אלכסונים, במחומש 5 ובמשושה 9. אצלך יש ${n} קודקודים, ולכן צריך ${diags.length} אלכסונים.`,
    ],
    solution: (pic) => `<p>האלכסונים מחברים קודקודים שאינם שכנים. יש ${diags.length} אלכסונים:</p>${pic(solved(diags))}`,
  });
}

function drawVertexDiagonals(rng, tier) {
  const code = pick(rng, tier === 1 ? ['rect', 'para', 'trap', 'kite'] : tier === 2 ? ['house', 'pent'] : ['hex', 'hex2']);
  const { pts, sym, at } = latticeShape(rng, code);
  const n = pts.length;
  const v = ri(rng, 0, n - 1);
  const mine = diagonalPairs(n).filter(([i, j]) => i === v || j === v).map(([i, j]) => line(...pts[i], ...pts[j]));
  const sides = pts.map((p, i) => line(...p, ...pts[(i + 1) % n]));
  return drawQuestion({
    key: `dg-dr-vertex|${code}|${sym}|${at}|${v}`, cols: GRID.cols, rows: GRID.rows, shape: pts, marks: [{ at: pts[v], color: FIG_COLORS.blue }],
    prompt: 'במצולע על הרשת מסומן קודקוד בכחול. סרטטי את כל האלכסונים שיוצאים מהקודקוד המסומן בכחול, ורק אותם.',
    goal: { kind: 'set', segs: mine, sides }, example: mine,
    hints: (pic) => [
      'מהקודקוד הכחול מחברים לכל קודקוד אחר, חוץ ממנו עצמו וחוץ משני השכנים שלו, כי אליהם מגיעות צלעות.',
      `מספר האלכסונים שיוצאים מקודקוד אחד הוא מספר הקודקודים פחות 3 (הקודקוד עצמו ושני שכניו). למשל במצולע עם 7 קודקודים יוצאים ${ltr('7 − 3 = 4')} אלכסונים מכל קודקוד.${pic([])}`,
      'סמני בעיניים את שני השכנים של הקודקוד הכחול. כל קודקוד אחר חוץ מהם הוא קצה של אלכסון.',
    ],
    solution: (pic) => `<p>${ltr(`${n} − 3 = ${n - 3}`)}: ${n - 3 === 1 ? 'אלכסון אחד יוצא' : `${n - 3} אלכסונים יוצאים`} מהקודקוד הכחול:</p>${pic(solved(mine))}`,
  });
}

// One diagonal of a square is given: the square has its centre at the middle of the diagonal.
const SQUARE_HALF = { 2: [[2, 2], [3, 3], [2, -2], [3, -3], [-2, 2], [-3, 3], [-2, -2], [-3, -3]], 3: [[2, 0], [3, 0], [4, 0], [0, 2], [0, 3], [0, 4], [1, 2], [2, 1], [1, -2], [2, -1], [1, 3], [3, 1]] };
function drawSquare(rng, tier) {
  const [hx, hy] = pick(rng, SQUARE_HALF[tier]);
  const M = [4, 4];
  const A = [M[0] - hx, M[1] - hy];
  const C = [M[0] + hx, M[1] + hy];
  const B = [M[0] - hy, M[1] + hx];
  const D = [M[0] + hy, M[1] - hx];
  const sides = [line(...A, ...B), line(...B, ...C), line(...C, ...D), line(...D, ...A)];
  const diag = line(...A, ...C);
  return drawQuestion({
    key: `dg-dr-square|${hx},${hy}`, cols: 8, rows: 8, fixed: [diag], marks: [{ at: M, color: FIG_COLORS.blue }],
    prompt: 'הקטע האדום הוא אלכסון של ריבוע, והנקודה הכחולה היא האמצע שלו. השלימי את הריבוע: סרטטי את ארבע הצלעות שלו.',
    goal: { kind: 'set', segs: sides, ignore: [diag] }, example: sides,
    hints: (pic) => [
      'בריבוע שני האלכסונים שווים באורכם, חוצים זה את זה ומאונכים זה לזה. כלומר האלכסון השני עובר דרך הנקודה הכחולה, מאונך לאדום, ואורכו כמו האדום.',
      `הקודקודים החסרים הם בקצוות האלכסון השני. הוא מאונך לאדום ועובר דרך הנקודה הכחולה, וכל חצי שלו באורך כמו חצי הקטע האדום.${pic([])}`,
      `הנה האלכסון השני בקו מקווקו. הקודקודים החסרים הם בקצוותיו:${pic(guide([line(...B, ...D)]))}`,
    ],
    solution: (pic) => `<p>האלכסון השני מאונך לראשון ועובר דרך הנקודה הכחולה. מחברים את ארבעת הקודקודים:</p>${pic(solved(sides))}`,
  });
}

// One diagonal of a rectangle whose sides lie on the grid lines.
function drawRectangle(rng, tier) {
  for (;;) {
    const w = ri(rng, 2, tier === 2 ? 4 : 6);
    const h = ri(rng, 2, tier === 2 ? 4 : 5);
    if (w === h) continue;
    const x0 = ri(rng, 0, 8 - w);
    const y0 = ri(rng, 0, 6 - h);
    const flip = ri(rng, 0, 1);
    const A = flip ? [x0 + w, y0] : [x0, y0];
    const C = flip ? [x0, y0 + h] : [x0 + w, y0 + h];
    const B = [C[0], A[1]];
    const D = [A[0], C[1]];
    const sides = [line(...A, ...B), line(...B, ...C), line(...C, ...D), line(...D, ...A)];
    const diag = line(...A, ...C);
    return drawQuestion({
      key: `dg-dr-rect|${x0},${y0},${w},${h}|${flip}`, cols: 8, rows: 6, fixed: [diag],
      prompt: 'הקטע האדום הוא אלכסון של מלבן. צלעות המלבן הולכות על קווי הרשת, לרוחב ולאורך. השלימי את המלבן: סרטטי את ארבע הצלעות שלו.',
      goal: { kind: 'set', segs: sides, ignore: [diag] }, example: sides,
      hints: (pic) => [
        'במלבן כל הפינות ישרות. צלעות שהולכות על קווי הרשת הן אופקיות או אנכיות, ושתי הצלעות שיוצאות מקצה האלכסון נפגשות בפינה ישרה.',
        `מקצה אחד של האלכסון הולכים ישר לרוחב, ומהקצה השני ישר למעלה או למטה, עד שנפגשים בפינה. הנה המדרגה שמראה את זה:${pic(guide([line(...A, ...B), line(...B, ...C)], '#9aa8c8'))}`,
        'הקודקוד השלישי נמצא מעל או מתחת לקצה אחד, ומול הקצה השני. אחרי שמצאת אותו, מצאי את הרביעי באותה דרך מהצד השני.',
      ],
      solution: (pic) => `<p>הפינות החסרות יושבות מעל ומתחת לקצוות האלכסון בצורת "מדרגה". מחברים את ארבעת הקודקודים:</p>${pic(solved(sides))}`,
    });
  }
}

export const generators = [
  { skill: 'dg-which', name: 'באיזה ציור זה אלכסון', tiers: [1, 2, 3], make: which },
  { skill: 'dg-multi', name: 'זיהוי כל האלכסונים בציורים', tiers: [2, 3], make: whichMany },
  { skill: 'dg-kind', name: 'אלכסון, צלע או אף אחד מהם', tiers: [1, 2, 3], make: kindOf },
  { skill: 'dg-count', name: 'ספירת אלכסונים', tiers: [1, 2, 3], make: count },
  { skill: 'dg-vertex', name: 'אלכסונים מקודקוד אחד', tiers: [1, 2, 3], make: fromVertex },
  { skill: 'dg-sides', name: 'מספר הצלעות לפי האלכסונים', tiers: [3], make: sidesFromDiagonals },
  { skill: 'dg-prop', name: 'תכונות האלכסונים במרובע', tiers: [1, 2, 3], make: property },
  { skill: 'dg-shape', name: 'איזה מרובע לפי התכונות', tiers: [2, 3], make: whichShape },
  { skill: 'dg-half', name: 'חצי אלכסון', tiers: [1, 2, 3], make: half },
  { skill: 'dg-steps', name: 'אלכסונים בשלבים', tiers: [3], make: stepsDiagonals },
  { skill: 'dg-dr-all', name: 'סרטוט כל האלכסונים', tiers: [1, 2, 3], draw: true, make: drawAllDiagonals },
  { skill: 'dg-dr-vertex', name: 'סרטוט אלכסונים מקודקוד', tiers: [1, 2, 3], draw: true, make: drawVertexDiagonals },
  { skill: 'dg-dr-square', name: 'השלמת ריבוע מאלכסון', tiers: [2, 3], draw: true, make: drawSquare },
  { skill: 'dg-dr-rect', name: 'השלמת מלבן מאלכסון', tiers: [2, 3], draw: true, make: drawRectangle },
];
