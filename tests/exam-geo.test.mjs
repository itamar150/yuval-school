// Tests for the three geometry stations of the exam world: 103 parallel and perpendicular, 107 angles, 112 area and perimeter.
// Every claim in a picture is recomputed here from the coordinates the generator returns, in a different way from the
// generator: parallel by cross product, perpendicular by dot product, angles by atan2, area by the shoelace formula,
// perimeter by summing edge lengths in figure units (picture units divided by `scale`) against the labels.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { TOPICS, TIER_PLAN, makeExamRound, makeExamSimilar } = await import('../js/engine/exam/index.js');
const { makeRng } = await import('../js/engine/generators.js');
const { seenHash } = await import('../js/seenHash.js');
const { check, TAG_TIPS } = await import('../js/engine/diagnose.js');
const { SKILL_NAMES } = await import('../js/data/stations.js');
const AP = await import('../js/engine/exam/areaPerimeter.js');
const PP = await import('../js/engine/exam/parallelPerp.js');
const AN = await import('../js/engine/exam/angles.js');

const SEEDS = 1000;
const STATIONS = [103, 107, 112];
const TOPIC_MODULE = { 103: PP, 107: AN, 112: AP };
const PREFIX = { 103: 'pp-', 107: 'an-', 112: 'ap-' };
const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// every (generator, tier) pair of a topic, SEEDS questions each
function eachQuestion(station, fn, { seeds = SEEDS, generators = TOPICS[station].generators } = {}) {
  for (const g of generators) {
    g.tiers.forEach((tier) => {
      for (let seed = 1; seed <= seeds; seed++) {
        const q = g.make(makeRng(seed * 7919 + tier * 104729 + station), tier);
        q.skill = g.skill; q.tier = tier;
        fn(q, seed);
      }
    });
  }
}
const ofSkill = (station, skill, fn, opts) => eachQuestion(station, (q, s) => { if (q.skill === skill) fn(q, s); }, { ...opts, generators: (opts?.generators || TOPICS[station].generators).filter((g) => g.skill === skill) });

// ---------- plain geometry, written independently of the generators ----------
const vec = (p, q) => [q.x - p.x, q.y - p.y];
const len = (u) => Math.hypot(u[0], u[1]);
const angleBetween = (u, v) => (Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180) / Math.PI; // 0..180
const lineAngle = (u, v) => { const a = angleBetween(u, v); return a > 90 ? 180 - a : a; }; // 0..90
const relationOf = (u, v) => { const a = lineAngle(u, v); return a < 0.5 ? 'par' : a > 89.5 ? 'perp' : 'none'; };
const sidesOf = (pts) => pts.map((p, i) => vec(p, pts[(i + 1) % pts.length]));
const shoelace = (pts) => Math.abs(pts.reduce((s, p, i) => s + p.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * p.y, 0)) / 2;
const perimeterOf = (pts) => sidesOf(pts).reduce((s, u) => s + len(u), 0);
const interior = (pts) => pts.map((p, i) => angleBetween(vec(p, pts[(i + pts.length - 1) % pts.length]), vec(p, pts[(i + 1) % pts.length])));
const pairsOfSides = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n - i - 1 }, (__, k) => [i, i + 1 + k])).flat();
const countRel = (pts, rel) => { const s = sidesOf(pts); return pairsOfSides(pts.length).filter(([i, j]) => relationOf(s[i], s[j]) === rel).length; };
// no look-alikes: every pair of sides is exactly parallel, exactly perpendicular, or clearly neither
function assertClear(pts, where) {
  const s = sidesOf(pts);
  for (const [i, j] of pairsOfSides(pts.length)) {
    const a = lineAngle(s[i], s[j]);
    assert.ok(a < 0.5 || a > 89.5 || (a > 11 && a < 79), `${where}: sides ${i},${j} are ${a.toFixed(1)} degrees apart`);
  }
}

// ---------- registry and contract ----------
test('stations 103, 107, 112 are registered, their skills are named and prefixed, and no skill id is used twice', () => {
  const seen = new Set();
  for (const st of STATIONS) {
    assert.equal(TOPICS[st], TOPIC_MODULE[st], `station ${st} is the right module`);
    assert.ok(TOPICS[st].learn.text.length > 40 && typeof TOPICS[st].learn.figure() === 'string');
    for (const g of TOPICS[st].generators) {
      assert.ok(g.skill.startsWith(PREFIX[st]) && SKILL_NAMES[g.skill], g.skill);
      assert.ok(!seen.has(g.skill), `duplicate skill ${g.skill}`);
      seen.add(g.skill);
      assert.ok(g.tiers.every((t) => [1, 2, 3].includes(t)));
    }
    for (const tier of [1, 2, 3]) assert.ok(TOPICS[st].generators.some((g) => g.tiers.includes(tier)), `a generator for tier ${tier}`);
    for (const tag of Object.keys(TOPIC_MODULE[st].tips)) assert.ok(TAG_TIPS[tag], `${tag} is registered as a tip`);
  }
});

