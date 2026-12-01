import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATIONS, ROUND_SIZE, practiceRound, mockRound, worksheetRound, solution, wrongAnswers, evaluate, hint, explain,
  describeItem, describeAnswer, describeCorrect, crosses, starsFor, buildItem,
} from '../js/engine/stations.js';
import { mulberry32 } from '../js/engine/rng.js';
import { textOf } from '../js/engine/text.js';
import { fmt, parse } from '../js/engine/tenths.js';

const SEEDS = 1000;
const BAD = /NaN|undefined|null|\d\.\d{2,}|\[object/;
const clean = (html, what) => {
  const s = textOf(html);
  assert.ok(!BAD.test(s), `${what}: ${s}`);
  assert.ok(s.trim().length > 0, `${what}: empty`);
};

function checkItemTexts(item) {
  const sol0 = solution(item, 0);
  assert.equal(evaluate(item, sol0, 0).status, 'correct', `${item.key} solution rejected`);
  for (let phase = 0; phase < item.phases; phase += 1) {
    const sol = solution(item, phase);
    assert.equal(evaluate(item, sol, phase).status, 'correct', `${item.key} phase ${phase}`);
    const wrongs = wrongAnswers(item, phase);
    assert.ok(wrongs.length > 0, `${item.key} has no wrong answers to test`);
    for (const w of wrongs) {
      const r = evaluate(item, w, phase);
      assert.equal(r.status, 'wrong', `${item.key} accepted a wrong answer ${JSON.stringify(w)}`);
      clean(hint(item, w, phase), `hint ${item.key}`);
      clean(explain(item, w, phase), `explain ${item.key}`);
      clean(describeAnswer(item, w, phase), `answer ${item.key}`);
    }
    clean(describeCorrect(item, phase), `correct ${item.key}`);
  }
  clean(describeItem(item), `item ${item.key}`);
  clean(item.instruction, 'instruction');
  if (item.story) clean(item.story, 'story');
  if (item.options) for (const o of item.options) clean(o.html, 'option');
}

const flat = (type) => {
  const out = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    for (const st of STATIONS) for (const it of practiceRound(st.id, seed, { level: 0 })) if (it.type === type) out.push(it);
  }
  return out;
};

test('every station round: size, unique keys, solution accepted, wrong rejected, clean texts (1000 seeds)', () => {
  for (const st of STATIONS) {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const items = practiceRound(st.id, seed);
      assert.equal(items.length, ROUND_SIZE[st.id], `${st.id} seed ${seed}`);
      assert.equal(new Set(items.map((i) => i.key)).size, items.length, `${st.id} seed ${seed} duplicate keys`);
      for (const it of items) checkItemTexts(it);
    }
  }
});

test('rounds are reproducible from the seed', () => {
  const a = practiceRound('compare', 77).map((i) => i.key);
  const b = practiceRound('compare', 77).map((i) => i.key);
  assert.deepEqual(a, b);
});

test('words: W=0 about 40%, d in 1..9, never a whole number', () => {
  const items = flat('w2n').concat(flat('n2w'));
  const zero = items.filter((i) => i.t < 10).length / items.length;
  assert.ok(zero > 0.33 && zero < 0.47, `W=0 share ${zero}`);
  for (const i of items) { assert.ok(i.t % 10 >= 1 && i.t >= 1 && i.t <= 59); }
});

test('pictures: ranges, painted cells equal t, two strips start with a full strip', () => {
  const ids = flat('pic-id');
  const shapes = new Set();
  for (const i of ids) {
    shapes.add(i.shape);
    if (i.shape === 'two') { assert.ok(i.t >= 11 && i.t <= 20); assert.ok(i.cells.slice(0, 10).every(Boolean)); assert.equal(i.cells.length, 20); }
    else { assert.ok(i.t >= 1 && i.t <= 10); assert.equal(i.cells.length, 10); }
    assert.equal(i.cells.filter(Boolean).length, i.t);
  }
  assert.deepEqual([...shapes].sort(), ['rect', 'strip', 'two']);
  for (const i of flat('pic-color')) {
    assert.equal(i.strips, i.t > 10 ? 2 : 1);
    assert.ok(i.t >= 1 && i.t <= 20);
    // the count is what matters, not where the cells are
    const k = i.strips * 10; const scattered = new Array(k).fill(false);
    for (let n = 0; n < i.t; n += 1) scattered[(n * 7) % k] = true;
    assert.equal(scattered.filter(Boolean).length, i.t);
    assert.equal(evaluate(i, scattered).status, 'correct');
  }
});

