// Drawing questions (type 'draw'): the checker is tested against oracles written here from plain coordinates,
// not against the stored example. Every correct variant must be accepted and every wrong one rejected.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const G = await import('../js/engine/generators.js');
const { TOPICS } = await import('../js/engine/exam/index.js');
const { checkDraw, stepsOf } = await import('../js/engine/drawCheck.js');
const { check, TAG_TIPS } = await import('../js/engine/diagnose.js');
const { LATTICE_SHAPES } = await import('../js/engine/exam/diagonals.js');
const { makeRng, makeRound } = G;

const DRAW_SKILLS = ['dg-dr-all', 'dg-dr-vertex', 'dg-dr-square', 'dg-dr-rect', 'pp-dr-par', 'pp-dr-perp', 'an-dr-arm', 'an-dr-two'];
const STATIONS = { 'dg-': 110, 'pp-': 103, 'an-': 107 };
const stationOf = (skill) => STATIONS[skill.slice(0, 3)];

// a question of the given skill, from rounds of its station
function questions(skill, count, tierWanted) {
  const out = [];
  for (let seed = 1; out.length < count && seed < 5000; seed++) {
    for (const q of makeRound(stationOf(skill), makeRng(seed * 31 + 7), [])) if (q.skill === skill && (!tierWanted || q.tier === tierWanted)) out.push(q);
  }
  assert.ok(out.length >= Math.min(count, 20), `${skill} appears in rounds`);
  return out.slice(0, count);
}

const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const len = (u) => Math.hypot(u[0], u[1]);
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const edgeKey = (a, b) => (a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? `${a}|${b}` : `${b}|${a}`);
const segSet = (segs) => new Set(segs.map(([a, b, c, d]) => edgeKey([a, b], [c, d])));
const allDots = (grid) => { const out = []; for (let x = 0; x <= grid.cols; x++) for (let y = 0; y <= grid.rows; y++) out.push([x, y]); return out; };
const angleDeg = (u, v) => (Math.atan2(Math.abs(cross(u, v)), dot(u, v)) * 180) / Math.PI;
const angleClass = (deg) => (Math.abs(deg - 90) < 1e-9 ? 'right' : deg >= 10 && deg <= 80 ? 'acute' : deg >= 100 && deg <= 170 ? 'obtuse' : null);