function assertContract(q, st) {
  assert.ok(q.key.startsWith(q.skill + '|') && q.key.length <= 60, q.key);
  assert.equal(q.hints.length, 3);
  assert.ok(q.hints.every((h) => h.length > 15), `${q.key} hints`);
  assert.ok(q.solution.length > 10 && q.prompt.length > 5);
  assert.equal(check(q, q.answer).correct, true, `${q.key} accepts its own answer`);
  const all = JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '', q.answer]);
  assert.doesNotMatch(all, /undefined|NaN|\[object|null|Infinity/, q.key);
  if (q.type === 'choice') {
    assert.ok(q.options.length >= 2 && Number.isInteger(q.answer) && q.answer < q.options.length);
    q.options.forEach((o, i) => { if (i !== q.answer) assert.equal(check(q, i).correct, false); });
  }
  if (q.type === 'multi') {
    assert.ok(q.answer.length >= 1 && q.answer.length < q.options.length && q.answer.every((x, k, a) => k === 0 || a[k - 1] < x), q.key);
  }
  if (q.type === 'choice' || q.type === 'multi') assert.equal(new Set(q.options.map((o) => (o.label || '') + (o.pic || ''))).size, q.options.length, `${q.key} options differ`);
  if (q.type === 'number') {
    assert.ok(Number.isInteger(q.answer), `${q.key} integer answer`);
    assert.equal(new Set((q.misses || []).map((m) => m.value)).size, (q.misses || []).length, `${q.key} misses are distinct`);
    for (const m of q.misses || []) {
      assert.notEqual(m.value, q.answer, `${q.key} a miss equals the answer`);
      const r = check(q, m.value);
      assert.equal(r.correct, false);
      assert.equal(r.tag, m.tag);
    }
  }
  if (q.type === 'steps') assert.equal(q.steps.length, q.answer.length);
  const tags = [...(q.misses || []).map((m) => m.tag), ...(q.options || []).map((o) => o.tag)].filter(Boolean);
  for (const t of tags) assert.ok(TAG_TIPS[t], `${q.key}: tag ${t} has a tip`);
  assert.ok(q.station === undefined || q.station === st);
}

test('rounds follow the contract over 1,000 seeds per station: tier plan, no repeats, key prefix, own answer accepted, no undefined', () => {
  for (const st of STATIONS) {
    const skills = TOPICS[st].generators.map((g) => g.skill);
    for (let seed = 1; seed <= SEEDS; seed++) {
      const round = makeExamRound(st, makeRng(seed * 31 + st), []);
      assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
      assert.equal(new Set(round.map((q) => q.key)).size, 8, 'no repeated key in a round');
      for (const q of round) {
        assert.equal(q.station, st);
        assert.ok(skills.includes(q.skill));
        assertContract(q, st);
        const again = makeExamSimilar(q, makeRng(seed + 99));
        assert.equal(again.skill, q.skill);
        assert.equal(again.tier, q.tier);
        assert.ok(again.key.startsWith(q.skill + '|'));
      }
    }
  }
});

test('every generator and tier is contract-clean over 1,000 seeds, and every tier has 40 or more distinct keys', () => {
  const report = {};
  for (const st of STATIONS) {
    const byTier = { 1: new Set(), 2: new Set(), 3: new Set() };
    eachQuestion(st, (q) => { assertContract(q, st); byTier[q.tier].add(q.key); });
    report[st] = Object.fromEntries(Object.entries(byTier).map(([t, s]) => [t, s.size]));
    for (const t of [1, 2, 3]) assert.ok(byTier[t].size >= 40, `station ${st} tier ${t} has only ${byTier[t].size} keys`);
  }
  console.log('distinct keys per tier', JSON.stringify(report));
});

test('a round has no repeats once she has seen questions, until the pool of a tier runs out', () => {
  for (const st of STATIONS) {
    const seen = [];
    for (let r = 0; r < 6; r++) {
      const round = makeExamRound(st, makeRng(r + 1000 * st), seen);
      assert.equal(new Set(round.map((q) => q.key)).size, 8);
      round.forEach((q) => assert.ok(!seen.includes(seenHash(q.key)), `${q.key} was seen`));
      seen.push(...round.map((q) => seenHash(q.key)));
    }
  }
});

// ---------- 103: parallel and perpendicular ----------
const REL_LABEL = { par: 'מקבילות', perp: 'מאונכות', none: 'לא מקבילות ולא מאונכות' };
// facts about each named shape: [parallel pairs, perpendicular pairs, sides]
const SHAPE_FACTS = { sq: [2, 4, 4], rc: [2, 4, 4], pg: [2, 0, 4], rh: [2, 0, 4], tz: [1, 0, 4], rt: [1, 2, 4], hs: [1, 2, 5], gq: [0, 0, 4], kt: [0, 0, 4], hx: [3, 0, 6], p5: [0, 0, 5], L: [6, 9, 6] };

function assertShape(code, pts, where) {
  const [par, perp, n] = SHAPE_FACTS[code];
  assert.equal(pts.length, n, `${where}: ${code} sides`);
  assert.equal(countRel(pts, 'par'), par, `${where}: ${code} parallel pairs`);
  assert.equal(countRel(pts, 'perp'), perp, `${where}: ${code} perpendicular pairs`);
  assertClear(pts, where);
  const s = sidesOf(pts).map(len);
  const ang = interior(pts);
  if (code === 'sq' || code === 'rc') assert.ok(ang.every((a) => Math.abs(a - 90) < 0.5));
  if (code === 'sq') assert.ok(s.every((l) => Math.abs(l - s[0]) < 0.05 * s[0]), 'square sides equal');
  if (code === 'rc') assert.ok(Math.abs(s[0] - s[1]) > 0.2 * Math.max(s[0], s[1]), 'a rectangle is not a square');
  if (code === 'pg') {
    assert.ok(ang.every((a) => Math.abs(a - 90) > 11), 'a parallelogram is not a rectangle');
    assert.ok(Math.abs(s[0] - s[1]) > 0.1 * Math.max(s[0], s[1]), 'a parallelogram is not a rhombus');
  }
  if (code === 'rh') {
    assert.ok(s.every((l) => Math.abs(l - s[0]) < 0.03 * s[0]), 'rhombus sides equal');
    assert.ok(ang.every((a) => Math.abs(a - 90) > 11), 'a rhombus is not a square');
  }
  if (code === 'kt') assert.ok(!(Math.abs(s[0] - s[1]) < 0.02 * s[0] && Math.abs(s[1] - s[2]) < 0.02 * s[0]), 'a kite is not a rhombus');
  if (code === 'hx' || code === 'p5') assert.ok(s.every((l) => Math.abs(l - s[0]) < 0.03 * s[0]));
}
const asPts = (arr) => arr.map((p) => ({ x: p.x, y: p.y }));

