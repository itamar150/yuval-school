// Exam station 102, מסילת הקפיצות: the number line when a jump is NOT 1 (ticks 5, 10, 25 ... 100,000 apart).
// Value of a marked point, size of a jump, which segment a number lies in, filling the missing tick values.
import * as F from '../figures.js';
import { ri, pick, sample, ltr, num, fmt } from './kit.js';

export const learn = {
  text: `<p><b>שנתה</b> היא קו קטן שמסמן מקום על ישר המספרים. המרחק מכל שנתה לשנתה הבאה תמיד שווה.</p>
    <p>בכמה המספר גדל משנתה אחת לשנתה הבאה? זה גודל <b>הקפיצה</b>. הקפיצה לא תמיד 1: היא יכולה להיות 5, 100, 1,000 ועוד.</p>
    <p>כדי למצוא את הקפיצה בוחרים שני מספרים שכתובים על הישר, מחשבים את ההפרש ביניהם, ומחלקים במספר ה<b>רווחים</b> ביניהם. סופרים רווחים, לא שנתות.</p>
    <p>דוגמה: בין ${ltr('0')} ל-${ltr('500')} יש 5 רווחים, ולכן קפיצה אחת היא ${ltr('500 : 5 = 100')}.</p>`,
  figure: () => F.numberLine({ min: 0, max: 1000, step: 100, labelEvery: 5, width: 450, marks: [{ value: 300, label: 'א' }] }).svg,
};

export const tips = {
  'nl-jump-one': 'לא כל קפיצה היא 1. בדקי בכמה גדל המספר משנתה אחת לשנתה הבאה: חשבי את ההפרש בין שני מספרים כתובים וחלקי במספר הרווחים ביניהם.',
  'nl-count': 'סופרים רווחים ולא שנתות. בין שנתה לשנתה הבאה יש רווח אחד. כדי לקבל קפיצה מחלקים את ההפרש בין שני מספרים כתובים במספר הרווחים שביניהם.',
  'nl-edge': 'המספר קרוב לקצה של קטע. השווי אותו אל שני המספרים הכתובים בקצוות הקטע ובדקי: גדול מהראשון וקטן מהשני.',
};

const WIDTH = 450;
const METRICS = F.numberLineMetrics(WIDTH);
const SPAN = WIDTH - 2 * METRICS.padX;
const LETTERS = ['א', 'ב', 'ג', 'ד'];
const gaps = (k) => (k === 1 ? 'רווח אחד' : `${k} רווחים`);
const labelledCount = (n, le) => Math.floor((n - 1) / le) + 1;
// Do the written numbers fit side by side on the line?
const textWidth = (s) => [...s].reduce((w, ch) => w + (ch === ',' ? METRICS.comma : METRICS.digit), 0);
const fits = (min, step, n, le) => (labelledCount(n, le) - 1) * (textWidth(fmt(min + Math.floor((n - 1) / le) * le * step)) + 8) <= SPAN;
const draw = (min, step, n, le, extra = {}) => F.numberLine({ min, max: min + (n - 1) * step, step, labelEvery: le, width: WIDTH, ...extra });

// A starting number that keeps every written number on the line within 1,000,000, or null.
function pickMin(rng, step, n, le) {
  const room = Math.floor((1_000_000 - (n - 1) * step) / (step * le));
  return room < 0 ? null : ri(rng, 0, Math.min(room, 30)) * step * le;
}

// The same line with the gaps counted 0, 1, 2 ... between two written ticks: the visual aid.
function countAid(min, step, n, le, from, to, hide, redIdx) {
  const marks = [];
  for (let i = from; i <= to; i++) marks.push({ value: min + i * step, label: String(i - from), color: i === redIdx ? F.FIG_COLORS.red : F.FIG_COLORS.green });
  return draw(min, step, n, le, { marks, hide }).svg;
}

const EXAMPLES = [{ A: 0, B: 100, N: 5, k: 3 }, { A: 1000, B: 2000, N: 4, k: 1 }, { A: 200, B: 300, N: 4, k: 3 }, { A: 0, B: 50, N: 5, k: 2 }];
function example(step, answer) {
  const e = EXAMPLES.find((x) => (x.B - x.A) / x.N !== step && x.A + x.k * ((x.B - x.A) / x.N) !== answer) || EXAMPLES[0];
  const s = (e.B - e.A) / e.N;
  return `דוגמה: בישר שכתובים בו ${num(e.A)} ו-${num(e.B)}, ויש ${gaps(e.N)} ביניהם, קפיצה אחת היא ${ltr(`${fmt(e.B - e.A)} : ${e.N} = ${fmt(s)}`)}. הנקודה שרחוקה ${gaps(e.k)} מ-${num(e.A)} היא ${ltr(`${fmt(e.A)} + ${e.k} × ${fmt(s)} = ${fmt(e.A + e.k * s)}`)}.`;
}

