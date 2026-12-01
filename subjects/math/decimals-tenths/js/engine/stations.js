// The 8 stations: item generators, round composition, answer checking, mistake diagnosis and feedback texts.
// No DOM here. Every number is a whole count of tenths (see tenths.js).
import { fmt, parse, signOf, FORMAT_NOTES } from './tenths.js';
import { mulberry32 } from './rng.js';
import { N, EX, F, tc, vtc, wc, parts, ticks, nbsp } from './text.js';
import { wordsOf, phrase, makeTiles, diagnoseWords, isReversal } from './words.js';
import { WORKSHEET, INSTR, PROBLEM_TEXT } from './worksheet.js';

export const STATIONS = [
  { id: 'words', name: 'קוראים וכותבים במילים' },
  { id: 'pictures', name: 'ציורים של עשיריות' },
  { id: 'line', name: 'ישר המספרים' },
  { id: 'fractions', name: 'שבר פשוט ומספר עשרוני' },
  { id: 'compare', name: 'גדול, קטן או שווה' },
  { id: 'between', name: 'מספר באמצע' },
  { id: 'problems', name: 'בעיות מילוליות (בונוס)' },
];
export const MOCK = { id: 'mock', name: 'בוחן ניסיון' };
export const ROUND_SIZE = { words: 8, pictures: 8, line: 8, fractions: 8, compare: 8, between: 8, problems: 4 };
export const REMINDER_PLAIN = 'תזכורת קצרה: כאשר מחלקים שלם אחד ל-10 חלקים שווים, כל חלק נקרא עשירית. את העשירית ניתן לכתוב כשבר פשוט 1/10 או כמספר עשרוני 0.1. הספרה שמשמאל לנקודה העשרונית מציינת שלמים, והספרה שמימין לנקודה מציינת עשיריות.';
export const reminderHtml = () => `תזכורת קצרה: כאשר מחלקים שלם אחד ל-10 חלקים שווים, כל חלק נקרא עשירית. את העשירית ניתן לכתוב כשבר פשוט ${F(1)} או כמספר עשרוני ${N('0.1')}. הספרה שמשמאל לנקודה העשרונית מציינת שלמים, והספרה שמימין לנקודה מציינת עשיריות.`;

export const PRAISE = ['נכון!', 'מצוין!', 'כל הכבוד!'];

/** stars from first-try count: 60% one, 80% two, 100% three */
export const starsFor = (correct, n) => (n === 0 ? 0 : correct === n ? 3 : correct * 5 >= n * 4 ? 2 : correct * 5 >= n * 3 ? 1 : 0);

// ---------------------------------------------------------------- word problems
const PROBLEMS = {
  1: { op: '+', unit: 'ש"ח', sentence: 'נועם שילם בסך הכול {r}' },
  2: { op: '+', unit: 'מטר', sentence: 'האורך הכולל של שני הסרטים הוא {r}' },
  3: { op: '-', unit: 'ליטר', sentence: 'בבקבוק נשארו {r}', tail: ' מים' },
  4: { op: '+', unit: 'ק"ג', text: 'יונתן קנה {a} ק"ג תפוחים ו-{b} ק"ג אגסים. כמה ק"ג פירות קנה בסך הכול?', sentence: 'יונתן קנה בסך הכול {r}', tail: ' פירות' },
  5: { op: '-', unit: 'מטר', text: 'לדנה היה חבל באורך {a} מטר. היא גזרה ממנו {b} מטר. כמה מטר נשארו מהחבל?', sentence: 'נשארו מהחבל {r}' },
  6: { op: '-', unit: 'ש"ח', text: 'לשירה היו {a} ש"ח. היא קנתה מחק ב-{b} ש"ח. כמה כסף נשאר לה?', sentence: 'לשירה נשארו {r}' },
};
const withNumbers = (tpl, a, b) =>
  (PROBLEM_TEXT[tpl] || PROBLEMS[tpl].text)
    .replace(/\{(a|b)\}( ש"ח| מטר| ליטר| ק"ג)/g, (m, k, unit) => `${N(fmt(k === 'a' ? a : b))}${nbsp}${unit.trim()}`);
const sentenceWith = (tpl, numHtml) => {
  const p = PROBLEMS[tpl];
  return `${p.sentence.replace('{r}', `${numHtml}${nbsp}${p.unit}`)}${p.tail || ''}.`;
};
/** Three full-sentence answers: the right one and two MATH mistakes (never the right number in another form: no bare number, no missing unit).
 *  '+': the other operation (|a-b|) and a counting slip (r+-1). '-': the other operation (a+b) and a counting slip. */
export function problemOptions(tpl, a, b, op, r, rng) {
  const num = (t) => N(fmt(t));
  const sent = (t) => sentenceWith(tpl, num(t));
  const taken = new Set([r]);
  const pickFrom = (cands) => { const v = cands.find((c) => c > 0 && c <= 59 && !taken.has(c)); if (v !== undefined) taken.add(v); return v; }; // up to 5.9, the top of the material
  const other = op === '+' ? (a !== b ? Math.abs(a - b) : null) : a + b; // the other operation (equal parts: nothing to subtract)
  const list = [{ html: sent(r), kind: 'correct' }];
  if (other !== null && pickFrom([other]) !== undefined) list.push({ html: sent(other), kind: 'wrong-op' });
  while (list.length < 3) list.push({ html: sent(pickFrom([r + 1, r - 1, r + 2, r - 2, r + 3, r - 3])), kind: 'wrong-count' });
  return rng.shuffle(list);
}

// ---------------------------------------------------------------- items
const cellsFor = (shape, t, fill, seed) => {
  const total = shape === 'two' ? 20 : 10;
  const painted = new Array(total).fill(false);
  const make = (offset, count) => {
    if (fill === 'run') { for (let i = 0; i < count; i += 1) painted[offset + i] = true; return; }
    const order = mulberry32(seed + offset).shuffle([...Array(10).keys()]);
    for (let i = 0; i < count; i += 1) painted[offset + order[i]] = true;
  };
  if (shape === 'two') { make(0, 10); make(10, t - 10); } else make(0, t);
  return painted;
};