test('line: t in 1..19 without 10', () => {
  for (const i of flat('lp').concat(flat('lr'))) assert.ok(i.t >= 1 && i.t <= 19 && i.t !== 10);
  assert.equal(evaluate({ type: 'lp', t: 7 }, 7).status, 'correct');
  assert.equal(evaluate({ type: 'lp', t: 7 }, 8).status, 'wrong');
});

test('fractions: d in 1..9', () => {
  for (const i of flat('d2f').concat(flat('f2d'))) assert.ok(i.d >= 1 && i.d <= 9);
});

test('compare: values in 1..50, kind distribution roughly as specified', () => {
  const items = flat('cmp').filter((i) => !i.a.frac && !i.b.frac); // fraction-vs-decimal pairs: quiz002.test.mjs
  let same = 0, trap = 0, intdec = 0, ident = 0, w0 = 0;
  for (const i of items) {
    assert.ok(i.a.t >= 1 && i.a.t <= 50 && i.b.t >= 1 && i.b.t <= 50);
    const W = (x) => Math.floor(x.t / 10);
    if (i.a.text === i.b.text) ident += 1;
    else if (i.a.t === i.b.t) w0 += 1;
    else if (i.a.text.includes('.') !== i.b.text.includes('.')) intdec += 1;
    else if (W(i.a) === W(i.b)) same += 1;
    else { trap += 1; const [lo, hi] = i.a.t < i.b.t ? [i.a, i.b] : [i.b, i.a]; assert.ok(lo.t % 10 > hi.t % 10, `trap ${lo.text} ${hi.text}`); }
    // the "1" vs "1.0" display is only used for the W vs W.0 kind
    if (i.a.text.endsWith('.0') || i.b.text.endsWith('.0')) assert.equal(i.a.t, i.b.t);
  }
  const n = items.length;
  const near = (x, p) => assert.ok(Math.abs(x / n - p) < 0.05, `${x / n} vs ${p}`);
  near(same, 0.25); near(trap, 0.25); near(intdec, 0.2); near(ident, 0.15); near(w0, 0.15);
});

test('between: a in 1..55, gap 2..4, b <= 59, at least 30% cross a whole (every round)', () => {
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const items = practiceRound('between', seed);
    let cross = 0;
    for (const i of items) {
      assert.ok(i.a >= 1 && i.a <= 55);
      assert.ok([2, 3, 4].includes(i.b - i.a));
      assert.ok(i.b <= 59);
      if (crosses(i.a, i.b)) cross += 1;
    }
    assert.ok(cross / items.length >= 0.3, `seed ${seed}: ${cross}/8`);
  }
});

test('between: edges and outside values are rejected with the right hint', () => {
  const item = { type: 'between', a: 7, b: 11, phases: 1 };
  assert.equal(evaluate(item, '0.7').status, 'wrong');
  assert.equal(textOf(hint(item, '0.7')), '0.7 שווה ל-0.7. צריך מספר גדול מ-0.7.');
  assert.equal(textOf(hint(item, '1.1')), '1.1 שווה ל-1.1. צריך מספר קטן מ-1.1.');
  assert.equal(textOf(hint(item, '1.5')), '1.5 לא נמצא בין 0.7 ל-1.1. צריך מספר שגדול מ-0.7 וגם קטן מ-1.1.');
  assert.equal(textOf(explain(item)), 'סופרים עשיריות מ-0.7: כל אחד מהמספרים 0.8, 0.9, 1 (או 1.0) מתאים.');
  assert.equal(evaluate(item, '.8').status, 'format');
  assert.equal(evaluate(item, '.8').note, 'כשאין שלמים כותבים 0 לפני הנקודה, למשל 0.5.');
});

