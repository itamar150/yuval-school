// Exam station 107, מצפן הזוויות: kinds of angles (acute, right, obtuse, straight), comparing angles, angles in polygons,
// opposite and adjacent angles in a quadrilateral, and the compass rose.
// Every picture is drawn from coordinates (figures.js) and the coordinates stay in `data` so tests can check them.
// Drawn angles are always clearly one kind: an acute one is at most 80 degrees, an obtuse one at least 100.
import { polygonFigure, angleFigure, anglesLegend, compassRose, COMPASS, regularPolygon, FIG_COLORS, COLOR_WORDS } from '../figures.js';
import { classOf as drawClass } from '../drawCheck.js';
import { drawQuestion as makeDrawQuestion, line, solved, guide, SYMMETRIES } from './draw.js';
import { ri, pick, sample, shuffle, ltr, withOptions } from './kit.js';

export const learn = {
  text: `<p>זווית נוצרת משני קווים שיוצאים מאותה נקודה, הקודקוד. שני הקווים האלה הם ה<b>זרועות</b> של הזווית.</p>
    <p><b>זווית חדה</b> קטנה מ-90°. <b>זווית ישרה</b> היא 90°, ושתי הזרועות שלה מאונכות. <b>זווית קהה</b> גדולה מ-90° וקטנה מ-180°. <b>זווית שטוחה</b> היא 180°, ושתי הזרועות שלה על ישר אחד.</p>
    <p>גודל הזווית הוא הפתיחה בין הזרועות. אורך הזרועות לא משנה, כי אפשר להאריך אותן, וגם הסיבוב של הציור לא משנה.</p>
    <p>במרובע, <b>זוויות נגדיות</b> הן זוויות שהקודקודים שלהן לא על אותה צלע, ו<b>זוויות סמוכות</b> הן זוויות שהקודקודים שלהן על אותה צלע.</p>`,
  figure: () => anglesLegend().svg,
};

export const tips = {
  'an-obtuse-straight': 'זווית שטוחה היא בדיוק 180°, וזרועותיה על ישר אחד. זווית קהה קטנה מ-180°: היא פתוחה יותר מפינה של דף, אבל עוד לא ישרה לגמרי.',
  'an-acute-obtuse': 'השוואי תמיד לפינה של דף, שהיא 90°. אם הזווית צרה מהפינה היא חדה, ואם היא רחבה מהפינה היא קהה.',
  'an-class-mixup': 'כדאי לחזור על ארבעת הסוגים: חדה פחות מ-90°, ישרה בדיוק 90°, קהה בין 90° ל-180°, שטוחה בדיוק 180°.',
  'an-upright-only': 'זווית ישרה נשארת ישרה גם כשמסובבים אותה. בדקי אם הזרועות נפגשות כמו פינה של דף, בכל סיבוב.',
  'an-long-arms': 'אורך הזרועות לא קובע את גודל הזווית. הזרועות הן קווים שאפשר להאריך, והזווית היא רק הפתיחה בין הזרועות.',
  'an-count-mixup': 'בדקי איזה סוג זוויות מבקשים לספור, ועברי על הקודקודים אחד אחד. כדאי לסמן כל זווית שנספרה.',
  'an-adj-opp': 'זוויות נגדיות: הקודקודים שלהן לא על אותה צלע. זוויות סמוכות: הקודקודים שלהן על אותה צלע.',
  'an-pair-all': 'זוג זוויות סמוכות הוא שתי זוויות שחולקות צלע. סופרים רק זוגות כאלה, ולא כל צירוף אפשרי של שתי זוויות.',
  'an-compass-steps': 'בין כל שני כיוונים סמוכים בשושנת הרוחות יש 45°. צריך להכפיל את מספר הצעדים ב-45.',
  'an-compass-reflex': 'מבקשים את הזווית הקטנה בין שני הכיוונים, בדרך הקצרה, ולא את הדרך הארוכה סביב.',
  'an-turn-ccw': 'שימי לב לכיוון הסיבוב: בכיוון השעון פירושו צפון, אחר כך מזרח, דרום ומערב. נגד כיוון השעון הוא הכיוון ההפוך.',
};

// ---------- kinds of angle ----------
const NAME = { acute: 'חדה', right: 'ישרה', obtuse: 'קהה', straight: 'שטוחה' };
const KINDS = ['acute', 'right', 'obtuse', 'straight'];
export const classOf = (deg) => (deg < 90 ? 'acute' : deg === 90 ? 'right' : deg < 180 ? 'obtuse' : 'straight');
const ACUTE = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
const OBTUSE = [100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165, 170];
const DEGREES = { acute: ACUTE, right: [90], obtuse: OBTUSE, straight: [180] };
const EASY = { acute: [30, 45, 60, 75], right: [90], obtuse: [105, 120, 135, 150], straight: [180] };
const DEF = {
  acute: ['זווית שקטנה מ-90°', 'זווית שפתוחה פחות מפינה של דף', 'זווית שקטנה מזווית ישרה'],
  right: ['זווית ששתי זרועותיה מאונכות', 'זווית של 90°', 'זווית כמו הפינה של דף מלבני'],
  obtuse: ['זווית שגדולה מ-90° וקטנה מ-180°', 'זווית שגדולה מזווית ישרה וקטנה מזווית שטוחה', 'זווית שפתוחה יותר מפינה של דף, אבל לא עד ישר'],
  straight: ['זווית ששתי זרועותיה על ישר אחד', 'זווית של 180°', 'זווית ששווה לשתי זוויות ישרות'],
};

function classTag(truth, chosen, { drawn = false, longArms = false } = {}) {
  const pair = new Set([truth, chosen]);
  if (pair.has('obtuse') && pair.has('straight')) return 'an-obtuse-straight';
  if (drawn && truth === 'right') return 'an-upright-only';
  if (pair.has('acute') && pair.has('obtuse')) return longArms && truth === 'acute' ? 'an-long-arms' : 'an-acute-obtuse';
  return 'an-class-mixup';
}
// The four kinds as choice options; `tagOf(kind)` gives the tag of a wrong one.
function kindOptions(rng, truth, tagOf) {
  return withOptions(rng, { label: NAME[truth] }, KINDS.filter((k) => k !== truth).map((k) => ({ label: NAME[k], tag: tagOf(k) })));
}
const NUMBER_EXAMPLES = { acute: 'דוגמה: 40° קטנה מ-90°, ולכן היא חדה.', right: 'דוגמה: 90° היא בדיוק פינה של דף, ולכן היא ישרה.', obtuse: 'דוגמה: 150° גדולה מ-90° וקטנה מ-180°, ולכן היא קהה.', straight: 'דוגמה: 180° היא בדיוק ישר, ולכן היא שטוחה.' };
const exampleOtherKind = (rng, truth) => NUMBER_EXAMPLES[pick(rng, KINDS.filter((k) => k !== truth))];
const COMPARE_RULE = 'כדי לסווג זווית משווים אותה ל-90° (פינה של דף): קטנה מ-90° היא חדה, בדיוק 90° ישרה, בין 90° ל-180° קהה, ובדיוק 180° שטוחה.';