test('103 pp-pair: the red and blue sides are on the coloured segments, and the answer is their true relation', () => {
  const seenRel = new Set();
  ofSkill(103, 'pp-pair', (q) => {
    const d = q.data;
    const pts = asPts(d.points);
    assertShape(d.code, pts, q.key);
    const [i, j] = d.sides;
    const n = pts.length;
    for (const [seg, k] of [[d.red, i], [d.blue, j]]) {
      assert.ok(Math.hypot(seg.a.x - pts[k].x, seg.a.y - pts[k].y) < 0.02 && Math.hypot(seg.b.x - pts[(k + 1) % n].x, seg.b.y - pts[(k + 1) % n].y) < 0.02, 'coloured segment is a side');
    }
    const rel = relationOf(vec(d.red.a, d.red.b), vec(d.blue.a, d.blue.b));
    assert.equal(rel, d.rel);
    assert.equal(q.options[q.answer].label, REL_LABEL[rel]);
    assert.deepEqual(q.options.map((o) => o.label).sort(), Object.values(REL_LABEL).sort());
    seenRel.add(rel);
    assert.ok(q.key.endsWith(`|${i}${j}`));
  });
  assert.deepEqual([...seenRel].sort(), ['none', 'par', 'perp']);
});

test('103 pp-count: the number of pairs is recomputed from the drawn sides', () => {
  const seenCodes = new Set();
  ofSkill(103, 'pp-count', (q) => {
    const d = q.data;
    const pts = asPts(d.points);
    assertShape(d.code, pts, q.key);
    assert.equal(q.answer, countRel(pts, d.kind));
    assert.equal(q.answer, SHAPE_FACTS[d.code][d.kind === 'par' ? 0 : 1]);
    assert.ok(q.prompt.includes(d.kind === 'par' ? 'מקבילות' : 'מאונכות'));
    assert.notEqual(d.code, 'L', 'pairs are never counted in an L-shape (ambiguous, not in the textbook)');
    seenCodes.add(d.code);
    if (d.code === 'tz' && d.kind === 'par') assert.equal(q.answer, 1, 'a trapezoid has exactly one pair');
  });
  assert.ok(['sq', 'rc', 'pg', 'tz', 'rt', 'hs', 'gq', 'kt', 'hx', 'p5', 'rh'].every((c) => seenCodes.has(c)), [...seenCodes].join());
});

test('103 pp-which: exactly the right card has coloured sides in the asked relation', () => {
  ofSkill(103, 'pp-which', (q) => {
    const d = q.data;
    assert.equal(d.cards.length, 4);
    const rels = d.cards.map((c) => {
      const pts = asPts(c.points);
      assertShape(c.code, pts, q.key);
      return relationOf(vec(c.red.a, c.red.b), vec(c.blue.a, c.blue.b));
    });
    rels.forEach((r, i) => { assert.equal(r === d.target, i === q.answer, `${q.key} card ${i}`); });
    assert.equal(new Set(d.cards.map((c) => c.code)).size, 4, 'four different shapes');
    assert.ok(q.prompt.includes(d.target === 'par' ? 'מקבילות' : 'מאונכות'));
  });
});

test('103 pp-multi: the marked cards are exactly those with (no) parallel or perpendicular sides', () => {
  ofSkill(103, 'pp-multi', (q) => {
    const d = q.data;
    const flags = d.cards.map((c) => {
      const pts = asPts(c.points);
      assertShape(c.code, pts, q.key);
      return d.kind === 'hasperp' ? countRel(pts, 'perp') > 0 : d.kind === 'haspar' ? countRel(pts, 'par') > 0 : countRel(pts, 'par') === 0;
    });
    assert.deepEqual(q.answer, flags.map((f, i) => (f ? i : -1)).filter((i) => i >= 0));
    assert.equal(new Set(d.cards.map((c) => c.code)).size, 5);
  });
});

const PP_TRUTH = {
  'par-meet': true, 'perp-90': true, 'par-equal': false, 'perp-upright': false, 'rect-adj-perp': true, 'sq-two-par': true, 'rect-one-par': false, 'opp-rect': true, 'acute-perp': false,
  'trap-one': true, 'trap-two': false, 'pg-no-perp': true, 'quad-par': false, 'rh-two': true, 'tri-par': false, 'par-and-perp': false, 'two-perp-par': true, 'rt-pairs': true, 'sq-perp-four': true,
  'hex-three': true, 'pent-none': true, 'par-distance': true,
};
test('103 pp-tf: every statement has the truth value geometry gives it, and every statement is reachable', () => {
  const ids = new Set();
  ofSkill(103, 'pp-tf', (q) => {
    const id = q.data.id;
    assert.equal(q.data.truth, PP_TRUTH[id], id);
    assert.equal(q.options[q.answer].label, PP_TRUTH[id] ? 'נכון' : 'לא נכון');
    ids.add(id);
  });
  assert.deepEqual([...ids].sort(), Object.keys(PP_TRUTH).sort());
  // the shape statements, checked against drawn shapes
  const rng = makeRng(3);
  const count = (code, rel) => countRel(asPts(PP.makeShape(rng, code).map(([x, y]) => ({ x, y }))), rel);
  assert.equal(count('tz', 'par'), 1); assert.equal(count('rc', 'par'), 2); assert.equal(count('sq', 'par'), 2); assert.equal(count('rh', 'par'), 2);
  assert.equal(count('rt', 'par'), 1); assert.equal(count('rt', 'perp'), 2); assert.equal(count('sq', 'perp'), 4); assert.equal(count('hx', 'par'), 3); assert.equal(count('p5', 'par'), 0);
  assert.equal(count('gq', 'par'), 0); assert.equal(count('pg', 'perp'), 0);
});

