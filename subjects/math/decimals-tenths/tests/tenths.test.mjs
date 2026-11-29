import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt, parse, applyKey, cmp, signOf } from '../js/engine/tenths.js';

test('fmt: whole values have no .0 unless asked', () => {
  assert.equal(fmt(0), '0');
  assert.equal(fmt(5), '0.5');
  assert.equal(fmt(10), '1');
  assert.equal(fmt(14), '1.4');
  assert.equal(fmt(20), '2');
  assert.equal(fmt(59), '5.9');
  assert.equal(fmt(10, true), '1.0');
  assert.equal(fmt(14, true), '1.4');
});

test('parse: accepted forms', () => {
  assert.deepEqual(parse('1'), { ok: true, t: 10 });
  assert.deepEqual(parse('1.0'), { ok: true, t: 10 });
  assert.deepEqual(parse('0'), { ok: true, t: 0 });
  assert.deepEqual(parse('0.5'), { ok: true, t: 5 });
  assert.deepEqual(parse('0,5'), { ok: true, t: 5 });
  assert.deepEqual(parse(' 2.9 '), { ok: true, t: 29 });
  assert.deepEqual(parse('12'), { ok: true, t: 120 });
  assert.deepEqual(parse('99.9'), { ok: true, t: 999 });
});

test('parse: rejected forms and reasons', () => {
  assert.equal(parse('').ok, false);
  assert.equal(parse('   ').reason, 'empty');
  assert.equal(parse('.5').reason, 'leading-dot');
  assert.equal(parse(',5').reason, 'leading-dot');
  assert.equal(parse('5.').reason, 'trailing-dot');
  assert.equal(parse('05').reason, 'leading-zero');
  assert.equal(parse('00').reason, 'leading-zero');
  assert.equal(parse('1.55').reason, 'bad');
  assert.equal(parse('abc').reason, 'bad');
  assert.equal(parse('100').reason, 'bad');
  assert.equal(parse('1.2.3').reason, 'bad');
  assert.equal(parse('-1').reason, 'bad');
});

test('parse and fmt agree on every value 0..59 (no float involved)', () => {
  for (let t = 0; t <= 59; t += 1) {
    assert.equal(parse(fmt(t)).t, t);
    assert.equal(parse(fmt(t, true)).t, t);
  }
});

test('applyKey: keypad rules', () => {
  assert.deepEqual(applyKey('', '5'), { value: '5', rejected: false });
  assert.deepEqual(applyKey('0', '7'), { value: '7', rejected: false });
  assert.deepEqual(applyKey('0', '0'), { value: '0', rejected: false });
  assert.deepEqual(applyKey('1', '2'), { value: '12', rejected: false });
  assert.deepEqual(applyKey('12', '3'), { value: '12', rejected: true });
  assert.deepEqual(applyKey('1', '.'), { value: '1.', rejected: false });
  assert.deepEqual(applyKey('1.', '.'), { value: '1.', rejected: false });
  assert.deepEqual(applyKey('1.4', '.'), { value: '1.4', rejected: false });
  assert.deepEqual(applyKey('1.', '4'), { value: '1.4', rejected: false });
  assert.deepEqual(applyKey('1.4', '5'), { value: '1.4', rejected: true });
  assert.deepEqual(applyKey('1.4', 'back'), { value: '1.', rejected: false });
  assert.deepEqual(applyKey('', 'back'), { value: '', rejected: false });
  assert.deepEqual(applyKey('', '.'), { value: '.', rejected: false });
  assert.deepEqual(applyKey('3', '.', { dot: false }), { value: '3', rejected: false });
  assert.deepEqual(applyKey('', ',', {}), { value: '.', rejected: false });
});

test('cmp and signOf', () => {
  assert.equal(cmp(2, 7), -1);
  assert.equal(cmp(20, 15), 1);
  assert.equal(cmp(10, 10), 0);
  assert.equal(signOf(2, 7), '<');
  assert.equal(signOf(20, 15), '>');
  assert.equal(signOf(6, 6), '=');
});
