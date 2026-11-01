// The exam world names points and angles by COLOUR, never by a Latin letter (a parent's rule: letters on points confuse).
// 1. No Latin capital letter in anything a child can see: text, options, hints, solutions, tips and every SVG <text>.
// 2. Every colour word in a question matches something of that colour that is really drawn.
// 3. The opposite / adjacent questions are right by the coordinates and the coloured dots alone (opposite = no shared side).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { TOPICS, makeExamRound } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');
const { TAG_TIPS } = await import('../js/engine/diagnose.js');
const { gridPicture } = await import('../js/engine/exam/draw.js');
const { FIG_COLORS } = await import('../js/engine/figures.js');
const { MOCK_STATION } = await import('../js/data/stations.js');

const STATIONS = Object.keys(TOPICS).map(Number); // 101..113; the mock exam (114) is added where rounds are made
const ROUNDS = 200;

// ---------- reading what a child sees ----------
// An SVG shows its <text> letters (and has an aria-label a screen reader reads); everything else in a tag is not text.
const visible = (html) => String(html ?? '')
  .replace(/<svg[\s\S]*?<\/svg>/g, (svg) => ' ' + (svg.match(/<text[^>]*>([^<]*)<\/text>/g) || []).map((t) => t.replace(/<[^>]*>/g, '')).join(' ') + ' ' + (/aria-label="([^"]*)"/.exec(svg)?.[1] || '') + ' ')
  .replace(/<[^>]*>/g, ' ');
const textsOf = (q) => [
  ['prompt', q.prompt], ['show', q.show], ...(q.hints || []).map((h, i) => ['hint' + (i + 1), h]), ['solution', q.solution],
  ...(q.options || []).flatMap((o) => [['option', o.label], ['option picture', o.pic]]),
  ...(q.steps || []).flatMap((s) => [['step', s.prompt], ...(s.options || []).map((o) => ['step option', o.label])]),
];
const svgsIn = (html) => String(html ?? '').match(/<svg[\s\S]*?<\/svg>/g) || [];

function eachQuestion(fn, seeds = 60) {
  for (const st of STATIONS) {
    for (const g of TOPICS[st].generators) {
      for (const tier of g.tiers) {
        for (let seed = 1; seed <= seeds; seed++) {
          const q = g.make(makeRng(seed * 7919 + tier * 104729 + st), tier);
          q.skill = g.skill; q.tier = tier;
          fn(q, st);
        }
      }
    }
  }
}

// As in the child's school sheets, division is written with ':'.
test('division is always written with a colon, never with ÷', () => {
  const bad = new Set();
  eachQuestion((q) => { for (const [where, text] of textsOf(q)) if (visible(text).includes('÷')) bad.add(`${q.skill}/${where}`); }, 15);
  for (const st of STATIONS) if (TOPICS[st].learn?.text.includes('÷')) bad.add(`learn ${st}`);
  assert.deepEqual([...bad], []);
});

// ---------- 1. no Latin letters ----------
test('no Latin capital letter in any text, option, hint, solution, tip, drawn <text> or mark of stations 101-114', () => {
  const bad = new Map();
  const look = (where, html, ctx) => {
    const m = visible(html).match(/[A-Z]/g);
    if (m) bad.set(`${ctx} ${where}`, (bad.get(`${ctx} ${where}`) || 0) + 1);
  };
  const lookAt = (q, ctx) => {
    for (const [where, html] of textsOf(q)) look(where, html, ctx);
    if (q.type === 'draw') {
      for (const mk of q.data.marks) assert.ok(!mk.label, `${q.skill}: a drawn point has a letter`);
      look('draw picture', gridPicture(q.data), ctx);
    }
  };
  for (const st of [...STATIONS, MOCK_STATION]) {
    for (let seed = 1; seed <= ROUNDS; seed++) for (const q of makeExamRound(st, makeRng(seed * 131 + st), [])) lookAt(q, `${q.skill} (round ${st})`);
  }
  eachQuestion((q) => lookAt(q, `${q.skill} t${q.tier}`), 100);
  for (const st of STATIONS) {
    look('learn text', TOPICS[st].learn.text, `station ${st}`);
    look('learn figure', TOPICS[st].learn.figure?.(), `station ${st}`);
  }
  for (const [tag, tip] of Object.entries(TAG_TIPS)) look('tip', tip, tag);
  assert.deepEqual([...bad], [], 'Latin capitals found in: ' + [...bad.keys()].join('; '));
});