test('problems: ranges, distinct templates, sentence options', () => {
  for (const i of flat('problem')) {
    assert.ok(i.a >= 1 && i.a <= 9 && i.b >= 1 && i.b <= 9);
    if (i.op === '-') { assert.ok(i.a >= 2 && i.b < i.a); assert.equal(i.r, i.a - i.b); } else assert.equal(i.r, i.a + i.b);
    assert.equal(i.options.length, 3);
    assert.equal(i.options.filter((o) => o.kind === 'correct').length, 1);
    assert.ok(i.options.every((o) => ['correct', 'wrong-op', 'wrong-count'].includes(o.kind)));
  }
  for (let seed = 1; seed <= 100; seed += 1) {
    const keys = practiceRound('problems', seed).map((i) => i.tpl);
    assert.equal(new Set(keys).size, 4);
  }
});

test('problem: answer rules for the equation', () => {
  const item = buildItem({ type: 'problem', tpl: 3, a: 7, b: 3 }, mulberry32(1));
  assert.equal(item.r, 4);
  const ok = { n1: 7, op: '-', n2: 3, res: '0.4' };
  assert.equal(evaluate(item, ok).status, 'correct');
  assert.equal(evaluate(item, { ...ok, res: '.4' }).status, 'format');
  assert.equal(evaluate(item, { ...ok, op: '+' }).kind, 'sign');
  assert.equal(evaluate(item, { ...ok, n1: 3, n2: 7 }).kind, 'order');
  assert.equal(evaluate(item, { ...ok, res: '1' }).kind, 'result');
  const add = buildItem({ type: 'problem', tpl: 1, a: 7, b: 3 }, mulberry32(1));
  assert.equal(evaluate(add, { n1: 3, op: '+', n2: 7, res: '1' }).status, 'correct');
  assert.equal(evaluate(add, { n1: 3, op: '+', n2: 7, res: '1.0' }).status, 'correct');
  assert.equal(textOf(explain(add, null, 0)), '7 עשיריות ועוד 3 עשיריות זה 10 עשיריות, כלומר 1. 10 עשיריות הן שלם אחד.');
  const wrongOp = add.options.findIndex((o) => o.kind === 'wrong-op');
  assert.equal(textOf(add.options[wrongOp].html), 'נועם שילם בסך הכול 0.4 ש"ח.');
  const slip = add.options.findIndex((o) => o.kind === 'wrong-count');
  assert.equal(textOf(add.options[slip].html), 'נועם שילם בסך הכול 1.1 ש"ח.');
  assert.equal(textOf(hint(add, wrongOp, 1)), 'בדקי: חיבור או חיסור? כשמחפשים את הכול ביחד, מחברים.');
  assert.equal(textOf(hint(add, slip, 1)), 'בדקי שוב את החישוב.');
  const take = buildItem({ type: 'problem', tpl: 3, a: 7, b: 3 }, mulberry32(1));
  assert.equal(textOf(hint(take, take.options.findIndex((o) => o.kind === 'wrong-op'), 1)), 'בדקי: חיבור או חיסור? כשמחפשים מה נשאר, מחסרים.');
});

