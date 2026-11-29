// Tests for the exam world ("מסע המבחן"): the infrastructure, every registered topic, and stations 101 and 110 in depth.
// Drawing questions are tested in tests/draw.test.mjs.
// Every answer is recomputed here in a different way from the generator (from the key, the text or the
// drawing's coordinates), over thousands of seeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const G = await import('../js/engine/generators.js');
const { seenHash } = await import('../js/seenHash.js');
const { TOPICS, TIER_PLAN, makeExamRound, isBuilt, roundLength } = await import('../js/engine/exam/index.js');
const { QUAD_FACTS, QUAD_NAMES } = await import('../js/engine/exam/diagonals.js');
const { check, TAG_TIPS } = await import('../js/engine/diagnose.js');
const F = await import('../js/engine/figures.js');
const S = await import('../js/state.js');
const { EXAM_STATIONS, STATIONS, SKILL_NAMES, WORLDS, MOCK_STATION } = await import('../js/data/stations.js');
const { ITEMS, WEAR } = await import('../js/assets.js');
const RS = await import('../js/roundStore.js');
const { makeRound, makeSimilar, makeRng } = G;

const SEEDS = 1500;          // rounds per station for stations 101 and 110, which are checked in depth
const GENERIC_SEEDS = 250;   // rounds per station for the checks that apply to every topic
const BUILT = Object.keys(TOPICS).map(Number).sort((a, b) => a - b);
const NEW_TYPES = ['number', 'choice', 'multi', 'pair', 'steps', 'draw'];
const ALL_TYPES = ['choice', 'draw', 'multi', 'number', 'pair', 'steps'];
const num = (s) => Number(String(s).replace(/,/g, ''));
const text = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

function everyRound(station, fn, seeds = SEEDS) {
  for (let seed = 1; seed <= seeds; seed++) {
    const rng = makeRng(seed * 7919 + station);
    for (const q of makeRound(station, rng, [])) fn(q, seed);
  }
}

// ---------- registry, stations, round contract ----------
test('14 exam stations in the planned order; only the registered topics are playable', () => {
  assert.deepEqual(EXAM_STATIONS.map((s) => s.id), [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]);
  assert.deepEqual(EXAM_STATIONS.map((s) => s.name).filter((_, i) => [0, 9, 13].includes(i)), ['מכרה הערכים', 'מגרש הדגלים', 'טירת המבחן']);
  for (const s of EXAM_STATIONS) {
    assert.ok(s.art >= 1 && s.art <= 7, `art of ${s.id}`);
    assert.ok(ITEMS[s.wear], `prize of ${s.id}`);
    assert.equal(s.bonus, null, 'no 80% item in the exam world');
    assert.equal(isBuilt(s.id), Boolean(TOPICS[s.id]) || s.id === MOCK_STATION);
  }
  assert.equal(new Set(EXAM_STATIONS.map((s) => s.wear)).size, 14, 'every exam station has its own prize');
  assert.equal(EXAM_STATIONS.filter((s) => WEAR[s.wear]).length, 7, 'seven of them can be worn');
  assert.ok(EXAM_STATIONS.map((s) => Boolean(WEAR[s.wear])).every((w, i, a) => !(w && a[i + 1] && i > 0 && a[i - 1])), 'worn prizes are spread along the path');
  assert.equal(EXAM_STATIONS.filter((s) => s.exam).length, 1);
  assert.equal(roundLength(101), 8);
  assert.equal(roundLength(MOCK_STATION), Object.keys(TOPICS).length);
  assert.throws(() => makeRound(199, makeRng(1)), /no topic/);
});

test('every question follows the contract, over thousands of seeds', () => {
  for (const st of BUILT) {
    const skills = TOPICS[st].generators.map((g) => g.skill);
    for (let seed = 1; seed <= GENERIC_SEEDS; seed++) {
      const round = makeRound(st, makeRng(seed), []);
      assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
      assert.equal(new Set(round.map((q) => q.key)).size, 8, 'no repeated key inside a round');
      for (const q of round.concat(round.map((x) => makeSimilar(x, makeRng(seed + 99))))) {
        assert.equal(q.station, st);
        assert.ok(skills.includes(q.skill) && SKILL_NAMES[q.skill]);
        assert.ok(NEW_TYPES.includes(q.type), q.type);
        assert.ok(q.key.startsWith(q.skill + '|') && q.key.length <= 60, q.key);
        assert.equal(q.hints.length, 3);
        assert.ok(q.hints.every((h) => h.length > 10) && q.solution && q.prompt);
        assert.equal(check(q, q.answer).correct, true, `${q.key} accepts its own answer`);
        assert.doesNotMatch(JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '']), /undefined|NaN|\[object|null/);
        assert.doesNotMatch((q.prompt + q.show + q.hints.join(' ') + q.solution).replace(/<[^>]*>/g, '|'), /(^|[^\d,.])1 (אלפים|עשרות|מאות|יחידות|עשרות אלפים)/, 'a count of 1 never goes with a plural noun');
        if (q.type === 'choice') assert.ok(q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length);
        if (q.type === 'multi') assert.ok(q.answer.length >= 1 && q.answer.length < q.options.length && q.answer.every((i, k, a) => k === 0 || a[k - 1] < i));
        if (q.type === 'choice' || q.type === 'multi') assert.equal(new Set(q.options.map((o) => o.label + (o.pic || ''))).size, q.options.length, 'options differ');
        if (q.type === 'pair') assert.equal(q.labels.length, 2);
        if (q.type === 'draw') assert.ok(q.data.goal && q.data.grid && Array.isArray(q.answer) && q.answer.every((l) => l.length === 4));
        if (q.type === 'steps') assert.equal(q.steps.length, q.answer.length);
      }
    }
  }
});

test('a similar question has the same skill and tier but another key', () => {
  for (const st of BUILT) {
    for (let seed = 1; seed <= 60; seed++) {
      for (const q of makeRound(st, makeRng(seed), [])) {
        const s = makeSimilar(q, makeRng(seed + 5));
        assert.equal(s.skill, q.skill);
        assert.equal(s.tier, q.tier);
        assert.notEqual(s.key, q.key);
      }
    }
  }
});