export const keyOf = (s) => {
  switch (s.type) {
    case 'w2n': case 'n2w': return `w:${s.t}`;
    case 'pic-id': return `pid:${s.shape}:${s.t}`;
    case 'pic-color': return `pc:${s.t}`;
    case 'lp': return `lp:${s.t}`;
    case 'lr': return `lr:${s.t}`;
    case 'lf': return `lf:${[...s.hints].sort((x, y) => x - y).join(',')}:${[...s.blanks].sort((x, y) => x - y).join(',')}`;
    case 'd2f': return `d2f:${s.d}`;
    case 'f2d': return `f2d:${s.d}`;
    case 'cmp': return `cmp:${[s.a.text, s.b.text].sort().join(':')}`;
    case 'between': return `bt:${s.a}:${s.b}`;
    case 'problem': return `pr:${s.tpl}:${s.a}:${s.b}`;
    default: throw new Error(`unknown type ${s.type}`);
  }
};

const STATION_OF = {
  w2n: 'words', n2w: 'words', 'pic-id': 'pictures', 'pic-color': 'pictures', lp: 'line', lr: 'line', lf: 'line',
  d2f: 'fractions', f2d: 'fractions', cmp: 'compare', between: 'between', problem: 'problems',
};
const INSTR_OF = { w2n: 10, n2w: 11, 'pic-id': 1, 'pic-color': 2, lp: 3, lr: 'read', lf: 'lf', d2f: 5, f2d: 6, cmp: 7, between: 8, problem: 9 };

/** Turns a spec into a playable item. rng only decides shuffles (tile order, option order, scattered cells). */
export function buildItem(spec, rng) {
  const item = { ...spec, key: keyOf(spec), station: STATION_OF[spec.type], instruction: INSTR[INSTR_OF[spec.type]], phases: 1 };
  switch (spec.type) {
    case 'n2w': Object.assign(item, makeTiles(spec.t, rng)); break;
    case 'pic-id': item.cells = cellsFor(spec.shape, spec.t, spec.fill, spec.seed ?? rng.int(0, 2 ** 30)); break;
    case 'pic-color': item.strips = spec.shape === 'two' ? 2 : 1; break;
    case 'problem': {
      const p = PROBLEMS[spec.tpl];
      item.op = p.op;
      item.r = p.op === '+' ? spec.a + spec.b : spec.a - spec.b;
      item.options = problemOptions(spec.tpl, spec.a, spec.b, p.op, item.r, rng);
      item.phases = 2;
      item.story = withNumbers(spec.tpl, spec.a, spec.b);
      break;
    }
    default: break;
  }
  return item;
}

// ---------------------------------------------------------------- generators
const wholeThenTenth = (rng) => (rng.chance(0.4) ? 0 : rng.int(1, 5)) * 10 + rng.int(1, 9);
/** Every valid "fill the missing numbers" item: 5 ticks, 2 given and 3 blank. Ticks are 3+ apart, 2+ away from 0/1/2,
 *  and the blanks include one before 1 and one after 1. Built by enumeration, so a solution always exists. */