// ---------- classify by degrees ----------
const DEG_POOL = { 1: [20, 30, 45, 60, 75, 90, 120, 135, 150, 160, 180], 2: [10, 15, 25, 35, 40, 50, 55, 65, 70, 80, 95, 100, 105, 110, 115, 125, 130, 140, 145, 155, 165, 170], 3: [1, 3, 5, 12, 85, 87, 89, 91, 93, 99, 101, 175, 177, 179] };
function degreesQuestion(rng, tier) {
  const deg = pick(rng, DEG_POOL[tier]);
  const truth = classOf(deg);
  const { options, answer } = kindOptions(rng, truth, (k) => classTag(truth, k));
  return {
    key: `an-deg|${deg}`, type: 'choice', options, answer,
    prompt: `מידת הזווית היא ${ltr(`${deg}°`)}. איזו זווית זו?`, show: '',
    data: { degrees: deg, kind: truth },
    hints: [COMPARE_RULE, `הנה ארבעת הסוגים:${anglesLegend().svg}`, exampleOtherKind(rng, truth)],
    solution: `<p>${ltr(`${deg}°`)} ${deg < 90 ? 'קטנה מ-90°' : deg === 90 ? 'שווה בדיוק ל-90°' : deg < 180 ? 'גדולה מ-90° וקטנה מ-180°' : 'שווה בדיוק ל-180°'}, ולכן זאת זווית <b>${NAME[truth]}</b>.</p>`,
  };
}

// ---------- drawn angles ----------
const ARMS = {
  equal: (rng) => { const l = pick(rng, [50, 55, 60]); return [l, l]; },
  mild: (rng) => [pick(rng, [42, 54, 66]), pick(rng, [42, 54, 66])],
  wild: (rng) => shuffle(rng, [pick(rng, [26, 32]), pick(rng, [68, 74, 80])]),
};
// A card: an angle of `deg` degrees turned in a random direction (a right angle is upright only when `upright`).
function angleCard(rng, deg, mode, { size = 170, upright = false, arms } = {}) {
  const [l1, l2] = arms || ARMS[mode](rng);
  const rotate = deg === 90 ? (upright ? 90 * ri(rng, 0, 3) : ri(rng, 15, 75) + 90 * ri(rng, 0, 3)) : ri(rng, 0, 359);
  const fig = angleFigure({ degrees: deg, arm1: l1, arm2: l2, rotate, flip: rng() < 0.5, size, alt: 'זווית' });
  return { fig, deg, kind: classOf(deg), arms: [l1, l2], data: { degrees: deg, kind: classOf(deg), vertex: fig.vertex, a: fig.a, b: fig.b } };
}
const ARM_MODE = { 1: 'equal', 2: 'mild', 3: 'wild' };

function drawQuestion(rng, tier) {
  const kind = pick(rng, tier === 1 ? ['acute', 'obtuse', 'right', 'acute', 'obtuse', 'straight'] : KINDS);
  const deg = pick(rng, (tier === 1 ? EASY : DEGREES)[kind]);
  const card = angleCard(rng, deg, ARM_MODE[tier], { upright: tier === 1 && rng() < 0.5 });
  const long = Math.min(...card.arms) >= 60;
  const { options, answer } = kindOptions(rng, kind, (k) => classTag(kind, k, { drawn: true, longArms: long }));
  return {
    key: `an-draw|${kind}|${deg}`, type: 'choice', options, answer,
    prompt: 'איזו זווית מצוירת כאן?', show: card.fig.svg,
    data: { ...card.data, arms: card.arms },
    hints: ['הסתכלי על הפתיחה בין שתי הזרועות, ולא על האורך שלהן. כדי להשוות, תארי לעצמך פינה של דף נייר ובדקי אם הזווית צרה ממנה, רחבה ממנה, או שווה לה.', `הנה ארבעת הסוגים:${anglesLegend().svg}`, exampleOtherKind(rng, kind)],
    solution: `<p>הזווית הזאת ${kind === 'acute' ? 'צרה מפינה של דף' : kind === 'right' ? 'שווה לפינה של דף, כלומר היא ישרה' : kind === 'obtuse' ? 'רחבה מפינה של דף אבל קטנה מישר' : 'פתוחה עד ישר: שתי הזרועות על ישר אחד'}, ולכן היא <b>${NAME[kind]}</b>.</p>${angleFigure({ degrees: deg, arm1: card.arms[0], arm2: card.arms[1], rotate: 0, size: 150, mark: kind === 'right' ? 'right' : 'arc' }).svg}`,
  };
}

// ---------- pick the cards ----------
function cardsQuestion(rng, tier) {
  const target = pick(rng, KINDS);
  const n = tier === 1 ? 4 : tier === 2 ? 5 : 6;
  const rights = ri(rng, 1, Math.min(3, n - 2));
  const kinds = shuffle(rng, [...Array(rights).fill(target), ...Array.from({ length: n - rights }, () => pick(rng, KINDS.filter((k) => k !== target)))]);
  const cards = kinds.map((k) => angleCard(rng, pick(rng, (tier === 1 ? EASY : DEGREES)[k]), ARM_MODE[tier], { size: 120, upright: tier === 1 && rng() < 0.4 }));
  const v = ri(rng, 0, 1);
  const phrase = v === 0 ? `זווית ${NAME[target]}` : pick(rng, DEF[target]);
  return {
    key: `an-cards|${target}${v}|${cards.map((c) => c.deg).join('.')}`, type: 'multi',
    options: cards.map((c, i) => ({ pic: c.fig.svg, label: `כרטיס ${i + 1}`, ...(c.kind === target ? {} : { tag: classTag(target, c.kind, { drawn: true }) }) })),
    answer: cards.map((c, i) => (c.kind === target ? i : -1)).filter((i) => i >= 0),
    prompt: `בחרי את כל הכרטיסים שבהם מצוירת ${phrase}.`, show: '',
    data: { target, cards: cards.map((c) => c.data) },
    hints: [COMPARE_RULE, `הנה ארבעת הסוגים:${anglesLegend().svg}`, exampleOtherKind(rng, target)],
    solution: `<p>הכרטיסים המתאימים: ${cards.map((c, i) => (c.kind === target ? i + 1 : null)).filter(Boolean).join(', ')}.</p><p>בכל כרטיס משווים את הפתיחה בין הזרועות לפינה של דף.</p>`,
  };
}