// ---------- the first world is untouched ----------
test('exam skills, types and questions never come from the first world', () => {
  const oldSkills = new Set(Object.values(G.SKILLS_BY_STATION).flat());
  for (const st of BUILT) for (const g of TOPICS[st].generators) assert.ok(!oldSkills.has(g.skill), g.skill);
  const OLD_PROMPTS = ['בכתבי את המספר בספרות', 'מה הערך שהספרה', 'איזו ספרה כתובה במקום <b>', 'בני מכל הספרות', 'מהו המספר <b>הקודם', 'מהו המספר <b>העוקב', 'סדרי את המספרים', 'השלימי את שלושת המספרים', 'פתרי את תרגיל החיבור', 'בני את המספר במילים'];
  const oldQuestions = new Set();
  for (let seed = 1; seed <= 200; seed++) for (let st = 1; st <= 7; st++) for (const q of makeRound(st, makeRng(seed), [])) oldQuestions.add(q.prompt + '|' + q.show);
  for (const st of BUILT) {
    everyRound(st, (q) => {
      assert.ok(NEW_TYPES.includes(q.type));
      assert.ok(!OLD_PROMPTS.some((p) => q.prompt.includes(p)), q.prompt);
      assert.ok(!oldQuestions.has(q.prompt + '|' + q.show), q.prompt);
    }, 40);
  }
  // the first world still makes exactly 8 questions and ignores `seen`
  for (let st = 1; st <= 7; st++) assert.equal(makeRound(st, makeRng(3), ['x']).length, G.ROUND_SIZE);
});

// ---------- station 101: every answer recomputed from the key or the text ----------
const PLACE_VALUE = { 'יחידות': 1, 'עשרות': 10, 'מאות': 100, 'אלפים': 1000, 'עשרות אלפים': 10_000, 'מאות אלפים': 100_000 };
// "3 עשרות אלפים + 12 מאות + 5 יחידות" or "40,000 + 300 + 7" -> the sum
function sumOfForm(html) {
  return text(html).split('+').reduce((total, part) => {
    const t = part.trim();
    const m = t.match(/^([\d,]+) (\S+(?: \S+)?)$/);
    if (m && PLACE_VALUE[m[2]]) return total + num(m[1]) * PLACE_VALUE[m[2]];
    assert.match(t, /^[\d,]+$/, `unreadable part "${t}"`);
    return total + num(t);
  }, 0);
}
const wordsOf = (arr) => arr;

test('101: place value answers, recomputed independently', () => {
  const seen = {};
  everyRound(101, (q) => {
    seen[q.skill] = (seen[q.skill] || 0) + 1;
    const [, ...rest] = q.key.split('|');
    switch (q.skill) {
      case 'pv-compose': {
        const n = num(rest[0]);
        assert.equal(q.answer, n);
        assert.equal(sumOfForm(q.show), n, 'the expanded form adds up to the answer');
        assert.match(String(n).slice(1, -1) + String(n).slice(-1), /0/, 'there is a zero in the number');
        assert.match(String(n), /[1-9]0+[1-9]/, 'a gap of zeros between non-zero digits');
        assert.ok(n < 1_000_000);
        assert.ok(q.misses.every((m) => m.value !== n && m.tag === 'zero-gap'));
        break;
      }
      case 'pv-pick': {
        const n = num(rest[0]);
        const sums = q.options.map((o) => sumOfForm(o.label));
        assert.equal(sums.filter((x) => x === n).length, 1, 'exactly one form is right');
        assert.equal(sums[q.answer], n);
        assert.ok(q.options.every((o, i) => i === q.answer || o.tag));
        break;
      }
      case 'pv-regroup': {
        const n = sumOfForm(q.show);
        assert.equal(q.answer, n);
        assert.ok(n < 1_000_000 && n >= 1000);
        const counts = text(q.show).split('+').map((p) => num(p.trim().split(' ')[0]));
        assert.ok(counts.some((c) => c >= 10), 'a count of 10 or more has to be regrouped');
        assert.ok(counts.every((c) => c >= 2));
        assert.ok(q.misses.every((m) => m.value !== n));
        break;
      }
      case 'pv-wholes': {
        const pos = Number(rest[0]);
        const s = rest[1];
        assert.equal(q.answer, Number(s.slice(0, s.length - pos)), 'the digits left of the place');
        assert.ok(q.misses.every((m) => m.value !== q.answer));
        assert.equal(q.misses[0].value, Number(s[s.length - pos - 1]), 'the digit at the place is the typical mistake');
        break;
      }
      case 'pv-change': {
        const [s, pos, e] = [rest[0], Number(rest[1]), rest[2]];
        const idx = s.length - 1 - pos;
        const changed = Number(s.slice(0, idx) + e + s.slice(idx + 1));
        assert.equal(q.answer, Math.abs(changed - Number(s)));
        assert.ok(q.prompt.includes(`הספרה <b>${s[idx]}</b>`) && q.prompt.includes(`בספרה <b>${e}</b>`));
        assert.ok(q.prompt.includes(changed > Number(s) ? 'גדל' : 'קטן'));
        assert.ok(q.misses.every((m) => m.value !== q.answer));
        break;
      }
      case 'pv-forms': {
        const n = num(rest[0]);
        const right = q.options.map((o, i) => (sumOfForm(o.label) === n ? i : -1)).filter((i) => i >= 0);
        assert.deepEqual(q.answer, right);
        assert.ok(right.length >= 2 && right.length <= 3 && q.options.length >= 4 && q.options.length <= 5);
        break;
      }
      case 'pv-pack': {
        const [size, n] = [Number(rest[0]), Number(rest[1])];
        const boxes = (n - (n % size)) / size;
        assert.deepEqual(q.answer, [boxes, n - boxes * size]);
        assert.ok(q.answer[1] > 0 && q.answer[1] < size);
        assert.ok(q.prompt.includes(n.toLocaleString('en-US')));
        break;
      }
      case 'pv-cmp': {
        const [a, b] = [num(rest[0]), num(rest[1])];
        const forms = text(q.show).replace('הראשון:', '').split('השני:');
        assert.equal(sumOfForm(forms[0]), a);
        assert.equal(sumOfForm(forms[1]), b);
        assert.deepEqual(q.answer, [a, b, a > b ? 0 : 1]);
        assert.deepEqual(q.steps.map((s) => s.type), ['number', 'number', 'choice']);
        break;
      }
      default: assert.fail('unknown skill ' + q.skill);
    }
    // the range of the grade: nothing above a million
    for (const v of [q.answer].flat()) if (Number.isFinite(v) && q.type !== 'choice' && q.type !== 'multi' && q.skill !== 'pv-cmp') assert.ok(v <= 1_000_000, q.key);
    for (const t of text(q.prompt + ' ' + q.show).match(/\d[\d,]*/g) || []) assert.ok(num(t) <= 1_000_000, `${t} in ${q.key}`);
  });
  for (const g of TOPICS[101].generators) assert.ok(seen[g.skill] > 0, `${g.skill} is used in rounds`);
  void wordsOf;
});