const LF_ITEMS = (() => {
  const cand = [2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18];
  const out = [];
  const pick = (from, chosen) => {
    if (chosen.length === 5) {
      for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) {
        const blanks = chosen.filter((_, k) => k !== i && k !== j);
        if (blanks.some((t) => t < 10) && blanks.some((t) => t > 10)) out.push({ type: 'lf', hints: [chosen[i], chosen[j]], blanks });
      }
      return;
    }
    for (let k = from; k < cand.length; k += 1) if (!chosen.length || cand[k] - chosen[chosen.length - 1] >= 3) pick(k + 1, [...chosen, cand[k]]);
  };
  pick(0, []);
  return out;
})();
/** level 3 of the line: the same ticks, but only ONE number is given (3 boxes to fill, 4 ticks in all) */
const LF1_ITEMS = (() => {
  const cand = [2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18];
  const out = [];
  const pick = (from, chosen) => {
    if (chosen.length === 4) {
      for (let i = 0; i < 4; i += 1) {
        const blanks = chosen.filter((_, k) => k !== i);
        if (blanks.some((t) => t < 10) && blanks.some((t) => t > 10)) out.push({ type: 'lf', hints: [chosen[i]], blanks });
      }
      return;
    }
    for (let k = from; k < cand.length; k += 1) if (!chosen.length || cand[k] - chosen[chosen.length - 1] >= 3) pick(k + 1, [...chosen, cand[k]]);
  };
  pick(0, []);
  return out;
})();
// ---- numbers by level (QUIZ-004). No level = the original generators (the mock test and the worksheet use those).
export const swapDigits = (t) => (t % 10) * 10 + Math.floor(t / 10); // 25 -> 52
export const trapT = (rng) => { for (;;) { const W = rng.int(1, 5); const d = rng.int(1, 5); if (W !== d) return W * 10 + d; } }; // 2.5 and 5.2 are both fine numbers
const LV3_WORDS = [11, 22, 33, 44, 55, 18, 19, 28, 29, 38, 39, 48, 49, 58, 59, 12, 21, 13, 31, 14, 41, 15, 51, 23, 32, 34, 43, 45, 54, 35, 53, 24, 42, 25, 52];
const wordsT = (rng, level) => {
  if (level === 1) return (rng.chance(0.2) ? 0 : rng.int(1, 5)) * 10 + rng.int(1, 9); // fewer 0.x
  if (level === 2) return rng.chance(0.7) ? trapT(rng) : wholeThenTenth(rng);
  if (level === 3) return rng.pick(LV3_WORDS); // 1.1, 2.2, 4.4, 5.9, ...
  return wholeThenTenth(rng);
};
// a tick of the line (1..19, never 10); level 2 mostly above 1, level 3 right next to 1
const tickT = (rng, level) => {
  if (level === 2) return rng.chance(0.7) ? rng.int(11, 19) : rng.int(1, 9);
  if (level === 3) return rng.pick([7, 8, 9, 11, 12, 13]);
  const t = rng.int(level === 1 ? 2 : 1, 18); return t >= 10 ? t + 1 : t;
};
// level 3 of the fractions: mostly the digits that get mixed up (1 and 9, 2 and 8)
const fracD = (rng, level) => (level === 3 && rng.chance(0.75) ? rng.pick([1, 9, 2, 8]) : rng.int(1, 9));
const GEN = {
  w2n: (rng, force, level) => ({ type: 'w2n', t: wordsT(rng, level) }),
  n2w: (rng, force, level) => ({ type: 'n2w', t: wordsT(rng, level) }),
  'pic-id': (rng, force, level) => {
    const twoP = level === 3 ? 1 : level === 2 ? 0.6 : null;
    const shape = twoP === null ? rng.pick(['strip', 'rect', 'two']) : (rng.chance(twoP) ? 'two' : rng.pick(['strip', 'rect']));
    const t = shape === 'two' ? (level === 3 ? rng.int(11, 19) : rng.int(11, 20)) : rng.int(1, 10);
    return { type: 'pic-id', shape, t, fill: level ? 'scatter' : rng.chance(0.5) ? 'run' : 'scatter', seed: rng.int(0, 2 ** 30) }; // levels: no easy "run" pictures
  },
  'pic-color': (rng, force, level) => {
    const twoP = level === 3 ? 1 : level === 2 ? 0.6 : 0.5;
    return rng.chance(twoP) ? { type: 'pic-color', t: level === 3 ? rng.int(11, 19) : rng.int(11, 20), shape: 'two' } : { type: 'pic-color', t: rng.int(1, 10), shape: 'one' };
  },
  lp: (rng, force, level) => ({ type: 'lp', t: tickT(rng, level) }),
  lr: (rng, force, level) => ({ type: 'lr', t: tickT(rng, level) }),
  d2f: (rng, force, level) => ({ type: 'd2f', d: fracD(rng, level) }),
  f2d: (rng, force, level) => ({ type: 'f2d', d: fracD(rng, level) }),
  lf: (rng, force, level) => { const it = rng.pick(level === 3 ? LF1_ITEMS : LF_ITEMS); return { ...it, hints: [...it.hints], blanks: [...it.blanks] }; }, // copies: items never share the table's arrays
  /** a simple fraction n/10 against a decimal; force 'eq' = the same value */
  cmpf: (rng, force, level) => {
    const n = rng.int(1, 9);
    const frac = { t: n, text: `${n}/10`, frac: n };
    const dec = (t) => ({ t, text: fmt(t) });
    let d;
    if (force === 'eq' || (!force && rng.chance(level === 3 ? 1 / 6 : 1 / 3))) d = dec(n);
    else {
      const trap = n >= 2 && rng.chance(0.4); // 7/10 against 1.2: the numerator is bigger than the tenths digit, yet the decimal is bigger
      for (;;) {
        const t = trap ? rng.int(11, 10 + n - 1) : (rng.chance(level === 3 ? 0.35 : 2 / 3) ? rng.int(1, 9) : rng.int(11, 19)); // level 3: more of them against 1.x
        if (t !== n && t !== 10) { d = dec(t); break; }
      }
    }
    const pair = rng.chance(0.5) ? [frac, d] : [d, frac];
    return { type: 'cmp', a: pair[0], b: pair[1] };
  },
  cmp: (rng, force, level) => {
    // cut points of the pair kinds: same whole | trap | whole against decimal | identical | W against W.0
    const cuts = level === 1 ? [0.3, 0.6, 0.75, 0.87] : level === 2 ? [0.3, 0.75, 0.85, 0.93] : level === 3 ? [0.3, 0.65, 0.9, 0.95] : [0.25, 0.5, 0.7, 0.85];
    const side = (p, q) => (rng.chance(0.5) ? [p, q] : [q, p]);
    const mk = ([a, b]) => ({ type: 'cmp', a: { t: a.t, text: a.text }, b: { t: b.t, text: b.text } });
    const dec = (t) => ({ t, text: fmt(t) });
    const r = rng();
    if (r < cuts[0]) { // same whole, different tenths
      const W = rng.int(0, 4); const d1 = rng.int(1, 9); let d2 = rng.int(1, 9); while (d2 === d1) d2 = rng.int(1, 9);
      return mk(side(dec(W * 10 + d1), dec(W * 10 + d2)));
    }
    if (r < cuts[1]) { // trap: the smaller number has the bigger tenths digit
      const W1 = rng.int(0, 3); const W2 = rng.int(W1 + 1, 4); const d2 = rng.int(1, 8); const d1 = rng.int(d2 + 1, 9);
      return mk(side(dec(W1 * 10 + d1), dec(W2 * 10 + d2)));
    }
    if (r < cuts[2]) { // whole number against a decimal
      const W = rng.int(1, 5); let t = rng.int(1, 49); while (t % 10 === 0) t = rng.int(1, 49);
      return mk(side({ t: W * 10, text: String(W) }, dec(t)));
    }
    if (r < cuts[3]) { // identical
      let t = rng.int(1, 49); while (t % 10 === 0) t = rng.int(1, 49);
      return mk([dec(t), dec(t)]);
    }
    const W = rng.int(1, 5); // W against W.0
    return mk(side({ t: W * 10, text: String(W) }, { t: W * 10, text: `${W}.0` }));
  },
  between: (rng, force, level) => {
    const g = level === 1 ? rng.pick([3, 4]) : level ? 2 : rng.pick([2, 3, 4]);
    if (force) {
      const W = rng.int(1, 5); const r = rng.int(1, g - 1);
      const a = W * 10 - r; return { type: 'between', a, b: a + g };
    }
    for (;;) { const a = rng.int(1, 55); if (a + g <= 59) return { type: 'between', a, b: a + g }; }
  },
  problem: (rng, force, level) => {
    const tpl = rng.int(1, 6);
    const add = PROBLEMS[tpl].op === '+';
    // level 1 is a little harder than the original draw: no 0.1 at all, a sum may cross 1, a difference is at least 0.2 apart
    if (level === 1 && add) return { type: 'problem', tpl, a: rng.int(2, 9), b: rng.int(2, 9) };
    if (level === 1) { const a = rng.int(4, 9); return { type: 'problem', tpl, a, b: rng.int(2, a - 2) }; }
    if (level === 2 && add) { const a = rng.int(2, 9); return { type: 'problem', tpl, a, b: rng.int(Math.max(2, 11 - a), 9) }; } // the sum crosses 1 (0.7 + 0.6)
    if (level === 2) { const a = rng.int(6, 9); return { type: 'problem', tpl, a, b: rng.int(2, a - 3) }; } // bigger numbers, e.g. 0.9 - 0.4
    if (level === 3) { // numbers with a whole: 1.2 + 0.5, and 1.2 - 0.5 (the difference goes below 1)
      if (add) return { type: 'problem', tpl, a: rng.int(11, 19), b: rng.int(1, 9) };
      const a = rng.int(11, 18); return { type: 'problem', tpl, a, b: rng.int(Math.max(2, a - 9), 9) };
    }
    if (add) return { type: 'problem', tpl, a: rng.int(1, 9), b: rng.int(1, 9) };
    const a = rng.int(2, 9); return { type: 'problem', tpl, a, b: rng.int(1, a - 1) };
  },
};
export const crosses = (a, b) => { for (let W = 1; W <= 6; W += 1) if (a < W * 10 && W * 10 < b) return true; return false; };

