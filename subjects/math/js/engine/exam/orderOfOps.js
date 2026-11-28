// Exam station 106, הגשר הסדור: the order of operations. Division is written ':' and multiplication '×', as in
// Israeli schools. Brackets first, then × and : (equal priority, left to right), then + and − (left to right).
// Every question is built from a token list, and every intermediate result is whole and not negative.
import { ri, pick, shuffle, ltr, num, fmt, withOptions, divisionAllowed } from './kit.js';

const PREC = { '+': 1, '−': 1, '×': 2, ':': 2 };
const PREC_LTR = { '+': 1, '−': 1, '×': 1, ':': 1 };
const PREC_ADD_FIRST = { '+': 2, '−': 2, '×': 1, ':': 1 };
const PREC_MUL_FIRST = { '×': 3, ':': 2, '+': 1, '−': 1 };
const isNum = (t) => typeof t === 'number';
const isOp = (t) => t === '+' || t === '−' || t === '×' || t === ':';

let watch = null; // when set, every step of apply() is recorded here
function apply(x, op, y) {
  const r = op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : y !== 0 && x % y === 0 ? x / y : null;
  if (watch && r !== null) watch.push({ x, op, y, r });
  return r === null || r < 0 ? null : r;
}

// Light enough for a child to do by hand: no step above 10,000 and at most one multi-digit × multi-digit step.
function isLight(tokens) {
  watch = [];
  const value = evalTokens(tokens);
  const steps = watch;
  watch = null;
  return value !== null && steps.every((s) => s.r <= 10_000) && steps.filter((s) => s.op === '×' && s.x >= 10 && s.y >= 10).length <= 1;
}

// Every division a hand calculation of these tokens performs (brackets included) follows the division rule in kit.js.
function divisionsOk(tokens, tier) {
  watch = [];
  const value = evalTokens(tokens);
  const steps = watch;
  watch = null;
  return value !== null && steps.every((st) => st.op !== ':' || divisionAllowed(st.x, st.y, tier));
}

// A flat list [n, op, n, op, n...] with a given priority table. null when any step is not whole or is negative.
function evalFlat(tokens, prec) {
  const nums = tokens.filter((_, i) => i % 2 === 0);
  const ops = tokens.filter((_, i) => i % 2 === 1);
  for (const level of [...new Set(ops.map((o) => prec[o]))].sort((a, b) => b - a)) {
    for (let i = 0; i < ops.length;) {
      if (prec[ops[i]] !== level) { i++; continue; }
      const r = apply(nums[i], ops[i], nums[i + 1]);
      if (r === null) return null;
      nums.splice(i, 2, r);
      ops.splice(i, 1);
    }
  }
  return nums[0];
}

// Brackets (never nested) are evaluated first.
function evalTokens(tokens, prec = PREC) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== '(') { out.push(tokens[i]); continue; }
    const j = tokens.indexOf(')', i);
    const v = evalFlat(tokens.slice(i + 1, j), prec);
    if (v === null) return null;
    out.push(v);
    i = j;
  }
  return evalFlat(out, prec);
}

const reduceOps = (t, set) => {
  const out = [t[0]];
  for (let i = 1; i < t.length; i += 2) {
    if (set.includes(t[i])) out[out.length - 1] = apply(out[out.length - 1], t[i], t[i + 1]);
    else out.push(t[i], t[i + 1]);
  }
  return out;
};

// The expression rewritten step by step, the way it is solved by hand.
function states(tokens) {
  const list = [tokens];
  let cur = tokens;
  if (cur.includes('(')) {
    const out = [];
    for (let i = 0; i < cur.length; i++) {
      if (cur[i] !== '(') { out.push(cur[i]); continue; }
      const j = cur.indexOf(')', i);
      out.push(evalFlat(cur.slice(i + 1, j), PREC));
      i = j;
    }
    cur = out;
    list.push(cur);
  }
  if (cur.length > 1 && cur.some((t) => t === '×' || t === ':')) {
    cur = reduceOps(cur, ['×', ':']);
    list.push(cur);
  }
  if (cur.length > 1) list.push(reduceOps(cur, ['+', '−']));
  return list;
}