// ---------- the checker on hand-made drawings ----------
test('checkDraw: direction, order, duplicates, pieces and zero-length strokes never matter', () => {
  const goal = { kind: 'set', segs: [[0, 0, 4, 2], [4, 2, 4, 0]] };
  const ok = (lines) => checkDraw(goal, lines).correct;
  assert.equal(ok([[0, 0, 4, 2], [4, 2, 4, 0]]), true);
  assert.equal(ok([[4, 0, 4, 2], [4, 2, 0, 0]]), true, 'reversed and in another order');
  assert.equal(ok([[0, 0, 2, 1], [2, 1, 4, 2], [4, 2, 4, 1], [4, 1, 4, 0]]), true, 'drawn in pieces');
  assert.equal(ok([[0, 0, 4, 2], [0, 0, 4, 2], [4, 2, 4, 0], [3, 3, 3, 3]]), true, 'duplicates and a zero-length stroke');
  assert.equal(ok([[0, 0, 4, 2]]), false);
  assert.equal(checkDraw(goal, [[0, 0, 4, 2]]).tag, 'draw-missing');
  assert.equal(ok([[0, 0, 4, 2], [4, 2, 4, 0], [0, 0, 1, 0]]), false, 'an extra line');
  assert.equal(ok([[0, 0, 4, 2], [4, 2, 4, 0], [4, 0, 4, 2]]), true, 'an extra line that repeats a wanted one is just a duplicate');
  assert.equal(ok([]), false);
  assert.equal(ok([[1, 1, 1, 1]]), false, 'only a zero-length stroke');
  assert.equal(ok([[0, 0, 4, 2.5], [4, 2, 4, 0]]), false, 'off the grid dots');
  // a given red line may be redrawn or left out
  const withGiven = { kind: 'set', segs: [[0, 0, 0, 2]], ignore: [[0, 0, 2, 2]] };
  assert.equal(checkDraw(withGiven, [[0, 0, 0, 2]]).correct, true);
  assert.equal(checkDraw(withGiven, [[2, 2, 0, 0], [0, 2, 0, 0]]).correct, true);
  // lines
  const par = { kind: 'line', rel: 'par', dir: [2, 1], through: [1, 3], given: [0, 0, 4, 2], minLen: 4 };
  assert.equal(checkDraw(par, [[1, 3, 5, 5]]).correct, true);
  assert.equal(checkDraw(par, [[1, 3, 3, 4], [3, 4, 5, 5]]).correct, true);
  assert.equal(checkDraw(par, [[1, 3, 3, 4]]).tag, 'draw-short');
  assert.equal(checkDraw(par, [[1, 3, 2, 5]]).tag, 'draw-not-par');
  assert.equal(checkDraw(par, [[0, 0, 4, 2]]).tag, 'draw-same-line');
  assert.equal(checkDraw(par, [[0, 1, 4, 3]]).tag, 'draw-point');
  assert.equal(checkDraw({ ...par, through: null }, [[0, 0, 4, 2]]).tag, 'draw-same-line');
  assert.equal(checkDraw({ ...par, through: null }, [[2, 0, 6, 2]]).correct, true);
  assert.equal(checkDraw(par, [[1, 3, 5, 5], [0, 0, 1, 0]]).tag, 'draw-extra');
  const perp = { kind: 'line', rel: 'perp', dir: [2, 1], through: [2, 1], minLen: 2 };
  assert.equal(checkDraw(perp, [[2, 1, 1, 3]]).correct, true);
  assert.equal(checkDraw(perp, [[3, -1, 1, 3]].map((l) => l)).correct, true, 'through the point, either way');
  assert.equal(checkDraw(perp, [[2, 1, 3, 3]]).tag, 'draw-not-perp');
  // angles
  const ang = { kind: 'angle', vertex: [2, 2], arm: [3, 0], want: 'acute' };
  assert.equal(checkDraw(ang, [[2, 2, 4, 3]]).correct, true);
  assert.equal(checkDraw(ang, [[4, 3, 2, 2]]).correct, true, 'reversed');
  assert.equal(checkDraw(ang, [[2, 2, 2, 4]]).tag, 'draw-angle-wrong', 'a right angle is not acute');
  assert.equal(checkDraw(ang, [[2, 2, 0, 4]]).tag, 'draw-angle-swap');
  assert.equal(checkDraw(ang, [[2, 2, 2, 3]]).tag, 'draw-angle-wrong', '90 degrees is never acute');
  assert.equal(checkDraw(ang, [[3, 3, 5, 4]]).tag, 'draw-vertex');
  assert.equal(checkDraw(ang, [[2, 2, 5, 2]]).tag, 'draw-arm-line');
  assert.equal(checkDraw(ang, [[2, 2, 7, 3]]).correct, true, '11 degrees is acute');
  assert.equal(checkDraw(ang, [[2, 2, 12, 3]]).correct, false, '5.7 degrees is too narrow to count as an angle');
});

test('angles near 90 degrees are never accepted as acute or obtuse (10 degrees away at least)', () => {
  for (const arm of [[1, 0], [3, 1], [2, 1], [5, 1], [7, 2], [1, 1]]) {
    for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) {
      if (!x && !y) continue;
      const deg = angleDeg(arm, [x, y]);
      for (const want of ['acute', 'right', 'obtuse']) {
        const got = checkDraw({ kind: 'angle', vertex: [0, 0], arm, want }, [[0, 0, x, y]]).correct;
        const expected = angleClass(deg) === want;
        assert.equal(got, expected, `${arm} ${x},${y} ${deg.toFixed(1)} ${want}`);
        if (got && want !== 'right') assert.ok(Math.abs(deg - 90) >= 10, 'at least 10 degrees away from 90');
      }
    }
  }
});