function draw(type, rng, used, force, level, avoid, lastRound) {
  for (let i = 0; i < 600; i += 1) {
    const spec = GEN[type](rng, force, level);
    if (force && type === 'between' && !crosses(spec.a, spec.b)) continue;
    const k = keyOf(spec);
    if (avoid && i < 250 && avoid.has(k)) continue; // first try: nothing from the last rounds
    if (lastRound && i < 500 && lastRound.has(k)) continue; // small pools: at least nothing from the round just played
    if (type !== 'problem' && used.has(k)) continue;
    if (type === 'problem' && [...used].some((u) => u.startsWith(`pr:${spec.tpl}:`))) continue; // different template each time
    used.add(k);
    if (type === 'w2n' || type === 'n2w') used.add(`w:${spec.t}`);
    return spec;
  }
  throw new Error(`could not generate a unique ${type}`);
}

const PLAN = {
  words: [['w2n', 4], ['n2w', 4]],
  pictures: [['pic-id', 4], ['pic-color', 4]],
  line: [['lp', 4], ['lr', 2], ['lf', 2]],
  fractions: [['d2f', 4], ['f2d', 4]],
  compare: [['cmp', 6], ['cmpf', 2]],
  between: [['between', 8]],
  problems: [['problem', 4]],
};
/** the mix of question types per level (QUIZ-004); level 1 is a little harder than the old rounds, each level harder than the one before */
const LEVEL_PLAN = {
  1: PLAN,
  2: { ...PLAN, words: [['w2n', 3], ['n2w', 5]], line: [['lp', 3], ['lr', 2], ['lf', 3]], compare: [['cmp', 5], ['cmpf', 3]] },
  3: { ...PLAN, words: [['w2n', 2], ['n2w', 6]], line: [['lp', 3], ['lr', 2], ['lf', 3]], compare: [['cmp', 4], ['cmpf', 4]] },
};

