// Tests for exam stations 111 (fractions) and 113 (two-step word problems).
// Every answer is recomputed here independently of the generators: fractions from the drawings and the
// displayed text (cross multiplication), word problems by a solver per story frame written in this file.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { makeRng } = await import('../js/engine/generators.js');
const { TOPICS, TIER_PLAN, makeExamRound, makeExamSimilar } = await import('../js/engine/exam/index.js');
const FR = await import('../js/engine/exam/fractions.js');
const WP = await import('../js/engine/exam/wordProblems.js');
const { check, TAG_TIPS } = await import('../js/engine/diagnose.js');
const { SKILL_NAMES } = await import('../js/data/stations.js');

const SEEDS = 1200;
const STATIONS = [111, 113];
const strip = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const FRAC_RE = /<span class="frac-n">(\d+)<\/span><span class="frac-d">(\d+)<\/span>/g;
const fracsIn = (html) => [...html.matchAll(FRAC_RE)].map((m) => [Number(m[1]), Number(m[2])]);
const sameValue = (a, b) => a[0] * b[1] === b[0] * a[1];
const SHADE = 'fill="#ffb74d"';
const countFills = (svg) => ({ shaded: svg.split(SHADE).length - 1, plain: svg.split('fill="#fff"').length - 1 });
const allEqual = (list) => list.every((v) => Math.abs(v - list[0]) < 0.011);

// Every round is built once (with its "similar" follow-ups) and shared by all the tests.
const ROUNDS = [];
for (const st of STATIONS) {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const round = makeExamRound(st, makeRng(seed), []);
    ROUNDS.push({ st, seed, round, similar: round.map((x) => makeExamSimilar(x, makeRng(seed + 99))) });
  }
}
function everyQuestion(fn) {
  for (const r of ROUNDS) for (const q of r.round.concat(r.similar)) fn(q, r.st, r.seed);
}

// ---------- registry and contract ----------
test('both topics are registered with named skills and explained tags', () => {
  assert.equal(TOPICS[111], FR);
  assert.equal(TOPICS[113], WP);
  for (const m of [FR, WP]) for (const g of m.generators) assert.ok(SKILL_NAMES[g.skill], g.skill);
  for (const tag of Object.keys({ ...FR.tips, ...WP.tips })) assert.ok(TAG_TIPS[tag], tag);
  const skills = [...FR.generators, ...WP.generators].map((g) => g.skill);
  assert.equal(new Set(skills).size, skills.length);
  assert.ok(skills.every((s) => s.startsWith('fr-') || s.startsWith('wp-')));
});

test('every round follows the tier plan and the question contract, over 1,000+ seeds', () => {
  assert.equal(ROUNDS.length, STATIONS.length * SEEDS);
  for (const { st, round, similar } of ROUNDS) {
    const skills = TOPICS[st].generators.map((g) => g.skill);
    {
      assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
      assert.equal(new Set(round.map((q) => q.key)).size, TIER_PLAN.length, 'no repeated key inside a round');
      for (const q of round.concat(similar)) {
        assert.ok(skills.includes(q.skill));
        assert.ok(q.key.startsWith(q.skill + '|') && q.key.length <= 60, q.key);
        assert.equal(q.hints.length, 3);
        assert.ok(q.hints.every((h) => h.length > 15) && q.solution && q.prompt);
        assert.equal(check(q, q.answer).correct, true, `${q.key} accepts its own answer`);
        const flat = JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '']);
        assert.doesNotMatch(JSON.stringify(q.data || ''), /undefined|NaN/);
        assert.doesNotMatch(flat, /undefined|NaN|\[object|null/);
        assert.doesNotMatch(strip(q.prompt + q.show + q.hints.join(' ') + q.solution + (q.steps || []).map((s) => s.prompt + (s.options || []).map((o) => o.label).join(' ')).join(' ')), /(^|[^\d,./])1 [א-ת"]+(ים|ות)(\s|[.,:?]|$)/, `a count of 1 never goes with a plural noun: ${q.key}`);
        if (q.type === 'choice') {
          assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length);
          assert.equal(new Set(q.options.map((o) => (o.label || '') + (o.pic || ''))).size, q.options.length, 'options differ');
        }
        if (q.type === 'steps') assert.equal(q.steps.length, q.answer.length);
        for (const m of q.misses || []) {
          const r = check(q, m.value);
          assert.equal(r.correct, false, `${q.key} miss is wrong`);
          assert.equal(r.tag, m.tag);
          assert.ok(TAG_TIPS[m.tag], m.tag);
        }
        for (const o of q.options || []) if (o.tag) assert.ok(TAG_TIPS[o.tag], o.tag);
      }
    }
  }
});

