// Checking a drawing made on a dot grid. Pure functions, integer coordinates only.
// The child's drawing is a list of lines [x1, y1, x2, y2] between grid dots. Direction, order, duplicates
// and splitting a line into pieces never matter: every line is cut into primitive steps (the shortest
// steps between grid dots), and the checks work on that set of steps.
//
// A goal (kept in q.data.goal, JSON-friendly) is one of
//   { kind: 'set', segs: [[x1,y1,x2,y2]...], ignore?: [...], sides?: [...] }
//        exactly these lines, nothing else. `ignore` lines may be redrawn or left out (the given red line).
//        `sides` only names lines that get their own tip when drawn by mistake.
//   { kind: 'line', rel: 'par' | 'perp', dir: [dx, dy], through?: [x, y], given?: [x1,y1,x2,y2], minLen?: n }
//        one straight line, parallel or perpendicular to `dir`; it must pass through `through`;
//        a parallel without `through` must not lie on the given line; its length is at least minLen.
//   { kind: 'angle', vertex: [x, y], arm: [dx, dy], want: 'acute' | 'right' | 'obtuse' }
//        one new arm from the vertex, making the wanted angle with the given arm.
//   { kind: 'angle2', vertex: [x, y], want }
//        two arms from the vertex, making the wanted angle between them.
// Angles: acute is 10 to 80 degrees, obtuse is 100 to 170, right is exactly 90, so a nearly right angle is
// never accepted as acute or obtuse.

export const ACUTE = [10, 80];
export const OBTUSE = [100, 170];

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const key = (p, q) => {
  const [a, b] = p[0] < q[0] || (p[0] === q[0] && p[1] <= q[1]) ? [p, q] : [q, p];
  return `${a[0]},${a[1]}>${b[0]},${b[1]}`;
};

// A line as its primitive steps, each a [from, to] pair of grid dots.
export function stepsOf(line) {
  const [x1, y1, x2, y2] = line;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const g = gcd(dx, dy);
  const out = [];
  if (g === 0) return out;
  for (let i = 0; i < g; i++) out.push([[x1 + (dx / g) * i, y1 + (dy / g) * i], [x1 + (dx / g) * (i + 1), y1 + (dy / g) * (i + 1)]]);
  return out;
}
const stepMap = (lines) => {
  const m = new Map();
  for (const l of lines) for (const s of stepsOf(l)) m.set(key(s[0], s[1]), s);
  return m;
};

const validLine = (l) => Array.isArray(l) && l.length === 4 && l.every(Number.isInteger);
const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const angleOf = (u, v) => (Math.atan2(Math.abs(cross(u, v)), dot(u, v)) * 180) / Math.PI;
export const classOf = (deg) => (Math.abs(deg - 90) < 1e-9 ? 'right' : deg >= ACUTE[0] && deg <= ACUTE[1] ? 'acute' : deg >= OBTUSE[0] && deg <= OBTUSE[1] ? 'obtuse' : null);

// All the steps of the drawing must lie on one straight line and make one unbroken run.
// Returns { origin, step (primitive vector), tmin, tmax } where points are origin + t * step, or null.
function singleRun(steps) {
  const list = [...steps.values()];
  if (!list.length) return null;
  const [p0, q0] = list[0];
  const step = sub(q0, p0);
  let tmin = Infinity;
  let tmax = -Infinity;
  for (const [p, q] of list) {
    const s = sub(q, p);
    if (cross(s, step) !== 0 || cross(sub(p, p0), step) !== 0) return null;
    for (const pt of [p, q]) {
      const t = dot(sub(pt, p0), step) / dot(step, step);
      tmin = Math.min(tmin, t);
      tmax = Math.max(tmax, t);
    }
  }
  if (tmax - tmin !== list.length) return null;
  return { origin: p0, step, tmin, tmax };
}
const at = (run, t) => [run.origin[0] + run.step[0] * t, run.origin[1] + run.step[1] * t];
const onRun = (run, p) => {
  if (cross(sub(p, run.origin), run.step) !== 0) return false;
  const t = dot(sub(p, run.origin), run.step) / dot(run.step, run.step);
  return t >= run.tmin && t <= run.tmax;
};

const fail = (tag) => ({ correct: false, tag });
const ok = { correct: true, tag: null };