/** A practice round of a station. opts: level 1..3 (default 1) and recent = keys of the questions of the last rounds (they are not repeated while there is anything else). */
export function practiceRound(stationId, seed, { level = 1, recent = [] } = {}) {
  const rng = mulberry32(seed);
  const used = new Set();
  const avoid = new Set(recent);
  const lastRound = new Set(recent.slice(-(ROUND_SIZE[stationId] || 8))); // recent is newest-last
  const plan = LEVEL_PLAN[level] || PLAN;
  let specs = [];
  const take = (type, force) => draw(type, rng, used, force, level, avoid, lastRound);
  if (stationId === 'words' && level === 2) { // reversal traps come in pairs: 2.5 and 5.2 in the same round
    for (let i = 0; i < 2; i += 1) {
      let t; let tries = 0;
      do { t = trapT(rng); tries += 1; } while ((used.has(`w:${t}`) || used.has(`w:${swapDigits(t)}`) || (tries < 100 && (avoid.has(`w:${t}`) || avoid.has(`w:${swapDigits(t)}`)))) && tries < 200);
      const [x, y] = [t, swapDigits(t)];
      used.add(`w:${x}`); used.add(`w:${y}`);
      specs.push({ type: i === 0 ? 'w2n' : 'n2w', t: x }, { type: i === 0 ? 'n2w' : 'w2n', t: y });
    }
  }
  if (stationId === 'fractions' && level === 2) { // 0.5 and 5/10 are in every round, in one of the two directions
    const dirs = ['d2f', 'f2d'].filter((ty) => !avoid.has(`${ty}:5`));
    specs.push({ type: rng.pick(dirs.length ? dirs : ['d2f', 'f2d']), d: 5 });
    used.add('d2f:5'); used.add('f2d:5');
  }
  const have = (type) => specs.filter((s) => s.type === type).length;
  for (const [type, n] of plan[stationId]) {
    if (type === 'between') {
      if (level === 3) { // two apart: across a whole (1.9 _ 2.1), with a whole as an end (0.8 _ 1, 1 _ 1.2), and next to the ends of the line
        const crossing = [9, 19, 29, 39, 49].map((a) => ({ type: 'between', a, b: a + 2 }));
        const wholeEnd = [8, 18, 28, 38, 48, 10, 20, 30, 40, 50].map((a) => ({ type: 'between', a, b: a + 2 }));
        const edges = [[1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [54, 56], [55, 57], [56, 58], [57, 59]].map(([a, b]) => ({ type: 'between', a, b }));
        // the questions of the last rounds come last in line
        const pool = (list, k) => { const fresh = rng.shuffle(list.filter((s) => !avoid.has(keyOf(s)))); const old = rng.shuffle(list.filter((s) => avoid.has(keyOf(s)) && !lastRound.has(keyOf(s)))); const last = rng.shuffle(list.filter((s) => lastRound.has(keyOf(s)))); return [...fresh, ...old, ...last].slice(0, k); };
        specs.push(...rng.shuffle([...pool(crossing, 2), ...pool(wholeEnd, 3), ...pool(edges, 3)]));
        continue;
      }
      const forced = [];
      const nForced = level === 2 ? 2 : 3;
      for (let i = 0; i < nForced; i += 1) forced.push(take('between', true));
      const rest = [];
      for (let i = nForced; i < n; i += 1) rest.push(take('between', false));
      specs.push(...rng.shuffle([...forced, ...rest]));
    } else for (let i = have(type); i < n; i += 1) specs.push(take(type, type === 'cmpf' && i === 0 ? 'eq' : false)); // the first fraction-vs-decimal pair is always an equal one
  }
  if (stationId === 'words' || stationId === 'compare' || (stationId === 'fractions' && level >= 2)) specs = rng.shuffle(specs);
  return specs.map((s) => buildItem(s, rng));
}

/** The teacher's worksheet items of one station, in the order of the sheet. */
export function worksheetRound(stationId, seed = 1) {
  const rng = mulberry32(seed);
  const out = [];
  for (const group of WORKSHEET.filter((g) => g.station === stationId)) {
    group.items.forEach((spec, i) => {
      const item = buildItem(spec, rng);
      Object.assign(item, { q: group.q, part: group.part || null, indexInQ: i + 1, instruction: group.instruction });
      out.push(item);
    });
  }
  return out;
}
export const worksheetCount = (stationId) => worksheetRound(stationId).length;

export const MOCK_PLAN = [
  { station: 'words', parts: [['w2n', 2], ['n2w', 2]] },
  { station: 'pictures', parts: [['pic-id', 2], ['pic-color', 1]] },
  { station: 'line', parts: [['lp', 2], ['lf', 1]] },
  { station: 'fractions', parts: [['d2f', 2], ['f2d', 2]] },
  { station: 'compare', parts: [['cmp', 3], ['cmpf', 1]] },
  { station: 'between', parts: [['between', 2]] },
];
/** 20 items in the order of the teacher's topics, plus one bonus word problem as the last item. */
export function mockRound(seed) {
  const rng = mulberry32(seed);
  const used = new Set();
  const out = [];
  for (const sec of MOCK_PLAN) {
    let items = [];
    for (const [type, n] of sec.parts) for (let i = 0; i < n; i += 1) items.push({ ...buildItem(draw(type, rng, used, false), rng), section: sec.station });
    if (sec.station === 'compare') items = rng.shuffle(items); // the fraction-vs-decimal pair is not always last
    out.push(...items);
  }
  out.push({ ...buildItem(draw('problem', rng, used, false), rng), section: 'problems', bonus: true });
  return out;
}

// ---------------------------------------------------------------- answers
const num = (t) => N(fmt(t));
const tickAnswer = (item) => item.t;

/** The correct answer in the shape the widgets produce. */
export function solution(item, phase = 0) {
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': return fmt(item.t);
    case 'n2w': return wordsOf(item.t);
    case 'pic-color': return Array.from({ length: item.strips * 10 }, (_, i) => (item.strips === 2 ? (i < 10 || i - 10 < item.t - 10) : i < item.t));
    case 'lp': return tickAnswer(item);
    case 'lf': return item.blanks.map((t) => fmt(t));
    case 'd2f': return String(item.d);
    case 'f2d': return fmt(item.d);
    case 'cmp': return signOf(item.a.t, item.b.t);
    case 'between': return fmt(item.a + 1);
    case 'problem': return phase === 0 ? { n1: item.a, op: item.op, n2: item.b, res: fmt(item.r) } : item.options.findIndex((o) => o.kind === 'correct');
    default: throw new Error(item.type);
  }
}

/** A few answers that must be rejected (used by tests). */
export function wrongAnswers(item, phase = 0) {
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': return [fmt(item.t + 1), fmt(item.t - 1 < 0 ? item.t + 2 : item.t - 1), '0'].filter((x) => parse(x).t !== item.t);
    case 'n2w': return [[], wordsOf(item.t).slice().reverse(), wordsOf(item.t).slice(0, -1)].filter((r) => !diagnoseWords(item.t, r).ok); // 0.1 reversed is a right reading
    case 'pic-color': return [new Array(item.strips * 10).fill(false).map((_, i) => i < (item.t === 1 ? 2 : item.t - 1)), new Array(item.strips * 10).fill(false)];
    case 'lp': return [item.t + 1, Math.max(0, item.t - 1), 0].filter((x) => x !== item.t);
    case 'lf': return [item.blanks.map((t) => fmt(t + 1)), [fmt(item.blanks[0]), fmt(item.blanks[1] + 1), fmt(item.blanks[2] + 1)]];
    case 'd2f': return [String(item.d === 9 ? 1 : item.d + 1), '10'];
    case 'f2d': return [fmt(item.d * 10), fmt(item.d + 1 > 9 ? 1 : item.d + 1), '1'];
    case 'cmp': return ['<', '=', '>'].filter((s) => s !== signOf(item.a.t, item.b.t));
    case 'between': return [fmt(item.a), fmt(item.b), fmt(item.a - 1 < 0 ? 0 : item.a - 1), fmt(item.b + 1), fmt(item.b + 5)];
    case 'problem': {
      if (phase === 1) return item.options.map((o, i) => (o.kind === 'correct' ? -1 : i)).filter((i) => i >= 0);
      const good = solution(item, 0);
      // the wrong result comes first: it is the one mistake whose box can be edited again (a right sign is green and stays)
      return [{ ...good, res: fmt(item.r + 1) }, { ...good, op: good.op === '+' ? '-' : '+' }, ...(item.op === '-' ? [{ ...good, n1: item.b, n2: item.a }] : [])];
    }
    default: return [];
  }
}