test('hints: exact strings after substituting the numbers (one per kind)', () => {
  const T = (html) => textOf(html);
  const w2n = { type: 'w2n', t: 14, phases: 1 };
  assert.equal(T(hint(w2n, '4.1')), 'נראה שהחלפת את הספרות: השלמים נכתבים משמאל לנקודה, והעשיריות מימין לנקודה.');
  assert.equal(T(hint(w2n, '1.5')), 'כמה שלמים? הם נכתבים משמאל לנקודה. כמה עשיריות? הן נכתבות מימין לנקודה.');
  assert.equal(T(explain({ type: 'w2n', t: 3 })), 'שלוש עשיריות = 0.3. אין שלמים, ולכן כותבים 0 לפני הנקודה.');
  assert.equal(T(explain(w2n)), 'שלם אחד וארבע עשיריות = 1.4.');
  assert.equal(T(explain({ type: 'n2w', t: 21 })), '2.1 קוראים: שניים שלמים ועשירית אחת.');
  const pid = { type: 'pic-id', shape: 'strip', t: 4 };
  assert.equal(T(hint(pid, '5')), 'ספרי כמה חלקים צבועים. כל חלק הוא עשירית, כי השלם מחולק ל-10 חלקים שווים.');
  assert.equal(T(explain(pid)), 'צבועים 4 חלקים: 4 עשיריות = 0.4.');
  assert.equal(T(explain({ type: 'pic-id', shape: 'strip', t: 1 })), 'צבוע חלק אחד: עשירית אחת = 0.1.');
  assert.equal(T(explain({ type: 'pic-id', shape: 'strip', t: 10 })), 'כל 10 החלקים צבועים: 10 עשיריות הן שלם אחד = 1.');
  assert.equal(T(hint({ type: 'pic-id', shape: 'two', t: 13 }, '2')), 'רצועה שצבועה כולה היא שלם אחד. כמה עשיריות צבועות ברצועה השנייה?');
  assert.equal(T(explain({ type: 'pic-id', shape: 'two', t: 13 })), 'רצועה שלמה היא שלם אחד, ועוד 3 עשיריות: 1.3.');
  const pc = { type: 'pic-color', t: 6, strips: 1 };
  assert.equal(T(hint(pc, [true, true, false, false, false, false, false, false, false, false])), 'כל חלק בציור הוא עשירית. כמה עשיריות יש ב-0.6? צבעי כמה חלקים.');
  assert.equal(T(explain(pc, [true, true, false, false, false, false, false, false, false, false])), '0.6 זה 6 עשיריות, אז צריך לצבוע 6 חלקים. צבעת 2 חלקים.');
  const pc2 = { type: 'pic-color', t: 15, strips: 2 };
  assert.equal(T(hint(pc2, new Array(20).fill(false))), 'רצועה שלמה היא שלם אחד, וכל חלק ברצועה השנייה הוא עשירית. כמה עשיריות יש ב-1.5 חוץ מהשלם?');
  assert.ok(!/d חלקים/.test(T(hint(pc, []))) && !/d חלקים/.test(T(hint(pc2, [])))); // the first hint never gives the count
  assert.equal(T(hint({ type: 'pic-color', t: 20, strips: 2 }, new Array(20).fill(false))), '2 זה שני שלמים. כל רצועה היא שלם אחד.');
  const lp = { type: 'lp', t: 14 };
  assert.equal(T(explain(lp)), '1.4 זה שלם אחד ו-4 עשיריות: מתחילים ב-1 וסופרים 4 שנתות ימינה. (שנתה היא קו קטן על הישר.)');
  assert.equal(T(explain({ type: 'lp', t: 1 })), '0.1 זה עשירית אחת: מתחילים ב-0 וסופרים שנתה אחת ימינה. (שנתה היא קו קטן על הישר.)');
  assert.equal(T(hint({ type: 'd2f', d: 3 }, '4')), 'הספרה שמימין לנקודה אומרת כמה עשיריות יש. כמה עשיריות יש ב-0.3?');
  assert.equal(T(explain({ type: 'd2f', d: 3 })), '0.3 זה 3 עשיריות, ובשבר פשוט: 3/10.');
  assert.equal(T(hint({ type: 'f2d', d: 7 }, '1')), '7/10 זה 7 עשיריות. העשיריות נכתבות מימין לנקודה.');
  assert.equal(T(explain({ type: 'f2d', d: 7 })), '7/10 = 7 עשיריות = 0.7. אין שלמים, ולכן כותבים 0 לפני הנקודה.');
  const c = (a, b) => ({ type: 'cmp', a: { t: a[0], text: a[1] }, b: { t: b[0], text: b[1] } });
  assert.equal(T(hint(c([19, '1.9'], [24, '2.4']), '>')), 'קודם משווים את השלמים — הספרה שמשמאל לנקודה.');
  assert.equal(T(hint(c([2, '0.2'], [7, '0.7']), '>')), 'השלמים שווים. עכשיו משווים את העשיריות — הספרה שמימין לנקודה.');
  assert.equal(T(hint(c([20, '2'], [15, '1.5']), '<')), 'מספר שלם אפשר לכתוב עם 0 עשיריות: 2 = 2.0. עכשיו השווי.');
  assert.equal(T(hint(c([30, '3'], [30, '3.0']), '<')), '3.0 זה 3 שלמים ו-0 עשיריות.');
  assert.equal(T(hint(c([10, '1'], [10, '1.0']), '<')), '1.0 זה שלם אחד ו-0 עשיריות.');
  assert.equal(T(hint(c([6, '0.6'], [6, '0.6']), '<')), 'הסתכלי טוב על שני המספרים: יש ביניהם הבדל?');
  assert.equal(T(explain(c([19, '1.9'], [24, '2.4']))), '1.9 < 2.4. ב-2.4 יש יותר שלמים, ולכן 2.4 גדול מ-1.9. הצד הפתוח של הסימן פונה אל המספר הגדול.');
  assert.equal(T(explain(c([2, '0.2'], [7, '0.7']))), '0.2 < 0.7. יש להם אותו מספר שלמים, וב-0.7 יש יותר עשיריות, ולכן 0.7 גדול מ-0.2. הצד הפתוח של הסימן פונה אל המספר הגדול.');
  assert.equal(T(explain(c([20, '2'], [15, '1.5']))), '2 > 1.5. 2 זה 2.0. ב-2 יש יותר שלמים, ולכן 2 גדול מ-1.5. הצד הפתוח של הסימן פונה אל המספר הגדול.');
  assert.equal(T(explain(c([6, '0.6'], [6, '0.6']))), '0.6 = 0.6. הם אותו מספר, ולכן הם שווים.');
  assert.equal(T(explain(c([10, '1'], [10, '1.0']))), '1 = 1.0. הם אותו מספר, ולכן הם שווים.');
});