// ---------- station 110: pictures checked from coordinates ----------
const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.02;
const asPairs = (points) => points.map((p) => [p.x, p.y]);
// What the red segment really is, judged only from the final coordinates of the drawing.
function classify(card) {
  const { points, segment } = card;
  const n = points.length;
  const ia = points.findIndex((p) => near(p, segment.a));
  const ib = points.findIndex((p) => near(p, segment.b));
  if (ia < 0 || ib < 0 || ia === ib) return 'other';
  const d = (ia - ib + n) % n;
  return d === 1 || d === n - 1 ? 'side' : 'diagonal';
}
function runsInside(card) {
  const { a, b } = card.segment;
  for (let t = 1; t <= 9; t++) if (!F.pointInPolygon([a.x + ((b.x - a.x) * t) / 10, a.y + ((b.y - a.y) * t) / 10], asPairs(card.points))) return false;
  return true;
}
const cardOk = (q, card, i) => {
  const kind = classify(card);
  assert.equal(kind, card.kind === 'diagonal' ? 'diagonal' : card.kind === 'side' ? 'side' : 'other', `${q.key}: the card says ${card.kind}`);
  assert.ok(q.options[i].pic.includes(`${card.points[0].x},${card.points[0].y}`), 'the picture holds the coordinates');
  return kind;
};
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
// Properties of the diagonals of a quadrilateral A B C D, from coordinates alone.
function diagProps([A, B, C, D], eps = 1e-9) {
  const m1 = mid(A, C);
  const m2 = mid(B, D);
  const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
  const d1 = [C[0] - A[0], C[1] - A[1]];
  const d2 = [D[0] - B[0], D[1] - B[1]];
  const same = (p, q) => dist(p, q) < eps;
  return { bisect: same(m1, m2), equal: Math.abs(Math.hypot(...d1) - Math.hypot(...d2)) < eps, perp: Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) / (Math.hypot(...d1) * Math.hypot(...d2)) < eps * 0.2, one: same(m1, m2) ? false : cross(d1, d2) !== 0, parallel: cross(d1, d2) === 0 };
}
const COORDS = {
  parallelogram: [[0, 0], [5, 0], [6, 2], [1, 2]], rectangle: [[0, 0], [4, 0], [4, 2], [0, 2]], rhombus: [[-3, 0], [0, -2], [3, 0], [0, 2]],
  square: [[0, 0], [3, 0], [3, 3], [0, 3]], kite: [[0, 4], [2, 0], [0, -1], [-2, 0]],
};
function kiteOneBisects(P) { // exactly one diagonal passes through the middle of the other
  const [A, B, C, D] = P;
  const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
  const M = F.lineCross(A, C, B, D);
  const bisectsAC = dist(M, mid(A, C)) < 1e-9;
  const bisectsBD = dist(M, mid(B, D)) < 1e-9;
  void cross;
  return bisectsAC !== bisectsBD;
}

test('the facts about quadrilateral diagonals hold for real coordinates', () => {
  for (const [name, facts] of Object.entries(QUAD_FACTS)) {
    const p = diagProps(COORDS[name]);
    for (const prop of ['bisect', 'equal', 'perp']) if (prop in facts) assert.equal(p[prop], facts[prop], `${name} ${prop}`);
    if (facts.one) assert.ok(kiteOneBisects(COORDS[name]));
  }
  assert.equal(Object.keys(QUAD_NAMES).length, 5);
});

test('110: the red segment is what the question says, judged from the drawing', () => {
  const seen = { diagonalConcave: 0, arrow: 0, dart: 0 };
  everyRound(110, (q) => {
    const cards = q.data?.cards;
    switch (q.skill) {
      case 'dg-which': {
        assert.equal(cards.length, 4);
        const kinds = cards.map((c, i) => cardOk(q, c, i));
        assert.deepEqual(kinds.map((k, i) => (k === 'diagonal' ? i : -1)).filter((i) => i >= 0), [q.answer], 'exactly one diagonal card');
        assert.ok(cards.some((c) => c.kind === 'side'), 'a side is a distractor');
        assert.ok(cards.some((c) => c.kind === 'midline' || c.kind === 'vmid'), 'a midline is a distractor');
        break;
      }
      case 'dg-multi': {
        assert.equal(cards.length, 5);
        const kinds = cards.map((c, i) => cardOk(q, c, i));
        assert.deepEqual(kinds.map((k, i) => (k === 'diagonal' ? i : -1)).filter((i) => i >= 0), q.answer);
        break;
      }
      case 'dg-kind': {
        const [card] = cards;
        const kind = classify(card);
        const label = q.options[q.answer].label;
        assert.equal(label, kind === 'diagonal' ? 'אלכסון' : kind === 'side' ? 'צלע של המצולע' : 'לא אלכסון ולא צלע');
        break;
      }
      case 'dg-count': {
        const pts = q.data.points;
        let diagonals = 0;
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (j - i !== 1 && !(i === 0 && j === pts.length - 1)) diagonals += 1;
        assert.equal(q.answer, diagonals);
        assert.ok(q.show.includes(`${pts[0].x},${pts[0].y}`));
        break;
      }
      case 'dg-vertex': {
        const n = Number(q.key.split('|')[1]);
        let reach = 0;
        for (let j = 0; j < n; j++) if (j !== 0 && j !== 1 && j !== n - 1) reach += 1; // corners that are not the corner itself or its two neighbours
        assert.equal(q.answer, reach);
        assert.ok(q.prompt.replace(/\u00A0/g, ' ').includes(`${n} צלעות`));
        break;
      }
      case 'dg-sides': {
        const k = Number(q.key.split('|')[1]);
        const n = q.answer;
        let reach = 0;
        for (let j = 2; j < n - 1; j++) reach += 1;
        assert.equal(reach, k);
        break;
      }
      case 'dg-prop': {
        const { shape, prop, truth } = q.data;
        const expected = prop === 'one' ? kiteOneBisects(COORDS[shape]) : diagProps(COORDS[shape])[prop];
        assert.equal(truth, expected, `${shape} ${prop}`);
        assert.equal(q.answer, truth ? 0 : 1);
        assert.ok(q.show.includes(QUAD_NAMES[shape]) || q.show.includes('ב' + QUAD_NAMES[shape]));
        break;
      }
      case 'dg-shape': {
        const fitting = q.data.offered.filter((label) => {
          const name = Object.keys(QUAD_NAMES).find((k) => QUAD_NAMES[k] === label);
          const p = diagProps(COORDS[name]);
          return q.data.props.every((prop) => p[prop]);
        });
        assert.deepEqual(fitting, [q.options[q.answer].label], 'exactly one offered shape has all the properties');
        break;
      }
      case 'dg-half': {
        checkHalf(q);
        break;
      }
      case 'dg-steps': {
        checkSteps(q);
        break;
      }
      case 'dg-dr-all': case 'dg-dr-vertex': case 'dg-dr-square': case 'dg-dr-rect':
        break; // drawing questions: tests/draw.test.mjs
      default: assert.fail('unknown skill ' + q.skill);
    }
    for (const c of cards || []) {
      if (c.code === 'arrow') { seen.arrow += 1; if (c.kind === 'diagonal') { seen.diagonalConcave += 1; assert.ok(runsInside(c), 'a diagonal drawn on the concave arrow runs inside it'); } }
      if (c.code === 'dart') seen.dart += 1;
    }
  });
  assert.ok(seen.arrow > 0 && seen.diagonalConcave > 0, 'the concave arrow appears, with a real diagonal');
  assert.ok(seen.dart > 0, 'the concave dart appears');
});