test('103 pp-life: the right option is in the right group (clock hands checked by arithmetic)', () => {
  const clock = (text) => { const m = /בשעה (\d+):00/.exec(text); if (!m) return null; const a = (Number(m[1]) % 12) * 30; return Math.min(a, 360 - a); };
  const kinds = new Set();
  ofSkill(103, 'pp-life', (q) => {
    const kind = q.data.kind;
    const right = q.options[q.answer].label;
    kinds.add(kind);
    const a = clock(right);
    if (a !== null) assert.ok(kind === 'perp' ? a === 90 : kind === 'none' ? a > 0 && a < 180 && a !== 90 : false, `${right} is ${a} degrees`);
    q.options.forEach((o, i) => {
      const b = clock(o.label);
      if (b === null || i === q.answer) return;
      assert.ok(kind === 'perp' ? b !== 90 : kind === 'none' ? b === 90 : true, `${o.label} is a wrong option for ${kind}`);
      assert.ok(b !== 0 && b !== 180, 'no clock time with hands on one line');
    });
    assert.ok(q.prompt.includes(kind === 'par' ? 'מקבילים' : kind === 'perp' ? 'מאונכים' : 'שאינם מקבילים'));
    if (kind === 'par') assert.doesNotMatch(right, /מחוגי/, 'a clock is never a parallel example');
  });
  assert.equal(kinds.size, 3);
});

// ---------- 107: angles ----------
const KIND_NAME = { acute: 'חדה', right: 'ישרה', obtuse: 'קהה', straight: 'שטוחה' };
const kindOfDegrees = (d) => (d < 90 ? 'acute' : d === 90 ? 'right' : d < 180 ? 'obtuse' : 'straight');
const drawnDegrees = (d) => { // angle between the arms, from the returned coordinates
  const a = angleBetween(vec(d.vertex, d.a), vec(d.vertex, d.b));
  return a;
};
function assertDrawn(d, where) {
  const deg = drawnDegrees(d);
  assert.ok(Math.abs(deg - d.degrees) < 0.8, `${where}: drew ${deg.toFixed(1)} instead of ${d.degrees}`);
  if (d.kind === 'acute') assert.ok(deg > 1 && deg <= 80.8, `${where}: acute ${deg}`);
  if (d.kind === 'obtuse') assert.ok(deg >= 99.2 && deg < 179, `${where}: obtuse ${deg}`);
  if (d.kind === 'right') assert.ok(Math.abs(deg - 90) < 0.8);
  if (d.kind === 'straight') assert.ok(deg > 179.2, `${where}: straight ${deg}`);
  assert.equal(kindOfDegrees(d.degrees), d.kind);
  assert.ok(len(vec(d.vertex, d.a)) > 15 && len(vec(d.vertex, d.b)) > 15, 'arms are long enough to see');
}

test('107 an-deg: the kind follows the degrees', () => {
  ofSkill(107, 'an-deg', (q) => {
    const deg = q.data.degrees;
    assert.ok(q.prompt.includes(`${deg}°`));
    assert.equal(q.options[q.answer].label, KIND_NAME[kindOfDegrees(deg)]);
    assert.deepEqual(q.options.map((o) => o.label).sort(), Object.values(KIND_NAME).sort());
  });
});

test('107 an-draw: the drawn angle has the stated size, is clearly one kind, and a right angle is slanted above tier 1', () => {
  const upright = { 1: 0, 2: 0, 3: 0 };
  const slantedRight = { 1: 0, 2: 0, 3: 0 };
  ofSkill(107, 'an-draw', (q) => {
    const d = q.data;
    assertDrawn(d, q.key);
    assert.equal(q.options[q.answer].label, KIND_NAME[kindOfDegrees(drawnDegrees(d) > 179.2 ? 180 : Math.round(drawnDegrees(d) / 5) * 5)]);
    if (d.kind === 'right') {
      const off = (v) => { const a = (Math.abs((Math.atan2(v[1], v[0]) * 180) / Math.PI) % 90); return Math.min(a, 90 - a); };
      const axis = off(vec(d.vertex, d.a)) < 5;
      if (axis) upright[q.tier]++; else { slantedRight[q.tier]++; assert.ok(off(vec(d.vertex, d.a)) > 14, 'slanted means clearly turned'); }
    }
  });
  assert.equal(upright[2] + upright[3], 0, 'no upright right angles above tier 1');
  assert.ok(upright[1] > 50 && slantedRight[1] > 50 && slantedRight[2] > 50, JSON.stringify([upright, slantedRight]));
});

test('107 an-draw tier 3: arm lengths differ a lot, and the kind never depends on them', () => {
  let wild = 0;
  ofSkill(107, 'an-draw', (q) => {
    if (q.tier !== 3) return;
    const a = len(vec(q.data.vertex, q.data.a));
    const b = len(vec(q.data.vertex, q.data.b));
    if (Math.max(a, b) > 2 * Math.min(a, b)) wild++;
  });
  assert.ok(wild > SEEDS * 0.9, `wild arms ${wild}`);
});

test('107 an-cards: the marked cards are exactly those of the asked kind', () => {
  ofSkill(107, 'an-cards', (q) => {
    const d = q.data;
    d.cards.forEach((c) => assertDrawn(c, q.key));
    assert.deepEqual(q.answer, d.cards.map((c, i) => (c.kind === d.target ? i : -1)).filter((i) => i >= 0));
    assert.equal(d.cards.length, q.tier === 1 ? 4 : q.tier === 2 ? 5 : 6);
    assert.ok(q.answer.length >= 1 && q.answer.length <= 3);
    const text = q.prompt;
    const wanted = { acute: /חדה|קטנה מ-90|פחות מפינה|קטנה מזווית ישרה/, right: /ישרה|מאונכות|90°|פינה של דף/, obtuse: /קהה|גדולה מ-90|גדולה מזווית ישרה|יותר מפינה/, straight: /שטוחה|ישר אחד|180°|שתי זוויות ישרות/ };
    assert.match(text, wanted[d.target]);
  });
});