// ---------- which angle is bigger (the bigger one has the shorter arms) ----------
function compareQuestion(rng, tier) {
  const smallPool = tier === 1 ? [30, 45, 60] : ACUTE.concat([90]);
  const bigPool = tier === 1 ? [120, 135, 150] : OBTUSE.concat([180]);
  const small = pick(rng, smallPool);
  const big = pick(rng, bigPool.filter((b) => b - small >= 25));
  const smallCard = angleCard(rng, small, 'x', { size: 190, arms: [pick(rng, [74, 80, 86]), pick(rng, [74, 80, 86])] });
  const bigCard = angleCard(rng, big, 'x', { size: 190, arms: [pick(rng, [30, 36, 42]), pick(rng, [30, 36, 42])] });
  const bigFirst = rng() < 0.5;
  const placed = bigFirst ? [bigCard, smallCard] : [smallCard, bigCard];
  const same = angleFigure({ degrees: 60, arm1: 38, arm2: 38, rotate: 20, size: 110 }).svg + angleFigure({ degrees: 60, arm1: 80, arm2: 80, rotate: 20, size: 150 }).svg;
  const exampleLong = small === 20 && big === 140 ? [35, 125] : [20, 140];
  return {
    key: `an-cmp|${small}-${big}`, type: 'choice',
    options: placed.map((c, i) => ({ pic: c.fig.svg, label: `זווית ${i + 1}`, ...(c === bigCard ? {} : { tag: 'an-long-arms' }) })),
    answer: bigFirst ? 0 : 1,
    prompt: 'איזו זווית גדולה יותר?', show: '',
    data: { small, big, bigFirst, cards: placed.map((c) => ({ ...c.data, arms: c.arms })) },
    hints: [
      'גודל הזווית הוא הפתיחה בין הזרועות. כשהזרועות ארוכות יותר הזווית לא נהיית גדולה יותר, כי אפשר להאריך כל זרוע כמה שרוצים.',
      `שתי הזוויות האלה שוות, אפילו שהזרועות שונות:${same}`,
      `דוגמה: זווית של ${exampleLong[0]}° עם זרועות ארוכות וזווית של ${exampleLong[1]}° עם זרועות קצרות. הגדולה היא ${exampleLong[1]}°, בגלל הפתיחה שלה.`,
    ],
    solution: `<p>זווית ${bigFirst ? 1 : 2} פתוחה יותר. הזרועות שלה קצרות, אבל זה לא משנה.</p><p>זווית ${bigFirst ? 2 : 1} צרה יותר, גם אם הזרועות שלה נראות ארוכות.</p>`,
  };
}

// ---------- polygons: count the right, acute and obtuse angles ----------
const interiorAngles = (pts) => pts.map((p, i) => {
  const a = pts[(i + pts.length - 1) % pts.length];
  const b = pts[(i + 1) % pts.length];
  const u = [a[0] - p[0], a[1] - p[1]];
  const v = [b[0] - p[0], b[1] - p[1]];
  return (Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180) / Math.PI;
});
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// null when the angle is not clearly one kind (within 10 degrees of 90 but not exactly 90, or nearly straight)
const clearKind = (a) => (Math.abs(a - 90) < 1e-6 ? 'right' : a <= 80 ? 'acute' : a >= 100 && a <= 172 ? 'obtuse' : null);

function convexRandom(rng, n) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = ((i + (rng() - 0.5) * 0.5) * 2 * Math.PI) / n;
    const r = 0.6 + 0.5 * rng();
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  return pts.every((p, i) => cross(p, pts[(i + 1) % n], pts[(i + 2) % n]) > 0.05) ? pts : null;
}
const POLYS = {
  triRight: (rng) => { const a = ri(rng, 3, 7); const b = ri(rng, 2, 6); return a === b ? null : [[0, 0], [a, 0], [0, b]]; },
  triObtuse: (rng) => [[0, 0], [ri(rng, 4, 7), 0], [-ri(rng, 1, 3), ri(rng, 2, 4)]],
  triAcute: (rng) => { const w = ri(rng, 4, 7); return [[0, 0], [w, 0], [ri(rng, 1, w - 1), ri(rng, 3, 5)]]; },
  rect: (rng) => { const w = ri(rng, 4, 8); const h = ri(rng, 2, w - 2); return [[0, 0], [w, 0], [w, h], [0, h]]; },
  parallelogram: (rng) => { const w = ri(rng, 4, 7); const h = ri(rng, 2, 4); const k = ri(rng, 1, 3); return [[0, 0], [w, 0], [w + k, h], [k, h]]; },
  trapezoid: (rng) => { const w1 = ri(rng, 6, 9); const w2 = ri(rng, 2, w1 - 3); const h = ri(rng, 2, 4); const x = ri(rng, 0, w1 - w2); return [[0, 0], [w1, 0], [x + w2, h], [x, h]]; },
  rtrap: (rng) => { const w1 = ri(rng, 6, 9); const w2 = ri(rng, 2, w1 - 3); const h = ri(rng, 2, 4); return [[0, 0], [w1, 0], [w2, h], [0, h]]; },
  house: (rng) => { const w = ri(rng, 4, 6); const h = ri(rng, 2, 3); return [[0, 0], [w, 0], [w, h], [ri(rng, 1, w - 1), h + ri(rng, 2, 3)], [0, h]]; },
  quad: (rng) => convexRandom(rng, 4),
  pentagon: (rng) => convexRandom(rng, 5),
  hexagon: (rng) => convexRandom(rng, 6),
  regular: () => regularPolygon(5),
};
const POLY_POOL = { 1: ['triRight', 'triObtuse', 'triAcute', 'rect', 'parallelogram'], 2: ['triRight', 'triObtuse', 'rect', 'parallelogram', 'trapezoid', 'rtrap', 'house', 'quad'], 3: ['rtrap', 'house', 'quad', 'pentagon', 'hexagon', 'trapezoid', 'regular', 'parallelogram'] };
const PLURAL = { acute: 'חדות', right: 'ישרות', obtuse: 'קהות' };
const kindLetter = { acute: 'A', right: 'R', obtuse: 'O' };
const turnFor = (rng) => ri(rng, 12, 78) + 90 * ri(rng, 0, 3);

