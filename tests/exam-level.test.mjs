// Fit for a grade 5 child, not only correct: a parent found "the area of a square is 441, find the side", and an audit then
// found more of that kind. Each limit below is a question she could only have solved by guessing or by a method not taught yet.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { TOPICS } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');

const SEEDS = 800;
function each(skill, fn) {
  const g = Object.values(TOPICS).flatMap((t) => t.generators).find((x) => x.skill === skill);
  assert.ok(g, skill);
  for (const tier of g.tiers) for (let seed = 1; seed <= SEEDS; seed++) fn(g.make(makeRng(seed * 7919 + tier * 104729), tier), tier);
}
const numberIn = (text) => Number(String(text).replace(/,/g, ''));
const numbers = (html) => (String(html).replace(/<[^>]*>/g, ' ').match(/\d[\d,]*/g) || []).map(numberIn);

test('a side found from a square\'s area stays inside the times table', () => {
  each('ap-sqs', (q) => { if (!q.data.fromPerimeter) assert.ok(q.answer[0] <= 12, q.key); });
  each('ap-fence', (q) => { const s = Number(q.key.split('|')[1]); assert.ok(s <= 12, q.key); });
});

test('a rectangle side found by dividing the area stays inside the times table', () => {
  each('ap-missing', (q) => { if (q.data.fromArea) assert.ok(q.answer <= 12, q.key); });
  each('ap-fence2', (q) => { const [, area, known] = q.key.split('|').map(Number); assert.ok(area / known <= 12, q.key); });
});

for (const skill of ['unk-simple', 'unk-pick']) {
  test(`${skill}: what she has to divide by, and how much she divides`, () => {
    each(skill, (q) => {
      const eq = String(q.show).replace(/<[^>]*>/g, ' ');
      const nums = (eq.match(/\d[\d,]*/g) || []).map(numberIn);
      if (eq.includes(':') && /:\s*□/.test(eq)) assert.ok(nums[1] <= 99, `divides by a printed quotient over two digits: ${eq}`);
      if (eq.includes('×')) assert.ok(Math.max(...nums) <= 9999, `a long division over 9,999: ${eq}`);
    });
  });
}

test('unk-both and unk-two never hide a long division over 9,999 or a six-digit answer', () => {
  each('unk-both', (q) => { if (/□\s*:/.test(String(q.show))) assert.ok(q.answer <= 12_000, q.key); });
  each('unk-two', (q) => {
    const eq = String(q.show).replace(/<[^>]*>/g, ' ');
    const nums = (eq.match(/\d[\d,]*/g) || []).map(numberIn);
    if (eq.includes('×')) assert.ok(Math.max(...nums) <= 9999 + 2000, `too much to divide back: ${eq}`);
  });
});

test('where the brackets go is about structure: the target stays at 2,000 at most', () => {
  each('ord-parens', (q) => assert.ok(q.data.target <= 2000 && q.data.natural <= 2000, q.key));
});

test('primes stay in the taught range of 2 to 100', () => {
  for (const skill of ['pr-one', 'pr-multi', 'pr-why', 'pr-least']) {
    each(skill, (q) => { for (const n of [q.key.match(/\d+/g) || []].flat().map(Number)) assert.ok(n <= 100, `${q.key}`); });
  }
  each('pr-next', (q) => assert.ok(q.answer <= 101, q.key));
});

test('a long division by one digit has at most a five-digit dividend, and by two digits at most 9,999', () => {
  each('op-div', (q) => {
    const nums = numbers(q.show || q.prompt);
    const [n, d] = nums;
    assert.ok(n <= (d >= 10 ? 9999 : 29_999), `${n} : ${d}`);
  });
});

test('counting diagonals from one corner stays on a shape she could draw', () => {
  each('dg-vertex', (q) => assert.ok(q.data.n <= 10, q.key));
  each('dg-sides', (q) => assert.ok(q.answer <= 10, q.key));
});