// Lengths from the coordinates of the drawing: the answer is the given length times the measured ratio.
function checkHalf(q) {
  const P = asPairs(q.data.points);
  const M = F.lineCross(P[0], P[2], P[1], P[3]);
  const seg = { AM: [P[0], M], CM: [P[2], M], BM: [P[1], M], DM: [P[3], M], BD: [P[1], P[3]] }[q.data.ask];
  const ratio = dist(...seg) / dist(P[0], P[2]);
  assert.ok(Math.abs(q.answer - q.data.len * ratio) < 0.05, `${q.key}: ${q.answer} vs ${q.data.len * ratio}`);
  assert.ok(diagProps(P, 0.1).bisect, 'the drawn diagonals bisect each other');
  if (q.data.ask === 'BD' || q.data.ask === 'BM' || q.data.ask === 'DM') assert.ok(diagProps(P, 0.1).equal, 'equal diagonals are needed');
  assert.ok(P.every((p, i) => Math.abs(p[0] - P[(i + 1) % 4][0]) > 1 && Math.abs(p[1] - P[(i + 1) % 4][1]) > 1), 'no side lies flat or upright');
}
function checkSteps(q) {
  const P = asPairs(q.data.points);
  const props = diagProps(P, 0.1);
  assert.ok(props.bisect);
  if (q.data.shape === 'rectangle') {
    assert.ok(props.equal);
    assert.deepEqual(q.answer.slice(0, 2), [q.data.len, q.data.len / 2]);
    assert.equal(q.steps[2].options[q.answer[2]].label, 'חוצים זה את זה');
  } else {
    assert.ok(props.perp && !props.equal);
    assert.deepEqual(q.answer.slice(0, 2), [q.data.len / 2, q.data.other / 2]);
    assert.equal(q.steps[2].options[q.answer[2]].label, 'מאונכים זה לזה');
  }
}

test('110: at least 40 different questions, and the shapes are drawn slanted', () => {
  const keys = new Set();
  const skills = new Set();
  for (let seed = 1; seed <= 600; seed++) for (const q of makeRound(110, makeRng(seed), [])) { keys.add(q.key); skills.add(q.skill); }
  assert.ok(keys.size >= 40, `${keys.size} distinct keys`);
  assert.equal(skills.size, TOPICS[110].generators.length);
  for (const q of []) void q;
  // no quadrilateral of the property questions stands straight
  everyRound(110, (q) => { if (q.skill === 'dg-count') assert.ok(q.data.points.some((p, i, a) => Math.abs(p.x - a[(i + 1) % a.length].x) > 1 && Math.abs(p.y - a[(i + 1) % a.length].y) > 1)); }, 200);
  console.log(`      110 has ${keys.size} distinct keys; 101 has ${(() => { const k = new Set(); for (let seed = 1; seed <= 600; seed++) for (const q of makeRound(101, makeRng(seed), [])) k.add(q.key); return k.size; })()}`);
});

// ---------- figures ----------
test('figures: rotation keeps the shape, labels and ticks are where the coordinates say', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const fig = F.polygonFigure({ points: square, rotate: 33, size: 200, labels: true, segments: [{ from: 0, to: 2, color: '#e53935' }, { from: { mid: [0, 1] }, to: { mid: [2, 3] }, color: '#1e6fd9', tick: 2 }], dots: [{ at: { cross: [0, 2, 1, 3] }, label: 'M' }] });
  const P = asPairs(fig.points);
  const sides = P.map((p, i) => dist(p, P[(i + 1) % 4]));
  assert.ok(sides.every((s) => Math.abs(s - sides[0]) < 0.1), 'a square stays a square');
  assert.ok(Math.abs(dist(P[0], P[2]) - sides[0] * Math.SQRT2) < 0.2);
  assert.ok(P.every((p) => p[0] >= 0 && p[0] <= 200 && p[1] >= 0 && p[1] <= 200));
  assert.ok(dist(asPairs([fig.segments[0].a])[0], P[0]) < 0.02 && dist(asPairs([fig.segments[0].b])[0], P[2]) < 0.02);
  assert.ok(dist([fig.dots[0].a.x, fig.dots[0].a.y], mid(P[0], P[2])) < 0.05, 'the crossing is the middle of the diagonal');
  assert.ok(Math.abs(dist([fig.segments[1].a.x, fig.segments[1].a.y], [fig.segments[1].b.x, fig.segments[1].b.y]) - sides[0]) < 0.2);
  assert.match(fig.svg, /<svg[^>]*viewBox="0 0 200 200"/);
  assert.equal((fig.svg.match(/<text/g) || []).length, 4 + 1, 'four corner letters and M');
  const noLetters = F.polygonFigure({ points: square });
  assert.equal((F.polygonFigure({ points: square, labels: false }).svg.match(/<text/g) || []).length, 0);
  assert.equal((noLetters.svg.match(/<text/g) || []).length, 0);
  const marked = F.polygonFigure({ points: square, marks: [{ vertex: 0, kind: 'auto' }, { vertex: 1, kind: 'arc' }] });
  assert.equal((marked.svg.match(/<path/g) || []).length, 2);
  const dart = [[0, 0], [4, -3], [2, 0], [4, 3]];
  assert.ok(F.pointInPolygon([1, 0], dart) && !F.pointInPolygon([3, 0], dart) && !F.pointInPolygon([5, 0], dart));
  assert.equal(F.regularPolygon(6).length, 6);
});