function countQuestion(rng, tier) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const pts = POLYS[pick(rng, POLY_POOL[tier])](rng);
    if (!pts) continue;
    const kinds = interiorAngles(pts).map(clearKind);
    if (kinds.some((k) => !k)) continue;
    const present = ['acute', 'right', 'obtuse'].filter((k) => kinds.includes(k));
    const ask = pick(rng, present);
    const answer = kinds.filter((k) => k === ask).length;
    const turn = turnFor(rng);
    const fig = polygonFigure({ points: pts, rotate: turn, size: 200 });
    const solved = polygonFigure({ points: pts, rotate: turn, size: 200, marks: pts.map((_, i) => ({ vertex: i, kind: 'auto' })) });
    const misses = [...new Set(['acute', 'right', 'obtuse'].filter((k) => k !== ask).map((k) => kinds.filter((x) => x === k).length))]
      .filter((v) => v !== answer).map((value) => ({ value, tag: 'an-count-mixup' }));
    const howMany = (k) => kinds.filter((x) => x === k).length;
    return {
      key: `an-count|${kinds.map((k) => kindLetter[k]).join('')}|${ask[0]}`, type: 'number', answer, misses,
      prompt: `כמה זוויות ${PLURAL[ask]} יש בצורה?`, show: fig.svg,
      data: { ask, kinds, points: fig.points },
      hints: [
        `עברי על הקודקודים לפי הסדר, ואל תדלגי על אף אחד. בכל קודקוד השווי את הזווית לפינה של דף. ${ask === 'right' ? 'זווית ישרה שווה לפינה של דף' : ask === 'acute' ? 'זווית חדה צרה יותר מפינה של דף' : 'זווית קהה רחבה יותר מפינה של דף'}.`,
        `הנה אותה צורה, עם סימון בכל זווית. ריבוע קטן פירושו זווית ישרה:${solved.svg}`,
        kinds.length === 4 && kinds.every((k) => k === 'right') ? 'דוגמה על צורה אחרת: במשולש שיש בו זווית אחת ישרה, שתי הזוויות האחרות חדות.' : 'דוגמה על צורה אחרת: במלבן כל ארבע הזוויות ישרות, ולכן יש בו 4 זוויות ישרות ו-0 חדות או קהות.',
      ],
      solution: `<p>זוויות ישרות: ${howMany('right')}. זוויות חדות: ${howMany('acute')}. זוויות קהות: ${howMany('obtuse')}.</p><p>התשובה: <b>${answer}</b>.</p>${solved.svg}`,
    };
  }
  throw new Error('no polygon for angle counting');
}

// ---------- opposite and adjacent angles in a quadrilateral ----------
const QUADS = {
  rect: () => [[0, 0], [7, 0], [7, 4], [0, 4]],
  pg: (rng) => { const k = ri(rng, 1, 3); return [[0, 0], [6, 0], [6 + k, 3], [k, 3]]; },
  tz: (rng) => { const x = ri(rng, 0, 3); return [[0, 0], [8, 0], [x + 4, 3], [x, 3]]; },
  gq: (rng) => { for (;;) { const p = convexRandom(rng, 4); if (p) return p; } },
};
// A quadrilateral whose four corners are four dots of four different colours (in a random order): the questions name
// the angles by colour. spec.colors[i] is the colour key of corner i.
const QUAD_COLORS = ['red', 'blue', 'green', 'orange'];
const cornerDots = (colors) => colors.map((c, i) => ({ at: i, color: FIG_COLORS[c], r: 8 }));
function quadSpec(rng) {
  const pts = QUADS[pick(rng, Object.keys(QUADS))](rng);
  return { pts, turn: turnFor(rng), colors: shuffle(rng, QUAD_COLORS) };
}
const quadFig = ({ pts, turn, colors }) => polygonFigure({ points: pts, rotate: turn, size: 190, dots: cornerDots(colors) });
const colorKey = (colors) => colors.map((c) => c[0]).join('');
const adjective = (c) => 'ה' + COLOR_WORDS[c].f; // "האדומה"
const angleName = (c) => 'הזווית ' + adjective(c); // "הזווית האדומה"
// A fixed rectangle with red, blue, green and orange corners in order, for the worked example in the hints.
const EXAMPLE_QUAD = (segments = []) => polygonFigure({ points: [[0, 0], [7, 0], [7, 4], [0, 4]], rotate: 20, size: 150, dots: cornerDots(QUAD_COLORS), segments }).svg;
// the two sides that leave the red corner of the example rectangle, drawn thick
const EXAMPLE_SIDES = [{ from: 0, to: 1, color: '#7a4fd6', width: 6 }, { from: 0, to: 3, color: '#7a4fd6', width: 6 }];
const SUB = () => [
  'זוויות נגדיות: הקודקודים שלהן לא על אותה צלע. זוויות סמוכות: הקודקודים שלהן על אותה צלע, כלומר הן שכנות.',
  `מכל קודקוד יוצאות שתי צלעות. הקודקודים שבקצה שלהן הם השכנים שלו, והזוויות שלהם סמוכות לזווית שלו. הקודקוד הרביעי, שאין אליו צלע מהקודקוד הזה, הוא הנגדי. בדוגמה על מלבן, הצלעות העבות יוצאות מהקודקוד האדום, ובקצה שלהן הקודקוד הכחול והקודקוד הכתום:${EXAMPLE_QUAD(EXAMPLE_SIDES)}`,
  `דוגמה על מרובע אחר: במלבן שבציור, הזווית האדומה והזווית הכחולה סמוכות כי הקודקודים שלהן על אותה צלע. הזווית האדומה והזווית הירוקה נגדיות כי אין צלע שמחברת את הקודקודים שלהן.`,
];

