// The Hebrew a child reads in the exam world, scanned over every station: number agreement, "ו" before words,
// equations kept whole in one left-to-right box, no concave shapes where diagonals are counted, and the reminder cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { TOPICS, makeExamRound } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');
const { rtlSafeQuestion } = await import('../js/engine/exam/rtl.js');
const { MOCK_STATION } = await import('../js/data/stations.js');

const STATIONS = Object.keys(TOPICS).map(Number);
const SEEDS = 60;
const SWEEP = 250;
const noSvg = (h) => String(h ?? '').replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>');

// Every piece of HTML a question shows, with its name.
function pieces(q) {
  const out = [['prompt', q.prompt], ['show', q.show], ['solution', q.solution]];
  (q.hints || []).forEach((h, i) => out.push([`hint${i + 1}`, h]));
  (q.options || []).forEach((o, i) => out.push([`option${i}`, o.label]));
  (q.steps || []).forEach((s, i) => { out.push([`step${i}`, s.prompt]); (s.options || []).forEach((o, j) => out.push([`step${i}option${j}`, o.label])); });
  (q.labels || []).forEach((l, i) => out.push([`label${i}`, l]));
  return out.filter(([, h]) => typeof h === 'string').map(([name, h]) => [name, noSvg(h)]);
}
// Questions are made once: `SEEDS` full rounds of every station, plus a sweep of every generator at every tier, so that rare
// forms (a remainder of 1, a one-part answer) are met too. The sweep goes through the same left-to-right and number-glue
// pass that real questions get.
const CORPUS = [];
for (const st of [...STATIONS, MOCK_STATION]) {
  for (let seed = 1; seed <= SEEDS; seed++) for (const q of makeExamRound(st, makeRng(seed * 104729 + st), [])) CORPUS.push(q);
}
for (const st of STATIONS) {
  for (const g of TOPICS[st].generators) {
    for (const tier of g.tiers) {
      const rng = makeRng(st * 31 + tier);
      for (let i = 0; i < SWEEP; i++) CORPUS.push(rtlSafeQuestion(JSON.parse(JSON.stringify({ ...g.make(rng, tier), skill: g.skill, station: st, tier }))));
    }
  }
}
function everyQuestion(visit) { CORPUS.forEach((q, i) => visit(q, i)); }
function cards() {
  return STATIONS.map((id) => [`card ${id}`, noSvg(TOPICS[id].learn.text + (TOPICS[id].learn.figure ? TOPICS[id].learn.figure() : ''))]);
}
function scan(re, { cardsToo = true } = {}) {
  const found = new Map();
  const note = (where, html) => { const m = html.match(re); if (m && !found.has(where)) found.set(where, html.slice(Math.max(0, m.index - 30), m.index + 50)); };
  everyQuestion((q) => { for (const [name, html] of pieces(q)) note(`${q.skill} ${name}`, html); });
  if (cardsToo) for (const [name, html] of cards()) note(name, html);
  return found;
}

test('a count of 1 is never followed by a plural noun, in any text of any station', () => {
  const found = scan(/(?<![\d,.])1(?:<\/span>)?[ \u00A0][א-ת"׳]+(?:ים|ות)(?![א-ת])/);
  assert.equal(found.size, 0, JSON.stringify([...found], null, 1));
});

test('"ו", "ב", "ל", "מ", "ש", "ה" with a hyphen only go before numbers and symbols, never before a Hebrew word', () => {
  const found = scan(/(?<![א-ת\w"׳])[ובלמכשה]-(?=[א-ת]{2})/);
  assert.equal(found.size, 0, JSON.stringify([...found], null, 1));
});

test('a line of an equation never starts with "=" outside its left-to-right box, and no "= 5" is left outside one', () => {
  const found = scan(/(?:^|<br\s*\/?>|<p>)\s*=\s*<span|<span class="num"[^>]*>[^<]*<\/span>\s*=\s*(?:<span|\d)/);
  assert.equal(found.size, 0, JSON.stringify([...found], null, 1));
});

test('a number and its unit are never split over two lines: a non-breaking space joins "16 מאות", "5 ס"מ"', () => {
  const found = scan(/\d (?=[א-ת])/, { cardsToo: false });
  assert.equal(found.size, 0, JSON.stringify([...found].slice(0, 8), null, 1));
});

test('counting diagonals asks about convex shapes only (a diagonal of a concave shape can lie outside it)', () => {
  let seen = 0;
  everyQuestion((q) => { if (q.skill === 'dg-count') { seen++; assert.equal(q.data.concave, false); assert.doesNotMatch(q.key, /dart/); } });
  assert.ok(seen > 20, `dg-count was generated ${seen} times`);
});

test('hint 2 of the diagonal-from-a-vertex questions shows the rule on another shape, not the answer', () => {
  everyQuestion((q) => {
    if (q.skill !== 'dg-vertex') return;
    const n = q.data.n;
    assert.ok(!new RegExp(`${n}\\s*−\\s*3`).test(noSvg(q.hints[1]).replace(/<[^>]+>/g, '')), `${q.key}: hint 2 shows the question's own subtraction`);
  });
});

test('place-value hints that show a method do it on another number, never on the question\'s own (pv-wholes, pv-pack)', () => {
  everyQuestion((q) => {
    if (q.skill !== 'pv-wholes' && q.skill !== 'pv-pack') return;
    const nums = String(q.prompt).replace(/<[^>]+>/g, ' ').match(/\d[\d,]*/g).map((x) => x.replace(/,/g, ''));
    const own = [nums.reduce((a, b) => (Number(b) > Number(a) ? b : a))]; // the number being taken apart, not the size of the packs
    const h2 = noSvg(q.hints[1]).replace(/<[^>]+>/g, ' ');
    for (const n of own) assert.ok(!h2.replace(/,/g, '').includes(n), `${q.key}: hint 2 shows ${n}`);
  });
});