test('figures: number line and fraction parts', () => {
  const line = F.numberLine({ min: 0, max: 1000, step: 100, labelEvery: 2, hide: [400], marks: [{ value: 250, label: 'A' }] });
  const xs = line.points.ticks.map((t) => t.x);
  assert.equal(xs.length, 11);
  assert.ok(xs.slice(1).every((x, i) => Math.abs(x - xs[i] - (xs[1] - xs[0])) < 0.02), 'ticks are evenly spaced');
  assert.ok(Math.abs(line.points.marks[0].x - (xs[2] + xs[3]) / 2) < 0.02, '250 sits half way between 200 and 300');
  assert.ok(line.svg.includes('?') && line.svg.includes('1,000'));
  const c = F.fractionCircle(3, 8);
  assert.equal(c.parts.length, 8);
  assert.equal(c.parts.filter((p) => p.shaded).length, 3);
  assert.equal(c.parts[7].to - c.parts[0].from, 360);
  assert.equal(F.fractionRect(2, 5).parts.filter((p) => p.shaded).length, 2);
  assert.equal(F.fractionSet(4, 9).parts.length, 9);
  assert.match(F.fractionCircle(1, 1).svg, /<circle/);
  const st = F.stackedFraction(3, 4, 2);
  assert.match(st, /dir="ltr"/);
  assert.ok(st.indexOf('frac-n') < st.indexOf('frac-d'));
});

// ---------- the answers and mistakes of the new input types ----------
test('check(): choice, multi, pair and steps accept the answer and name the mistakes', () => {
  const types = new Set();
  const tags = new Set();
  everyRound(101, (q) => collect(q), 200);
  everyRound(110, (q) => collect(q), 200);
  function collect(q) {
    types.add(q.type);
    let wrong;
    if (q.type === 'choice') wrong = q.options.map((_, i) => i).filter((i) => i !== q.answer);
    else if (q.type === 'multi') wrong = [q.answer.slice(1).length ? q.answer.slice(1) : [q.options.findIndex((_, i) => !q.answer.includes(i))], [...q.answer, q.options.findIndex((_, i) => !q.answer.includes(i))].sort((a, b) => a - b)];
    else if (q.type === 'pair') wrong = [[q.answer[1], q.answer[0]], [q.answer[0] + 1, q.answer[1]]];
    else if (q.type === 'steps') wrong = [q.answer.map((v, i) => (i === 0 ? v + 1 : v)), q.answer.map((v, i) => (i === q.answer.length - 1 ? (q.steps[i].type === 'choice' ? (v + 1) % q.steps[i].options.length : v + 1) : v))];
    else if (q.type === 'draw') wrong = [[[0, 0, 0, 1]], [[0, 0, 0, 1], [1, 0, 1, 1]]];
    else wrong = [q.answer + 1, q.answer + 7, ...(q.misses || []).map((m) => m.value)];
    for (const w of wrong) {
      const r = check(q, w);
      assert.equal(r.correct, false, `${q.key} rejects ${JSON.stringify(w)}`);
      tags.add(r.tag);
    }
    assert.equal(check(q, q.type === 'multi' ? q.answer.slice().reverse().sort((a, b) => a - b) : q.answer).correct, true);
    for (const m of q.misses || []) { const r = check(q, m.value); assert.equal(r.correct, false); assert.equal(r.tag, m.tag); }
  }
  assert.deepEqual([...types].sort(), ALL_TYPES);
  for (const t of tags) assert.ok(t === 'other' || TAG_TIPS[t], `tag ${t} has a tip`);
  assert.equal(check({ type: 'pair', answer: [3, 4] }, 'x').correct, false);
  assert.equal(check({ type: 'choice', answer: 1, options: [{}, {}] }, 'x').tag, 'other');
});

// ---------- the question pool: seen keys and exhaustion ----------
test('the round builder skips seen keys and brings back the least recently seen when the pool is used up', () => {
  const FAKE_TIER_KEYS = { 1: 5, 2: 4, 3: 2 };
  const realTopics = Object.keys(TOPICS).map(Number).sort((a, b) => a - b);
  TOPICS[150] = {
    learn: { text: 'x' },
    generators: [{ skill: 'fk', name: 'fake', tiers: [1, 2, 3], make: (rng, tier) => ({ key: `fk|${tier}|${Math.floor(rng() * FAKE_TIER_KEYS[tier])}`, type: 'number', answer: 1, prompt: 'p', show: '', hints: ['a', 'b', 'c'], solution: 's' }) }],
  };
  SKILL_NAMES.fk = 'fake';
  try {
    let seen = [];
    const keysOf = (round) => round.map((q) => q.key);
    const rounds = [];
    for (let r = 0; r < 12; r++) {
      const round = makeExamRound(150, makeRng(r + 1), seen);
      assert.equal(round.length, 8);
      assert.equal(new Set(keysOf(round)).size, 8, 'no key twice in a round');
      const fresh = (tier) => round.filter((q) => q.tier === tier && !seen.includes(seenHash(q.key))).length;
      // while unseen keys remain, only unseen keys are used
      const unseen = (tier) => [...Array(FAKE_TIER_KEYS[tier]).keys()].filter((i) => !seen.includes(seenHash(`fk|${tier}|${i}`))).length;
      for (const tier of [1, 2, 3]) {
        const want = TIER_PLAN.filter((t) => t === tier).length;
        assert.equal(fresh(tier), Math.min(want, unseen(tier)), `round ${r} tier ${tier}`);
      }
      rounds.push(round);
      const holder = { exam: { seen } };
      S.recordSeen(holder, keysOf(round));
      seen = holder.exam.seen;
    }
    // tier 3 has two keys: they alternate, so the one back is always the one seen longest ago
    const tier3 = rounds.map((r) => r.find((q) => q.tier === 3).key);
    for (let i = 2; i < tier3.length; i++) assert.equal(tier3[i], tier3[i - 2], 'the oldest comes back first');
    assert.notEqual(tier3[0], tier3[1]);
    // the mock exam draws one question from every registered topic
    const mock = makeRound(MOCK_STATION, makeRng(4), []);
    assert.deepEqual(mock.map((q) => q.topic), [...realTopics, 150]);
    assert.ok(mock.every((q) => q.station === MOCK_STATION && q.tier === 2));
  } finally {
    delete TOPICS[150];
    delete SKILL_NAMES.fk;
  }
  const mock = makeRound(MOCK_STATION, makeRng(4), []);
  assert.deepEqual(mock.map((q) => q.topic), realTopics);
  assert.equal(new Set(mock.map((q) => q.key)).size, realTopics.length);
  for (const q of mock) assert.equal(check(q, q.answer).correct, true);
});