function oppQuestion(rng) {
  const i = ri(rng, 0, 3);
  const spec = quadSpec(rng);
  const fig = quadFig(spec);
  const c = spec.colors;
  const right = (i + 2) % 4;
  const others = [0, 1, 2, 3].filter((x) => x !== i).sort((x, y) => x - y);
  const { options, answer } = withOptions(rng, { label: angleName(c[right]) }, others.filter((x) => x !== right).map((x) => ({ label: angleName(c[x]), tag: 'an-adj-opp' })));
  return {
    key: `an-opp|${i}|${colorKey(c)}`, type: 'choice', options, answer,
    prompt: `במרובע שבציור, איזו זווית נגדית לזווית ${adjective(c[i])}?`, show: fig.svg,
    data: { ask: i, right, points: fig.points, colors: c },
    hints: SUB(),
    solution: `<p>${angleName(c[right])} נגדית לזווית ${adjective(c[i])}, כי הקודקודים שלהן לא נמצאים על אותה צלע.</p><p>שתי הזוויות האחרות יושבות על צלעות משותפות עם ${angleName(c[i])}, ולכן הן סמוכות.</p>`,
  };
}
function adjQuestion(rng) {
  const i = ri(rng, 0, 3);
  const spec = quadSpec(rng);
  const fig = quadFig(spec);
  const c = spec.colors;
  const others = [0, 1, 2, 3].filter((x) => x !== i);
  const adj = [(i + 1) % 4, (i + 3) % 4];
  return {
    key: `an-adj|${i}|${colorKey(c)}`, type: 'multi',
    options: others.map((x) => ({ label: angleName(c[x]), ...(adj.includes(x) ? {} : { tag: 'an-adj-opp' }) })),
    answer: others.map((x, k) => (adj.includes(x) ? k : -1)).filter((k) => k >= 0),
    prompt: `במרובע שבציור, בחרי את כל הזוויות הסמוכות לזווית ${adjective(c[i])}.`, show: fig.svg,
    data: { ask: i, adj, points: fig.points, colors: c },
    hints: SUB(),
    solution: `<p>הקודקוד של ${angleName(c[i])} נמצא על שתי צלעות, וכל אחת מהן מגיעה לקודקוד אחר. לכן הזוויות הסמוכות לה הן ${angleName(c[adj[0]])} ו${angleName(c[adj[1]])}.</p>`,
  };
}
function pairKindQuestion(rng) {
  const [i, j] = sample(rng, [0, 1, 2, 3], 2).sort((x, y) => x - y);
  const spec = quadSpec(rng);
  const fig = quadFig(spec);
  const c = spec.colors;
  const opposite = (j - i) % 2 === 0;
  const { options, answer } = withOptions(rng, { label: opposite ? 'נגדיות' : 'סמוכות' }, [{ label: opposite ? 'סמוכות' : 'נגדיות', tag: 'an-adj-opp' }]);
  return {
    key: `an-pairkind|${i}${j}|${colorKey(c)}`, type: 'choice', options, answer,
    prompt: `במרובע שבציור, ${angleName(c[i])} ו${angleName(c[j])} הן זוויות...`, show: fig.svg,
    data: { pair: [i, j], opposite, points: fig.points, colors: c },
    hints: SUB(),
    solution: opposite ? `<p>הקודקודים של ${angleName(c[i])} ו${angleName(c[j])} לא נמצאים על אותה צלע, ולכן הזוויות נגדיות.</p>` : `<p>הקודקודים של ${angleName(c[i])} ו${angleName(c[j])} נמצאים על אותה צלע, ולכן הזוויות סמוכות.</p>`,
  };
}
function pairCountQuestion(rng) {
  const adjacent = rng() < 0.5;
  const answer = adjacent ? 4 : 2;
  const spec = quadSpec(rng);
  const fig = quadFig(spec);
  const diagonals = polygonFigure({ points: spec.pts, rotate: spec.turn, size: 190, dots: cornerDots(spec.colors), segments: [{ from: 0, to: 2, color: FIG_COLORS.red, width: 2.5 }, { from: 1, to: 3, color: FIG_COLORS.blue, width: 2.5 }] });
  return {
    key: `an-pcount|${adjacent ? 'adj' : 'opp'}|${colorKey(spec.colors)}`, type: 'number', answer,
    misses: [{ value: 6, tag: 'an-pair-all' }, { value: adjacent ? 2 : 4, tag: 'an-adj-opp' }],
    prompt: `כמה זוגות של זוויות ${adjacent ? 'סמוכות' : 'נגדיות'} יש במרובע?`, show: fig.svg,
    data: { adjacent, points: fig.points, colors: spec.colors },
    hints: SUB(),
    solution: adjacent
      ? '<p>זוג של זוויות סמוכות הוא זוג שהקודקודים שלו על אותה צלע. לכל אחת מ-4 הצלעות יש זוג כזה בשני קצותיה, ולכן יש 4 זוגות.</p>'
      : `<p>זוג של זוויות נגדיות הוא זוג שהקודקודים שלו לא על אותה צלע. אלה שני הקצוות של כל אחד מהאלכסונים: יש 2 זוגות כאלה.</p>${diagonals.svg}`,
  };
}