/** { status: 'correct' | 'wrong' | 'format', note?, kind? } */
export function evaluate(item, answer, phase = 0) {
  const typedOrT = (v) => (typeof v === 'number' ? { ok: true, t: v } : v === null || v === undefined || v === '' ? { ok: false, status: 'wrong', kind: 'operands' } : typed(v));
  const typed = (s) => {
    const p = parse(s);
    if (p.ok) return p;
    return { ok: false, status: 'format', note: FORMAT_NOTES[p.reason] || FORMAT_NOTES.bad, reason: p.reason };
  };
  const yes = { status: 'correct' };
  const no = (kind) => ({ status: 'wrong', kind });
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': {
      const p = typed(answer); if (!p.ok) return p;
      return p.t === item.t ? yes : no(isReversal(item.t, p.t) ? 'reversal' : 'value');
    }
    case 'f2d': { const p = typed(answer); if (!p.ok) return p; return p.t === item.d ? yes : no('value'); }
    case 'd2f': return /^[0-9]$/.test(answer) && Number(answer) === item.d ? yes : no('value');
    case 'n2w': { const d = diagnoseWords(item.t, answer); return d.ok ? yes : no(d.reason); }
    case 'pic-color': {
      const k = answer.filter(Boolean).length;
      return k === item.t ? yes : { status: 'wrong', kind: 'count', k };
    }
    case 'lp': return answer === item.t ? yes : no('value');
    case 'lf': {
      if (!Array.isArray(answer) || answer.length !== item.blanks.length) return no('value');
      const ps = answer.map(typed);
      const bad = ps.find((p) => !p.ok); if (bad) return bad; // a badly written number is not an attempt
      const marks = ps.map((p, i) => p.t === item.blanks[i]);
      return marks.every(Boolean) ? yes : { status: 'wrong', kind: 'value', marks };
    }
    case 'cmp': return answer === signOf(item.a.t, item.b.t) ? yes : no('value');
    case 'between': {
      const p = typed(answer); if (!p.ok) return p;
      if (p.t === item.a) return no('low-edge');
      if (p.t === item.b) return no('high-edge');
      return p.t > item.a && p.t < item.b ? yes : no('outside');
    }
    case 'problem': {
      if (phase === 1) return item.options[answer]?.kind === 'correct' ? yes : { status: 'wrong', kind: item.options[answer]?.kind };
      // the child types both numbers, picks the sign and types the result: n1 / n2 / res are what she wrote ("0.9"), or tenths counts (tests)
      const p1 = typedOrT(answer.n1); if (!p1.ok) return p1;
      const p2 = typedOrT(answer.n2); if (!p2.ok) return p2;
      const p = typed(answer.res); if (!p.ok) return p;
      const [n1, n2] = [p1.t, p2.t];
      const same = n1 === item.a && n2 === item.b;
      const swapped = n1 === item.b && n2 === item.a;
      // which boxes are right: [first number, sign, second number, result]
      const marks = [
        item.op === '+' ? (n1 === item.a || n1 === item.b) : same || n1 === item.a,
        answer.op === item.op,
        item.op === '+' ? (n2 === item.a || n2 === item.b) && !(n1 === n2 && item.a !== item.b) : same || n2 === item.b,
        p.t === item.r,
      ];
      if (item.op === '-' && swapped && item.a !== item.b) { marks[0] = false; marks[2] = false; }
      const bad = (kind) => ({ status: 'wrong', kind, marks });
      if (answer.op !== item.op) return bad('sign');
      if (item.op === '-' && swapped && item.a !== item.b) return bad('order');
      if (item.op === '-' && !same) return bad('operands');
      if (item.op === '+' && !(same || swapped)) return bad('operands');
      return p.t === item.r ? yes : bad('result');
    }
    default: throw new Error(item.type);
  }
}

// ---------------------------------------------------------------- hints and explanations
export const xOf = (item) => {
  if (item.type === 'cmp' || item.type === 'lf') return '';
  return N(fmt(item.t ?? item.d));
};
const WHOLE = (t) => Math.floor(t / 10);

/** a comparison side as html: a stacked fraction or a plain number */
const asDecimal = (x) => (x.frac ? { t: x.t, text: fmt(x.t) } : x);
/** "a sign b" in ONE left-to-right span; a fraction side is a stacked F() inside it, so the sign never flips */
const exCmp = (a, sign, b) => {
  if (!a.frac && !b.frac) return EX(a.text, sign, b.text);
  const sg = String(sign).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return N(`${a.frac ? F(a.frac) : a.text} ${sg} ${b.frac ? F(b.frac) : b.text}`);
};

function compareKind(item) {
  const { a, b } = item;
  if (a.frac || b.frac) return 'frac-dec';
  if (a.text === b.text) return 'same';
  if (a.t === b.t) return 'w0';
  if (a.text.includes('.') !== b.text.includes('.')) return 'int-dec';
  return WHOLE(a.t) === WHOLE(b.t) ? 'whole-same' : 'whole-diff';
}