// Wrong answers with a tag; a value equal to the answer is dropped, the first tag for a value wins.
function missesOf(answer, list) {
  const seen = new Set([answer]);
  const out = [];
  for (const [value, tag] of list) {
    if (value < 0 || !Number.isFinite(value) || seen.has(value)) continue;
    seen.add(value);
    out.push({ value, tag });
  }
  return out;
}

// ---------- the value of a marked point ----------
const VALUE_TIERS = {
  1: { steps: [5, 10, 50, 100, 500, 1000, 10000, 100000], shapes: [[4, 1], [5, 1], [6, 1]] },
  2: { steps: [5, 10, 25, 50, 100, 250, 500, 1000, 10000, 100000], shapes: [[7, 3], [9, 2], [9, 4], [11, 5]] },
  3: { steps: [25, 250, 500, 1000, 5, 50, 10000, 100000], shapes: [[11, 5], [9, 4], [13, 6], [11, 10]] },
};

function pointValue(rng, tier) {
  const cfg = VALUE_TIERS[tier];
  for (;;) {
    const step = pick(rng, cfg.steps);
    const [n, le] = pick(rng, cfg.shapes);
    const min = pickMin(rng, step, n, le);
    if (min === null || !fits(min, step, n, le)) continue;
    const spots = [];
    for (let j = 1; j <= n - 2; j++) if (le === 1 || j % le !== 0) spots.push(j);
    const j = pick(rng, spots);
    const v = (i) => min + i * step;
    const lj = le === 1 ? j - 1 : Math.floor(j / le) * le;
    const rj = le === 1 ? j + 1 : lj + le;
    const answer = v(j);
    const hide = le === 1 ? [answer] : [];
    const fig = draw(min, step, n, le, { marks: [{ value: answer, label: 'א' }], hide });
    return {
      key: `nl-value|${min}|${step}|${n}|${le}|${j}`, type: 'number', answer,
      prompt: 'איזה מספר מסומן בנקודה א?', show: fig.svg,
      misses: missesOf(answer, [[v(lj) + (j - lj), 'nl-jump-one'], [v(j - 1), 'nl-count'], [v(j + 1), 'nl-count']]),
      data: { points: fig.points, min, step, n, le, j },
      hints: [
        'קודם צריך לדעת מה גודל קפיצה אחת. מצאי שני מספרים כתובים על הישר, וחשבי בכמה הם שונים ובכמה רווחים בין השנתות הם רחוקים זה מזה.',
        `בין ${num(v(lj))} ל-${num(v(rj))} יש ${gaps(rj - lj)} שווים, וההפרש ביניהם הוא ${num(v(rj) - v(lj))}. חלקי את ההפרש במספר הרווחים כדי לקבל קפיצה אחת. המספרים שמעל הישר סופרים את הרווחים.` + countAid(min, step, n, le, lj, rj, hide, j),
        example(step, answer),
      ],
      solution: countAid(min, step, n, le, lj, rj, hide, j) + `<p>בין ${num(v(lj))} ל-${num(v(rj))} יש ${gaps(rj - lj)} שווים, ולכן קפיצה אחת היא ${ltr(`${fmt(v(rj) - v(lj))} : ${rj - lj} = ${fmt(step)}`)}.</p><p>הנקודה רחוקה ${gaps(j - lj)} מ-${num(v(lj))}: ${ltr(`${fmt(v(lj))} + ${j - lj} × ${fmt(step)} = ${fmt(answer)}`)}.</p>`,
    };
  }
}

// ---------- the size of one jump ----------
const JUMP_TIERS = {
  1: { steps: [5, 10, 50, 100, 500, 1000], shapes: [[5, 2], [7, 3], [4, 3]] },
  2: { steps: [5, 10, 25, 50, 100, 250, 500, 1000, 10000, 100000], shapes: [[9, 4], [11, 5], [6, 5], [9, 2]] },
  3: { steps: [25, 250, 5, 50, 500, 1000, 10000, 100000], shapes: [[11, 10], [13, 6], [9, 8], [11, 5]] },
};
const JUMP_PROMPTS = ['מה גודל הקפיצה משנתה אחת לשנתה הבאה?', 'כל השנתות על הישר רחוקות זו מזו באותו מרחק. בכמה גדל המספר מכל שנתה לשנתה שאחריה?'];