// ---------- the compass rose ----------
function compassQuestion(rng) {
  const [i, j] = sample(rng, [0, 1, 2, 3, 4, 5, 6, 7], 2);
  const gap = (((j - i) % 8) + 8) % 8;
  const steps = Math.min(gap, 8 - gap);
  const answer = steps * 45;
  const rose = compassRose({ highlight: [i, j] });
  const plain = compassRose({});
  const examples = [{ t: 'מצפון עד מזרח יש 2 צעדים של 45°, כלומר 90°.', a: 90 }, { t: 'מדרום עד דרום-מערב יש צעד אחד, כלומר 45°.', a: 45 }, { t: 'ממזרח עד מערב יש 4 צעדים, כלומר 180°: קו ישר.', a: 180 }];
  const example = examples.find((e) => e.a !== answer);
  const misses = [{ value: steps, tag: 'an-compass-steps' }];
  if (answer !== 180) misses.push({ value: 360 - answer, tag: 'an-compass-reflex' });
  return {
    key: `an-compass|${i}${j}`, type: 'number', answer, misses,
    prompt: `בשושנת הרוחות מסומנים שני כיוונים: ${COMPASS[i]} ו${COMPASS[j]}. מה גודל הזווית ביניהם, במעלות? (הזווית הקטנה, בדרך הקצרה)`, show: rose.svg,
    data: { i, j, steps, spokes: rose.spokes, center: rose.center },
    hints: [
      'בין כל שני כיוונים סמוכים בשושנת הרוחות יש 45°. ספרי כמה צעדים של 45° מפרידים בין שני הכיוונים, בדרך הקצרה.',
      `כל קו בשושנה מרוחק 45° מהקו הסמוך לו:${plain.svg}`,
      `דוגמה על כיוונים אחרים: ${example.t}`,
    ],
    solution: `<p>בין ${COMPASS[i]} לבין ${COMPASS[j]} יש ${steps} ${steps === 1 ? 'צעד' : 'צעדים'} של 45°.</p><p>${ltr(`${steps} × 45 = ${answer}`)}°</p>`,
  };
}
// Worked examples for hint 3; the one shown is never the question itself.
const TURN_EXAMPLES = [
  { start: 4, clockwise: true, t: 90, text: 'דוגמה על כיוון אחר: מי שפונה לדרום ומסתובבת 90° בכיוון השעון פונה למערב.' },
  { start: 0, clockwise: true, t: 90, text: 'דוגמה על כיוון אחר: מי שפונה לצפון ומסתובבת 90° בכיוון השעון פונה למזרח.' },
];
function turnQuestion(rng) {
  const start = ri(rng, 0, 7);
  const clockwise = rng() < 0.5;
  const t = pick(rng, [45, 90, 135, 180]);
  const k = t / 45;
  const end = (start + (clockwise ? k : -k) + 16) % 8;
  const wrongEnd = (start + (clockwise ? -k : k) + 16) % 8;
  const rest = [0, 1, 2, 3, 4, 5, 6, 7].filter((x) => x !== end && x !== wrongEnd && x !== start);
  const wrongs = [...(wrongEnd !== end ? [{ n: wrongEnd, tag: 'an-turn-ccw' }] : []), ...sample(rng, rest, wrongEnd !== end ? 2 : 3).map((n) => ({ n, tag: undefined }))];
  const { options, answer } = withOptions(rng, { label: COMPASS[end] }, wrongs.map((w) => ({ label: COMPASS[w.n], ...(w.tag ? { tag: w.tag } : {}) })));
  const rose = compassRose({});
  return {
    key: `an-turn|${start}|${clockwise ? 'c' : 'a'}${t}`, type: 'choice', options, answer,
    prompt: `דנה עומדת ופונה ל${COMPASS[start]}. היא מסתובבת ${t}° ${clockwise ? 'בכיוון השעון' : 'נגד כיוון השעון'}. לאיזה כיוון היא פונה עכשיו?`, show: rose.svg,
    data: { start, clockwise, turn: t, end },
    hints: [
      `כל צעד של 45° מזיז לכיוון הבא בשושנת הרוחות. הסיבוב הזה הוא ${k} ${k === 1 ? 'צעד' : 'צעדים'}.`,
      `בכיוון השעון הולכים צפון, צפון-מזרח, מזרח, דרום-מזרח, דרום, דרום-מערב, מערב, צפון-מערב. נגד כיוון השעון הולכים הפוך:${rose.svg}`,
      TURN_EXAMPLES.find((e) => e.start !== start || e.clockwise !== clockwise || e.t !== t).text,
    ],
    solution: `<p>מתחילים ב${COMPASS[start]} וזזים ${k} ${k === 1 ? 'צעד' : 'צעדים'} ${clockwise ? 'בכיוון השעון' : 'נגד כיוון השעון'}.</p><p>מגיעים ל<b>${COMPASS[end]}</b>.</p>`,
  };
}

// ---------- definitions ----------
function defQuestion(rng) {
  const kind = pick(rng, KINDS);
  const v = ri(rng, 0, 2);
  const { options, answer } = kindOptions(rng, kind, (k) => classTag(kind, k));
  return {
    key: `an-def|${kind}|${v}`, type: 'choice', options, answer,
    prompt: `איזה סוג זווית מתואר כאן: ${DEF[kind][v]}?`, show: '',
    data: { kind },
    hints: [COMPARE_RULE, `הנה ארבעת הסוגים:${anglesLegend().svg}`, exampleOtherKind(rng, kind)],
    solution: `<p>${DEF[kind][v]} היא זווית <b>${NAME[kind]}</b>.</p>`,
  };
}