export function hint(item, answer, phase = 0) {
  switch (item.type) {
    case 'w2n': {
      const r = evaluate(item, answer, phase);
      if (r.kind === 'reversal') return 'נראה שהחלפת את הספרות: השלמים נכתבים משמאל לנקודה, והעשיריות מימין לנקודה.';
      return 'כמה שלמים? הם נכתבים משמאל לנקודה. כמה עשיריות? הן נכתבות מימין לנקודה.';
    }
    case 'n2w': return diagnoseWords(item.t, answer).html;
    case 'pic-id':
      return item.shape === 'two'
        ? 'רצועה שצבועה כולה היא שלם אחד. כמה עשיריות צבועות ברצועה השנייה?'
        : 'ספרי כמה חלקים צבועים. כל חלק הוא עשירית, כי השלם מחולק ל-10 חלקים שווים.';
    case 'pic-color': return colorHint(item);
    case 'lp': case 'lr': return 'בין 0 ל-1 יש 10 רווחים שווים, וכל רווח הוא עשירית. התחילי מהשלם הנכון וספרי עשיריות ימינה.';
    case 'lf': return 'כל שנתה קטנה היא עשירית. התחילי ממספר שאת יודעת וספרי שנתות: ממנו קדימה מוסיפים עשירית, ואחורה מורידים עשירית.';
    case 'd2f': return `הספרה שמימין לנקודה אומרת כמה עשיריות יש. כמה עשיריות יש ב-${N(fmt(item.d))}?`;
    case 'f2d': return `${F(item.d)} זה ${tc(item.d)}. העשיריות נכתבות מימין לנקודה.`;
    case 'cmp': {
      const w = Math.floor(item.a.t / 10);
      switch (compareKind(item)) {
        case 'whole-diff': return 'קודם משווים את השלמים — הספרה שמשמאל לנקודה.';
        case 'whole-same': return 'השלמים שווים. עכשיו משווים את העשיריות — הספרה שמימין לנקודה.';
        case 'frac-dec': { const f = item.a.frac ? item.a : item.b; return `קודם הופכים את השבר למספר עשרוני: ${F(f.frac)} = ${N(fmt(f.t))}. עכשיו השווי.`; }
        case 'int-dec': { const whole = item.a.text.includes('.') ? item.b : item.a; return `מספר שלם אפשר לכתוב עם 0 עשיריות: ${N(whole.text)} = ${N(whole.text + '.0')}. עכשיו השווי.`; }
        case 'w0': return `${N(`${w}.0`)} זה ${wc(w)} ו-0 עשיריות.`;
        default: return 'הסתכלי טוב על שני המספרים: יש ביניהם הבדל?';
      }
    }
    case 'between': {
      const p = parse(answer); const t = p.t; const a = N(fmt(item.a)); const b = N(fmt(item.b));
      if (t === item.a) return `${N(fmt(t))} שווה ל-${a}. צריך מספר גדול מ-${a}.`;
      if (t === item.b) return `${N(fmt(t))} שווה ל-${b}. צריך מספר קטן מ-${b}.`;
      return `${N(fmt(t))} לא נמצא בין ${a} ל-${b}. צריך מספר שגדול מ-${a} וגם קטן מ-${b}.`;
    }
    case 'problem': {
      if (phase === 1) {
        if (item.options[answer].kind === 'wrong-op') return item.op === '+' ? 'בדקי: חיבור או חיסור? כשמחפשים את הכול ביחד, מחברים.' : 'בדקי: חיבור או חיסור? כשמחפשים מה נשאר, מחסרים.';
        return 'בדקי שוב את החישוב.';
      }
      const r = evaluate(item, answer, 0);
      if (r.kind === 'sign') return item.op === '+' ? 'בדקי: חיבור או חיסור? כשמחפשים את הכול ביחד, מחברים.' : 'בדקי: חיבור או חיסור? כשמחפשים מה נשאר, מחסרים.';
      if (r.kind === 'operands') return 'בדקי שוב את המספרים שבסיפור.';
      if (r.kind === 'order') return 'בחיסור מתחילים מהמספר הגדול.';
      return 'התרגיל נכון! בדקי שוב את החישוב.';
    }
    default: throw new Error(item.type);
  }
}

function colorHint(item) {
  const x = xOf(item);
  if (item.t <= 10) return `כל חלק בציור הוא עשירית. כמה עשיריות יש ב-${x}? צבעי כמה חלקים.`;
  if (item.t === 20) return `${N('2')} זה שני שלמים. כל רצועה היא שלם אחד.`;
  return `רצועה שלמה היא שלם אחד, וכל חלק ברצועה השנייה הוא עשירית. כמה עשיריות יש ב-${x} חוץ מהשלם?`;
}
function colorText(item, k) {
  const x = xOf(item);
  if (item.t <= 10) return `${x} זה ${tc(item.t)}, אז צריך לצבוע ${parts(item.t)}. צבעת ${parts(k)}.`;
  if (item.t === 20) return `${N('2')} זה ${N('2')} שלמים: צבעי את שתי הרצועות.`;
  const d = item.t - 10;
  return `${x} זה שלם אחד ${vtc(d)}: צבעי רצועה שלמה ועוד ${parts(d)} ברצועה השנייה.`;
}

export function explain(item, answer, phase = 0) {
  const x = xOf(item);
  switch (item.type) {
    case 'w2n': return `${phrase(item.t)} = ${x}.` + (item.t < 10 ? ' אין שלמים, ולכן כותבים 0 לפני הנקודה.' : '');
    case 'n2w': return `${x} קוראים: ${phrase(item.t)}.`;
    case 'pic-id': {
      if (item.t === 10) return `כל 10 החלקים צבועים: 10 עשיריות הן שלם אחד = ${N('1')}.`;
      if (item.shape === 'two') {
        if (item.t === 20) return `שתי הרצועות צבועות כולן: שלם אחד ועוד שלם אחד = ${N('2')}.`;
        return `רצועה שלמה היא שלם אחד, ועוד ${tc(item.t - 10)}: ${x}.`;
      }
      return `${item.t === 1 ? 'צבוע' : 'צבועים'} ${parts(item.t)}: ${tc(item.t)} = ${x}.`;
    }
    case 'pic-color': return colorText(item, answer.filter(Boolean).length);
    case 'lp': case 'lr': {
      const W = WHOLE(item.t); const d = item.t % 10;
      const gloss = ' (שנתה היא קו קטן על הישר.)';
      return (W === 0
        ? `${x} זה ${tc(d)}: מתחילים ב-${N('0')} וסופרים ${ticks(d)} ימינה.`
        : `${x} זה שלם אחד ${vtc(d)}: מתחילים ב-${N('1')} וסופרים ${ticks(d)} ימינה.`) + gloss;
    }
    case 'lf': {
      const idxs = item.blanks.map((_, i) => i);
      const wrong = Array.isArray(answer) && answer.length === item.blanks.length ? idxs.filter((i) => answer[i] !== fmt(item.blanks[i])) : [];
      const seq = (i) => `משבצת ${i + 1}: ${N([item.blanks[i] - 1, item.blanks[i], item.blanks[i] + 1].map((v) => fmt(v)).join(', '))}`;
      return `סופרים בקפיצות של עשירית, משמאל לימין. ${(wrong.length ? wrong : idxs).map(seq).join('; ')}.`;
    }
    case 'd2f': return `${x} זה ${tc(item.d)}, ובשבר פשוט: ${F(item.d)}.`;
    case 'f2d': return `${F(item.d)} = ${tc(item.d)} = ${x}. אין שלמים, ולכן כותבים 0 לפני הנקודה.`;
    case 'cmp': {
      const s = signOf(item.a.t, item.b.t);
      const hasFrac = Boolean(item.a.frac || item.b.frac);
      const f = item.a.frac ? item.a : item.b;
      // a fraction side is first turned into a decimal, then the usual reasoning is about two decimals
      const ni = hasFrac ? { ...item, a: asDecimal(item.a), b: asDecimal(item.b) } : item;
      const kind = compareKind(ni);
      const big = ni.a.t > ni.b.t ? ni.a : ni.b;
      const small = big === ni.a ? ni.b : ni.a;
      const head = exCmp(item.a, s, item.b);
      let why;
      if (s === '=') why = 'הם אותו מספר, ולכן הם שווים.';
      else if (kind === 'whole-same') why = `יש להם אותו מספר שלמים, וב-${N(big.text)} יש יותר עשיריות, ולכן ${N(big.text)} גדול מ-${N(small.text)}.`;
      else why = `ב-${N(big.text)} יש יותר שלמים, ולכן ${N(big.text)} גדול מ-${N(small.text)}.`;
      if (hasFrac) return s === '=' ? `${F(f.frac)} = ${N(fmt(f.t))}. ${why}` : `${head}. ${F(f.frac)} = ${N(fmt(f.t))}. ${why}` + ' הצד הפתוח של הסימן פונה אל המספר הגדול.'; // an equal pair: the conversion is the whole statement, said once
      if (kind === 'int-dec' && s !== '=') {
        const whole = item.a.text.includes('.') ? item.b : item.a;
        const w = Math.floor(whole.t / 10);
        const wholesDiffer = WHOLE(item.a.t) !== WHOLE(item.b.t);
        why = `${N(whole.text)} זה ${N(`${w}.0`)}. ` + (wholesDiffer
          ? `ב-${N(big.text)} יש יותר שלמים, ולכן ${N(big.text)} גדול מ-${N(small.text)}.`
          : `יש להם אותו מספר שלמים, וב-${N(big.text)} יש יותר עשיריות, ולכן ${N(big.text)} גדול מ-${N(small.text)}.`);
      }
      return `${head}. ${why}` + (s === '=' ? '' : ' הצד הפתוח של הסימן פונה אל המספר הגדול.');
    }
    case 'between': {
      const vals = [];
      for (let t = item.a + 1; t < item.b; t += 1) vals.push(t % 10 === 0 ? `${N(fmt(t))} (או ${N(fmt(t, true))})` : N(fmt(t)));
      return `סופרים עשיריות מ-${N(fmt(item.a))}: ` + (vals.length === 1 ? `המספר ${vals[0]} מתאים.` : `כל אחד מהמספרים ${vals.join(', ')} מתאים.`);
    }
    case 'problem': {
      if (phase === 1) return item.options.find((o) => o.kind === 'correct').html;
      const verb = item.op === '+' ? 'ועוד' : 'פחות';
      return `${tc(item.a)} ${verb} ${tc(item.b)} זה ${tc(item.r)}, כלומר ${N(fmt(item.r))}.` + (item.r >= 10 ? ' 10 עשיריות הן שלם אחד.' : '');
    }
    default: throw new Error(item.type);
  }
}