const str = (tokens) => tokens.map((t) => (isNum(t) ? fmt(t) : t)).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
const expr = (tokens) => ltr(str(tokens));
const keyOf = (tokens) => tokens.join('').replace(/−/g, '-').replace(/×/g, '*').replace(/:/g, '/');
const stepsHtml = (tokens) => states(tokens).map((s, i) => ltr((i ? '= ' : '') + str(s))).join('<br>');

// Index of the operator to do first.
function firstOp(tokens) {
  const open = tokens.indexOf('(');
  if (open >= 0) return open + 2;
  const hi = tokens.findIndex((t) => t === '×' || t === ':');
  return hi >= 0 ? hi : tokens.findIndex(isOp);
}
// A question with exactly one possible first step.
function hasUniqueStart(tokens) {
  if (tokens.filter((t) => t === '(').length > 1) return false;
  if (tokens.includes('(')) return true;
  let runs = 0;
  let inRun = false;
  tokens.forEach((t) => {
    if (t === '×' || t === ':') { if (!inRun) runs++; inRun = true; } else if (isOp(t)) inRun = false;
  });
  return runs <= 1;
}
function markFirst(tokens) {
  const k = firstOp(tokens);
  const parts = tokens.map((t) => (isNum(t) ? fmt(t) : t));
  parts[k - 1] = '<b>' + parts[k - 1];
  parts[k + 1] += '</b>';
  return ltr(parts.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')'));
}

