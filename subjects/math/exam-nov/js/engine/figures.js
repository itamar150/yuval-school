// Figures for questions: polygons, number lines and fraction parts. Pure functions that return
// SVG / HTML strings (no DOM), like visuals.js, so they run in tests too.
// Every picture is generated from coordinates, and the functions hand the final coordinates back
// ({ svg, points, ... }) so a test can check the geometry without looking at the picture.
import { fmt } from './hebrewNumbers.js';

export const FIG_COLORS = { line: '#33415c', fill: '#e8f1ff', red: '#e53935', blue: '#1e6fd9', green: '#2e9d5b', shade: '#ffb74d', soft: '#c9d7f0', orange: '#f57c00' };
// The colour words a question may use for a dot, a segment or an angle, by colour key. m: masculine, f: feminine (נקודה, זווית).
export const COLOR_WORDS = { red: { m: 'אדום', f: 'אדומה' }, blue: { m: 'כחול', f: 'כחולה' }, green: { m: 'ירוק', f: 'ירוקה' }, orange: { m: 'כתום', f: 'כתומה' } };
const r2 = (x) => Math.round(x * 100) / 100;
const pt = ([x, y]) => ({ x: r2(x), y: r2(y) });
const LETTERS = 'ABCDEFGHIJKLMNOP';

