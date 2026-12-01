// QUIZ-002: fraction against decimal in the compare station, and the new "fill the missing numbers" line question (lf).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATIONS, practiceRound, mockRound, solution, wrongAnswers, evaluate, hint, explain,
  describeItem, describeAnswer, describeCorrect, buildItem,
} from '../js/engine/stations.js';
import { mulberry32 } from '../js/engine/rng.js';
import { textOf } from '../js/engine/text.js';
import { fmt } from '../js/engine/tenths.js';

const SEEDS = 1000;
const flat = (type) => {
  const out = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    for (const st of STATIONS) for (const it of practiceRound(st.id, seed, { level: 0 })) if (it.type === type) out.push(it);
  }
  return out;
};
const fracSide = (i) => (i.a.frac ? i.a : i.b);
const decSide = (i) => (i.a.frac ? i.b : i.a);
const isFracCmp = (i) => Boolean(i.a.frac || i.b.frac);
const mk = (a, b) => buildItem({ type: 'cmp', a, b }, mulberry32(1));
const fr = (n) => ({ t: n, text: `${n}/10`, frac: n });
const dec = (t) => ({ t, text: fmt(t) });

// ------------------------------------------------------------------ A: fraction against decimal
test('cmp fraction-vs-decimal: values, sides and keys (1000 seeds)', () => {
  let left = 0; let right = 0;
  for (const it of flat('cmp').filter(isFracCmp)) {
    const f = fracSide(it); const d = decSide(it);
    assert.ok(!(it.a.frac && it.b.frac));
    assert.ok(f.frac >= 1 && f.frac <= 9);
    assert.equal(f.t, f.frac); // t is in tenths, like every value in the engine
    assert.equal(f.text, `${f.frac}/10`);
    assert.ok(d.t >= 1 && d.t <= 19 && d.t !== 10, `decimal side ${d.text}`);
    assert.equal(d.text, fmt(d.t));
    assert.ok(!d.frac);
    if (it.a.frac) left += 1; else right += 1;
  }
  assert.ok(left > 500 && right > 500, `sides ${left}/${right}`);
  assert.equal(mk(fr(1), dec(1)).key, 'cmp:0.1:1/10');
  assert.equal(mk(dec(1), fr(1)).key, mk(fr(1), dec(1)).key);
  assert.notEqual(mk(fr(1), dec(1)).key, mk(dec(1), dec(1)).key); // 0.1 against 1/10 is not 0.1 against 0.1
  assert.equal(evaluate(mk(fr(1), dec(1)), '=').status, 'correct');
  assert.equal(evaluate(mk(fr(7), dec(12)), '<').status, 'correct');
  assert.equal(evaluate(mk(fr(7), dec(12)), '>').status, 'wrong');
});

test('cmp fraction-vs-decimal: practice has exactly 2 (one equal at least), mock exactly 1', () => {
  let equal = 0; let all = 0; let small = 0; let trap = 0; let atFront = 0;
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const items = practiceRound('compare', seed);
    assert.equal(items.length, 8);
    const f = items.filter(isFracCmp);
    assert.equal(f.length, 2, `seed ${seed}`);
    assert.ok(f.some((i) => i.a.t === i.b.t), `seed ${seed}: no equal pair`);
    for (const i of f) {
      all += 1;
      if (i.a.t === i.b.t) equal += 1;
      if (decSide(i).t < 10) small += 1;
      if (decSide(i).t > 10 && decSide(i).t % 10 < fracSide(i).frac) trap += 1;
    }
    if (isFracCmp(items[0]) || isFracCmp(items[1])) atFront += 1;
  }
  assert.ok(equal / all > 0.45 && equal / all < 0.7, `equal share ${equal / all}`); // one is forced, the other is equal a third of the time
  assert.ok(small / all > 0.5, `small decimals ${small / all}`);
  assert.ok(trap > 100, `traps ${trap}`);
  assert.ok(atFront > SEEDS * 0.2 && atFront < SEEDS * 0.8, `fraction pairs are mixed into the round: ${atFront}`);
  for (let seed = 1; seed <= 300; seed += 1) assert.equal(mockRound(seed).filter((i) => i.type === 'cmp' && isFracCmp(i)).length, 1);
});