// ---------- the expressions ----------
const R = ri;
const rnd = (rng, lo, hi, step) => step * ri(rng, Math.ceil(lo / step), Math.floor(hi / step));
// Each shape: tiers, how to draw the numbers, and a worked example on other numbers.
const SHAPES = [
  { tiers: [1], ex: '6 + 4 × 5', mk: (g) => { const b = R(g, 2, 12); const c = R(g, 2, 9); return [R(g, 10, 300), '+', b, '×', c]; } },
  { tiers: [1], ex: '50 − 3 × 7', mk: (g) => { const b = R(g, 2, 12); const c = R(g, 2, 9); return [b * c + R(g, 1, 200), '−', b, '×', c]; } },
  { tiers: [1], ex: '4 × 8 + 15', mk: (g) => [R(g, 11, 60), '×', R(g, 2, 9), '+', R(g, 10, 400)] },
  { tiers: [1], ex: '5 × 9 − 12', mk: (g) => { const a = R(g, 11, 60); const b = R(g, 2, 9); return [a, '×', b, '−', R(g, 5, a * b - 1)]; } },
  { tiers: [1], ex: '10 + 24 : 6', mk: (g) => { const c = R(g, 2, 9); return [R(g, 10, 500), '+', c * R(g, 2, Math.floor(99 / c)), ':', c]; } },
  { tiers: [1], ex: '40 − 18 : 3', mk: (g) => { const c = R(g, 2, 9); const k = R(g, 2, Math.floor(99 / c)); return [k + R(g, 1, 400), '−', c * k, ':', c]; } },
  { tiers: [1], ex: '35 : 5 + 8', mk: (g) => { const b = R(g, 2, 9); return [b * R(g, 3, Math.floor(99 / b)), ':', b, '+', R(g, 5, 300)]; } },
  { tiers: [2], ex: '8 × 6 − 20 : 4', mk: (g) => { const d = R(g, 2, 9); return [R(g, 12, 99), '×', R(g, 2, 9), '−', d * R(g, 5, 40), ':', d]; } },
  { tiers: [2], ex: '30 + 4 × 5 − 9', mk: (g) => { const b = R(g, 2, 20); const c = R(g, 2, 9); const a = R(g, 100, 900); return [a, '+', b, '×', c, '−', R(g, 1, a + b * c - 1)]; } },
  { tiers: [2], ex: '48 : 6 × 2', mk: (g) => { const b = R(g, 2, 9); return [b * R(g, 3, 40), ':', b, '×', R(g, 2, 9)]; } },
  { tiers: [2], ex: '7 × 6 : 3', mk: (g) => { const c = R(g, 2, 9); const m = R(g, 2, 9); return [R(g, 12, Math.max(12, Math.floor(999 / (c * m)))), '×', c * m, ':', c]; } },
  { tiers: [2], ex: '(9 + 6) × 4', mk: (g) => ['(', R(g, 10, 300), '+', R(g, 10, 300), ')', '×', R(g, 2, 12)] },
  { tiers: [2], ex: '5 × (12 − 7)', mk: (g) => { const b = R(g, 20, 200); return [R(g, 2, 12), '×', '(', b, '−', R(g, 1, b - 1), ')']; } },
  { tiers: [2], ex: '60 − (14 + 9)', mk: (g) => { const b = R(g, 100, 900); const c = R(g, 10, 900); return [b + c + R(g, 0, 3000), '−', '(', b, '+', c, ')']; } },
  { tiers: [2], ex: '(45 − 9) : 4', mk: (g) => { const c = R(g, 2, 9); const k = R(g, 3, 60); const b = R(g, 10, 500); return ['(', c * k + b, '−', b, ')', ':', c]; } },
  { tiers: [2], ex: '300 + 20 × 6', mk: (g) => [R(g, 1000, 9000), '+', R(g, 10, 99), '×', R(g, 2, 9)] },
  { tiers: [3], ex: '3 × 20 + 5 × 100 − 1', mk: (g) => { const a = rnd(g, 10_000, 150_000, 10_000); return [a, '×', R(g, 2, 5), '+', R(g, 2, 9), '×', rnd(g, 1000, 10_000, 1000), '−', R(g, 1, 50)]; } },
  { tiers: [3], ex: '600 : 3 × (50 − 48)', mk: (g) => { const b = pick(g, [2, 4, 5, 8]); const c = R(g, 1000, 99_999); return [rnd(g, 2000, 9000, 1000), ':', b, '×', '(', c, '−', c - R(g, 1, 9), ')']; } },
  { tiers: [3], ex: '900 − (381 + 14)', mk: (g) => { const b = R(g, 1000, 4999); const c = R(g, 10, 99); return [b + c + R(g, 10, 90_000), '−', '(', b, '+', c, ')']; } },
  { tiers: [3], ex: '(7 + 3) × 5 − 24 : 6', mk: (g) => { const e = R(g, 2, 9); return ['(', R(g, 10, 99), '+', R(g, 10, 99), ')', '×', R(g, 2, 9), '−', e * R(g, 5, 50), ':', e]; } },
  { tiers: [3], ex: '2 × 9 + 6 : 2 × 3', mk: (g) => { const c = R(g, 2, 9); return [R(g, 1000, 50_000), '+', c * R(g, 10, 300), ':', c, '×', R(g, 2, 9)]; } },
  { tiers: [3], ex: '9 × 8 − 5 × 7', mk: (g) => [R(g, 100, 900), '×', R(g, 2, 9), '−', R(g, 10, 50), '×', R(g, 2, 9)] },
  { tiers: [3], ex: '(30 − 6) × 4 + 20 : 5', mk: (g) => { const e = R(g, 2, 9); const b = R(g, 10, 99); return ['(', R(g, 10, 99) + b, '−', b, ')', '×', R(g, 2, 9), '+', e * R(g, 5, 50), ':', e]; } },
];

function drawExpression(rng, tier, wantUnique) {
  const shapes = SHAPES.filter((s) => s.tiers.includes(tier));
  for (;;) {
    const shape = pick(rng, shapes);
    const tokens = shape.mk(rng);
    const v = evalTokens(tokens);
    if (v === null || v >= 1_000_000 || tokens.some((t) => isNum(t) && t >= 1_000_000)) continue;
    if (!divisionsOk(tokens, tier)) continue;
    if (wantUnique && !hasUniqueStart(tokens)) continue;
    return { shape, tokens, value: v };
  }
}

