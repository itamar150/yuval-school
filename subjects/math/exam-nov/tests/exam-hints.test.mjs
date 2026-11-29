// Hint 3 is a worked example on OTHER numbers: it must never be the question itself, or hand over its answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { makeExamRound } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');

const text = (h) => String(h ?? '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
const numbersIn = (s) => [...text(s).matchAll(/(?<![\d,.])\d[\d,]*(?![\d])/g)].map((m) => Number(m[0].replace(/,/g, '')));
const STATIONS = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113];

test('hint 3 never repeats the question: not all of its numbers, and not its answer next to "="', () => {
  const bad = new Map();
  for (const st of STATIONS) {
    for (let seed = 1; seed <= 250; seed++) {
      for (const q of makeExamRound(st, makeRng(seed * 7919 + st), [])) {
        if (q.type === 'steps' || q.type === 'multi' || q.type === 'draw') continue;
        const hint = text((q.hints || [])[2]);
        const hintNums = numbersIn(hint);
        const own = [...new Set(numbersIn(q.show).concat(numbersIn(q.prompt)))];
        const answers = q.type === 'number' ? [q.answer] : q.type === 'pair' ? q.answer : [];
        const sameNumbers = own.length >= 2 && own.every((n) => hintNums.includes(n));
        const statesAnswer = answers.length > 0 && answers.every((a) => new RegExp(`(=|התשובה:?|הוא|היא) ?${String(a).replace(/\B(?=(\d{3})+(?!\d))/g, ',?')}(?![\d,])`).test(hint));
        if (sameNumbers || (statesAnswer && answers.some((a) => a >= 10 && own.includes(a) === false && own.some((n) => hintNums.includes(n))))) {
          const k = q.skill + (sameNumbers ? ' same-numbers' : ' states-answer');
          const e = bad.get(k) || { n: 0, ex: `seed ${seed * 7919 + st}: ${text(q.prompt).slice(0, 70)} => ${hint.slice(0, 120)}` };
          e.n++; bad.set(k, e);
        }
      }
    }
  }
  assert.equal(bad.size, 0, JSON.stringify([...bad], null, 1));
});