// ---------- the generated questions ----------
test('every draw question accepts its example, and every equivalent way of drawing it', () => {
  for (const skill of DRAW_SKILLS) {
    for (const q of questions(skill, 150)) {
      assert.equal(q.type, 'draw');
      assert.equal(check(q, q.answer).correct, true, q.key);
      const reversed = q.answer.map(([a, b, c, d]) => [c, d, a, b]);
      const shuffled = q.answer.slice().reverse();
      const pieces = q.answer.flatMap((l) => stepsOf(l).map(([p, r]) => [...p, ...r]));
      const doubled = [...q.answer, ...q.answer.slice(0, 1), [3, 3, 3, 3]];
      for (const variant of [reversed, shuffled, pieces, doubled, [...reversed].reverse()]) assert.equal(check(q, variant).correct, true, `${q.key} ${JSON.stringify(variant).slice(0, 60)}`);
      assert.equal(check(q, []).correct, false);
      assert.equal(check(q, [[0, 0, 0, 0]]).correct, false);
      for (const t of ['draw-missing', 'draw-extra', 'draw-side', 'draw-not-par', 'draw-not-perp', 'draw-same-line', 'draw-point', 'draw-short', 'draw-vertex', 'draw-arm-line', 'draw-angle-swap', 'draw-angle-wrong']) assert.ok(TAG_TIPS[t], t);
      assert.equal(q.hints.length, 3);
      assert.match(q.solution, /<svg/, 'the solution is drawn on the grid');
      assert.ok(q.hints.some((h) => h.includes('<svg')), 'a hint is a picture');
      assert.doesNotMatch(JSON.stringify([q.prompt, q.hints, q.solution]), /undefined|NaN|\[object/);
      const g = q.data.grid;
      for (const l of q.answer) assert.ok(l[0] >= 0 && l[2] >= 0 && l[0] <= g.cols && l[2] <= g.cols && l[1] >= 0 && l[3] >= 0 && l[1] <= g.rows && l[3] <= g.rows, 'the example is on the grid');
    }
  }
});

test('draw: a missing line, an extra line or random strokes are rejected', () => {
  for (const skill of DRAW_SKILLS) {
    const rng = makeRng(99);
    for (const q of questions(skill, 80)) {
      const dots = allDots(q.data.grid);
      if (q.data.goal.kind === 'angle2') continue; // a third arm is tested with the angles
      if (q.answer.length > 1) {
        for (let i = 0; i < q.answer.length; i++) assert.equal(check(q, q.answer.filter((_, k) => k !== i)).correct, false, `${q.key} without line ${i}`);
      }
      // an extra line that is not part of the wanted set
      const wanted = new Set([...segSet(q.answer)]);
      let tried = 0;
      for (let k = 0; k < 30; k++) {
        const a = dots[Math.floor(rng() * dots.length)];
        const b = dots[Math.floor(rng() * dots.length)];
        if (a[0] === b[0] && a[1] === b[1]) continue;
        const extra = [...a, ...b];
        const stepsAll = new Set(stepsOf(extra).map(([p, r]) => edgeKey(p, r)));
        const wantedSteps = new Set(q.answer.flatMap((l) => stepsOf(l).map(([p, r]) => edgeKey(p, r))));
        const given = new Set(q.data.fixed.flatMap((f) => stepsOf([...f.a, ...f.b]).map(([p, r]) => edgeKey(p, r))));
        if ([...stepsAll].every((e) => wantedSteps.has(e) || given.has(e))) continue; // adds nothing new
        // a stroke that only makes the one wanted line longer is still one line; anything else is extra
        const e0 = sub([q.answer[0][2], q.answer[0][3]], [q.answer[0][0], q.answer[0][1]]);
        const same = q.data.goal.kind !== 'set' && cross(sub(a, [q.answer[0][0], q.answer[0][1]]), e0) === 0 && cross(sub(b, a), e0) === 0;
        if (same) continue;
        assert.equal(check(q, [...q.answer, extra]).correct, false, `${q.key} extra ${extra}`);
        tried += 1;
      }
      void wanted; void tried;
    }
  }
});

// Oracles, one per kind of goal.
test('draw: lines parallel or perpendicular to the red line, checked against every segment on the grid', () => {
  for (const skill of ['pp-dr-par', 'pp-dr-perp']) {
    let accepted = 0;
    for (const q of questions(skill, 120)) {
      const { goal } = q.data;
      const [red] = q.data.fixed;
      const d = sub(red.b, red.a);
      assert.ok(cross(goal.dir, d) === 0 && (goal.rel === 'par' || dot(goal.dir, d) !== 0 || true));
      const dots = allDots(q.data.grid);
      const P = goal.through;
      const given = q.data.fixed[0];
      for (const a of dots) for (const b of dots) {
        if (a[0] === b[0] && a[1] === b[1]) continue;
        const e = sub(b, a);
        let valid = skill === 'pp-dr-par' ? cross(e, d) === 0 : dot(e, d) === 0;
        if (valid && skill === 'pp-dr-par' && !P) valid = cross(sub(a, given.a), d) !== 0;
        if (valid && P) valid = cross(sub(P, a), e) === 0 && dot(sub(P, a), e) >= 0 && dot(sub(P, b), sub(a, b)) >= 0;
        const minLen = skill === 'pp-dr-par' ? len(d) : 2;
        if (valid) valid = len(e) >= minLen - 1e-9;
        const got = check(q, [[...a, ...b]]).correct;
        assert.equal(got, valid, `${q.key} ${a}->${b}`);
        if (got) accepted += 1;
      }
      // the red line itself is never an answer, and never a parallel
      assert.equal(check(q, [[...given.a, ...given.b]]).correct, false);
    }
    assert.ok(accepted > 500, `${skill}: many different correct lines exist (${accepted})`);
  }
});

test('draw: angles, checked against every arm on the grid and many pairs of arms', () => {
  let armsAccepted = 0;
  for (const q of questions('an-dr-arm', 120)) {
    const { goal } = q.data;
    const dots = allDots(q.data.grid);
    for (const Q of dots) {
      const w = sub(Q, goal.vertex);
      if (!w[0] && !w[1]) continue;
      const valid = angleClass(angleDeg(goal.arm, w)) === goal.want;
      assert.equal(check(q, [[...goal.vertex, ...Q]]).correct, valid, `${q.key} to ${Q}`);
      assert.equal(check(q, [[...Q, ...goal.vertex]]).correct, valid, 'reversed');
      if (valid) armsAccepted += 1;
      // a line that does not start at the vertex is never right
      const shifted = [Q[0], Q[1], Q[0] + 1, Q[1]];
      const touches = [[Q[0], Q[1]], [Q[0] + 1, Q[1]]].some((p) => p[0] === goal.vertex[0] && p[1] === goal.vertex[1]);
      if (!touches) assert.equal(check(q, [shifted]).correct, false);
    }
    assert.equal(check(q, [[...goal.vertex, ...q.answer[0].slice(2)], [0, 0, 1, 0]]).correct, false, 'a second line fails');
  }
  assert.ok(armsAccepted > 400);
  for (const q of questions('an-dr-two', 80)) {
    const { goal } = q.data;
    const dots = allDots(q.data.grid).filter((p) => p[0] !== goal.vertex[0] || p[1] !== goal.vertex[1]);
    let okPairs = 0;
    for (const A of dots) for (const B of dots) {
      const u = sub(A, goal.vertex);
      const v = sub(B, goal.vertex);
      const valid = angleClass(angleDeg(u, v)) === goal.want;
      if (A[0] > B[0] || (A[0] === B[0] && A[1] >= B[1])) continue;
      assert.equal(check(q, [[...goal.vertex, ...A], [...goal.vertex, ...B]]).correct, valid, `${q.key} ${A} ${B}`);
      if (valid) okPairs += 1;
    }
    assert.ok(okPairs > 20, 'many different pairs of arms are accepted');
    assert.equal(check(q, [q.answer[0]]).correct, false, 'one arm is not an angle');
    const dirOf = (l) => { const d = sub([l[2], l[3]], [l[0], l[1]]); const g = gcd(d[0], d[1]); return [d[0] / g, d[1] / g].join(','); };
    const taken = new Set(q.answer.map(dirOf));
    const third = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [0, 1], [-1, 0], [0, -1]].find((d) => !taken.has(d.join(',')) && [goal.vertex[0] + d[0], goal.vertex[1] + d[1]].every((v, i) => v >= 0 && v <= (i ? q.data.grid.rows : q.data.grid.cols)));
    assert.equal(check(q, [...q.answer, [...goal.vertex, goal.vertex[0] + third[0], goal.vertex[1] + third[1]]]).correct, false, 'three arms');
  }
});