test('on the real stations, fresh rounds avoid what she already saw', () => {
  for (const st of [101, 110]) {
    let seen = [];
    for (let r = 0; r < 20; r++) {
      const round = makeRound(st, makeRng(r + 11), seen);
      assert.ok(round.every((q) => !seen.includes(seenHash(q.key))), `station ${st} round ${r}`);
      const holder = { exam: { seen } };
      S.recordSeen(holder, round.map((q) => q.key));
      seen = holder.exam.seen;
    }
  }
});

test('every topic still makes a full round when she has seen everything it can make', () => {
  for (const st of BUILT) {
    const all = new Set();
    for (let seed = 1; seed <= 200; seed++) for (const q of makeRound(st, makeRng(seed + 5000), [])) all.add(q.key);
    const seen = [...all].map(seenHash);
    const round = makeRound(st, makeRng(77), seen);
    assert.equal(round.length, 8, `station ${st}`);
    assert.equal(new Set(round.map((q) => q.key)).size, 8);
    assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
    const fresh = makeRound(st, makeRng(78), []);
    assert.ok(fresh.length === 8);
  }
});

// ---------- saving: worlds, merge, old saves ----------
const fresh = () => S.newState();
const passExam = (state, ids, score = 0.75) => { for (const id of ids) S.applyRound(state, id, score * 8, 8); };

test('the exam world grows on its own: stage 2 after 4 passed, stage 3 after 8; the first world is not touched', () => {
  const st = fresh();
  assert.equal(st.exam.stage, 1);
  assert.deepEqual(st.exam.items, []);
  assert.ok(EXAM_STATIONS.every((s) => S.isUnlocked(st, s.id)), 'every exam station is open');
  assert.equal(S.isUnlocked(st, 2), false, 'the first world still locks');
  passExam(st, [101, 102, 103]);
  assert.equal(st.exam.stage, 1);
  const r4 = S.applyRound(st, 104, 6, 8);
  assert.equal(r4.evolvedTo, 2);
  assert.equal(st.exam.stage, 2);
  passExam(st, [105, 106, 107]);
  assert.equal(st.exam.stage, 2);
  const r8 = S.applyRound(st, 108, 8, 8);
  assert.equal(r8.evolvedTo, 3);
  assert.equal(r8.newSparkle, EXAM_STATIONS[7].color);
  assert.equal(st.exam.stage, 3);
  assert.equal(st.stage, 1, 'the first world stays as it was');
  assert.deepEqual(st.items, []);
  assert.deepEqual(st.stations, {});
  assert.ok(st.exam.items.length > 0 && st.exam.items.every((id) => ITEMS[id]));
  assert.equal(S.passedCount(st, 'exam'), 8);
  assert.equal(S.passedCount(st), 0);
  assert.deepEqual(S.sparkles(st), []);
  assert.equal(S.sparkles(st, 'exam').length, 1);
  assert.equal(S.totalStars(st, 'exam'), 7 + 3);
  S.recordAnswer(st, 'pv-compose', { solved: true, independent: true, hints: 0 }, 'exam');
  assert.equal(st.exam.skills['pv-compose'].answered, 1);
  assert.deepEqual(st.skills, {});
  assert.equal(S.skillSummary(st, 'pv-compose', 'exam').answered, 1);
  // the first world works as before
  const old = fresh();
  for (let id = 1; id <= 3; id++) S.applyRound(old, id, 6, 8);
  assert.equal(old.stage, 2);
  assert.equal(old.exam.stage, 1);
});

test('the recommended station is the first registered one not passed yet', () => {
  const st = fresh();
  const order = EXAM_STATIONS.map((x) => x.id).filter(isBuilt);
  assert.equal(order.length, 14, 'all fourteen are registered now');
  for (const id of order) {
    assert.equal(S.currentStation(st, 'exam', isBuilt), id);
    S.applyRound(st, id, 8, 8);
  }
  assert.equal(S.currentStation(st, 'exam', isBuilt), 114, 'after everything the last one stays');
  assert.equal(S.currentStation(fresh(), 'exam', (id) => id === 105 || id === 110), 105, 'only playable stations are recommended');
  assert.equal(S.currentStation(fresh()), 1, 'the first world is unchanged');
});

test('the exam world is the default, the first world an explicit choice; every exam station gives its own prize', () => {
  assert.equal(S.currentWorld(fresh()), 'exam');
  assert.equal(S.currentWorld(S.sanitize({ v: 1, character: 'wizard', stations: { 1: { best: 1, plays: 1 } } })), 'exam', 'an old save opens in the exam world');
  const main = S.sanitize({ v: 1, character: 'wizard', settings: { world: 'main', flatMap: true } });
  assert.equal(S.currentWorld(main), 'main');
  assert.equal(S.sanitize({ v: 1, character: 'wizard', settings: { world: 'exam' } }).settings.world, 'exam');
  assert.equal(S.sanitize({ v: 1, character: 'wizard', settings: { world: 'x' } }).settings.world, undefined);
  const a = fresh(); a.character = 'wizard'; a.settings.world = 'main'; a.updatedAt = 9;
  const b = fresh(); b.character = 'wizard'; b.updatedAt = 3;
  assert.equal(S.merge(a, b).settings.world, 'main', 'the choice survives a sync');
  // one prize per passed station, nothing at 80%, the sparkle at 100%
  const st = fresh();
  const seen = new Set();
  for (const s of EXAM_STATIONS) {
    const r = S.applyRound(st, s.id, 7, 8);
    assert.deepEqual(r.newItems, [s.wear]);
    assert.equal(r.newSparkle, null);
    seen.add(s.wear);
  }
  assert.equal(seen.size, 14);
  assert.equal(st.exam.items.length, 14);
  const perfect = S.applyRound(st, 101, 8, 8);
  assert.deepEqual(perfect.newItems, []);
  assert.equal(perfect.newSparkle, EXAM_STATIONS[0].color);
  assert.deepEqual(st.items, [], 'the first world prizes are separate');
  // an old exam save that already holds 80% items keeps them, and nothing breaks
  const old = S.sanitize({ v: 1, character: 'wizard', exam: { stations: { 101: { best: 0.9, plays: 2 } }, items: ['collect-crystal', 'item-backpack'], stage: 1 } });
  assert.ok(old.exam.items.includes('collect-crystal') && old.exam.items.includes('item-backpack'));
  assert.equal(S.applyRound(old, 101, 8, 8).passed, true);
  // first world: unchanged prizes
  const m = fresh();
  assert.deepEqual(S.applyRound(m, 1, 5, 8).newItems, ['item-backpack']);
  assert.deepEqual(S.applyRound(m, 1, 8, 8).newItems, ['collect-crystal']);
});