// ---------------------------------------------------------------- summary of mistakes (mock test)
const SHAPE = { strip: 'רצועה', rect: 'מלבן', two: 'שתי רצועות' };
/** lf values, each with its box number (boxes are counted from the left) */
const lfSlots = (vals) => vals.map((v, i) => `משבצת ${i + 1}: ${N(v)}`).join('; ');
export function describeItem(item) {
  switch (item.type) {
    case 'w2n': return `קראו: ${phrase(item.t)}`;
    case 'n2w': return `כתבו במילים: ${num(item.t)}`;
    case 'pic-id': return `ציור (${SHAPE[item.shape]}): ${parts(item.t)} ${item.t === 1 ? 'צבוע' : 'צבועים'}`;
    case 'pic-color': return `צבעו את החלק של ${num(item.t)}`;
    case 'lp': return `מקמו את ${num(item.t)} על ישר המספרים`;
    case 'lr': return 'איזה מספר מסומן בחץ על ישר המספרים?';
    case 'd2f': return `הפכו לשבר פשוט שהמכנה שלו 10: ${num(item.d)}`;
    case 'f2d': return `הפכו למספר עשרוני: ${F(item.d)}`;
    case 'cmp': return exCmp(item.a, '◯', item.b);
    case 'lf': return `על הישר כתובים ${N(fmt(item.hints[0]))} ו-${N(fmt(item.hints[1]))}, ויש 3 משבצות להשלמה`;
    case 'between': return EX(fmt(item.a), '<', '□', '<', fmt(item.b));
    case 'problem': return withNumbers(item.tpl, item.a, item.b);
    default: return '';
  }
}
export function describeAnswer(item, answer, phase = 0) {
  if (answer === undefined || answer === null || answer === '') return 'לא נכתבה תשובה';
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': case 'f2d': case 'between': return N(String(answer));
    case 'n2w': return answer.length ? answer.join(' ') : 'לא נבחרו מילים';
    case 'pic-color': return `צבעת ${parts(answer.filter(Boolean).length)}`;
    case 'lp': return N(fmt(answer));
    case 'd2f': return F(answer);
    case 'cmp': return exCmp(item.a, answer, item.b);
    case 'lf': return lfSlots(answer.map((v) => (v === '' ? '□' : v)));
    case 'problem':
      return phase === 1 ? item.options[answer].html : EX(...[answer.n1, answer.n2].map((v) => (typeof v === 'number' ? fmt(v) : v || '□')).flatMap((v, i) => (i === 0 ? [v, answer.op === '+' ? '+' : '−'] : [v])), '=', answer.res);
    default: return '';
  }
}
export function describeCorrect(item, phase = 0) {
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': return N(fmt(item.t));
    case 'n2w': return phrase(item.t);
    case 'pic-color': return `לצבוע ${parts(item.t)}`;
    case 'lp': return N(fmt(item.t));
    case 'd2f': return F(item.d);
    case 'f2d': return N(fmt(item.d));
    case 'cmp': return exCmp(item.a, signOf(item.a.t, item.b.t), item.b);
    case 'lf': return lfSlots(item.blanks.map((t) => fmt(t)));
    case 'between': return `למשל ${N(fmt(item.a + 1))}`;
    case 'problem': return phase === 1 ? item.options.find((o) => o.kind === 'correct').html : EX(fmt(item.a), item.op === '+' ? '+' : '−', fmt(item.b), '=', fmt(item.r));
    default: return '';
  }
}