const TF = [
  { id: 'obtuse-bigger', text: 'זווית קהה גדולה מזווית ישרה.', truth: true, tiers: [1, 2], why: 'זווית קהה גדולה מ-90°, וזווית ישרה היא בדיוק 90°.' },
  { id: 'straight-obtuse', text: 'זווית שטוחה היא זווית קהה.', truth: false, tag: 'an-obtuse-straight', tiers: [1, 2, 3], why: 'זווית קהה קטנה מ-180°. זווית שטוחה היא בדיוק 180°, ולכן היא סוג נפרד.' },
  { id: 'acute-less', text: 'כל זווית חדה קטנה מ-90°.', truth: true, tiers: [1, 2], why: 'זאת ההגדרה של זווית חדה.' },
  { id: 'right-upright', text: 'זווית ישרה היא רק זווית שאחת מהזרועות שלה זקופה והשנייה שוכבת.', truth: false, tag: 'an-upright-only', tiers: [1, 2, 3], why: 'זווית ישרה נשארת ישרה בכל סיבוב. מה שחשוב הוא שהזרועות מאונכות.' },
  { id: 'long-arms', text: 'אם הזרועות של זווית ארוכות יותר, הזווית גדולה יותר.', truth: false, tag: 'an-long-arms', tiers: [1, 2, 3], why: 'הזרועות הן קווים שאפשר להאריך, והזווית היא הפתיחה ביניהן.' },
  { id: 'short-arms', text: 'זווית עם זרועות קצרות היא תמיד חדה.', truth: false, tag: 'an-long-arms', tiers: [2, 3], why: 'אורך הזרועות לא קובע את סוג הזווית. גם זווית קהה אפשר לצייר עם זרועות קצרות.' },
  { id: '179-obtuse', text: 'זווית של 179° היא זווית קהה.', truth: true, tiers: [2, 3], why: '179° גדולה מ-90° וקטנה מ-180°, ולכן היא קהה.' },
  { id: '180-line', text: 'זווית של 180° היא זווית ששתי זרועותיה על ישר אחד.', truth: true, tiers: [1, 2], why: 'זאת ההגדרה של זווית שטוחה.' },
  { id: '91-acute', text: 'זווית של 91° היא זווית חדה.', truth: false, tag: 'an-acute-obtuse', tiers: [2, 3], why: '91° גדולה מ-90°, ולכן היא קהה. חדה חייבת להיות קטנה מ-90°.' },
  { id: 'two-rights', text: 'שתי זוויות ישרות שמחברים יחד יוצרות זווית שטוחה.', truth: true, tiers: [2, 3], why: '<span class="num" dir="ltr">90° + 90° = 180°</span>, וזאת זווית שטוחה.' },
  { id: 'acute-bigger-obtuse', text: 'זווית חדה יכולה להיות גדולה מזווית קהה.', truth: false, tag: 'an-acute-obtuse', tiers: [1, 2, 3], why: 'כל זווית חדה קטנה מ-90°, וכל זווית קהה גדולה מ-90°. לכן החדה תמיד קטנה יותר.' },
  { id: 'right-perp', text: 'בזווית ישרה הזרועות מאונכות זו לזו.', truth: true, tiers: [1, 2], why: 'זאת ההגדרה של זווית ישרה.' },
  { id: 'rect-angles', text: 'בכל מלבן כל הזוויות ישרות.', truth: true, tiers: [1, 2, 3], why: 'זאת התכונה של מלבן: ארבע זוויות ישרות.' },
  { id: 'two-acutes', text: 'שתי זוויות חדות שמחברים יחד תמיד יוצרות זווית קהה.', truth: false, tiers: [3], why: 'למשל 20° + 30° = 50°, וזאת עדיין זווית חדה.' },
  { id: 'clock-3', text: 'מחוגי השעון בשעה 3:00 יוצרים זווית ישרה.', truth: true, tiers: [1, 2, 3], why: 'בשעה 3:00 אחד המחוגים מצביע על 12 והשני על 3, וזה בדיוק רבע סיבוב: 90°.' },
  { id: 'clock-6', text: 'מחוגי השעון בשעה 6:00 יוצרים זווית שטוחה.', truth: true, tiers: [1, 2, 3], why: 'בשעה 6:00 המחוגים מצביעים לכיוונים הפוכים, ושניהם על ישר אחד: 180°.' },
  { id: 'clock-5', text: 'מחוגי השעון בשעה 5:00 יוצרים זווית חדה.', truth: false, tag: 'an-acute-obtuse', tiers: [2, 3], why: 'בשעה 5:00 הזווית היא 150°, וזאת זווית קהה.' },
  { id: 'clock-1', text: 'מחוגי השעון בשעה 1:00 יוצרים זווית חדה.', truth: true, tiers: [2, 3], why: 'בשעה 1:00 הזווית היא 30°, וזאת זווית חדה.' },
];
function tfQuestion(rng, tier) {
  const s = pick(rng, TF.filter((x) => x.tiers.includes(tier)));
  const options = [{ label: 'נכון', ...(!s.truth ? { tag: s.tag || 'an-class-mixup' } : {}) }, { label: 'לא נכון' }];
  return {
    key: `an-tf|${s.id}`, type: 'choice', options, answer: s.truth ? 0 : 1,
    prompt: 'האם המשפט נכון?', show: `<p class="statement">${s.text}</p>`,
    data: { id: s.id, truth: s.truth },
    hints: [COMPARE_RULE, `הנה ארבעת הסוגים:${anglesLegend().svg}`, exampleOtherKind(rng, s.truth ? 'right' : 'obtuse')],
    solution: `<p>${s.truth ? 'המשפט נכון.' : 'המשפט לא נכון.'}</p><p>${s.why}</p>`,
  };
}