test('107 an-cmp: the bigger angle is the one with the SHORTER arms, by coordinates', () => {
  ofSkill(107, 'an-cmp', (q) => {
    const d = q.data;
    const degs = d.cards.map((c) => drawnDegrees(c));
    const arms = d.cards.map((c) => [len(vec(c.vertex, c.a)), len(vec(c.vertex, c.b))]);
    const bigIdx = degs[0] > degs[1] ? 0 : 1;
    assert.equal(q.answer, bigIdx);
    assert.ok(Math.abs(degs[bigIdx] - degs[1 - bigIdx]) > 24, 'angles clearly different');
    assert.ok(Math.min(...arms[1 - bigIdx]) > Math.max(...arms[bigIdx]) * 1.5, `${q.key}: the smaller angle has the longer arms`);
    assert.ok(Math.abs(degs[bigIdx] - d.big) < 0.8 && Math.abs(degs[1 - bigIdx] - d.small) < 0.8);
  });
});

test('107 an-count: the count is recomputed from the polygon corners, and every corner is clearly one kind', () => {
  const asked = new Set();
  ofSkill(107, 'an-count', (q) => {
    const d = q.data;
    const ang = interior(asPts(d.points));
    const kinds = ang.map((a) => (Math.abs(a - 90) < 0.5 ? 'right' : a < 80.5 ? 'acute' : a > 99.5 ? 'obtuse' : 'unclear'));
    assert.ok(!kinds.includes('unclear'), `${q.key}: an unclear angle in ${ang.map((a) => a.toFixed(0))}`);
    assert.ok(ang.every((a) => a < 175), 'no corner looks straight');
    assert.deepEqual(kinds, d.kinds);
    assert.equal(q.answer, kinds.filter((k) => k === d.ask).length);
    assert.ok(q.answer >= 1);
    assert.ok(q.prompt.includes({ acute: 'חדות', right: 'ישרות', obtuse: 'קהות' }[d.ask]));
    asked.add(d.ask);
  });
  assert.equal(asked.size, 3);
});

const same = (n, i, j) => (j - i + n) % n === 1 || (i - j + n) % n === 1; // two corners are on the same side
const WORD_KEY = { 'האדומה': 'red', 'הכחולה': 'blue', 'הירוקה': 'green', 'הכתומה': 'orange' };
const cornersNamed = (q, text) => [...plain(text).matchAll(/ה(?:אדומה|כחולה|ירוקה|כתומה)/g)].map((m) => q.data.colors.indexOf(WORD_KEY[m[0]]));
test('107 opposite and adjacent angles follow the textbook definitions on the drawn quadrilateral, named by colour', () => {
  ofSkill(107, 'an-opp', (q) => {
    const pts = asPts(q.data.points);
    assert.equal(pts.length, 4);
    assert.equal(new Set(q.data.colors).size, 4);
    const i = q.data.ask;
    assert.deepEqual(cornersNamed(q, q.prompt), [i]);
    const [j] = cornersNamed(q, q.options[q.answer].label);
    assert.ok(!same(4, i, j) && i !== j, 'opposite: not on one side');
    q.options.forEach((o, k) => { if (k !== q.answer) assert.ok(same(4, i, cornersNamed(q, o.label)[0]), 'a wrong option is adjacent'); });
  });
  ofSkill(107, 'an-adj', (q) => {
    const i = q.data.ask;
    assert.deepEqual(cornersNamed(q, q.prompt), [i]);
    const corners = q.options.map((o) => cornersNamed(q, o.label)[0]);
    assert.ok(!corners.includes(i));
    assert.deepEqual(q.answer, corners.map((j, k) => (same(4, i, j) ? k : -1)).filter((k) => k >= 0));
    assert.equal(q.answer.length, 2);
  });
  ofSkill(107, 'an-pairkind', (q) => {
    const [i, j] = q.data.pair;
    assert.equal(q.options[q.answer].label, same(4, i, j) ? 'סמוכות' : 'נגדיות');
    assert.deepEqual(cornersNamed(q, q.prompt), [i, j]);
  });
  ofSkill(107, 'an-pcount', (q) => {
    const all = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
    assert.equal(q.answer, all.filter(([i, j]) => same(4, i, j) === q.data.adjacent).length);
  });
});

test('107 compass rose: spokes are 45 degrees apart, the answer is the angle between the highlighted spokes', () => {
  const NAMES = ['צפון', 'צפון-מזרח', 'מזרח', 'דרום-מזרח', 'דרום', 'דרום-מערב', 'מערב', 'צפון-מערב'];
  const nums = new Set();
  ofSkill(107, 'an-compass', (q) => {
    const d = q.data;
    const bearing = (s) => ((Math.atan2(s.tip.x - d.center.x, d.center.y - s.tip.y) * 180) / Math.PI + 360) % 360;
    d.spokes.forEach((s, k) => { assert.ok(Math.abs(bearing(s) - 45 * k) < 0.5 || Math.abs(bearing(s) - 45 * k) > 359.5, `spoke ${k}`); assert.equal(s.name, NAMES[k]); });
    const u = vec(d.center, d.spokes[d.i].tip);
    const v = vec(d.center, d.spokes[d.j].tip);
    assert.equal(Math.round(angleBetween(u, v)), q.answer);
    assert.ok(q.answer > 0 && q.answer <= 180);
    assert.ok(q.prompt.includes(NAMES[d.i]) && q.prompt.includes(NAMES[d.j]));
    nums.add(q.answer);
    for (const m of q.misses) assert.ok(m.value !== q.answer);
  });
  assert.deepEqual([...nums].sort((a, b) => a - b), [45, 90, 135, 180]);
  ofSkill(107, 'an-turn', (q) => {
    const { start, clockwise, turn, end } = q.data;
    assert.equal(end, (start + (clockwise ? 1 : -1) * (turn / 45) + 16) % 8);
    assert.equal(q.options[q.answer].label, NAMES[end]);
    assert.ok(q.prompt.includes(NAMES[start]) && q.prompt.includes(`${turn}°`));
    assert.ok(q.prompt.includes(clockwise ? 'בכיוון השעון' : 'נגד כיוון השעון'));
    assert.equal(q.options.length, 4);
  });
});