test('worst-case exam save (every skill touched, full seen, all stations) stays far below the cloud limit', () => {
  const st = fresh();
  st.character = 'wizard';
  for (const s of EXAM_STATIONS) S.applyRound(st, s.id, 8, 8);
  for (const t of Object.values(TOPICS)) for (const g of t.generators) for (let i = 0; i < 12; i++) S.recordAnswer(st, g.skill, { solved: i % 2 === 0, independent: false, hints: 1 }, 'exam');
  S.recordSeen(st, Array.from({ length: 700 }, (_, i) => `pv-compose|${i}x${i * 7919}`));
  const size = JSON.stringify(S.sanitize(JSON.parse(JSON.stringify(st)))).length;
  console.log('worst-case save characters:', size, 'seen:', st.exam.seen.length);
  assert.equal(st.exam.seen.length, 600);
  assert.ok(st.exam.seen.every((h) => h.length === 7));
  assert.ok(size < 30000, `save is ${size} characters`);
});

test('sanitize and merge handle state.exam; old saves still load', () => {
  const old = { v: 1, code: '1234', character: 'wizard', stations: { 1: { best: 0.75, plays: 2 }, 2: { best: 1, plays: 1 } }, items: ['item-backpack', 'collect-crystal', 'nope'], stage: 1, skills: {}, roundCount: 3, settings: { flatMap: true }, updatedAt: 5 };
  const a = S.sanitize(JSON.parse(JSON.stringify(old)));
  assert.equal(a.stage, 1);
  assert.equal(a.exam.stage, 1);
  assert.deepEqual(a.exam.seen, []);
  assert.deepEqual(a.items.sort(), ['collect-crystal', 'collect-star', 'item-backpack', 'item-power-crystal'].sort(), 'old prizes kept, earned ones added, unknown dropped');
  assert.equal(a.stations[2].best, 1);
  assert.equal(a.settings.flatMap, true);
  assert.equal(JSON.stringify(S.sanitize(JSON.parse(JSON.stringify(a)))), JSON.stringify(a), 'sanitize is stable');
  assert.equal(S.SAVE_VERSION, 1);

  const bad = S.sanitize({ v: 1, character: 'wizard', exam: { stations: { 101: { best: 7 }, 999: { best: 1 }, 102: 'x' }, items: ['item-wand', 5], stage: 99, seen: ['ok', 7, 'x'.repeat(80), 'ok'], skills: { z: null }, roundCount: -4 }, settings: { world: 'weird' } });
  assert.equal(bad.exam.stations[101].best, 1);
  assert.equal(bad.exam.stations[999], undefined);
  assert.equal(bad.exam.stations[102], undefined);
  assert.deepEqual(bad.exam.items.slice(0, 1), ['item-wand']);
  assert.ok([1, 2, 3].includes(bad.exam.stage));
  assert.deepEqual(bad.exam.seen, ['ok']);
  assert.equal(bad.exam.roundCount, 0);
  assert.equal(bad.settings.world, undefined);
  assert.equal(S.sanitize({ v: 1, character: 'wizard', settings: { world: 'exam' } }).settings.world, 'exam');
  assert.equal(S.sanitize({ v: 1, character: 'wizard', exam: 'garbage' }).exam.stage, 1);

  const x = fresh(); x.character = 'wizard'; x.updatedAt = 10;
  const y = fresh(); y.character = 'wizard'; y.updatedAt = 20;
  x.exam.seen = Array.from({ length: 500 }, (_, i) => seenHash(`k|${i}`));
  y.exam.seen = Array.from({ length: 500 }, (_, i) => seenHash(`k|${i + 300}`));
  x.exam.stations[101] = { best: 0.5, plays: 3 };
  y.exam.stations[101] = { best: 0.875, plays: 1 };
  y.exam.stations[110] = { best: 1, plays: 1 };
  x.exam.items = ['item-wand'];
  x.items = ['item-scarf'];
  const m = S.merge(x, y);
  assert.equal(m.exam.seen.length, 600, 'capped at 600');
  assert.equal(new Set(m.exam.seen).size, 600);
  assert.ok(m.exam.seen.includes(seenHash('k|799')) && m.exam.seen.includes(seenHash('k|499')));
  assert.equal(m.exam.stations[101].best, 0.875);
  assert.equal(m.exam.stations[101].plays, 3);
  assert.ok(m.exam.stations[110].best === 1 && m.exam.items.includes('item-wand'));
  assert.ok(m.items.includes('item-scarf'));
  const small = S.merge({ ...x, exam: { ...x.exam, seen: ['a', 'b'] } }, { ...y, exam: { ...y.exam, seen: ['b', 'c'] } });
  assert.deepEqual(small.exam.seen, ['a', 'b', 'c'], 'union of seen');
  assert.ok(JSON.stringify(m).length < 60000, 'the save stays under the cloud limit');
  S.recordSeen(m, ['k|0', 'new']);
  assert.equal(m.exam.seen.length, 600);
  assert.deepEqual(m.exam.seen.slice(-2), [seenHash('k|0'), seenHash('new')]);
  assert.equal(m.exam.seen.filter((k) => k === seenHash('k|0')).length, 1);
});

