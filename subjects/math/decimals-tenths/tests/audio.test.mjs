// Every number the words station can ask about has its "listen" recording (audio/wNN.mp3, Avri).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';

test('a non-empty recording exists for every number 0.1 .. 5.9', () => {
  const missing = [];
  for (let t = 1; t <= 59; t += 1) {
    if (t % 10 === 0) continue;
    const f = new URL(`../audio/w${String(t).padStart(2, '0')}.mp3`, import.meta.url);
    let size = 0;
    try { size = statSync(f).size; } catch { /* missing */ }
    if (size < 2000) missing.push(t);
  }
  assert.deepEqual(missing, []);
});