const AN_TRUTH = {
  'obtuse-bigger': true, 'straight-obtuse': false, 'acute-less': true, 'right-upright': false, 'long-arms': false, 'short-arms': false, '179-obtuse': true, '180-line': true, '91-acute': false,
  'two-rights': true, 'acute-bigger-obtuse': false, 'right-perp': true, 'rect-angles': true, 'two-acutes': false, 'clock-3': true, 'clock-6': true, 'clock-5': false, 'clock-1': true,
};
test('107 an-tf and an-def: statements and definitions are true to the textbook, clock facts checked by arithmetic', () => {
  const ids = new Set();
  ofSkill(107, 'an-tf', (q) => {
    assert.equal(q.data.truth, AN_TRUTH[q.data.id], q.data.id);
    assert.equal(q.options[q.answer].label, AN_TRUTH[q.data.id] ? 'נכון' : 'לא נכון');
    ids.add(q.data.id);
  });
  assert.deepEqual([...ids].sort(), Object.keys(AN_TRUTH).sort());
  const clockAngle = (h) => { const a = (h % 12) * 30; return Math.min(a, 360 - a); };
  assert.equal(clockAngle(3), 90); assert.equal(clockAngle(6), 180); assert.equal(clockAngle(5), 150); assert.equal(clockAngle(1), 30);
  const defs = { acute: /קטנה מ-90|פחות מפינה|קטנה מזווית ישרה/, right: /מאונכות|90°|פינה של דף/, obtuse: /גדולה מ-90|גדולה מזווית ישרה|יותר מפינה/, straight: /ישר אחד|180°|שתי זוויות ישרות/ };
  ofSkill(107, 'an-def', (q) => {
    const kind = q.data.kind;
    assert.equal(q.options[q.answer].label, KIND_NAME[kind]);
    assert.match(q.prompt, defs[kind]);
  });
});

// ---------- 112: area and perimeter ----------
const tol = (value) => Math.max(0.1, value * 0.004); // picture coordinates are rounded to 0.01, which grows with the scale
const figUnits = (f) => f.points.map((p) => ({ x: p.x / f.scale, y: p.y / f.scale }));
const areaUnits = (f) => shoelace(figUnits(f));
const perimeterUnits = (f) => perimeterOf(figUnits(f));
const sideUnits = (f, k) => len(vec(f.sides.find((s) => s.side === k).a, f.sides.find((s) => s.side === k).b)) / f.scale;
function assertLabels(f, where) {
  for (const s of f.sides) {
    if (s.text === '' || s.text === '?') continue;
    assert.ok(Math.abs(len(vec(s.a, s.b)) / f.scale - Number(s.text)) < 0.03, `${where}: side ${s.side} is labelled ${s.text} but measures ${(len(vec(s.a, s.b)) / f.scale).toFixed(2)}`);
  }
}

test('112 every drawn figure is to scale: labels match the side lengths, and the answer matches the shoelace area or the perimeter', () => {
  const measures = {};
  eachQuestion(112, (q) => {
    const d = q.data;
    const f = d.figure;
    if (!f) return;
    measures[d.measure] = (measures[d.measure] || 0) + 1;
    assertLabels(f, q.key);
    if (d.measure === 'area') assert.ok(Math.abs(areaUnits(f) - q.answer) < tol(q.answer), `${q.key}: area ${areaUnits(f)} vs ${q.answer}`);
    if (d.measure === 'perimeter') assert.ok(Math.abs(perimeterUnits(f) - q.answer) < tol(q.answer), `${q.key}: perimeter ${perimeterUnits(f)} vs ${q.answer}`);
    if (d.measure === 'steps') {
      if (d.dims && d.dims.W !== undefined && d.dims.a !== undefined) {
        const total = areaUnits(f);
        assert.ok(Math.abs(total - q.answer[2]) < tol(q.answer[2]), `${q.key}: total ${total} vs ${q.answer[2]}`);
        assert.ok(Math.abs(sideUnits(f, 0) * sideUnits(f, 1) - q.answer[0]) < tol(q.answer[0]), 'bottom rectangle');
        assert.ok(Math.abs(sideUnits(f, 4) * (sideUnits(f, 5) - sideUnits(f, 1)) - q.answer[1]) < tol(q.answer[1]) + 0.5, 'top rectangle');
        assert.equal(q.answer[0] + q.answer[1], q.answer[2]);
      } else {
        assert.ok(Math.abs(sideUnits(f, 0) - q.answer[0]) < 0.05, 'square side');
        const sides = f.sides.map((s) => len(vec(s.a, s.b)));
        assert.ok(sides.every((l) => Math.abs(l - sides[0]) < 0.5), 'a square has equal sides');
        assert.ok(Math.abs(areaUnits(f) - q.answer[0] ** 2) < tol(q.answer[0] ** 2));
        assert.equal(q.answer[1], d.fromPerimeter ? q.answer[0] ** 2 : 4 * q.answer[0]);
      }
    }
    if (d.measure === 'missing') {
      assert.ok(Math.abs(sideUnits(f, d.unknownSide) - q.answer) < 0.05, `${q.key}: the ? side measures ${sideUnits(f, d.unknownSide)}`);
      const known = Number(f.sides.find((s) => s.text !== '?' && s.text !== '').text);
      assert.equal(d.fromArea ? known * q.answer : 2 * (known + q.answer), d.given);
      assert.ok(q.prompt.includes(String(d.given)));
      assert.notEqual(known, q.answer, 'a rectangle, not a square');
    }
  });
  console.log('112 figure checks by kind', JSON.stringify(measures));
  assert.ok(measures.area > 500 && measures.perimeter > 500 && measures.steps > 500 && measures.missing > 500);
});