const adjacent = (n, i, j) => (j - i + n) % n === 1 || (i - j + n) % n === 1;
test('draw: diagonals, squares and rectangles, recomputed from the shape and the given diagonal', () => {
  const kinds = new Set();
  for (const q of questions('dg-dr-all', 200)) {
    const pts = q.data.shape;
    const n = pts.length;
    kinds.add(n);
    // convex, and no three corners on a line (so a diagonal never passes through another corner)
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) assert.notEqual(cross(sub(pts[j], pts[i]), sub(pts[k], pts[i])), 0, `${q.key} collinear corners`);
    const signs = pts.map((p, i) => Math.sign(cross(sub(pts[(i + 1) % n], p), sub(pts[(i + 2) % n], pts[(i + 1) % n]))));
    assert.ok(signs.every((x) => x === signs[0]), `${q.key} convex`);
    const expected = new Set();
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1)) expected.add(edgeKey(pts[i], pts[j]));
    assert.equal(expected.size, (n * (n - 3)) / 2);
    assert.deepEqual([...segSet(q.answer)].sort(), [...expected].sort());
    // a side instead of a diagonal is named as a side
    const side = [...pts[0], ...pts[1]];
    assert.equal(check(q, [...q.answer, side]).tag, 'draw-side');
    assert.equal(check(q, [side]).tag, 'draw-side');
    assert.equal(check(q, q.answer.slice(0, -1)).tag, 'draw-missing');
    for (const p of pts) assert.ok(p[0] >= 0 && p[0] <= q.data.grid.cols && p[1] >= 0 && p[1] <= q.data.grid.rows);
  }
  assert.deepEqual([...kinds].sort(), [4, 5, 6], 'quadrilaterals, pentagons and hexagons');
  for (const shape of Object.values(LATTICE_SHAPES)) assert.ok(shape.every((p) => p.every(Number.isInteger)));
  for (const q of questions('dg-dr-vertex', 200)) {
    const pts = q.data.shape;
    const n = pts.length;
    const v = pts.findIndex((p) => p[0] === q.data.marks[0].at[0] && p[1] === q.data.marks[0].at[1]);
    assert.ok(v >= 0);
    const expected = new Set();
    for (let j = 0; j < n; j++) if (j !== v && j !== (v + 1) % n && j !== (v + n - 1) % n) expected.add(edgeKey(pts[v], pts[j]));
    assert.equal(expected.size, n - 3);
    assert.deepEqual([...segSet(q.answer)].sort(), [...expected].sort());
    const other = q.answer.length < (n * (n - 3)) / 2 && n > 4;
    void other;
    // a diagonal from a different corner is an extra line
    const i = (v + 2) % n;
    const j = (v + 4) % n;
    if (n >= 6 && !adjacent(n, i, j) && !expected.has(edgeKey(pts[i], pts[j]))) assert.equal(check(q, [...q.answer, [...pts[i], ...pts[j]]]).correct, false);
  }
  for (const q of questions('dg-dr-square', 200)) {
    const [f] = q.data.fixed;
    const A = f.a;
    const C = f.b;
    const M = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2];
    assert.ok(Number.isInteger(M[0]) && Number.isInteger(M[1]));
    const h = sub(C, M);
    const B = [M[0] - h[1], M[1] + h[0]];
    const D = [M[0] + h[1], M[1] - h[0]];
    const sides = [[A, B], [B, C], [C, D], [D, A]];
    for (const [p, r] of sides) assert.ok(Math.abs(len(sub(p, r)) - len(sub(A, B))) < 1e-9, 'equal sides');
    assert.ok(dot(sub(B, A), sub(C, B)) === 0, 'a right angle');
    assert.ok(Math.abs(len(sub(C, A)) - len(sub(D, B))) < 1e-9, 'equal diagonals');
    assert.deepEqual([...segSet(q.answer)].sort(), sides.map(([p, r]) => edgeKey(p, r)).sort());
    assert.equal(check(q, [...q.answer, [...A, ...C]]).correct, true, 'the given diagonal may be drawn again');
    assert.equal(check(q, [[...B, ...D]].concat(q.answer.slice(0, 2))).correct, false);
    assert.equal(check(q, q.answer.slice(0, 3)).correct, false);
    for (const p of [A, B, C, D]) assert.ok(p[0] >= 0 && p[0] <= q.data.grid.cols && p[1] >= 0 && p[1] <= q.data.grid.rows);
  }
  for (const q of questions('dg-dr-rect', 200)) {
    const [f] = q.data.fixed;
    const A = f.a;
    const C = f.b;
    assert.ok(A[0] !== C[0] && A[1] !== C[1] && Math.abs(A[0] - C[0]) !== Math.abs(A[1] - C[1]));
    const B = [C[0], A[1]];
    const D = [A[0], C[1]];
    assert.deepEqual([...segSet(q.answer)].sort(), [[A, B], [B, C], [C, D], [D, A]].map(([p, r]) => edgeKey(p, r)).sort());
    // the other pair of corners would give the same rectangle
    assert.equal(check(q, [[...A, ...D], [...D, ...C], [...C, ...B], [...B, ...A]]).correct, true);
    assert.equal(check(q, [[...A, ...[A[0], C[1]]], [...D, ...C]]).correct, false);
  }
});