function jumpSize(rng, tier) {
  const cfg = JUMP_TIERS[tier];
  for (;;) {
    const step = pick(rng, cfg.steps);
    const [n, le] = pick(rng, cfg.shapes);
    const min = pickMin(rng, step, n, le);
    if (min === null || !fits(min, step, n, le)) continue;
    const A = min;
    const B = min + le * step;
    const D = B - A;
    const fig = draw(min, step, n, le);
    return {
      key: `nl-jump|${min}|${step}|${n}|${le}`, type: 'number', answer: step,
      prompt: pick(rng, JUMP_PROMPTS), show: fig.svg,
      misses: missesOf(step, [[1, 'nl-jump-one'], [D, 'nl-count'], [D / (le + 1), 'nl-count'], [D / (le - 1), 'nl-count'], [D / (le + 2), 'nl-count']].filter(([v]) => Number.isInteger(v))),
      data: { points: fig.points, min, step, n, le },
      hints: [
        'קפיצה היא ההפרש בין שנתה לשנתה שאחריה. שימי לב כמה רווחים יש בין שני המספרים הכתובים על הישר.',
        `בין ${num(A)} ל-${num(B)} יש ${gaps(le)} שווים, וההפרש ביניהם הוא ${num(D)}. חלקי את ההפרש במספר הרווחים. המספרים שמעל הישר סופרים את הרווחים.` + countAid(min, step, n, le, 0, le, [], -1),
        `דוגמה: אם כתובים בישר ${num(0)} ו-${num(100)} ויש 5 רווחים ביניהם, קפיצה אחת היא ${ltr('100 : 5 = 20')}.`,
      ],
      solution: countAid(min, step, n, le, 0, le, [], -1) + `<p>בין ${num(A)} ל-${num(B)} יש ${gaps(le)} שווים.</p><p>${ltr(`${fmt(D)} : ${le} = ${fmt(step)}`)}. הקפיצה היא <b>${fmt(step)}</b>.</p>`,
    };
  }
}

// ---------- which of four segments does the number lie in ----------
const SEGMENT_TIERS = { 1: [10, 50, 100, 500, 1000, 10000, 100000], 2: [5, 10, 25, 50, 100, 250, 500, 1000, 10000, 100000], 3: [25, 250, 500, 1000, 5, 10000, 50000, 100000] };
function whichSegment(rng, tier) {
  for (;;) {
    const step = pick(rng, SEGMENT_TIERS[tier]);
    const min = pickMin(rng, step, 5, 1);
    if (min === null || !fits(min, step, 5, 1)) continue;
    const seg = ri(rng, 0, 3);
    const sub = step < 100 ? 1 : step % 100 === 0 ? step / 100 : step / 50;
    let offset;
    if (tier === 1) offset = ri(rng, 3, 7) * (step / 10);
    else if (tier === 2) offset = ri(rng, 1, step / sub - 1) * sub;
    else offset = (rng() < 0.5 ? ri(rng, 1, 3) : step / sub - ri(rng, 1, 3)) * sub;
    if (offset <= 0 || offset >= step) continue;
    const v = (i) => min + i * step;
    const n = v(seg) + offset;
    const marks = LETTERS.map((letter, i) => ({ value: v(i) + step / 2, label: letter, color: F.FIG_COLORS.blue }));
    const fig = draw(min, step, 5, 1, { marks });
    const near = offset <= step * 0.2 ? seg - 1 : offset >= step * 0.8 ? seg + 1 : -1;
    const list = LETTERS.map((l, i) => (i === near ? { label: `קטע ${l}`, tag: 'nl-edge' } : { label: `קטע ${l}` }));
    const table = LETTERS.map((l, i) => `קטע ${l}: בין ${num(v(i))} ל-${num(v(i + 1))}`).join('<br>');
    return {
      key: `nl-segment|${min}|${step}|${n}`, type: 'choice', options: list, answer: seg,
      prompt: `האותיות א, ב, ג, ד מסמנות ארבעה קטעים על הישר. באיזה קטע נמצא המספר ${num(n)}?`, show: fig.svg,
      data: { points: fig.points, min, step, n, seg },
      hints: [
        'קראי את המספרים הכתובים על הישר. כל קטע מתחיל בשנתה אחת ונגמר בשנתה הבאה. בין אילו שני מספרים כתובים נמצא המספר?',
        `הנה הקצוות של כל קטע. בדקי באיזה קטע המספר גדול מהקצה השמאלי וקטן מהקצה הימני:<p>${table}</p>`,
        `דוגמה: אם קטע ב נמצא בין ${num(2000)} ל-${num(3000)}, אז ${num(2450)} נמצא בו, כי הוא גדול מ-${num(2000)} וקטן מ-${num(3000)}.`,
      ],
      solution: `<p>${table}</p><p>${num(n)} גדול מ-${num(v(seg))} וקטן מ-${num(v(seg + 1))}, ולכן הוא בקטע ${LETTERS[seg]}.</p>`,
    };
  }
}