test('112 ap-rect: squares are squares, units match the question, rectangles are rectangles', () => {
  ofSkill(112, 'ap-rect', (q) => {
    const f = q.data.figure;
    const angles = interior(f.points);
    assert.ok(angles.every((a) => Math.abs(a - 90) < 0.5));
    const a = len(vec(f.points[0], f.points[1])); const b = len(vec(f.points[1], f.points[2]));
    if (q.data.square) assert.ok(Math.abs(a - b) < 0.5); else assert.ok(Math.abs(a - b) > 1);
    const area = q.data.measure === 'area';
    const m = q.data.unit === 'm';
    assert.ok(q.prompt.includes(area ? (m ? 'מ"ר' : 'סמ"ר') : (m ? 'מטר' : 'ס"מ')), q.prompt);
    assert.equal(q.misses.every((x) => x.value !== q.answer), true);
  });
});

test('112 ap-poly: the perimeter is the sum of every labelled side, and a regular shape has equal sides', () => {
  const kinds = new Set();
  ofSkill(112, 'ap-poly', (q) => {
    const d = q.data;
    kinds.add(d.kind);
    const labelled = d.figure.sides.map((s) => Number(s.text));
    if (d.kind === 'reg') {
      const sides = sidesOf(asPts(d.figure.points)).map(len);
      assert.ok(sides.every((l) => Math.abs(l - sides[0]) < 0.3));
      assert.equal(q.answer, d.n * d.s);
      assert.equal(sides.length, d.n);
    } else {
      assert.equal(labelled.reduce((x, y) => x + y, 0), q.answer);
      assert.ok(labelled.every((x) => x > 0), 'every side is labelled');
    }
    if (d.kind === 'tri') { const [a, c, b] = labelled; assert.equal(a * a + b * b, c * c, 'a right triangle with whole sides'); assert.ok(Math.abs(angleBetween(vec(d.figure.points[0], d.figure.points[1]), vec(d.figure.points[0], d.figure.points[2])) - 90) < 0.5); }
  });
  assert.deepEqual([...kinds].sort(), ['L', 'reg', 'stair', 'tri']);
});

test('112 composite shapes: the L and U are rectilinear, unlabelled sides follow from the labelled ones', () => {
  ofSkill(112, 'ap-lsh', (q) => {
    const f = q.data.figure;
    assert.equal(f.points.length, 6);
    assert.ok(interior(asPts(f.points)).every((a) => Math.abs(a - 90) < 0.5), 'every corner is a right angle (the inner one is a reflex 270)');
    const { W, H, a, u } = q.data.dims;
    assert.ok(Math.abs(areaUnits(f) - (W * a + u * (H - a))) < tol(W * H));
    assert.ok(q.tier === 2 ? f.sides.length === 6 : f.sides.length === 4, 'full labels at tier 2, four labels at tier 3');
    if (q.tier === 2) assert.equal(q.data.measure, 'area');
  });
  ofSkill(112, 'ap-ush', (q) => {
    const f = q.data.figure;
    assert.equal(f.points.length, 8);
    const { W, H, s, h } = q.data.dims;
    assert.ok(W - 2 * s >= 2 && h <= H - 2);
    assert.ok(Math.abs(areaUnits(f) - (W * H - (W - 2 * s) * h)) < tol(W * H));
    assert.ok(Math.abs(perimeterUnits(f) - (2 * (W + H) + 2 * h)) < tol(2 * (W + H)));
  });
});

// the grid pictures: squares counted from their drawn positions
function gridFacts(g) {
  const key = (x, y) => `${x},${y}`;
  const set = new Set(g.cells.map((c) => key(c.x, c.y)));
  assert.equal(set.size, g.cells.length, 'no square drawn twice');
  let edges = 0;
  for (const c of g.cells) for (const [dx, dy] of [[g.unit, 0], [-g.unit, 0], [0, g.unit], [0, -g.unit]]) if (!set.has(key(c.x + dx, c.y + dy))) edges++;
  // connected: flood fill from the first square
  const seen = new Set([key(g.cells[0].x, g.cells[0].y)]);
  const stack = [g.cells[0]];
  while (stack.length) {
    const c = stack.pop();
    for (const [dx, dy] of [[g.unit, 0], [-g.unit, 0], [0, g.unit], [0, -g.unit]]) {
      const k = key(c.x + dx, c.y + dy);
      if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push({ x: c.x + dx, y: c.y + dy }); }
    }
  }
  assert.equal(seen.size, g.cells.length, 'the shape is one piece');
  return { area: g.cells.length, perimeter: edges };
}
test('112 grid shapes: area and perimeter are counted from the drawn squares; same-area shapes have different perimeters', () => {
  ofSkill(112, 'ap-grid', (q) => {
    const f = gridFacts(q.data.grid);
    assert.equal(q.answer, q.data.measure === 'area' ? f.area : f.perimeter);
    assert.notEqual(f.area, f.perimeter, 'area and perimeter differ, so a swap is detectable');
  });
  ofSkill(112, 'ap-same', (q) => {
    const facts = q.data.grids.map(gridFacts);
    assert.ok(facts.every((f) => f.area === q.data.n), 'same area');
    const pers = facts.map((f) => f.perimeter);
    assert.equal(new Set(pers).size, 3, 'three different perimeters');
    const target = q.data.ask === 'max' ? Math.max(...pers) : Math.min(...pers);
    assert.equal(pers[q.answer], target);
    assert.ok(q.prompt.includes(String(q.data.n)));
  });
});