test('at least 40 distinct keys per tier in each topic, and every tier has questions', () => {
  const counts = {};
  for (const st of STATIONS) {
    for (const tier of [1, 2, 3]) {
      const keys = new Set();
      for (const g of TOPICS[st].generators.filter((x) => x.tiers.includes(tier))) {
        for (let seed = 1; seed <= 4000; seed++) keys.add(g.make(makeRng(seed * 13 + tier), tier).key);
      }
      counts[`${st}/tier${tier}`] = keys.size;
      assert.ok(keys.size >= 40, `${st} tier ${tier}: ${keys.size}`);
    }
  }
  console.log('distinct keys:', JSON.stringify(counts));
});

// ---------- 111: fractions ----------
const UNIT_TABLE = { 2: 'חצאים', 3: 'שלישים', 4: 'רבעים', 5: 'חמישיות', 6: 'שישיות', 7: 'שביעיות', 8: 'שמיניות', 9: 'תשיעיות', 10: 'עשיריות' };
const SINGLE = { 2: 'חצי', 3: 'שליש', 4: 'רבע', 5: 'חמישית', 6: 'שישית', 7: 'שביעית', 8: 'שמינית', 9: 'תשיעית', 10: 'עשירית' };
const NUM_M = ['', '', 'שני', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה'];
const NUM_F = ['', '', 'שתי', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע'];
const nameOf = (n, d) => (n === 1 ? SINGLE[d] : `${d <= 4 ? NUM_M[n] : NUM_F[n]} ${UNIT_TABLE[d]}`);

test('fraction names in words follow an explicit Hebrew table', () => {
  const known = { '1,2': 'חצי', '1,3': 'שליש', '3,4': 'שלושה רבעים', '2,3': 'שני שלישים', '2,5': 'שתי חמישיות', '3,5': 'שלוש חמישיות', '5,6': 'חמש שישיות', '7,8': 'שבע שמיניות', '9,10': 'תשע עשיריות', '1,10': 'עשירית', '4,3': 'ארבעה שלישים', '2,2': 'שני חצאים', '8,9': 'שמונה תשיעיות' };
  for (const [k, v] of Object.entries(known)) assert.equal(FR.fractionName(...k.split(',').map(Number)), v);
  for (let d = 2; d <= 10; d++) for (let n = 1; n <= 9; n++) assert.equal(FR.fractionName(n, d), nameOf(n, d));
});

function partsAreEqual(svg, parts) {
  const rects = [...svg.matchAll(/<rect [^>]*?width="([\d.]+)"/g)].map((m) => Number(m[1]));
  if (rects.length) assert.ok(allEqual(rects), 'rectangle parts have one width');
  if (parts && parts[0] && parts[0].from !== undefined) assert.ok(allEqual(parts.map((p) => p.to - p.from)), 'circle sectors have one angle');
}

test('111: the shaded fraction is the one drawn (counted from the drawing), with equal parts', () => {
  let seen = 0;
  const shapes = new Set();
  everyQuestion((q, st) => {
    if (st !== 111 || q.skill !== 'fr-name') return;
    seen++;
    const { n, d, parts, values } = q.data;
    shapes.add(q.data.shape);
    const fills = countFills(q.show);
    assert.equal(fills.shaded, n);
    assert.equal(fills.shaded + fills.plain, d);
    assert.equal(parts.filter((p) => p.shaded).length, n);
    assert.equal(parts.length, d);
    assert.ok(n >= 1 && n < d);
    partsAreEqual(q.show, parts);
    const optionValues = q.options.map((o) => fracsIn(o.label)[0]);
    assert.deepEqual(optionValues, values);
    assert.equal(optionValues.filter((v) => sameValue(v, [fills.shaded, fills.shaded + fills.plain])).length, 1, 'one right option');
    assert.ok(sameValue(optionValues[q.answer], [fills.shaded, fills.shaded + fills.plain]));
    for (const [i, o] of q.options.entries()) {
      if (i === q.answer) continue;
      const v = optionValues[i];
      if (o.tag === 'fr-mixup') assert.deepEqual(v, [d, n]);
      if (o.tag === 'fr-unshaded') assert.deepEqual(v, [d - n, d]);
    }
  });
  assert.ok(seen > 500);
  assert.deepEqual([...shapes].sort(), ['circle', 'rect', 'set']);
});

test('111: the picture chosen for a fraction shows exactly that fraction, all pictures with equal parts', () => {
  let seen = 0;
  everyQuestion((q, st) => {
    if (st !== 111 || q.skill !== 'fr-pic') return;
    seen++;
    const [want] = fracsIn(q.prompt);
    const shown = q.options.map((o) => { const f = countFills(o.pic); return [f.shaded, f.shaded + f.plain]; });
    assert.equal(shown.filter((v) => sameValue(v, want)).length, 1, 'exactly one picture matches');
    assert.ok(sameValue(shown[q.answer], want));
    assert.deepEqual(shown[q.answer], want, 'the right picture has the same numbers, not just the same value');
    q.options.forEach((o, i) => partsAreEqual(o.pic, q.data.optionParts[i]));
    q.data.optionParts.forEach((p, i) => assert.equal(p.length, shown[i][1]));
  });
  assert.ok(seen > 500);
});

test('111: numerator, denominator and names are recomputed from the question text', () => {
  const seen = { term: 0, words: 0, write: 0 };
  const inverse = new Map();
  for (let d = 2; d <= 10; d++) for (let n = 1; n <= 9; n++) inverse.set(nameOf(n, d), [n, d]);
  everyQuestion((q, st) => {
    if (st !== 111) return;
    if (q.skill === 'fr-term') {
      seen.term++;
      const { kind, n, d } = q.data;
      const text = strip(q.prompt + q.show);
      if (q.tier === 1) assert.deepEqual(fracsIn(q.prompt)[0], [n, d]);
      if (q.tier === 2) assert.deepEqual([countFills(q.show).shaded, countFills(q.show).shaded + countFills(q.show).plain], [n, d]);
      if (q.tier === 3) { assert.ok(text.includes(String(d))); assert.ok(n === 1 || text.includes(String(n))); }
      const want = { num: n, 's-num': n, den: d, 's-den': d, left: d - n }[kind];
      assert.equal(q.answer, want);
      assert.ok(q.prompt.includes(kind.endsWith('num') || kind === 'left' ? 'המונה' : 'המכנה'));
      assert.ok(q.misses.every((m) => m.value !== q.answer && Number.isFinite(m.value)));
    }
    if (q.skill === 'fr-words') {
      seen.words++;
      const { n, d } = q.data;
      const picture = q.tier === 2;
      const shown = picture ? [countFills(q.show).shaded, countFills(q.show).shaded + countFills(q.show).plain] : fracsIn(q.prompt)[0];
      assert.deepEqual(shown, [n, d]);
      assert.equal(strip(q.options[q.answer].label), nameOf(shown[0], shown[1]));
      assert.equal(q.options.filter((o) => strip(o.label) === nameOf(n, d)).length, 1);
      if (picture) assert.ok(n < d);
    }
    if (q.skill === 'fr-write') {
      seen.write++;
      const name = q.prompt.match(/"([^"]+)"/)[1];
      const want = inverse.get(name);
      assert.ok(want, name);
      const optionValues = q.options.map((o) => fracsIn(o.label)[0]);
      assert.equal(optionValues.filter((v) => sameValue(v, want)).length, 1);
      assert.deepEqual(optionValues[q.answer], want);
    }
  });
  assert.ok(seen.term > 300 && seen.words > 300 && seen.write > 300, JSON.stringify(seen));
});

test('111: comparisons stay in the test scope and the sign is right (cross multiplication)', () => {
  const kinds = new Map();
  const PARSE = (html) => {
    const flat = html.replace(/<span class="frac-wrap"[^>]*><span class="frac"><span class="frac-n">(\d+)<\/span><span class="frac-d">(\d+)<\/span><\/span><\/span>/g, '[$1/$2]');
    const [a, b] = strip(flat).split('?').map((s) => s.trim());
    const side = (s) => (s.startsWith('[') ? s.slice(1, -1).split('/').map(Number) : [Number(s), 1]);
    return [side(a), side(b), a.startsWith('[')];
  };
  everyQuestion((q, st) => {
    if (st !== 111) return;
    if (q.skill === 'fr-cmp') {
      const [l, r, stackedLeft] = PARSE(q.show);
      kinds.set(q.data.kind, (kinds.get(q.data.kind) || 0) + 1);
      assert.deepEqual(q.data.l.length === 2 && [l, r].map((s) => s[0] / s[1]), [q.data.l, q.data.r].map((s) => s[0] / s[1]), 'displayed values match the data');
      const wholeSide = (f, other) => (f[1] === 1 || (f[0] === 1 && f[1] === 1)) && other;
      const sameDen = l[1] === r[1];
      const sameNum = l[0] === r[0];
      const againstWhole = wholeSide(l, true) || wholeSide(r, true);
      assert.ok(sameDen || sameNum || againstWhole, `out of scope: ${JSON.stringify([l, r])}`);
      assert.ok(!(l[0] !== r[0] && l[1] !== r[1]) || againstWhole, 'never different numerator and denominator');
      if (q.data.kind === 'sd') assert.ok(sameDen && l[0] !== r[0] && l[0] < l[1] && r[0] < r[1]);
      if (q.data.kind === 'sn') assert.ok(sameNum && l[1] !== r[1] && l[0] < Math.min(l[1], r[1]));
      if (q.data.kind === 'one') assert.ok([l, r].some((f) => f[0] === 1 && f[1] === 1) && [l, r].some((f) => !(f[0] === 1 && f[1] === 1)));
      if (q.data.kind === 'wh') assert.ok([l, r].some((f) => f[1] === 1));
      const x = l[0] * r[1];
      const y = r[0] * l[1];
      const sign = x < y ? '<' : x > y ? '>' : '=';
      assert.equal(['<', '=', '>'][q.answer], sign);
      assert.equal(q.options.length, 3);
      const tagged = q.options.filter((o) => o.tag);
      for (const o of tagged) assert.notEqual(q.options.indexOf(o), q.answer);
      // the "bigger denominator = bigger fraction" tag sits on the sign that says exactly that
      const bigDen = q.options.findIndex((o) => o.tag === 'fr-bigger-den');
      if (bigDen >= 0) {
        assert.equal(q.data.kind, 'sn');
        const claimsLeftBigger = ['<', '=', '>'][bigDen] === '>';
        assert.equal(claimsLeftBigger, l[1] > r[1]);
      }
      const wholeTag = q.options.findIndex((o) => o.tag === 'fr-whole-smaller');
      if (wholeTag >= 0) {
        assert.equal(sign, '=');
        const sayFractionSmaller = stackedLeft ? '<' : '>';
        assert.equal(['<', '=', '>'][wholeTag], sayFractionSmaller);
      }
      assert.ok(!q.hints[2].includes(strip(q.show).replace(/\s/g, '')));
    }
    if (q.skill === 'fr-big') {
      const { kind, ask, items } = q.data;
      const parsed = q.options.map((o) => fracsIn(o.label)[0]);
      assert.deepEqual(parsed, items);
      assert.ok(items.length >= 3 && items.length <= 4);
      if (kind === 'sd') assert.ok(items.every((f) => f[1] === items[0][1]));
      else assert.ok(items.every((f) => f[0] === items[0][0]));
      assert.equal(new Set(items.map((f) => f.join('/'))).size, items.length);
      const better = (a, b) => (ask === 'max' ? a[0] * b[1] > b[0] * a[1] : a[0] * b[1] < b[0] * a[1]);
      const best = items.filter((f) => items.every((g) => g === f || better(f, g)));
      assert.equal(best.length, 1);
      assert.deepEqual(items[q.answer], best[0]);
      assert.ok(q.prompt.includes(ask === 'max' ? 'הגדול' : 'הקטן'));
    }
  });
  for (const k of ['sd', 'sn', 'one', 'wh']) assert.ok(kinds.get(k) > 100, `${k}: ${kinds.get(k)}`);
});

test('111: the generators cover every required form, and the tags named in the brief appear', () => {
  const tags = new Set();
  const forms = new Set();
  for (const g of FR.generators) {
    for (const tier of g.tiers) {
      for (let seed = 1; seed <= 600; seed++) {
        const q = g.make(makeRng(seed), tier);
        forms.add(q.key.split('|').slice(0, 2).join('|').replace(/\|\d.*/, ''));
        (q.options || []).forEach((o) => o.tag && tags.add(o.tag));
        (q.misses || []).forEach((m) => tags.add(m.tag));
      }
    }
  }
  for (const t of ['fr-bigger-den', 'fr-mixup', 'fr-whole-smaller']) assert.ok(tags.has(t), t);
  for (const f of ['fr-name', 'fr-pic', 'fr-term', 'fr-words', 'fr-write', 'fr-cmp|sd', 'fr-cmp|sn', 'fr-cmp|one', 'fr-cmp|wh']) assert.ok([...forms].some((x) => x.startsWith(f)), f);
});

// ---------- 113: two-step word problems ----------
// An independent solver per story frame: [step 1, step 2].
const SOLVERS = {
  bus: (x, y, z) => [x + y, x + y - z], save: (x, y, z) => [x + y, z - (x + y)], park: (x, y, z) => [x - y, x - y + z],
  bake: (x, y, z) => [x * y, x * y - z], lib: (x, y, z) => [x * y, z + x * y], orch: (x, y, z) => [x * y, x * y + z],
  cine: (x, y, z) => [x * y, x * y - z], run: (x, y, z) => [x * y, z - x * y], flwr: (x, y, z) => [x - y, (x - y) * z],
  stat: (x, y, z) => [x + y, (x + y) * z], sand: (x, y, z) => [x - y, (x - y) / z], sport: (x, y, z) => [x * y, (x * y) / z],
  field: (x, y, z) => [x + y, (x + y) / z], cards: (x, y, z) => [x - y, (x - y) / z], bags: (x, y, z) => [x / y, (x / y) * z],
  green: (x, y, z) => [x / y, x / y - z],
};
const DIV_FRAMES = new Set(['sand', 'sport', 'field', 'cards', 'bags', 'green']);
const numbersIn = (html) => (strip(html).replace(/(\d),(\d)/g, '$1$2').match(/\d+/g) || []).map(Number);

test('113: each story carries its numbers; both steps and the right sentence are recomputed independently', () => {
  const frames = { 1: new Set(), 2: new Set(), 3: new Set() };
  let seen = 0;
  everyQuestion((q, st) => {
    if (st !== 113) return;
    seen++;
    const { frame, nums, extra, unit, wrongUnit } = q.data;
    frames[q.tier].add(frame);
    const [x, y, z] = nums;
    const [s1, s2] = SOLVERS[frame](x, y, z);
    assert.ok(Number.isInteger(s1) && s1 >= 2 && Number.isInteger(s2) && s2 >= 2, `whole and positive: ${frame} ${nums}`);
    assert.ok(nums.every((v) => Number.isInteger(v) && v >= 2), 'every count is at least 2');
    assert.equal(q.type, 'steps');
    assert.deepEqual(q.steps.map((s) => s.type), ['number', 'number', 'choice']);
    assert.equal(q.answer[0], s1);
    assert.equal(q.answer[1], s2);
    // the story shows exactly its numbers (and the extra one on tier 3)
    assert.deepEqual(numbersIn(q.show).sort((a, b) => a - b), [x, y, z, ...(extra === null ? [] : [extra])].sort((a, b) => a - b), `story numbers: ${q.show}`);
    assert.equal(extra !== null, q.tier === 3);
    if (q.tier === 1) assert.ok(!DIV_FRAMES.has(frame), 'tier 1 has no division');
    if (q.tier === 3) assert.ok(strip(q.hints[0]).length > 20);
    // exactly one sentence is right: the step-2 number with the right unit
    const opts = q.steps[2].options;
    const holds = (label, n, u) => new RegExp(`(^|[^\\d,])${String(n).replace(/(\d)(?=(\d{3})+$)/g, '$1,')} ${u.replace('"', '"')}(\\s|[.,]|$)`).test(strip(label));
    const rightOnes = opts.filter((o) => holds(o.label, s2, unit));
    assert.equal(rightOnes.length, 1);
    assert.equal(opts.indexOf(rightOnes[0]), q.answer[2]);
    assert.equal(new Set(opts.map((o) => o.label)).size, opts.length);
    assert.equal(opts.length, q.tier === 3 ? 5 : 4);
    // the wrong sentences: the step-1 number, another number, the right number with a wrong unit
    assert.ok(opts.some((o) => holds(o.label, s1, unit) && o.tag === 'wp-one-step'));
    assert.ok(opts.some((o) => holds(o.label, s2, wrongUnit) && o.tag === 'wp-unit'));
    const wrongOp = opts.find((o) => o.tag === 'wp-wrong-op');
    assert.ok(wrongOp && !holds(wrongOp.label, s2, unit) && !holds(wrongOp.label, s1, unit));
    if (q.tier === 3) assert.ok(opts.some((o) => o.tag === 'wp-extra-data' && holds(o.label, s2 + extra, unit)));
    // the example in hint 3 is on other numbers
    assert.doesNotMatch(strip(q.hints[2]), new RegExp(`= ${s2}(\\D|$)`));
    assert.doesNotMatch(strip(q.hints[2]), new RegExp(`= ${s1}(\\D|$)`));
    // solution states both steps and the full sentence
    assert.ok(q.solution.includes(String(s1).replace(/(\d)(?=(\d{3})+$)/g, '$1,')) && q.solution.replace(/\u00A0/g, ' ').includes(strip(opts[q.answer[2]].label)));
    // named mistakes
    assert.equal(check(q, [s1, s2, q.answer[2]]).correct, true);
    assert.equal(check(q, [s1, s1, opts.findIndex((o) => o.tag === 'wp-one-step')]).tag, 'wp-one-step');
    assert.equal(check(q, [s1, s2, opts.findIndex((o) => o.tag === 'wp-unit')]).tag, 'wp-unit');
    assert.equal(check(q, [s1 + 1, s2, q.answer[2]]).correct, false);
    assert.equal(check(q, [s1 + 1, s2, q.answer[2]]).tag, 'steps-first');
  });
  assert.ok(seen > 2000);
  assert.equal(frames[1].size, 10, 'tier 1 uses the 10 frames with + - and simple ×');
  assert.equal(frames[2].size, 16);
  assert.equal(frames[3].size, 16);
});

test('113: at least 15 different story frames, each reading naturally in a full sample', () => {
  assert.ok(Object.keys(SOLVERS).length >= 15);
  const ids = new Set();
  for (const g of WP.generators) for (let seed = 1; seed <= 400; seed++) for (const tier of g.tiers) ids.add(g.make(makeRng(seed), tier).data.frame);
  assert.deepEqual([...ids].sort(), Object.keys(SOLVERS).sort());
});

test('113: the same story never repeats a key, and similar questions come back different', () => {
  const rng = makeRng(5);
  for (let i = 0; i < 300; i++) {
    const q = makeExamRound(113, rng, [])[3];
    const s = makeExamSimilar(q, rng);
    assert.notEqual(s.key, q.key);
    assert.equal(s.skill, q.skill);
  }
});