// ---------- fill the missing tick values ----------
const FILL_TIERS = {
  1: { steps: [5, 10, 50, 100, 500, 1000, 10000, 100000], shapes: [[5, 1], [6, 1]], hides: 1 },
  2: { steps: [5, 10, 25, 50, 100, 250, 500, 1000, 10000, 100000], shapes: [[7, 2], [9, 2], [7, 3]], hides: 1 },
  3: { steps: [25, 250, 5, 50, 500, 1000, 10000, 100000], shapes: [[9, 2], [11, 2], [10, 3]], hides: 2 },
};

function fillMissing(rng, tier) {
  const cfg = FILL_TIERS[tier];
  for (;;) {
    const step = pick(rng, cfg.steps);
    const [n, le] = pick(rng, cfg.shapes);
    const min = pickMin(rng, step, n, le);
    if (min === null || !fits(min, step, n, le)) continue;
    const labelled = [];
    for (let i = le; i <= n - 1 - le; i += le) labelled.push(i);
    if (labelled.length < cfg.hides) continue;
    const hidden = sample(rng, labelled, cfg.hides).sort((a, b) => a - b);
    const v = (i) => min + i * step;
    const hide = hidden.map(v);
    const visible = [];
    for (let i = 0; i <= n - 1; i += le) if (!hidden.includes(i)) visible.push(i);
    // two written numbers that frame the first hidden one, to explain the jump from
    const lo = Math.max(...visible.filter((i) => i < hidden[0]));
    const hi = Math.min(...visible.filter((i) => i > hidden[0]));
    const marks = tier === 3 ? hidden.map((h, k) => ({ value: v(h), label: LETTERS[k] })) : [];
    const fig = draw(min, step, n, le, { marks, hide });
    const aid = countAid(min, step, n, le, lo, hi, hide, hidden[0]);
    const base = {
      key: `nl-fill|${min}|${step}|${n}|${le}|${hidden.join('-')}`,
      show: fig.svg, data: { points: fig.points, min, step, n, le, hidden },
      hints: [
        'בכל שנתה כתוב מספר, ובמקום החסר כתוב ?. קודם מצאי מה גודל קפיצה אחת, לפי שני מספרים כתובים שאפשר לקרוא.',
        `בין ${num(v(lo))} ל-${num(v(hi))} יש ${gaps(hi - lo)} שווים, וההפרש ביניהם הוא ${num(v(hi) - v(lo))}. חלקי את ההפרש במספר הרווחים. המספרים שמעל הישר סופרים את הרווחים.` + aid,
        example(step, v(hidden[0])),
      ],
      solution: aid + `<p>קפיצה אחת: ${ltr(`${fmt(v(hi) - v(lo))} : ${hi - lo} = ${fmt(step)}`)}.</p><p>${hidden.map((h, k) => `${tier === 3 ? `נקודה ${LETTERS[k]}: ` : ''}${ltr(`${fmt(v(lo))} + ${h - lo} × ${fmt(step)} = ${fmt(v(h))}`)}`).join('<br>')}</p>`,
    };
    if (hidden.length === 1) {
      const h = hidden[0];
      const left = Math.max(...visible.filter((i) => i < h));
      return {
        ...base, type: 'number', answer: v(h),
        prompt: 'אחת השנתות מסומנת בסימן שאלה. איזה מספר צריך להיות כתוב שם?',
        misses: missesOf(v(h), [[v(left) + 1, 'nl-jump-one'], [v(h - 1), 'nl-count'], [v(h + 1), 'nl-count']]),
      };
    }
    return {
      ...base, type: 'steps',
      steps: hidden.map((_, k) => ({ prompt: `איזה מספר צריך להיות כתוב בנקודה ${LETTERS[k]}?`, type: 'number' })),
      answer: hidden.map(v),
      prompt: 'בשתי שנתות על הישר חסר המספר, והן מסומנות ב-א וב-ב. כתבי את המספר שחסר בכל אחת מהן.',
    };
  }
}

export const generators = [
  { skill: 'nl-value', name: 'ערך של נקודה על הישר', tiers: [1, 2, 3], make: pointValue },
  { skill: 'nl-jump', name: 'גודל הקפיצה בישר', tiers: [1, 2, 3], make: jumpSize },
  { skill: 'nl-segment', name: 'באיזה קטע נמצא המספר', tiers: [1, 2, 3], make: whichSegment },
  { skill: 'nl-fill', name: 'השלמת מספרים חסרים בישר', tiers: [1, 2, 3], make: fillMissing },
];