// ---------- compute ----------
function calc(rng, tier) {
  const { shape, tokens, value } = drawExpression(rng, tier, false);
  const alt = [
    [evalTokens(tokens, PREC_LTR), 'ord-left-right'],
    [evalTokens(tokens, PREC_ADD_FIRST), 'ord-add-first'],
    [evalTokens(tokens.filter((t) => t !== '(' && t !== ')')), 'ord-parens'],
    [tokens.includes('×') && tokens.includes(':') ? evalTokens(tokens, PREC_MUL_FIRST) : null, 'ord-mul-first'],
  ];
  const misses = [];
  alt.forEach(([v, tag]) => { if (v !== null && v !== value && !misses.some((m) => m.value === v)) misses.push({ value: v, tag }); });
  return {
    key: `ord-calc|${keyOf(tokens)}`, type: 'number', answer: value, misses,
    prompt: pick(rng, ['חשבי. שימי לב לסדר הפעולות.', 'מה התוצאה? קודם מחליטים מה פותרים ראשון.', 'חשבי את התרגיל, צעד אחר צעד.']),
    show: expr(tokens),
    hints: [
      'סדר הפעולות: קודם מה שבסוגריים. אחר כך כפל וחילוק, לפי הסדר שבו הם כתובים, כי יש להם אותה חשיבות. ובסוף חיבור וחיסור, גם הם לפי הסדר.',
      'המודגש הוא החישוב הראשון:' + `<p>${markFirst(tokens)}</p>` + 'אחרי שחישבת אותו, כתבי את התרגיל מחדש ומצאי את הצעד הבא.',
      `דוגמה: ${ltr(shape.ex)}<br>${stepsHtml(parse(shape.ex))}`,
    ],
    solution: `<p>${stepsHtml(tokens)}</p>`,
  };
}

// "6 + 4 × 5" -> tokens
function parse(text) {
  return text.match(/\d+|[+−×:()]/g).map((t) => (/\d/.test(t) ? Number(t) : t));
}

// ---------- what do we solve first? ----------
function candidates(tokens) {
  const parenIdx = tokens.indexOf('(');
  const closeIdx = tokens.indexOf(')');
  const out = [];
  tokens.forEach((t, i) => {
    if (!isOp(t)) return;
    // next to a bracket the operand is the whole bracket, so "(519 − 379) : 5" is never shown as "379 : 5"
    const left = tokens[i - 1] === ')' ? tokens.slice(tokens.lastIndexOf('(', i), i) : [tokens[i - 1]];
    const right = tokens[i + 1] === '(' ? tokens.slice(i + 1, tokens.indexOf(')', i) + 1) : [tokens[i + 1]];
    out.push({ i, op: t, label: ltr(`${str(left)} ${t} ${str(right)}`), outside: parenIdx >= 0 && (i < parenIdx || i > closeIdx) });
  });
  return out;
}

function solveFirst(rng, tier) {
  for (;;) {
    const { shape, tokens } = drawExpression(rng, tier, true);
    const cands = candidates(tokens);
    if (new Set(cands.map((c) => c.label)).size !== cands.length) continue;
    const right = cands.find((c) => c.i === firstOp(tokens));
    const wrongs = cands.filter((c) => c !== right).map((c) => ({
      label: c.label,
      tag: c.outside ? 'ord-parens' : PREC[c.op] < PREC[right.op] ? 'ord-add-first' : c.op === '×' && right.op === ':' ? 'ord-mul-first' : 'ord-left-right',
    }));
    if (cands.length < 3) wrongs.push({ label: 'אפשר להתחיל מכל מקום', tag: 'ord-left-right' });
    const { options, answer } = withOptions(rng, { label: right.label }, wrongs);
    return {
      key: `ord-first|${keyOf(tokens)}`, type: 'choice', options, answer,
      prompt: 'מה פותרים ראשון בתרגיל הזה?', show: expr(tokens),
      hints: [
        'בודקים לפי הסדר: יש סוגריים? אם כן, מתחילים בהם. אם לא, מחפשים כפל או חילוק, ורק אם אין, חיבור או חיסור.',
        'כך נראה סדר הפעולות, מהחשוב לפחות חשוב: ' + ltr('( )') + ' ← ' + ltr('× :') + ' ← ' + ltr('+ −') + '. כשיש כמה פעולות מאותו סוג, מתחילים מהשמאלית.',
        `דוגמה: ב-${ltr(shape.ex)} הצעד הראשון הוא ${markFirst(parse(shape.ex))}.`,
      ],
      solution: `<p>הצעד הראשון: ${right.label}</p><p>${stepsHtml(tokens)}</p>`,
    };
  }
}