test('cmp fraction-vs-decimal: hint, explanation and descriptions use a stacked fraction in one ltr island', () => {
  assert.equal(textOf(hint(mk(dec(3), fr(3)), '<')), 'קודם הופכים את השבר למספר עשרוני: 3/10 = 0.3. עכשיו השווי.');
  assert.equal(textOf(explain(mk(dec(3), fr(3)))), '3/10 = 0.3. הם אותו מספר, ולכן הם שווים.');
  assert.equal(textOf(explain(mk(fr(7), dec(12)))), '7/10 < 1.2. 7/10 = 0.7. ב-1.2 יש יותר שלמים, ולכן 1.2 גדול מ-0.7. הצד הפתוח של הסימן פונה אל המספר הגדול.');
  assert.equal(textOf(explain(mk(dec(5), fr(8)))), '0.5 < 8/10. 8/10 = 0.8. יש להם אותו מספר שלמים, וב-0.8 יש יותר עשיריות, ולכן 0.8 גדול מ-0.5. הצד הפתוח של הסימן פונה אל המספר הגדול.');
  const item = mk(fr(7), dec(12));
  const html = explain(item);
  assert.ok(html.includes('<span class="frac-n">7</span><span class="frac-d">10</span>'));
  assert.ok(html.startsWith('<span class="num" dir="ltr"><span class="num" dir="ltr"><span class="frac-wrap"'), 'the fraction sits inside the single island of the expression');
  assert.ok(html.includes('&lt; 1.2'), 'the sign and the decimal are in the same island');
  assert.equal(textOf(explain(mk(fr(6), dec(6)))).split('6/10 = 0.6').length, 2, 'an equal pair says the conversion once');
  assert.equal(textOf(describeItem(item)), '7/10 ◯ 1.2');
  assert.equal(textOf(describeAnswer(item, '>')), '7/10 > 1.2');
  assert.equal(textOf(describeCorrect(item)), '7/10 < 1.2');
  for (const x of [describeItem(item), describeAnswer(item, '>'), describeCorrect(item), explain(item), hint(item, '>')]) {
    assert.ok(!/\d\/10/.test(x.replace(/data-plain="[^"]*"/g, '')), `no n/10 text left for the child: ${x}`);
  }
});

// ------------------------------------------------------------------ B: lf
test('lf: generator constraints for 500 seeds, keys unique inside a round', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 500; seed += 1) {
    const round = practiceRound('line', seed);
    assert.deepEqual(['lp', 'lr', 'lf'].map((t) => round.filter((i) => i.type === t).length), [4, 2, 2]);
    const lfs = round.filter((i) => i.type === 'lf');
    assert.notEqual(lfs[0].key, lfs[1].key);
    for (const it of lfs) {
      seen.add(it.key);
      assert.equal(it.hints.length, 2); assert.equal(it.blanks.length, 3);
      const all = [...it.hints, ...it.blanks].sort((a, b) => a - b);
      assert.equal(new Set(all).size, 5);
      for (const t of all) assert.ok(t >= 2 && t <= 18 && Math.abs(t - 10) >= 2, `tick ${t}`);
      for (let k = 1; k < 5; k += 1) assert.ok(all[k] - all[k - 1] >= 3, `gap in ${all}`);
      assert.ok(it.blanks.some((t) => t < 10) && it.blanks.some((t) => t > 10), `blanks on both sides of 1: ${it.blanks}`);
      assert.deepEqual(it.blanks, [...it.blanks].sort((a, b) => a - b));
      assert.equal(it.station, 'line');
      assert.equal(it.instruction, 'השלימו את המספרים החסרים על ישר המספרים');
    }
  }
  assert.ok(seen.size > 100, `variety ${seen.size}`);
  for (let seed = 1; seed <= 300; seed += 1) {
    assert.deepEqual(mockRound(seed).filter((i) => i.section === 'line').map((i) => i.type).sort(), ['lf', 'lp', 'lp']);
  }
});

test('lf: evaluate (right, partly wrong, format), solution and texts', () => {
  const it = buildItem({ type: 'lf', hints: [6, 12], blanks: [3, 15, 18] }, mulberry32(1));
  assert.equal(it.key, 'lf:6,12:3,15,18');
  assert.deepEqual(solution(it), ['0.3', '1.5', '1.8']);
  assert.equal(evaluate(it, ['0.3', '1.5', '1.8']).status, 'correct');
  const part = evaluate(it, ['0.3', '1.4', '1.9']);
  assert.equal(part.status, 'wrong');
  assert.deepEqual(part.marks, [true, false, false]);
  assert.deepEqual(evaluate(it, ['0.2', '1.5', '1.8']).marks, [false, true, true]);
  for (const bad of [['.3', '1.5', '1.8'], ['0.3', '1.', '1.8'], ['0.3', '1.5', ''], ['0.3', '1.5', '01.8']]) {
    const r = evaluate(it, bad);
    assert.equal(r.status, 'format', JSON.stringify(bad));
    assert.ok(r.note && r.note.length > 5);
  }
  assert.equal(evaluate(it, ['1.5', '0.3', '1.8']).status, 'wrong'); // every box has its own tick
  assert.equal(textOf(hint(it, ['0.3', '1.4', '1.9'])), 'כל שנתה קטנה היא עשירית. התחילי ממספר שאת יודעת וספרי שנתות: ממנו קדימה מוסיפים עשירית, ואחורה מורידים עשירית.');
  assert.equal(textOf(explain(it, ['0.3', '1.4', '1.9'])), 'סופרים בקפיצות של עשירית, משמאל לימין. משבצת 2: 1.4, 1.5, 1.6; משבצת 3: 1.7, 1.8, 1.9.');
  assert.equal(textOf(explain(it)), 'סופרים בקפיצות של עשירית, משמאל לימין. משבצת 1: 0.2, 0.3, 0.4; משבצת 2: 1.4, 1.5, 1.6; משבצת 3: 1.7, 1.8, 1.9.');
  assert.equal(textOf(describeItem(it)), 'על הישר כתובים 0.6 ו-1.2, ויש 3 משבצות להשלמה');
  assert.equal(textOf(describeAnswer(it, ['0.3', '', '1.9'])), 'משבצת 1: 0.3; משבצת 2: □; משבצת 3: 1.9');
  assert.equal(textOf(describeCorrect(it)), 'משבצת 1: 0.3; משבצת 2: 1.5; משבצת 3: 1.8');
  for (const w of wrongAnswers(it)) assert.equal(evaluate(it, w).status, 'wrong');
  // around 1 the sequence shows "1", never "1.0"
  assert.equal(textOf(explain({ type: 'lf', hints: [3, 16], blanks: [9, 12, 18] }, ['0.8', '1.2', '1.8'])), 'סופרים בקפיצות של עשירית, משמאל לימין. משבצת 1: 0.8, 0.9, 1.');
});