// ---------- drawing on a dot grid: draw an acute, right or obtuse angle ----------
// Drawn angles are never close to 90 degrees: acute is 10 to 80, obtuse is 100 to 170 (see drawCheck.js).
const AD = { cols: 8, rows: 6 };
const adInGrid = ([x, y]) => x >= 0 && x <= AD.cols && y >= 0 && y <= AD.rows;
const AD_NAME = { acute: 'חדה', right: 'ישרה', obtuse: 'קהה' };
const AD_ARMS = {
  1: [[1, 0], [0, 1], [-1, 0], [0, -1]],
  2: [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  3: [[2, 1], [1, 2], [2, -1], [1, -2], [-2, 1], [-1, 2], [-2, -1], [-1, -2], [1, 1], [-1, 1]],
};
const AD_WANT = { 1: ['right', 'acute', 'right'], 2: ['acute', 'obtuse', 'right'], 3: ['acute', 'obtuse', 'right'] };
const degBetween = (u, v) => (Math.atan2(Math.abs(u[0] * v[1] - u[1] * v[0]), u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;

// Every grid point that would make the wanted angle with the given arm.
function armChoices(V, arm, want) {
  const out = [];
  for (let x = 0; x <= AD.cols; x++) for (let y = 0; y <= AD.rows; y++) {
    const w = [x - V[0], y - V[1]];
    if ((w[0] || w[1]) && drawClass(degBetween(arm, w)) === want) out.push([x, y]);
  }
  return out;
}

function drawArm(rng, tier) {
  for (;;) {
    const d = pick(rng, AD_ARMS[tier]);
    const k = ri(rng, 2, tier === 3 ? 2 : 3);
    const want = pick(rng, AD_WANT[tier]);
    const V = [ri(rng, 1, AD.cols - 1), ri(rng, 1, AD.rows - 1)];
    const arm = [d[0] * k, d[1] * k];
    const A = [V[0] + arm[0], V[1] + arm[1]];
    if (!adInGrid(A)) continue;
    const goodLength = armChoices(V, arm, want).filter((q) => Math.hypot(q[0] - V[0], q[1] - V[1]) >= 2);
    if (goodLength.length < 2) continue;
    const Q = pick(rng, goodLength);
    const perp = [-arm[1], arm[0]];
    // the dashed line at 90 degrees to the given arm, as far as the grid goes
    let reach = 0;
    while (adInGrid([V[0] + perp[0] * (reach + 1), V[1] + perp[1] * (reach + 1)]) || adInGrid([V[0] - perp[0] * (reach + 1), V[1] - perp[1] * (reach + 1)])) reach += 1;
    const ends = [];
    for (const sgn of [1, -1]) {
      let m = 0;
      while (adInGrid([V[0] + sgn * perp[0] * (m + 1), V[1] + sgn * perp[1] * (m + 1)])) m += 1;
      if (m) ends.push(line(...V, V[0] + sgn * perp[0] * m, V[1] + sgn * perp[1] * m));
    }
    return makeDrawQuestion({
      key: `an-dr-arm|${V.join(',')}|${arm.join(',')}|${want[0]}`, cols: AD.cols, rows: AD.rows, fixed: [line(...V, ...A)], marks: [{ at: V, color: FIG_COLORS.blue }],
      prompt: `הקטע האדום הוא זרוע אחת של זווית, והקודקוד שלה הוא הנקודה הכחולה. סרטטי זרוע שנייה שיוצאת מהנקודה הכחולה, כך שתתקבל זווית ${AD_NAME[want]}.`,
      goal: { kind: 'angle', vertex: V, arm, want }, example: [line(...V, ...Q)],
      hints: (pic) => [
        'זווית חדה קטנה מ-90°. זווית ישרה היא בדיוק 90°, כמו פינה של דף. זווית קהה גדולה מ-90° וקטנה מ-180°. הזרוע השנייה יוצאת מהקודקוד, הנקודה הכחולה.',
        `הקו המקווקו מאונך לזרוע האדומה, ולכן הוא יוצר איתה זווית ישרה. זרוע שבין האדום לבין המקווקו נותנת זווית חדה, וזרוע שמעבר למקווקו נותנת זווית קהה:${pic(guide(ends, FIG_COLORS.green))}`,
        'זרוע שנמשכת לאורך הזרוע האדומה (לאותו כיוון או להפוך) אינה יוצרת זווית. צריך זרוע בכיוון אחר, שיוצאת מהנקודה הכחולה.',
      ],
      solution: (pic) => `<p>הזרוע השנייה יוצאת מהנקודה הכחולה ויוצרת זווית ${AD_NAME[want]} עם הזרוע האדומה:</p>${pic(solved([line(...V, ...Q)]))}`,
    });
  }
}

// From scratch: two arms from the marked point.
const AD_PAIRS = {
  acute: [[[3, 0], [2, 2]], [[0, 3], [2, 2]], [[3, 0], [3, 1]], [[2, 0], [2, 3]]],
  right: [[[3, 0], [0, 2]], [[2, 0], [0, 3]], [[2, 1], [-1, 2]], [[1, 1], [-1, 1]]],
  obtuse: [[[3, 0], [-2, 2]], [[2, 0], [-3, 1]], [[0, 3], [-2, -1]], [[2, 1], [-2, 1]]],
};
function drawTwoArms(rng) {
  for (;;) {
    const want = pick(rng, ['acute', 'right', 'obtuse']);
    const sym = ri(rng, 0, 7);
    const pair = pick(rng, AD_PAIRS[want]).map(SYMMETRIES[sym]);
    const V = [ri(rng, 1, AD.cols - 1), ri(rng, 1, AD.rows - 1)];
    const ends = pair.map((v) => [V[0] + v[0], V[1] + v[1]]);
    if (!ends.every(adInGrid)) continue;
    const example = ends.map((e) => line(...V, ...e));
    return makeDrawQuestion({
      key: `an-dr-two|${V.join(",")}|${want[0]}`, cols: AD.cols, rows: AD.rows, marks: [{ at: V, color: FIG_COLORS.blue }],
      prompt: `סרטטי זווית ${AD_NAME[want]} שהקודקוד שלה הוא הנקודה הכחולה: שני קווים שיוצאים מהנקודה הכחולה.`,
      goal: { kind: 'angle2', vertex: V, want }, example,
      hints: (pic) => [
        'זווית נוצרת משתי זרועות שיוצאות מאותה נקודה, הקודקוד. כאן הקודקוד הוא הנקודה הכחולה, ושתי הזרועות יוצאות ממנה.',
        `זווית ישרה היא כמו פינה של דף: זרוע אחת הולכת לאורך קו הרשת ושנייה מאונכת לה. חדה פתוחה פחות מזה, וקהה פתוחה יותר.${pic([])}`,
        'התחילי בזרוע אחת על קו הרשת, ואז בחרי נקודה לזרוע השנייה כך שהזווית תהיה בבירור חדה, ישרה או קהה, ולא קרובה ל-90°.',
      ],
      solution: (pic) => `<p>שתי הזרועות יוצאות מהנקודה הכחולה ויוצרות זווית ${AD_NAME[want]}:</p>${pic(solved(example))}`,
    });
  }
}

export const generators = [
  { skill: 'an-deg', name: 'סוג הזווית לפי מעלות', tiers: [1, 2, 3], make: degreesQuestion },
  { skill: 'an-draw', name: 'סוג הזווית בציור', tiers: [1, 2, 3], make: drawQuestion },
  { skill: 'an-cards', name: 'בחירת זוויות לפי תיאור', tiers: [1, 2, 3], make: cardsQuestion },
  { skill: 'an-cmp', name: 'השוואת שתי זוויות', tiers: [1, 2, 3], make: compareQuestion },
  { skill: 'an-count', name: 'ספירת זוויות בצורה', tiers: [1, 2, 3], make: countQuestion },
  { skill: 'an-def', name: 'הגדרות של זוויות', tiers: [1, 2], make: defQuestion },
  { skill: 'an-tf', name: 'נכון או לא נכון על זוויות', tiers: [1, 2, 3], make: tfQuestion },
  { skill: 'an-opp', name: 'זווית נגדית במרובע', tiers: [2, 3], make: oppQuestion },
  { skill: 'an-adj', name: 'זוויות סמוכות במרובע', tiers: [2, 3], make: adjQuestion },
  { skill: 'an-pairkind', name: 'נגדיות או סמוכות', tiers: [1, 2, 3], make: pairKindQuestion },
  { skill: 'an-pcount', name: 'ספירת זוגות של זוויות במרובע', tiers: [3], make: pairCountQuestion },
  { skill: 'an-compass', name: 'זווית בין כיוונים בשושנת הרוחות', tiers: [3], make: compassQuestion },
  { skill: 'an-turn', name: 'סיבוב בשושנת הרוחות', tiers: [3], make: turnQuestion },
  { skill: 'an-dr-arm', name: 'סרטוט זרוע שנייה של זווית', tiers: [1, 2, 3], draw: true, make: drawArm },
  { skill: 'an-dr-two', name: 'סרטוט זווית משתי זרועות', tiers: [3], draw: true, make: drawTwoArms },
];