// ---------- where do the brackets go? ----------
function bracketed(nums, ops, from, to) {
  const out = [];
  nums.forEach((n, i) => {
    if (i === from) out.push('(');
    out.push(n);
    if (i === to) out.push(')');
    if (i < ops.length) out.push(ops[i]);
  });
  return out;
}

function placeBrackets(rng, tier) {
  const count = tier === 1 ? 3 : 4;
  for (let tries = 0; tries < 5000; tries++) {
    const ops = Array.from({ length: count - 1 }, () => pick(rng, rng() < 0.15 ? [':'] : ['+', '−', '×', '+', '−', '×']));
    // She works out each option by hand, so the question is where the brackets go, not how big the numbers are.
    const hi = tier === 2 ? 9 : 12;
    const nums = ops.length ? Array.from({ length: count }, () => R(rng, 2, hi)) : [];
    const ranges = [];
    for (let f = 0; f < count; f++) for (let t = f + 1; t < count; t++) if (!(f === 0 && t === count - 1)) ranges.push([f, t]);
    const natural = evalTokens(bracketed(nums, ops, -1, -1));
    const withB = ranges.map(([f, t]) => ({ tokens: bracketed(nums, ops, f, t), f, t }));
    withB.forEach((o) => { o.value = evalTokens(o.tokens); });
    if (natural === null || withB.some((o) => o.value === null)) continue;
    if (natural > 2000 || withB.some((o) => o.value > 2000)) continue;
    if (!divisionsOk(bracketed(nums, ops, -1, -1), tier) || withB.some((o) => !divisionsOk(o.tokens, tier))) continue;
    const target = pick(rng, withB);
    if (target.value === natural || withB.some((o) => o !== target && o.value === target.value)) continue;
    const natOption = { tokens: bracketed(nums, ops, -1, -1), value: natural };
    const others = shuffle(rng, withB.filter((o) => o !== target)).slice(0, count === 3 ? 1 : 2);
    const wrongs = [...others.map((o) => ({ label: expr(o.tokens) })), { label: expr(natOption.tokens) + ' (בלי סוגריים)', tag: 'ord-parens' }];
    const { options, answer } = withOptions(rng, { label: expr(target.tokens) }, wrongs);
    const plain = bracketed(nums, ops, -1, -1);
    return {
      key: `ord-parens|${keyOf(plain)}|${target.value}`, type: 'choice', options, answer,
      prompt: `איפה לשים סוגריים כדי שיתקבל ${num(target.value)}?`, show: expr(plain),
      hints: [
        'סוגריים אומרים "את זה פותרים קודם". נסי מקום אחד לסוגריים, חשבי, והשווי לתוצאה שמבקשים.',
        `בלי סוגריים התרגיל שווה ${num(natural)}, אז הסוגריים צריכים לשנות את התוצאה. כך מחשבים אותו בלי סוגריים:<p>${stepsHtml(plain)}</p>`,
        `דוגמה: ${ltr('20 − 6 : 2 = 17')}, אבל ${ltr('(20 − 6) : 2 = 7')}. הסוגריים שינו את התוצאה.`,
      ],
      solution: `<p>${ltr(str(target.tokens) + " = " + fmt(target.value))}</p><p>${stepsHtml(target.tokens)}</p>`,
      data: { natural, target: target.value },
    };
  }
  throw new Error('ord-parens: no question found');
}