// ---------- 2. colour words match what is drawn ----------
const COLOR_HEX = { red: ['#e53935'], blue: ['#1e6fd9'], green: ['#2e9d5b'], orange: [FIG_COLORS.orange, FIG_COLORS.shade] };
const WORD_COLOR = { 'אדום': 'red', 'אדומה': 'red', 'אדומים': 'red', 'אדומות': 'red', 'כחול': 'blue', 'כחולה': 'blue', 'כחולים': 'blue', 'כחולות': 'blue', 'ירוק': 'green', 'ירוקה': 'green', 'ירוקים': 'green', 'ירוקות': 'green', 'כתום': 'orange', 'כתומה': 'orange', 'כתומים': 'orange', 'כתומות': 'orange' };
const COLOR_RE = /(?<![א-ת])(?:ה|ב|ל|מ|ו)?(אדום|אדומה|אדומים|אדומות|כחול|כחולה|כחולים|כחולות|ירוק|ירוקה|ירוקים|ירוקות|כתום|כתומה|כתומים|כתומות)(?![א-ת])/g;
// a colour word right after נקודה / זווית / קודקוד (or "marked in <colour>") names a DOT, which must exist in that colour
const DOT_RE = /(?:נקודה|זווית|קודקוד|הזווית|הנקודה|הקודקוד)\s+ה(אדומה|כחולה|ירוקה|כתומה|אדום|כחול|ירוק|כתום)|מסומן ב(אדום|כחול|ירוק|כתום)|מסומנת ב(אדום|כחול|ירוק|כתום)/g;
const hasColor = (svgs, key, onlyDots) => svgs.some((svg) => COLOR_HEX[key].some((hex) => (onlyDots
  ? new RegExp(`<circle[^>]*fill="${hex}"`).test(svg)
  : svg.includes(`fill="${hex}"`) || svg.includes(`stroke="${hex}"`))));
const colorsOf = (re, text) => [...String(text).matchAll(re)].flatMap((m) => m.slice(1).filter(Boolean)).map((w) => WORD_COLOR[w]);

test('every colour word in a question names a colour that is really drawn (a dot where it names a point, a corner or an angle)', () => {
  let checked = 0;
  eachQuestion((q) => {
    const base = [q.show, ...(q.options || []).map((o) => o.pic), q.type === 'draw' ? gridPicture(q.data) : ''].flatMap(svgsIn);
    for (const [where, html] of textsOf(q)) {
      if (where === 'show' || where === 'option picture') continue;
      const text = visible(html);
      const svgs = [...base, ...(where.startsWith('hint') || where === 'solution' ? svgsIn(html) : [])];
      for (const key of colorsOf(COLOR_RE, text)) {
        checked++;
        assert.ok(hasColor(svgs, key, false), `${q.skill} ${where}: the colour ${key} is named but nothing of it is drawn: ${text.trim().slice(0, 120)}`);
      }
      for (const key of colorsOf(DOT_RE, text)) {
        assert.ok(hasColor(svgs, key, true), `${q.skill} ${where}: a ${key} dot is named but none is drawn: ${text.trim().slice(0, 120)}`);
      }
    }
  });
  assert.ok(checked > 500, `only ${checked} colour words were checked`);
});