test('mock round: 20 items + 1 bonus, in the teacher order, unique keys', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const items = mockRound(seed);
    assert.equal(items.length, 21);
    assert.equal(items.filter((i) => i.bonus).length, 1);
    assert.equal(items[20].bonus, true);
    assert.equal(new Set(items.map((i) => i.key)).size, 21);
    const sections = items.slice(0, 20).map((i) => i.section);
    assert.deepEqual(sections.filter((s, i) => s !== sections[i - 1]), ['words', 'pictures', 'line', 'fractions', 'compare', 'between']);
    const count = (t) => items.filter((i) => i.type === t).length;
    assert.deepEqual([count('w2n'), count('n2w'), count('pic-id'), count('pic-color'), count('lp'), count('d2f'), count('f2d'), count('cmp'), count('between'), count('problem')], [2, 2, 2, 1, 2, 2, 2, 4, 2, 1]);
    assert.equal(count('lf'), 1);
    for (const it of items) checkItemTexts(it);
  }
});

test('stars: 60% / 80% / 100%', () => {
  assert.equal(starsFor(4, 8), 0); // 50%
  assert.equal(starsFor(5, 8), 1); // 62.5%
  assert.equal(starsFor(6, 8), 1); // 75%
  assert.equal(starsFor(7, 8), 2); // 87.5%
  assert.equal(starsFor(8, 8), 3);
  assert.equal(starsFor(12, 20), 1);
  assert.equal(starsFor(16, 20), 2);
  assert.equal(starsFor(20, 20), 3);
  assert.equal(starsFor(11, 20), 0);
  assert.equal(starsFor(3, 4), 1);
  assert.equal(starsFor(0, 0), 0);
});

test('typed numbers: 1 and 1.0 are the same answer, and fmt/parse never produce float noise', () => {
  assert.equal(parse('1').t, parse('1.0').t);
  assert.equal(fmt(parse('2.9').t), '2.9');
});

test('every explanation/description puts a whole expression in ONE ltr span (no per-token spans)', () => {
  const c = (a, b) => ({ type: 'cmp', a: { t: a[0], text: a[1] }, b: { t: b[0], text: b[1] } });
  const item = c([20, '2'], [15, '1.5']);
  const whole = (html, text) => assert.ok(html.includes(`<span class="num" dir="ltr">${text}</span>`), `${text} in ${html}`);
  whole(explain(item), '2 &gt; 1.5');
  whole(describeItem(item), '2 ◯ 1.5');
  whole(describeAnswer(item, '<'), '2 &lt; 1.5');
  whole(describeCorrect(item), '2 &gt; 1.5');
  const b = { type: 'between', a: 13, b: 9, phases: 1 };
  whole(describeItem(b), '1.3 &lt; □ &lt; 0.9');
  const p = buildItem({ type: 'problem', tpl: 3, a: 7, b: 3 }, mulberry32(1));
  whole(describeAnswer(p, { n1: 7, op: '-', n2: 3, res: '0.4' }, 0), '0.7 − 0.3 = 0.4');
  whole(describeCorrect(p, 0), '0.7 − 0.3 = 0.4');
  // no expression is split in several adjacent spans
  for (const html of [explain(item), describeItem(item), describeAnswer(item, '='), describeItem(b), describeCorrect(p, 0)]) assert.ok(!/<[/]span> <span class="num" dir="ltr">[<>=&◯□+−]/.test(html), html);
});