// ---------- the saved round ----------
test('a saved exam round comes back exactly, for every type; old rounds still load; damaged ones do not', () => {
  const seenTypes = new Set();
  for (const st of [...BUILT, MOCK_STATION]) {
    for (let seed = 1; seed <= 8; seed++) {
      const questions = makeRound(st, makeRng(seed), []);
      questions.forEach((q) => seenTypes.add(q.type));
      const r = { stationId: st, questions, results: questions.map(() => ({ status: 'todo' })), idx: 2, followUp: makeSimilar(questions[1], makeRng(seed)) };
      r.results[0].status = 'solved';
      RS.saveRound(r);
      const back = RS.loadRound(st);
      assert.ok(back, `station ${st} seed ${seed}`);
      assert.deepEqual(back.questions, questions);
      assert.deepEqual(back.followUp, r.followUp);
      assert.equal(RS.loadRound(st === 101 ? 110 : 101), null);
    }
  }
  assert.deepEqual([...seenTypes].sort(), ALL_TYPES);

  // an old round of the first world
  const oldQs = makeRound(4, makeRng(2));
  RS.saveRound({ stationId: 4, questions: oldQs, results: oldQs.map(() => ({ status: 'todo' })), idx: 0, followUp: null });
  assert.ok(RS.loadRound(4));

  const qs = makeRound(101, makeRng(8), []);
  RS.saveRound({ stationId: 101, questions: qs, results: qs.map(() => ({ status: 'todo' })), idx: 1, followUp: null });
  const raw = JSON.parse(localStorage.getItem('mathquest.round'));
  const bad = [
    { ...raw, questions: raw.questions.slice(1), results: raw.results.slice(1) },                   // wrong length for an exam round? (7 is allowed)
    { ...raw, questions: [], results: [] },
    { ...raw, stationId: 115 },
    { ...raw, questions: Array(21).fill(raw.questions[0]), results: Array(21).fill({ status: 'todo' }) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, tier: 9 } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'choice', options: [{ label: 'a' }], answer: 0 } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'choice', options: [{ label: 'a' }, { label: 'b' }], answer: 5 } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'multi', options: [{ label: 'a' }, { label: 'b' }], answer: [3] } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'pair', answer: [1], labels: ['a', 'b'] } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, type: 'steps', steps: [{ prompt: 'p', type: 'number' }], answer: [1] } : q)) },
    { ...raw, questions: raw.questions.map((q, i) => (i === 0 ? { ...q, skill: 'nope' } : q)) },
  ];
  assert.ok(RS.isValidRound({ ...raw, questions: raw.questions.slice(1), results: raw.results.slice(1) }), 'an exam round may have any length from 1 to 20');
  for (const b of bad.slice(1)) assert.equal(RS.isValidRound(b), false, JSON.stringify(b).slice(0, 80));
  assert.equal(RS.isValidRound({ ...oldRound(), questions: oldRound().questions.slice(1), results: oldRound().results.slice(1) }), false, 'a first-world round is still exactly 8');
  function oldRound() { RS.saveRound({ stationId: 4, questions: oldQs, results: oldQs.map(() => ({ status: 'todo' })), idx: 0, followUp: null }); return JSON.parse(localStorage.getItem('mathquest.round')); }
  RS.clearRound();
});

// ---------- fixes asked for after the topics were integrated ----------
test('105: no long division, no two-digit divisor: a one-digit divisor splits the number, also inside mixed exercises', () => {
  // the teacher: "no long division, only splitting". Replaces the old test that required a two-digit divisor up to 9,999.
  let exact = 0;
  let withRemainder = 0;
  let mixed = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (const q of makeRound(105, makeRng(seed), [])) {
      const [skill, ...rest] = q.key.split('|');
      const limit = [0, 99, 999, 9999][q.tier];
      if (skill === 'op-div') {
        const [n, d] = rest.map(Number);
        assert.ok(d >= 2 && d <= 9 && n <= limit, q.key);
        if (q.type === 'pair') withRemainder += 1; else exact += 1;
      } else if (skill === 'op-mixed' && rest[0] === 'divplus') {
        const [a, b] = rest.slice(1, 3).map(Number);
        mixed += 1;
        assert.ok(b >= 2 && b <= 9 && a <= limit, q.key);
      }
    }
  }
  assert.ok(exact > 20 && withRemainder > 5 && mixed > 5, `exact ${exact}, with remainder ${withRemainder}, mixed ${mixed}`);
});

test('113: the extra number in a story is a realistic fact (days a week at most 6, no strange lines)', () => {
  let extras = 0;
  for (let seed = 1; seed <= 600; seed++) {
    for (const q of makeRound(113, makeRng(seed), [])) {
      if (q.data.extra === null || q.data.extra === undefined) continue;
      extras += 1;
      const t = text(q.prompt + ' ' + q.show);
      const v = q.data.extra;
      if (t.includes('ימים בשבוע')) assert.ok(v >= 2 && v <= 6, t);
      if (t.includes('שעות ביום')) assert.ok(v >= 6 && v <= 12, t);
      if (t.includes('פעמים בשבוע')) assert.ok(v >= 2 && v <= 6, t);
      assert.doesNotMatch(t, /אחים\./);
      assert.doesNotMatch(t, /הגיעו לשוק/);
    }
  }
  assert.ok(extras > 50);
});

test('arithmetic in Hebrew text always sits in a left-to-right box (no "= 14" on the wrong side)', () => {
  const strip = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<(\w+)[^>]*(?:dir="ltr"|class="(?:frac-wrap|va|pre)[^"]*")[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ');
  const BARE = /[\d)]\s*[+−×÷=]\s*[\d(]|\d\s:\s\d/;
  const allowed = new Set(['op-mul', 'fr-cmp', 'ap-fence2']); // vertical layouts, stacked fractions and a formula in words, laid out on purpose
  for (const st of BUILT) {
    for (let seed = 1; seed <= 60; seed++) {
      for (const q of makeRound(st, makeRng(seed), [])) {
        if (allowed.has(q.skill)) continue;
        const fields = [q.prompt, q.show, ...q.hints, q.solution, ...(q.options || []).map((o) => o.label || ''), ...(q.steps || []).map((x) => x.prompt)];
        for (const f of fields) assert.doesNotMatch(strip(f || ''), BARE, `${q.key}: ${strip(f).replace(/\s+/g, ' ').slice(0, 120)}`);
      }
    }
  }
});
