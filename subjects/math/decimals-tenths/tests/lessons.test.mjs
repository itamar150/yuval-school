import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LESSONS, hasLesson } from '../js/ui/lessons.js';
import { STATIONS } from '../js/engine/stations.js';
import { readingHtml } from '../js/ui/lessonWords.js';
import { phrase } from '../js/engine/words.js';
import { textOf } from '../js/engine/text.js';

test('every station has its own lesson, and nothing else has one', () => {
  assert.deepEqual(Object.keys(LESSONS).sort(), STATIONS.map((s) => s.id).sort());
  for (const s of STATIONS) assert.ok(hasLesson(s.id), s.id);
  assert.equal(hasLesson('mock'), false);
  assert.equal(hasLesson('xyz'), false);
  assert.equal(hasLesson('toString'), false);
});

test('a lesson is 4-6 steps: sentence, mount(), exactly one try-it step and it is last, steps with an action are marked', () => {
  for (const [id, make] of Object.entries(LESSONS)) {
    const steps = make();
    assert.ok(steps.length >= 4 && steps.length <= 6, `${id}: ${steps.length} steps`);
    steps.forEach((st, i) => {
      assert.equal(typeof st.say, 'string', `${id}#${i + 1} say`);
      assert.ok(st.say.length > 5, `${id}#${i + 1} say is empty`);
      assert.equal(typeof st.mount, 'function', `${id}#${i + 1} mount`);
      assert.equal(Boolean(st.tryIt), i === steps.length - 1, `${id}#${i + 1} try-it flag`);
      if (st.tryIt) assert.ok(!st.action, `${id}: the try-it step is never locked`);
    });
    assert.ok(steps[0].action, `${id}: step 1 needs an action (the child touches before "next")`);
  }
});

test('two calls give independent lessons (state lives in the closure of one visit)', () => {
  for (const make of Object.values(LESSONS)) assert.notEqual(make()[0], make()[0]);
});

test('the reading of a number in words is the engine phrase, split in two colours', () => {
  for (const t of [14, 7, 23, 36, 20, 1, 10]) {
    const text = textOf(readingHtml(t)).replace(/\s+/g, ' ').trim();
    assert.equal(text, phrase(t), String(t));
  }
  assert.match(readingHtml(14), /<u class="vav">ו<\/u>/);
  assert.doesNotMatch(readingHtml(7), /vav/, 'no "ו" when there are no wholes');
});

test('lesson code never hand-types a number word: they come from the words engine', () => {
  const dir = new URL('../js/ui/', import.meta.url);
  const numberWord = /(?<![א-ת])(?:אחד|אחת|שתי|שתיים|שניים|שלוש|שלושה|ארבע|ארבעה|חמש|חמישה|שש|שישה|שבע|שבעה|שמונה|תשע|תשעה|עשר|עשרה)(?![א-ת])/g;
  const allowed = new Set(['קפיצה אחת']); // a count of hops (not a number of the lesson), written once in lessonLine.js
  for (const f of readdirSync(dir).filter((x) => /^lesson.*\.js$/.test(x))) {
    let src = readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\s\/\/.*$/, '')).join('\n');
    for (const a of allowed) src = src.split(a).join('');
    const hits = [...src.matchAll(numberWord)].map((m) => src.slice(Math.max(0, m.index - 12), m.index + m[0].length + 6));
    assert.deepEqual(hits, [], `${f}: hand-typed number words`);
  }
});