// ---------- plain geometry (also used by the tests) ----------
export function rotatePoint([x, y], deg, [cx, cy]) {
  const a = (deg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}

// Corners of a regular polygon with radius 1 around (0, 0). The first corner points up.
export const regularPolygon = (n) => Array.from({ length: n }, (_, i) => [Math.cos(((-90 + (360 * i) / n) * Math.PI) / 180), Math.sin(((-90 + (360 * i) / n) * Math.PI) / 180)]);

// Where the line through a and b meets the line through c and d (null when they are parallel).
export function lineCross(a, b, c, d) {
  const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

export function pointInPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- polygons ----------
// A point can be named by: a corner index, { mid: [i, j] } (middle of the segment between two corners),
// { cross: [i, j, k, l] } (where line i-j meets line k-l), { lerp: [refA, refB, t] } or { pt: [x, y] }.
function resolve(ref, pts) {
  if (typeof ref === 'number') return pts[ref];
  if (ref.mid) return [(pts[ref.mid[0]][0] + pts[ref.mid[1]][0]) / 2, (pts[ref.mid[0]][1] + pts[ref.mid[1]][1]) / 2];
  if (ref.cross) return lineCross(pts[ref.cross[0]], pts[ref.cross[1]], pts[ref.cross[2]], pts[ref.cross[3]]);
  if (ref.lerp) {
    const a = resolve(ref.lerp[0], pts);
    const b = resolve(ref.lerp[1], pts);
    return [a[0] + (b[0] - a[0]) * ref.lerp[2], a[1] + (b[1] - a[1]) * ref.lerp[2]];
  }
  return ref.pt;
}

// spec: { points: [[x, y]...] in any units, rotate (degrees), size, labels (true or array of letters),
//   segments: [{ from, to, color, width, tick, dash }], marks: [{ vertex, kind: 'auto' | 'right' | 'arc' }],
//   dots: [{ at, label, color, r }], fill, alt }  labels: true gives the corners letters; the default is no letters.
// Returns { svg, points: [{x, y}], segments: [{ from, to, a, b, color }], dots: [{ at, a }] } in picture units.
export function polygonFigure(spec) {
  const { points, rotate = 0, size = 200, pad = 24, segments = [], marks = [], dots = [], fill = FIG_COLORS.fill, alt = 'ציור' } = spec;
  const rawRefs = [...segments.flatMap((s) => [s.from, s.to]), ...dots.map((d) => d.at)].map((r) => resolve(r, points));
  const rawAll = [...points, ...rawRefs];
  const xs0 = points.map((p) => p[0]);
  const ys0 = points.map((p) => p[1]);
  const center = [(Math.min(...xs0) + Math.max(...xs0)) / 2, (Math.min(...ys0) + Math.max(...ys0)) / 2];
  const spun = rawAll.map((p) => rotatePoint(p, rotate, center));
  const vx = spun.slice(0, points.length).map((p) => p[0]);
  const vy = spun.slice(0, points.length).map((p) => p[1]);
  const w = Math.max(...vx) - Math.min(...vx);
  const h = Math.max(...vy) - Math.min(...vy);
  const k = (size - 2 * pad) / Math.max(w, h, 1e-9);
  const fit = ([x, y]) => [(x - Math.min(...vx) - w / 2) * k + size / 2, (y - Math.min(...vy) - h / 2) * k + size / 2];
  const all = spun.map(fit);
  const verts = all.slice(0, points.length);
  const refs = all.slice(points.length);
  const centroid = [verts.reduce((a, p) => a + p[0], 0) / verts.length, verts.reduce((a, p) => a + p[1], 0) / verts.length];

  const parts = [`<polygon points="${verts.map((p) => p.map(r2).join(',')).join(' ')}" fill="${fill}" stroke="${FIG_COLORS.line}" stroke-width="2.5" stroke-linejoin="round"/>`];
  for (const m of marks) parts.push(angleMark(verts, m.vertex, m.kind || 'auto'));
  const outSegs = segments.map((s, i) => {
    const a = refs[2 * i];
    const b = refs[2 * i + 1];
    const color = s.color || FIG_COLORS.red;
    parts.push(`<line x1="${r2(a[0])}" y1="${r2(a[1])}" x2="${r2(b[0])}" y2="${r2(b[1])}" stroke="${color}" stroke-width="${s.width || 4.5}" stroke-linecap="round"${s.dash ? ' stroke-dasharray="6 5"' : ''}/>`);
    if (s.tick) parts.push(ticks(a, b, s.tick, color));
    return { from: s.from, to: s.to, a: pt(a), b: pt(b), color };
  });
  verts.forEach((p) => parts.push(`<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="3.5" fill="${FIG_COLORS.line}"/>`));
  const outDots = dots.map((d, i) => {
    const p = refs[2 * segments.length + i];
    parts.push(`<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="${d.r || 4.5}" fill="${d.color || FIG_COLORS.blue}"${d.r ? ' stroke="#fff" stroke-width="2"' : ''}/>`);
    if (d.label) parts.push(label(p, centroid, d.label, 13, true));
    return { at: d.at, a: pt(p), color: d.color || FIG_COLORS.blue };
  });
  const names = Array.isArray(spec.labels) ? spec.labels : spec.labels === true ? LETTERS.split('') : null;
  if (names) verts.forEach((p, i) => parts.push(label(p, centroid, names[i], 16, false)));
  return {
    svg: `<svg class="fig" viewBox="0 0 ${size} ${size}" role="img" aria-label="${alt}" direction="ltr">${parts.join('')}</svg>`,
    points: verts.map(pt), segments: outSegs, dots: outDots,
  };
}

function label(p, from, text, offset, small) {
  const dx = p[0] - from[0];
  const dy = p[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const x = p[0] + (dx / len) * offset;
  const y = p[1] + (dy / len) * offset;
  return `<text x="${r2(x)}" y="${r2(y + 5)}" text-anchor="middle" font-size="${small ? 14 : 16}" font-weight="700" fill="${FIG_COLORS.line}" font-family="Arial, sans-serif">${text}</text>`;
}

function ticks(a, b, n, color) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  let out = '';
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 5;
    const cx = mx + ux * off;
    const cy = my + uy * off;
    out += `<line x1="${r2(cx - uy * 6)}" y1="${r2(cy + ux * 6)}" x2="${r2(cx + uy * 6)}" y2="${r2(cy - ux * 6)}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  return out;
}

// The angle at corner `i` between its two neighbours: a small square for a right angle, an arc otherwise.
function angleMark(verts, i, kind) {
  const p = verts[i];
  const prev = verts[(i + verts.length - 1) % verts.length];
  const next = verts[(i + 1) % verts.length];
  const unit = (q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
  const u = unit(prev);
  const v = unit(next);
  const right = kind === 'right' || (kind === 'auto' && Math.abs(u[0] * v[0] + u[1] * v[1]) < 1e-6);
  const style = `fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.5"`;
  if (right) {
    const s = 13;
    const a = [p[0] + u[0] * s, p[1] + u[1] * s];
    const b = [a[0] + v[0] * s, a[1] + v[1] * s];
    const c = [p[0] + v[0] * s, p[1] + v[1] * s];
    return `<path d="M ${r2(a[0])} ${r2(a[1])} L ${r2(b[0])} ${r2(b[1])} L ${r2(c[0])} ${r2(c[1])}" ${style}/>`;
  }
  const rad = 17;
  const sweep = u[0] * v[1] - u[1] * v[0] > 0 ? 1 : 0;
  return `<path d="M ${r2(p[0] + u[0] * rad)} ${r2(p[1] + u[1] * rad)} A ${rad} ${rad} 0 0 ${sweep} ${r2(p[0] + v[0] * rad)} ${r2(p[1] + v[1] * rad)}" ${style}/>`;
}

// ---------- number line ----------
// A line from `min` to `max` with a tick every `step`; every `labelEvery`-th tick shows its number
// (a value listed in `hide` shows "?" instead). `marks`: [{ value, label, color }] are dots above the line.
// Text in the exam pictures is sized for a picture drawn about 300px wide (the narrowest place one is shown on a phone),
// so it is never under 12px on screen: the font sizes below are in picture units, scaled with the picture's width.
const PHONE_FIG_WIDTH = 300;
export const numberLineMetrics = (width = 320) => {
  const u = width / PHONE_FIG_WIDTH;
  const tick = r2(13 * u);
  return { tick, mark: r2(14 * u), padX: r2(width / 10), digit: 0.556 * tick, comma: 0.278 * tick };
};
export function numberLine({ min, max, step, labelEvery = 1, marks = [], hide = [], width = 320 }) {
  const { tick: tickFont, mark: markFont, padX } = numberLineMetrics(width);
  const height = 78;
  const y = 44;
  const at = (v) => padX + ((v - min) / (max - min)) * (width - 2 * padX);
  const tickList = [];
  for (let v = min, i = 0; v <= max + 1e-9; v += step, i++) tickList.push({ value: v, x: r2(at(v)), labelled: i % labelEvery === 0 });
  const parts = [`<line x1="${padX - 12}" y1="${y}" x2="${width - padX + 12}" y2="${y}" stroke="${FIG_COLORS.line}" stroke-width="3" stroke-linecap="round"/>`];
  for (const t of tickList) {
    parts.push(`<line x1="${t.x}" y1="${y - (t.labelled ? 9 : 5)}" x2="${t.x}" y2="${y + (t.labelled ? 9 : 5)}" stroke="${FIG_COLORS.line}" stroke-width="2.5"/>`);
    if (t.labelled) parts.push(`<text x="${t.x}" y="${y + 28}" text-anchor="middle" font-size="${tickFont}" font-weight="600" fill="${FIG_COLORS.line}" font-family="Arial, sans-serif">${hide.includes(t.value) ? '?' : fmt(t.value)}</text>`);
  }
  const placed = marks.map((m) => {
    const x = r2(at(m.value));
    const color = m.color || FIG_COLORS.red;
    parts.push(`<circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#fff" stroke-width="2"/>`);
    if (m.label) parts.push(`<text x="${x}" y="${y - 16}" text-anchor="middle" font-size="${markFont}" font-weight="700" fill="${color}" font-family="Arial, sans-serif">${m.label}</text>`);
    return { value: m.value, x };
  });
  return {
    svg: `<svg class="fig line-fig" viewBox="0 0 ${width} ${height}" role="img" aria-label="ישר מספרים" direction="ltr">${parts.join('')}</svg>`,
    points: { ticks: tickList.map(({ value, x }) => ({ value, x })), marks: placed },
  };
}

// ---------- fraction parts ----------
// The first `n` of `d` equal parts are shaded.
export function fractionCircle(n, d, { size = 120 } = {}) {
  const c = size / 2;
  const r = c - 6;
  const parts = [];
  const shapes = [];
  for (let i = 0; i < d; i++) {
    const a0 = -90 + (360 * i) / d;
    const a1 = -90 + (360 * (i + 1)) / d;
    const shaded = i < n;
    shapes.push({ index: i, shaded, from: r2(a0), to: r2(a1) });
    const fillColor = shaded ? FIG_COLORS.shade : '#fff';
    if (d === 1) { parts.push(`<circle cx="${c}" cy="${c}" r="${r}" fill="${fillColor}" stroke="${FIG_COLORS.line}" stroke-width="2.5"/>`); continue; }
    const p0 = [c + r * Math.cos((a0 * Math.PI) / 180), c + r * Math.sin((a0 * Math.PI) / 180)];
    const p1 = [c + r * Math.cos((a1 * Math.PI) / 180), c + r * Math.sin((a1 * Math.PI) / 180)];
    parts.push(`<path d="M ${c} ${c} L ${r2(p0[0])} ${r2(p0[1])} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${r2(p1[0])} ${r2(p1[1])} Z" fill="${fillColor}" stroke="${FIG_COLORS.line}" stroke-width="2.5" stroke-linejoin="round"/>`);
  }
  return { svg: `<svg class="fig frac-fig" viewBox="0 0 ${size} ${size}" role="img" aria-label="עיגול מחולק ל-${d} חלקים, ${n} מהם צבועים" direction="ltr">${parts.join('')}</svg>`, parts: shapes };
}

export function fractionRect(n, d, { width = 180, height = 56 } = {}) {
  const w = (width - 8) / d;
  const shapes = [];
  const parts = [];
  for (let i = 0; i < d; i++) {
    shapes.push({ index: i, shaded: i < n });
    parts.push(`<rect x="${r2(4 + i * w)}" y="4" width="${r2(w)}" height="${height - 8}" fill="${i < n ? FIG_COLORS.shade : '#fff'}" stroke="${FIG_COLORS.line}" stroke-width="2.5"/>`);
  }
  return { svg: `<svg class="fig frac-fig" viewBox="0 0 ${width} ${height}" role="img" aria-label="מלבן מחולק ל-${d} חלקים, ${n} מהם צבועים" direction="ltr">${parts.join('')}</svg>`, parts: shapes };
}

// A set of `d` dots, `n` of them coloured (a fraction of a group).
export function fractionSet(n, d, { perRow = Math.min(d, 6) } = {}) {
  const gap = 34;
  const rows = Math.ceil(d / perRow);
  const width = perRow * gap + 8;
  const height = rows * gap + 8;
  const shapes = [];
  const parts = [];
  for (let i = 0; i < d; i++) {
    shapes.push({ index: i, shaded: i < n });
    parts.push(`<circle cx="${4 + gap / 2 + (i % perRow) * gap}" cy="${4 + gap / 2 + Math.floor(i / perRow) * gap}" r="12" fill="${i < n ? FIG_COLORS.shade : '#fff'}" stroke="${FIG_COLORS.line}" stroke-width="2.5"/>`);
  }
  return { svg: `<svg class="fig frac-fig" viewBox="0 0 ${width} ${height}" role="img" aria-label="${d} עיגולים, ${n} מהם צבועים" direction="ltr">${parts.join('')}</svg>`, parts: shapes };
}

// A fraction written one above the other. dir="ltr" keeps the numerator on top in right-to-left text.
export const stackedFraction = (n, d, whole = null) =>
  `<span class="frac-wrap" dir="ltr">${whole !== null ? `<span class="frac-whole">${whole}</span>` : ''}<span class="frac"><span class="frac-n">${n}</span><span class="frac-d">${d}</span></span></span>`;

// ---------- geometry lessons (exam stations 103, 107, 112): relations, angles, compass rose, labelled shapes, grid shapes ----------
const geoText = (x, y, text, { size = 14, fill = FIG_COLORS.line, weight = 700 } = {}) =>
  `<text x="${r2(x)}" y="${r2(y)}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}" font-family="Arial, sans-serif">${text}</text>`;
const geoLine = (a, b, color, width = 4, extra = '') =>
  `<line x1="${r2(a[0])}" y1="${r2(a[1])}" x2="${r2(b[0])}" y2="${r2(b[1])}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${extra}/>`;
// A unit step in a picture at `deg` (counter-clockwise, as on paper).
const geoDir = (deg) => [Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180)];
const geoAdd = (p, d, len) => [p[0] + d[0] * len, p[1] + d[1] * len];

// Three small pictures: parallel lines, perpendicular lines, and two lines that are neither. Fixed, so it can be a hint for any question.
export function relationsFigure() {
  const parts = [];
  const line = geoLine;
  const c1 = [62, 50];
  const u1 = geoDir(32);
  const n1 = geoDir(122);
  [-17, 17].forEach((off, i) => {
    const m = geoAdd(c1, n1, off);
    parts.push(line(geoAdd(m, u1, -44), geoAdd(m, u1, 44), i ? FIG_COLORS.blue : FIG_COLORS.red, 4.5));
    parts.push(`<path d="M ${r2(m[0] - u1[0] * 7 + n1[0] * 6)} ${r2(m[1] - u1[1] * 7 + n1[1] * 6)} L ${r2(m[0] + u1[0] * 3)} ${r2(m[1] + u1[1] * 3)} L ${r2(m[0] - u1[0] * 7 - n1[0] * 6)} ${r2(m[1] - u1[1] * 7 - n1[1] * 6)}" fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.5"/>`);
  });
  parts.push(geoText(62, 110, 'מקבילים', { size: 16 }));
  const c2 = [180, 50];
  const a2 = geoDir(28);
  const b2 = geoDir(118);
  parts.push(line(geoAdd(c2, a2, -46), geoAdd(c2, a2, 46), FIG_COLORS.red, 4.5), line(geoAdd(c2, b2, -40), geoAdd(c2, b2, 40), FIG_COLORS.blue, 4.5));
  const s1 = geoAdd(c2, a2, 12);
  const s2 = geoAdd(s1, b2, 12);
  const s3 = geoAdd(c2, b2, 12);
  parts.push(`<path d="M ${r2(s1[0])} ${r2(s1[1])} L ${r2(s2[0])} ${r2(s2[1])} L ${r2(s3[0])} ${r2(s3[1])}" fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.5"/>`);
  parts.push(geoText(180, 110, 'מאונכים', { size: 16 }));
  const c3 = [298, 50];
  parts.push(line(geoAdd(c3, geoDir(14), -46), geoAdd(c3, geoDir(14), 46), FIG_COLORS.red, 4.5), line(geoAdd(c3, geoDir(68), -42), geoAdd(c3, geoDir(68), 42), FIG_COLORS.blue, 4.5));
  parts.push(geoText(298, 106, 'לא מקבילים', { size: 15 }), geoText(298, 124, 'ולא מאונכים', { size: 15 }));
  return { svg: `<svg class="fig fig-wide" viewBox="0 0 360 132" role="img" aria-label="ישרים מקבילים, ישרים מאונכים, וישרים שאינם מקבילים ואינם מאונכים" direction="ltr">${parts.join('')}</svg>` };
}

// One angle: two arms from a corner. `degrees` is the opening between them (1 to 180), `arm1`/`arm2` their lengths,
// `rotate` the turn of the first arm, `flip` mirrors the angle. mark: 'arc' | 'right' | 'none'.
// Returns { svg, vertex, a, b, degrees } with the final coordinates in picture units.
export function angleFigure({ degrees, arm1 = 60, arm2 = 60, rotate = 0, flip = false, size = 170, pad = 18, mark = 'arc', alt = 'זווית' }) {
  const s = flip ? -1 : 1;
  const d1 = geoDir(rotate);
  const d2 = geoDir(rotate + s * degrees);
  const a = geoAdd([0, 0], d1, arm1);
  const b = geoAdd([0, 0], d2, arm2);
  const xs = [0, a[0], b[0]];
  const ys = [0, a[1], b[1]];
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const k = Math.min(1, (size - 2 * pad) / Math.max(w, h, 1e-9));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const place = ([x, y]) => [size / 2 + (x - cx) * k, size / 2 + (y - cy) * k];
  const V = place([0, 0]);
  const A = place(a);
  const B = place(b);
  const parts = [geoLine(V, A, FIG_COLORS.line, 4.5), geoLine(V, B, FIG_COLORS.line, 4.5)];
  const r = Math.min(26, Math.max(14, Math.min(arm1, arm2) * k * 0.4));
  if (mark === 'arc') {
    const p = geoAdd(V, d1, r);
    const q = geoAdd(V, d2, r);
    parts.push(`<path d="M ${r2(p[0])} ${r2(p[1])} A ${r2(r)} ${r2(r)} 0 0 ${s > 0 ? 0 : 1} ${r2(q[0])} ${r2(q[1])}" fill="none" stroke="${FIG_COLORS.red}" stroke-width="3"/>`);
  } else if (mark === 'right') {
    const p1 = geoAdd(V, d1, 14);
    const p2 = geoAdd(p1, d2, 14);
    const p3 = geoAdd(V, d2, 14);
    parts.push(`<path d="M ${r2(p1[0])} ${r2(p1[1])} L ${r2(p2[0])} ${r2(p2[1])} L ${r2(p3[0])} ${r2(p3[1])}" fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.5"/>`);
  }
  parts.push(`<circle cx="${r2(V[0])}" cy="${r2(V[1])}" r="4.5" fill="${FIG_COLORS.line}"/>`);
  return {
    svg: `<svg class="fig" viewBox="0 0 ${size} ${size}" role="img" aria-label="${alt}" direction="ltr">${parts.join('')}</svg>`,
    vertex: pt(V), a: pt(A), b: pt(B), degrees,
  };
}

// The four kinds of angle side by side: acute, right, obtuse, straight. A fixed picture for hints.
export function anglesLegend() {
  const parts = [];
  const kinds = [
    { deg: 50, text: 'חדה', note: 'פחות מ-90°', rot: 20 },
    { deg: 90, text: 'ישרה', note: '90°', rot: 15 },
    { deg: 130, text: 'קהה', note: 'בין 90° ל-180°', rot: 10 },
    { deg: 180, text: 'שטוחה', note: '180°', rot: 0 },
  ];
  kinds.forEach((kd, i) => {
    const ox = 75 + (i % 2) * 150;
    const oy = 58 + Math.floor(i / 2) * 124;
    const d1 = geoDir(kd.rot);
    const d2 = geoDir(kd.rot + kd.deg);
    const v = [ox, oy];
    const len = kd.deg === 180 ? 44 : 46;
    parts.push(geoLine(v, geoAdd(v, d1, len), FIG_COLORS.line, 4), geoLine(v, geoAdd(v, d2, len), FIG_COLORS.line, 4));
    if (kd.deg === 90) {
      const p1 = geoAdd(v, d1, 12);
      const p2 = geoAdd(p1, d2, 12);
      const p3 = geoAdd(v, d2, 12);
      parts.push(`<path d="M ${r2(p1[0])} ${r2(p1[1])} L ${r2(p2[0])} ${r2(p2[1])} L ${r2(p3[0])} ${r2(p3[1])}" fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.5"/>`);
    } else {
      const p = geoAdd(v, d1, 17);
      const q = geoAdd(v, d2, 17);
      parts.push(`<path d="M ${r2(p[0])} ${r2(p[1])} A 17 17 0 0 0 ${r2(q[0])} ${r2(q[1])}" fill="none" stroke="${FIG_COLORS.red}" stroke-width="3"/>`);
    }
    parts.push(`<circle cx="${v[0]}" cy="${v[1]}" r="4" fill="${FIG_COLORS.line}"/>`, geoText(ox, oy + 32, kd.text, { size: 16 }), geoText(ox, oy + 52, kd.note, { size: 13.5, weight: 600 }));
  });
  return { svg: `<svg class="fig fig-wide" viewBox="0 0 300 250" role="img" aria-label="זווית חדה, ישרה, קהה ושטוחה" direction="ltr">${parts.join('')}</svg>` };
}

// A compass rose with 8 spokes, clockwise from north (north is spoke 0, 45 degrees apart).
// `highlight`: two spoke numbers to draw in red with an arc between them (the shorter way).
export const COMPASS = ['צפון', 'צפון-מזרח', 'מזרח', 'דרום-מזרח', 'דרום', 'דרום-מערב', 'מערב', 'צפון-מערב'];
export function compassRose({ highlight = [], size = 290 } = {}) {
  const c = size / 2;
  const R = 82;
  const tipOf = (i, rad = R) => [c + rad * Math.sin((i * Math.PI) / 4), c - rad * Math.cos((i * Math.PI) / 4)];
  const parts = [`<circle cx="${c}" cy="${c}" r="${R}" fill="${FIG_COLORS.fill}" stroke="${FIG_COLORS.soft}" stroke-width="2.5"/>`];
  const spokes = COMPASS.map((name, i) => {
    const hot = highlight.includes(i);
    const tip = tipOf(i);
    parts.push(geoLine([c, c], tip, hot ? FIG_COLORS.red : i % 2 === 0 ? FIG_COLORS.line : FIG_COLORS.soft, hot ? 5 : i % 2 === 0 ? 3 : 2.5));
    const lab = tipOf(i, R + (i === 2 || i === 6 ? 30 : i % 2 === 0 ? 17 : 24)); // east and west words are wide, so they stand further out
    parts.push(geoText(lab[0], lab[1] + 5, name, { size: i % 2 === 0 ? 15 : 13, fill: hot ? FIG_COLORS.red : FIG_COLORS.line }));
    return { name, number: i, deg: i * 45, tip: pt(tip) };
  });
  if (highlight.length === 2) {
    const [i, j] = highlight;
    const gap = (((j - i) % 8) + 8) % 8;
    const p = tipOf(i, 36);
    const q = tipOf(j, 36);
    parts.push(`<path d="M ${r2(p[0])} ${r2(p[1])} A 36 36 0 0 ${gap <= 4 ? 1 : 0} ${r2(q[0])} ${r2(q[1])}" fill="none" stroke="${FIG_COLORS.red}" stroke-width="3"/>`);
  }
  parts.push(`<circle cx="${c}" cy="${c}" r="5" fill="${FIG_COLORS.line}"/>`);
  return { svg: `<svg class="fig fig-wide" viewBox="0 0 ${size} ${size}" role="img" aria-label="שושנת רוחות" direction="ltr">${parts.join('')}</svg>`, spokes, center: pt([c, c]) };
}

// The room a written length takes: the text is SIDE_FONT high and about 0.56 of that wide per character.
export const SIDE_FONT = 16;
export const textBox = (x, baseline, text, size = SIDE_FONT) => {
  const w = String(text).length * 0.58 * size + 2;
  return { x0: x - w / 2, x1: x + w / 2, y0: baseline - 0.8 * size, y1: baseline + 0.25 * size };
};
export const boxesTouch = (p, q) => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1;
// Does the line a-b pass within `margin` of a text box? Walks along the line in small steps.
export const segmentNearBox = (a, b, box, margin) => {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
  for (let i = 0; i <= steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps;
    const y = a[1] + ((b[1] - a[1]) * i) / steps;
    if (x > box.x0 - margin && x < box.x1 + margin && y > box.y0 - margin && y < box.y1 + margin) return true;
  }
  return false;
};

// A shape drawn from coordinates in real units (y up, no turning) with the lengths written on its sides.
// labels: [{ side, text, tick, color }]  side i joins corner i to corner i+1.
// segments: [{ from: [x, y], to: [x, y], dash, color }] extra lines (a dashed cut, a height). rights: [{ at: [x, y], u: [dx, dy], v: [dx, dy] }] small squares.
// Returns { svg, points, scale, sides, segments }: scale = picture units per unit, so a test can turn lengths back into units.
export function labelledPolygon({ points, labels = [], segments = [], rights = [], fill = FIG_COLORS.fill, size = 230, pad = 36, alt = 'צורה' }) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const k = (size - 2 * pad) / Math.max(w, h, 1e-9);
  const left = (size - w * k) / 2;
  const top = (size - h * k) / 2;
  const P = ([x, y]) => [left + (x - Math.min(...xs)) * k, top + (Math.max(...ys) - y) * k];
  const px = points.map(P);
  const n = px.length;
  const area2 = px.reduce((s, p, i) => s + p[0] * px[(i + 1) % n][1] - px[(i + 1) % n][0] * p[1], 0);
  const sgn = area2 > 0 ? 1 : -1;
  const parts = [`<polygon points="${px.map((p) => p.map(r2).join(',')).join(' ')}" fill="${fill}" stroke="${FIG_COLORS.line}" stroke-width="2.5" stroke-linejoin="round"/>`];
  const taken = []; // the room every written length already uses, so two lengths never sit on top of each other
  const segOut = segments.map((sg) => {
    const a = P(sg.from);
    const b = P(sg.to);
    parts.push(geoLine(a, b, sg.color || FIG_COLORS.blue, 3, sg.dash ? ' stroke-dasharray="6 5"' : ''));
    if (sg.text !== undefined) {
      const at = [(a[0] + b[0]) / 2 + 15, (a[1] + b[1]) / 2 + 5];
      taken.push(textBox(at[0], at[1], sg.text));
      parts.push(geoText(at[0], at[1], sg.text, { size: SIDE_FONT, fill: sg.color || FIG_COLORS.blue }));
    }
    return { a: pt(a), b: pt(b), text: sg.text };
  });
  for (const rm of rights) {
    const o = P(rm.at);
    const u = [rm.u[0], -rm.u[1]];
    const v = [rm.v[0], -rm.v[1]];
    const p1 = geoAdd(o, u, 11);
    const p2 = geoAdd(p1, v, 11);
    const p3 = geoAdd(o, v, 11);
    parts.push(`<path d="M ${r2(p1[0])} ${r2(p1[1])} L ${r2(p2[0])} ${r2(p2[1])} L ${r2(p3[0])} ${r2(p3[1])}" fill="none" stroke="${FIG_COLORS.green}" stroke-width="2.2"/>`);
  }
  px.forEach((p) => parts.push(`<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="3" fill="${FIG_COLORS.line}"/>`));
  const sides = labels.map((lb) => {
    const a = px[lb.side];
    const b = px[(lb.side + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (sgn * (b[1] - a[1])) / len;
    const ny = (sgn * (a[0] - b[0])) / len;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const color = lb.color || (lb.text === '?' ? FIG_COLORS.red : FIG_COLORS.line);
    if (lb.tick) parts.push(ticks(a, b, lb.tick, FIG_COLORS.blue));
    let at = null;
    if (lb.text !== undefined && lb.text !== '') {
      // beside the side first; in a narrow notch the other side of the line, then a step along it
      const tx = (b[0] - a[0]) / len;
      const ty = (b[1] - a[1]) / len;
      const along = Math.min(len / 4, 16);
      const tries = [[17, 0], [-17, 0], [17, along], [17, -along], [-17, along], [-17, -along], [27, 0], [-27, 0]];
      const place = ([d, s]) => [m[0] + nx * d + tx * s, m[1] + ny * d + ty * s + 5];
      const fits = (p) => { const bx = textBox(p[0], p[1], lb.text); return bx.x0 >= 2 && bx.x1 <= size - 2 && bx.y0 >= 2 && bx.y1 <= size - 2 && !taken.some((t) => boxesTouch(bx, t)); };
      // a length that sits against another side reads as that side's length, so prefer a place clear of all the others
      const clear = (p) => { const bx = textBox(p[0], p[1], lb.text); return px.every((q, i) => i === lb.side || !segmentNearBox(q, px[(i + 1) % n], bx, 4)); };
      at = place(tries.find((t) => fits(place(t)) && clear(place(t))) || tries.find((t) => fits(place(t))) || tries[0]);
      taken.push(textBox(at[0], at[1], lb.text));
      parts.push(geoText(at[0], at[1], lb.text, { size: SIDE_FONT, fill: color }));
    }
    return { side: lb.side, text: lb.text, a: pt(a), b: pt(b), ...(at ? { at: pt(at) } : {}) };
  });
  return { svg: `<svg class="fig" viewBox="0 0 ${size} ${size}" role="img" aria-label="${alt}" direction="ltr">${parts.join('')}</svg>`, points: px.map(pt), scale: k, sides, segments: segOut };
}

// Squares on a grid. cells: [[column, row]...] (row grows downward). Returns { svg, cells: [{ x, y }] top-left corners, unit }.
export function gridFigure(cells, { cell = 28, pad = 10, alt = 'צורה על רשת' } = {}) {
  const c0 = Math.min(...cells.map((c) => c[0]));
  const r0 = Math.min(...cells.map((c) => c[1]));
  const cols = Math.max(...cells.map((c) => c[0])) - c0 + 1;
  const rows = Math.max(...cells.map((c) => c[1])) - r0 + 1;
  const W = cols * cell + 2 * pad;
  const H = rows * cell + 2 * pad;
  const parts = [];
  for (let i = 0; i <= cols; i++) parts.push(geoLine([pad + i * cell, pad], [pad + i * cell, pad + rows * cell], FIG_COLORS.soft, 1.2));
  for (let j = 0; j <= rows; j++) parts.push(geoLine([pad, pad + j * cell], [pad + cols * cell, pad + j * cell], FIG_COLORS.soft, 1.2));
  const out = cells.map(([c, r]) => {
    const x = pad + (c - c0) * cell;
    const y = pad + (r - r0) * cell;
    parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${FIG_COLORS.shade}" fill-opacity="0.55" stroke="${FIG_COLORS.line}" stroke-width="2"/>`);
    return { x, y };
  });
  return { svg: `<svg class="fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}" direction="ltr" style="max-width:${W}px">${parts.join('')}</svg>`, cells: out, unit: cell };
}

// ---------- dot grid (squared paper) for drawing questions (gridFigure above is the filled-cells one) ----------
// spec: { cols, rows, shape: [[x, y]...] (a polygon outline), fixed: [{ a, b, color, dash }] (given lines),
//   lines: [{ a, b, color, dash }] (the child's lines, or a solution), marks: [{ at, label, color }] }.
// Grid dots are at whole numbers 0..cols and 0..rows. Returns { svg, unit, pad, width, height } so the
// game can lay its touch layer over the same picture.
export const GRID_UNIT = 40;
export const GRID_PAD = 24;
export function dotGrid({ cols, rows, shape = null, fixed = [], lines = [], marks = [], layer = false, alt = 'רשת נקודות' }) {
  const u = GRID_UNIT;
  const pad = GRID_PAD;
  const width = cols * u + 2 * pad;
  const height = rows * u + 2 * pad;
  const px = ([x, y]) => `${pad + x * u},${pad + y * u}`;
  const seg = (l, w) => `<line x1="${pad + l.a[0] * u}" y1="${pad + l.a[1] * u}" x2="${pad + l.b[0] * u}" y2="${pad + l.b[1] * u}" stroke="${l.color || FIG_COLORS.blue}" stroke-width="${w}" stroke-linecap="round"${l.dash ? ' stroke-dasharray="7 6"' : ''}/>`;
  const parts = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) parts.push(`<circle cx="${pad + x * u}" cy="${pad + y * u}" r="3" fill="#9aa8c8"/>`);
  if (shape) parts.push(`<polygon points="${shape.map(px).join(' ')}" fill="${FIG_COLORS.fill}" fill-opacity="0.6" stroke="${FIG_COLORS.line}" stroke-width="3.5" stroke-linejoin="round"/>`);
  for (const l of fixed) parts.push(seg({ color: FIG_COLORS.red, ...l }, 5));
  for (const l of lines) parts.push(seg(l, 4));
  if (shape) for (const p of shape) parts.push(`<circle cx="${pad + p[0] * u}" cy="${pad + p[1] * u}" r="4.5" fill="${FIG_COLORS.line}"/>`);
  for (const m of marks) {
    const c = m.color || FIG_COLORS.blue;
    parts.push(`<circle cx="${pad + m.at[0] * u}" cy="${pad + m.at[1] * u}" r="7" fill="${c}" stroke="#fff" stroke-width="2"/>`);
    if (m.label) parts.push(`<text x="${pad + m.at[0] * u + 12}" y="${pad + m.at[1] * u - 10}" font-size="18" font-weight="700" fill="${c}" font-family="Arial, sans-serif">${m.label}</text>`);
  }
  if (layer) parts.push('<g class="draw-layer"></g>');
  return {
    svg: `<svg class="fig grid-fig${layer ? ' draw-svg' : ''}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${alt}" direction="ltr">${parts.join('')}</svg>`,
    unit: u, pad, width, height,
  };
}
