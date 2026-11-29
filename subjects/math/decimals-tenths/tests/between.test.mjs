import test from 'node:test';
import assert from 'node:assert/strict';
import { worksheetRound, evaluate } from '../js/engine/stations.js';
import { fmt } from '../js/engine/tenths.js';

// Every string the keypad can produce for 0 .. 6.0 in steps of 0.1, plus the W.0 spelling of whole numbers.
const ALL = [];
for (let t = 0; t <= 60; t += 1) {
  ALL.push({ t, s: fmt(t) });
  if (t % 10 === 0) ALL.push({ t, s: fmt(t, true) });
}

test('each of the 8 sheet items accepts exactly the values between the ends', () => {
  const items = worksheetRound('between');
  assert.equal(items.length, 8);
  for (const item of items) {
    const accepted = ALL.filter((x) => evaluate(item, x.s).status === 'correct').map((x) => x.s);
    const expected = ALL.filter((x) => x.t > item.a && x.t < item.b).map((x) => x.s);
    assert.deepEqual(accepted, expected, `${fmt(item.a)} < [] < ${fmt(item.b)}`);
    assert.ok(expected.length > 0);
  }
});

test('0.7 < [] < 1.1 gives {0.8, 0.9, 1, 1.0}', () => {
  const item = worksheetRound('between').find((i) => i.a === 7);
  assert.deepEqual(ALL.filter((x) => evaluate(item, x.s).status === 'correct').map((x) => x.s), ['0.8', '0.9', '1', '1.0']);
});

test('1.8 < [] < 2.2 includes 2 and 2.0; the ends are rejected', () => {
  const item = worksheetRound('between').find((i) => i.a === 18);
  const ok = ALL.filter((x) => evaluate(item, x.s).status === 'correct').map((x) => x.s);
  assert.deepEqual(ok, ['1.9', '2', '2.0', '2.1']);
  for (const end of ['1.8', '2.2']) assert.equal(evaluate(item, end).status, 'wrong');
});

test('badly written answers are format notes, not attempts', () => {
  const item = worksheetRound('between')[0];
  for (const bad of ['.3', '0.', '03', '0.35', 'abc']) assert.equal(evaluate(item, bad).status, 'format', bad);
  assert.equal(evaluate(item, '0,3').status, 'correct');
});