// ---------- how often they appear ----------
test('rounds of the stations with drawing have at least two drawing questions; the mock exam can draw too', () => {
  for (const st of [103, 107, 110]) {
    let total = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const round = makeRound(st, makeRng(seed), []);
      const n = round.filter((q) => q.type === 'draw').length;
      assert.ok(n >= 2, `station ${st} seed ${seed}: ${n} drawing questions`);
      total += n;
    }
    assert.ok(total / 300 < 6, 'not every question is a drawing');
  }
  const mockDraws = new Set();
  for (let seed = 1; seed <= 200; seed++) for (const q of makeRound(114, makeRng(seed), [])) if (q.type === 'draw') mockDraws.add(q.topic);
  assert.deepEqual([...mockDraws].sort(), [103, 107, 110]);
  for (const skill of DRAW_SKILLS) assert.ok(TOPICS[stationOf(skill)].generators.some((g) => g.skill === skill && g.draw), skill);
});

test('draw questions: hints, follow-up and keys', () => {
  for (const skill of DRAW_SKILLS) {
    const spec = TOPICS[stationOf(skill)].generators.find((g) => g.skill === skill);
    const keys = new Set();
    for (const q of questions(skill, 200)) {
      keys.add(q.key);
      const next = G.makeSimilar(q, makeRng(5));
      assert.equal(next.skill, skill);
      assert.equal(next.type, 'draw');
      assert.notEqual(next.key, q.key);
      assert.ok(q.key.length <= 60);
    }
    assert.ok(keys.size >= 10, `${skill} has ${keys.size} different questions`);
    assert.ok(spec.tiers.length >= 1);
  }
});