test('112 reasoning: fence, units, contexts and stories', () => {
  ofSkill(112, 'ap-fence', (q) => {
    const { side, area, fence, enough } = q.data;
    assert.equal(side * side, area);
    assert.equal(fence >= 4 * side, enough);
    assert.equal(q.options[q.answer].label.startsWith('כן'), enough);
    assert.ok(side !== 5, 'not the textbook numbers');
    assert.ok(q.prompt.includes(`${area} מ"ר`) && q.prompt.includes(`${fence} מטר`));
    const wrong = q.options.find((o, i) => i !== q.answer);
    if (wrong.tag === 'ap-swap') assert.notEqual(fence >= area, enough, 'the swap tag only where comparing area to fence gives the wrong answer');
  });
  ofSkill(112, 'ap-fence2', (q) => {
    const { area, length, width, fence, perimeter } = q.data;
    assert.equal(length * width, area);
    assert.equal(perimeter, 2 * (length + width));
    assert.equal(q.answer[0], width); assert.equal(q.answer[1], perimeter);
    assert.equal(q.answer[2], fence >= perimeter ? 0 : 1);
    assert.notEqual(fence, perimeter);
  });
  ofSkill(112, 'ap-unit', (q) => {
    const label = q.options[q.answer].label;
    const isAreaUnit = label === 'סמ"ר' || label === 'מ"ר';
    assert.equal(isAreaUnit, q.data.kind === 'area');
    assert.equal(q.prompt.includes('באיזו יחידה מודדים: שטח'), q.data.kind === 'area');
    assert.deepEqual(q.options.map((o) => o.label).sort(), ['מ"ר', 'מטר', 'ס"מ', 'סמ"ר'].sort());
  });
  ofSkill(112, 'ap-ctx', (q) => {
    assert.equal(q.options[q.answer].label, q.data.kind === 'area' ? 'שטח' : 'היקף');
  });
  ofSkill(112, 'ap-story', (q) => {
    const { measure, figure } = q.data;
    const [w, h] = [Math.round(sideUnits(figure, 0)), Math.round(sideUnits(figure, 1))];
    assert.equal(measure === 'area' ? w * h : 2 * (w + h), q.answer);
    assert.ok(q.prompt.includes(String(w)) && q.prompt.includes(String(h)));
    const areaWords = /דשא|לצבוע|שהיא מכסה/.test(q.prompt);
    const periWords = /גדר|מסגרת|הקפה/.test(q.prompt);
    assert.equal(measure === 'area', areaWords && !periWords, q.prompt);
  });
});

// ---------- parallelogram and triangle, behind EXTRA_SHAPES ----------
test('112 parallelogram and triangle area are off by default, and behind the switch they are correct', () => {
  assert.equal(AP.EXTRA_SHAPES, false);
  assert.ok(!AP.generators.some((g) => g.skill === 'ap-para' || g.skill === 'ap-tri'), 'not in the default topic');
  assert.deepEqual(AP.extraGenerators.map((g) => g.skill), ['ap-para', 'ap-tri']);
  eachQuestion(112, (q) => {
    const f = q.data.figure;
    const pts = asPts(f.points);
    assertLabels(f, q.key);
    const h = f.segments[0];
    const heightLen = len(vec(h.a, h.b)) / f.scale;
    assert.equal(Number(h.text), Math.round(heightLen), 'the dashed height is labelled with its length');
    // the height stands at a right angle on the base line (the first side) and its foot is on the base
    const base = vec(pts[0], pts[1]);
    assert.ok(Math.abs(lineAngle(base, vec(h.a, h.b)) - 90) < 0.5, 'height is perpendicular to the base');
    assert.ok(Math.hypot(h.b.x - pts[0].x - (base[0] * ((h.b.x - pts[0].x) * base[0] + (h.b.y - pts[0].y) * base[1])) / len(base) ** 2, h.b.y - pts[0].y - (base[1] * ((h.b.x - pts[0].x) * base[0] + (h.b.y - pts[0].y) * base[1])) / len(base) ** 2) < 0.1, 'the foot is on the base line');
    const t = ((h.b.x - pts[0].x) * base[0] + (h.b.y - pts[0].y) * base[1]) / len(base) ** 2;
    assert.ok(t > 0 && t < 1, 'the foot lies inside the base');
    assert.ok(Math.abs(areaUnits(f) - q.answer) < tol(q.answer), `${q.key}: shoelace ${areaUnits(f)} vs ${q.answer}`);
    assert.ok(Math.abs(sideUnits(f, 0) * heightLen / (q.data.measure === 'triangle' ? 2 : 1) - q.answer) < tol(q.answer), 'base x height');
    if (q.data.measure === 'parallelogram') {
      const s = sidesOf(pts);
      assert.ok(relationOf(s[0], s[2]) === 'par' && relationOf(s[1], s[3]) === 'par' && relationOf(s[0], s[1]) === 'none');
      assert.ok(Math.abs(Number(f.sides[1].text) - sideUnits(f, 1)) < 0.03 && Number(f.sides[1].text) > heightLen, 'slanted side is longer than the height');
    } else assert.equal(pts.length, 3);
    for (const m of q.misses) assert.notEqual(m.value, q.answer);
  }, { seeds: 500, generators: AP.extraGenerators });
  // switched on inside the topic: rounds stay valid
  const topic = TOPICS[112];
  const before = topic.generators.length;
  topic.generators.push(...AP.extraGenerators);
  AP.extraGenerators.forEach((g) => { SKILL_NAMES[g.skill] = g.name; });
  try {
    let extras = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const round = makeExamRound(112, makeRng(seed), []);
      assert.deepEqual(round.map((x) => x.tier), TIER_PLAN);
      assert.equal(new Set(round.map((x) => x.key)).size, 8);
      for (const q of round) { assertContract(q, 112); if (q.skill === 'ap-para' || q.skill === 'ap-tri') extras++; }
    }
    assert.ok(extras > 100, `extras appear in rounds when switched on (${extras})`);
  } finally {
    topic.generators.length = before;
  }
});

test('the first-world forms are not reused: no topic here asks for words, digit values or column addition', () => {
  for (const st of STATIONS) {
    for (const g of TOPICS[st].generators) assert.doesNotMatch(g.skill, /^(words|value|build|neighbour|order|seq|vadd|digit)/);
  }
  eachQuestion(112, (q) => assert.doesNotMatch(q.prompt, /כתבי במילים|ערך הספרה|חיבור במאונך/), { seeds: 50 });
});