// ---------- the same numbers with and without brackets ----------
function compare(rng, tier) {
  const count = tier === 2 ? 3 : 4;
  for (let tries = 0; tries < 5000; tries++) {
    const ops = Array.from({ length: count - 1 }, () => pick(rng, ['+', '−', '×', '+', '−', '×', ':']));
    const nums = Array.from({ length: count }, () => R(rng, 2, 40));
    const plain = bracketed(nums, ops, -1, -1);
    const f = R(rng, 0, count - 2);
    const t = R(rng, f + 1, count - 1);
    if (f === 0 && t === count - 1) continue;
    const grouped = bracketed(nums, ops, f, t);
    const vp = evalTokens(plain);
    const vg = evalTokens(grouped);
    if (vp === null || vg === null || !isLight(plain) || !isLight(grouped) || !divisionsOk(plain, tier) || !divisionsOk(grouped, tier)) continue;
    if ((vp === vg) !== (rng() < 0.2)) continue;
    const swap = rng() < 0.5;
    const [A, B] = swap ? [grouped, plain] : [plain, grouped];
    const [va, vb] = swap ? [vg, vp] : [vp, vg];
    const idx = va > vb ? 0 : va < vb ? 1 : 2;
    return {
      key: `ord-cmp|${keyOf(plain)}|${f}${t}`, type: 'steps',
      steps: [
        { prompt: 'חשבי את תרגיל א', type: 'number' },
        { prompt: 'חשבי את תרגיל ב', type: 'number' },
        { prompt: 'איזה תרגיל גדול יותר?', type: 'choice', options: [{ label: 'תרגיל א' }, { label: 'תרגיל ב' }, { label: 'שווים' }] },
      ],
      answer: [va, vb, idx],
      misses: vp !== vg ? [{ value: [vp, vp, 2], tag: 'ord-parens' }] : [],
      prompt: 'בשני התרגילים אותם מספרים ואותן פעולות, אבל באחד יש סוגריים. חשבי כל אחד, ואז השווי.',
      show: `<p>א. ${expr(A)}</p><p>ב. ${expr(B)}</p>`,
      hints: [
        'חשבי כל תרגיל לבד, לפי סדר הפעולות. מה שבסוגריים קודם.',
        `כך מחשבים את תרגיל ${swap ? 'ב' : 'א'}, שבלי סוגריים:<p>${stepsHtml(plain)}</p>`,
        `דוגמה: ${ltr('20 − 6 : 2 = 17')} ואילו ${ltr('(20 − 6) : 2 = 7')}. סוגריים יכולים לשנות את התוצאה, אבל לא תמיד.`,
      ],
      solution: `<p>א. ${stepsHtml(A)}</p><p>ב. ${stepsHtml(B)}</p><p>${['תרגיל א גדול יותר.', 'תרגיל ב גדול יותר.', 'התוצאות שוות.'][idx]}</p>`,
    };
  }
  throw new Error('ord-cmp: no question found');
}

export const learn = {
  text: `<p>כשיש בתרגיל כמה פעולות, חשוב הסדר:</p>
    <p>1. קודם מה שבסוגריים.<br>2. אחר כך <b>כפל וחילוק</b>, לפי הסדר שבו הם כתובים (משמאל), כי יש להם אותה חשיבות.<br>3. ובסוף <b>חיבור וחיסור</b>, גם הם לפי הסדר.</p>
    <p>למשל ${ltr('7 + 3 × 4 = 19')} ולא ${num(40)}, וגם ${ltr('24 : 6 × 2 = 8')}, כי מחלקים קודם ואז מכפילים.</p>`,
  figure: () => `<p>${stepsHtml(parse('7 + 3 × 4 − 10 : 2'))}</p>`,
};

export const tips = {
  'ord-left-right': 'לא תמיד מחשבים מהשמאל לימין. קודם מה שבסוגריים, אחר כך כפל וחילוק (לפי הסדר שבו הם כתובים), ורק בסוף חיבור וחיסור.',
  'ord-add-first': 'לכפל ולחילוק יש עדיפות על חיבור וחיסור, גם כשהחיבור כתוב קודם. כאן קודם הכפל או החילוק.',
  'ord-mul-first': 'לכפל ולחילוק אותה חשיבות, ולכן ביניהם הולכים לפי הסדר שבו הם כתובים. לא מכפילים קודם רק כי זה כפל.',
  'ord-parens': 'מה שבסוגריים מחשבים ראשון, וסוגריים יכולים לשנות את התוצאה. כדאי לחשב כל אפשרות בנפרד ולהשוות.',
};

export const generators = [
  { skill: 'ord-calc', name: 'חישוב לפי סדר פעולות', tiers: [1, 2, 3], make: calc },
  { skill: 'ord-first', name: 'מה פותרים קודם', tiers: [1, 2, 3], make: solveFirst },
  { skill: 'ord-parens', name: 'הצבת סוגריים', tiers: [1, 2, 3], make: placeBrackets },
  { skill: 'ord-cmp', name: 'עם סוגריים ובלעדיהם', tiers: [2, 3], make: compare },
];