test('singular wording: one painted part, one valid value; cmp key does not depend on order', () => {
  assert.equal(textOf(explain({ type: 'between', a: 22, b: 24 })), 'סופרים עשיריות מ-2.2: המספר 2.3 מתאים.');
  assert.equal(textOf(describeItem({ type: 'pic-id', shape: 'strip', t: 1 })), 'ציור (רצועה): חלק אחד צבוע');
  const c = (a, b) => ({ type: 'cmp', a: { t: a[0], text: a[1] }, b: { t: b[0], text: b[1] } });
  assert.equal(buildItem(c([2, '0.2'], [7, '0.7']), mulberry32(1)).key, buildItem(c([7, '0.7'], [2, '0.2']), mulberry32(1)).key);
});

test('no card text anywhere contains "null" or "undefined" (items, instructions, texts)', () => {
  for (let seed = 1; seed <= 200; seed += 1) for (const st of STATIONS) for (const it of practiceRound(st.id, seed)) {
    for (const t of [it.instruction, describeItem(it), describeCorrect(it)]) assert.ok(!/null|undefined/.test(textOf(t)), t);
  }
});

test('d2f accepts only a single digit', () => {
  const it = { type: 'd2f', d: 3 };
  assert.equal(evaluate(it, '3').status, 'correct');
  for (const bad of ['03', '3.', ' 3', '', '33']) assert.equal(evaluate(it, bad).status, 'wrong', bad);
});

test('problem options: every wrong option is a MATH mistake, never the right number in another form (500 seeds and every a, b, template)', () => {
  const valueOf = (o) => Number(/(\d+(?:\.\d+)?)/.exec(textOf(o.html))[1]);
  const check = (item, where) => {
    const right = item.options.filter((o) => o.kind === 'correct');
    assert.equal(right.length, 1, where);
    assert.equal(item.options.length, 3, where);
    const ok = valueOf(right[0]);
    assert.equal(ok, item.r / 10, where);
    const seen = new Set();
    for (const o of item.options) {
      const v = valueOf(o);
      assert.ok(v > 0 && v <= 2, `${where}: ${v} out of range`);
      assert.ok(!seen.has(v), `${where}: duplicate value ${v}`);
      seen.add(v);
      if (o.kind !== 'correct') assert.notEqual(v, ok, `${where}: a wrong option holds the right value`);
      assert.ok(textOf(o.html).length > 12, `${where}: not a full sentence: ${textOf(o.html)}`);
    }
    assert.deepEqual(item.options.map((o) => o.kind).filter((k) => k !== 'correct').every((k) => k === 'wrong-op' || k === 'wrong-count'), true, where);
  };
  for (let seed = 1; seed <= 500; seed += 1) {
    for (const i of [...practiceRound('problems', seed), ...mockRound(seed)].filter((x) => x.type === 'problem')) check(i, `seed ${seed}`);
  }
  for (const i of worksheetRound('problems').filter((x) => x.type === 'problem')) check(i, 'worksheet');
  for (let tpl = 1; tpl <= 6; tpl += 1) {
    const op = tpl <= 2 ? '+' : tpl === 4 ? '+' : '-';
    for (let a = 1; a <= 9; a += 1) for (let b = 1; b <= 9; b += 1) {
      if (op === '-' && !(a >= 2 && b < a)) continue;
      check(buildItem({ type: 'problem', tpl, a, b }, mulberry32(a * 10 + b)), `tpl ${tpl} ${a},${b}`);
    }
  }
});