// ---------- 3. opposite and adjacent angles, from the picture alone ----------
const circles = (svg) => [...svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)" fill="(#[0-9a-f]{6})"/g)].map((m) => ({ x: +m[1], y: +m[2], r: +m[3], fill: m[4] }));
const polygonOf = (svg) => /<polygon points="([^"]+)"/.exec(svg)[1].split(' ').map((p) => p.split(',').map(Number));
const keyOfHex = (hex) => Object.keys(COLOR_HEX).find((k) => COLOR_HEX[k].includes(hex));
const COLOR_WORD_RE = /ה(אדומה|כחולה|ירוקה|כתומה)/g;
const shareSide = (n, i, j) => i !== j && ((j - i + n) % n === 1 || (i - j + n) % n === 1);

// the four coloured dots of a picture: the corner index of each colour, found from the dot's coordinates
function cornersByColor(svg) {
  const poly = polygonOf(svg);
  const dots = circles(svg).filter((c) => c.r === 8);
  assert.equal(dots.length, 4, 'four coloured dots');
  assert.equal(new Set(dots.map((d) => d.fill)).size, 4, 'four different colours');
  const at = {};
  for (const d of dots) {
    const k = poly.findIndex((p) => Math.hypot(p[0] - d.x, p[1] - d.y) < 0.05);
    assert.ok(k >= 0, 'a coloured dot sits on a corner');
    at[keyOfHex(d.fill)] = k;
  }
  assert.equal(Object.keys(at).length, 4);
  return { poly, at };
}
const colorsIn = (text) => colorsOf(COLOR_WORD_RE, visible(text));

test('107 an-opp, an-adj, an-pairkind, an-pcount: right by the coordinates and the coloured dots alone', () => {
  const seen = { 'an-opp': 0, 'an-adj': 0, 'an-pairkind': 0, 'an-pcount': 0 };
  for (const g of TOPICS[107].generators.filter((x) => x.skill in seen)) {
    for (const tier of g.tiers) {
      for (let seed = 1; seed <= 400; seed++) {
        const q = g.make(makeRng(seed * 31 + tier), tier);
        const { poly, at } = cornersByColor(q.show);
        const n = poly.length;
        assert.equal(n, 4);
        const ask = colorsIn(q.prompt);
        if (g.skill === 'an-opp') {
          assert.equal(ask.length, 1);
          const i = at[ask[0]];
          const picked = at[colorsIn(q.options[q.answer].label)[0]];
          assert.ok(picked !== i && !shareSide(n, i, picked), `${q.key}: the right option shares a side with the asked angle`);
          q.options.forEach((o, k) => { if (k !== q.answer) assert.ok(shareSide(n, i, at[colorsIn(o.label)[0]]), `${q.key}: a wrong option is not adjacent`); });
          assert.equal(q.options.length, 3);
        } else if (g.skill === 'an-adj') {
          assert.equal(ask.length, 1);
          const i = at[ask[0]];
          const want = q.options.map((o, k) => (shareSide(n, i, at[colorsIn(o.label)[0]]) ? k : -1)).filter((k) => k >= 0);
          assert.deepEqual(q.answer, want, `${q.key}: adjacent options`);
          assert.equal(want.length, 2);
        } else if (g.skill === 'an-pairkind') {
          assert.equal(ask.length, 2);
          assert.notEqual(ask[0], ask[1]);
          const adj = shareSide(n, at[ask[0]], at[ask[1]]);
          assert.equal(q.options[q.answer].label, adj ? 'סמוכות' : 'נגדיות', q.key);
        } else {
          const all = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
          const adjacentAsked = /סמוכות/.test(visible(q.prompt));
          assert.equal(q.answer, all.filter(([i, j]) => shareSide(n, i, j) === adjacentAsked).length, q.key);
        }
        seen[g.skill]++;
      }
    }
  }
  for (const [skill, count] of Object.entries(seen)) assert.ok(count >= 400, `${skill}: ${count} checked`);
});