function checkSet(goal, lines) {
  const ignored = stepMap(goal.ignore || []);
  const drawn = stepMap(lines);
  for (const k of ignored.keys()) drawn.delete(k);
  const wanted = stepMap(goal.segs);
  for (const k of ignored.keys()) wanted.delete(k);
  if (!drawn.size) return fail('draw-missing');
  const sides = stepMap(goal.sides || []);
  let extra = false;
  let side = false;
  for (const k of drawn.keys()) if (!wanted.has(k)) { extra = true; if (sides.has(k)) side = true; }
  const missing = [...wanted.keys()].some((k) => !drawn.has(k));
  if (!extra && !missing) return ok;
  if (side) return fail('draw-side');
  if (extra) return fail('draw-extra');
  return fail('draw-missing');
}

function checkLine(goal, lines) {
  const drawn = stepMap(lines);
  if (!drawn.size) return fail('draw-missing');
  const run = singleRun(drawn);
  if (!run) return fail('draw-extra');
  const { dir } = goal;
  const par = cross(run.step, dir) === 0;
  const perp = dot(run.step, dir) === 0;
  if (goal.rel === 'par' && !par) return fail('draw-not-par');
  if (goal.rel === 'perp' && !perp) return fail('draw-not-perp');
  if (goal.rel === 'par' && goal.given) {
    const [gx1, gy1] = goal.given;
    if (cross(sub(run.origin, [gx1, gy1]), dir) === 0) return fail('draw-same-line');
  }
  if (goal.through && !onRun(run, goal.through)) return fail('draw-point');
  const length = (run.tmax - run.tmin) * Math.hypot(run.step[0], run.step[1]);
  if (length < (goal.minLen || 0) - 1e-9) return fail('draw-short');
  return ok;
}

function checkAngle(goal, lines) {
  const drawn = stepMap(lines);
  if (!drawn.size) return fail('draw-missing');
  const run = singleRun(drawn);
  if (!run) return fail('draw-extra');
  const V = goal.vertex;
  let far;
  const [a, b] = [at(run, run.tmin), at(run, run.tmax)];
  if (a[0] === V[0] && a[1] === V[1]) far = b;
  else if (b[0] === V[0] && b[1] === V[1]) far = a;
  else return fail('draw-vertex');
  const arm = sub(far, V);
  const deg = angleOf(goal.arm, arm);
  if (deg < 1e-9 || Math.abs(deg - 180) < 1e-9) return fail('draw-arm-line');
  const got = classOf(deg);
  if (got === goal.want) return ok;
  return fail(got && got !== 'right' && goal.want !== 'right' ? 'draw-angle-swap' : 'draw-angle-wrong');
}

function checkAngle2(goal, lines) {
  const drawn = stepMap(lines);
  if (!drawn.size) return fail('draw-missing');
  const V = goal.vertex;
  // every step must lie on a ray from the vertex; group the steps by the ray they are on
  const rays = new Map();
  for (const [p, q] of drawn.values()) {
    const [n, f] = dot(sub(p, V), sub(p, V)) <= dot(sub(q, V), sub(q, V)) ? [p, q] : [q, p];
    const d = sub(f, V);
    const g = gcd(d[0], d[1]);
    if (g === 0) return fail('draw-vertex');
    const u = [d[0] / g, d[1] / g];
    if (cross(sub(n, V), u) !== 0 || cross(d, u) !== 0 || dot(sub(n, V), u) < 0) return fail('draw-vertex');
    const k = u.join(',');
    const ray = rays.get(k) || { u, steps: 0, tmax: 0 };
    ray.steps += 1;
    ray.tmax = Math.max(ray.tmax, g);
    rays.set(k, ray);
  }
  const list = [...rays.values()];
  if (list.some((r) => r.steps !== r.tmax)) return fail('draw-vertex');
  if (list.length < 2) return fail('draw-missing');
  if (list.length > 2) return fail('draw-extra');
  const deg = angleOf(list[0].u, list[1].u);
  if (deg < 1e-9 || Math.abs(deg - 180) < 1e-9) return fail('draw-arm-line');
  const got = classOf(deg);
  if (got === goal.want) return ok;
  return fail(got && got !== 'right' && goal.want !== 'right' ? 'draw-angle-swap' : 'draw-angle-wrong');
}

// lines: what the child drew. Returns { correct, tag }.
export function checkDraw(goal, lines) {
  if (!Array.isArray(lines)) return fail('other');
  const clean = lines.filter((l) => validLine(l) && (l[0] !== l[2] || l[1] !== l[3])); // zero-length strokes are ignored
  if (!clean.length) return fail('draw-missing');
  switch (goal.kind) {
    case 'set': return checkSet(goal, clean);
    case 'line': return checkLine(goal, clean);
    case 'angle': return checkAngle(goal, clean);
    case 'angle2': return checkAngle2(goal, clean);
    default: throw new Error('unknown draw goal: ' + goal.kind);
  }
}
