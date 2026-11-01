// Helpers for questions where she draws on a dot grid (type 'draw').
// The question keeps only JSON data in q.data: { grid: { cols, rows }, shape, fixed, marks, goal }.
// goal is checked by js/engine/drawCheck.js, so any correct drawing is accepted, not one stored answer;
// q.answer is just one example of a correct drawing (used for the solution picture and by tests).
import { dotGrid, FIG_COLORS } from '../figures.js';

export const line = (x1, y1, x2, y2) => [x1, y1, x2, y2];
const asLine = ([x1, y1, x2, y2], color, dash) => ({ a: [x1, y1], b: [x2, y2], color, dash });

// A grid picture with the given lines added (for hints and for the solution).
export function gridPicture(data, lines = [], extra = {}) {
  return dotGrid({ cols: data.grid.cols, rows: data.grid.rows, shape: data.shape, fixed: data.fixed.map((f) => ({ a: f.a, b: f.b })), marks: data.marks, lines, ...extra }).svg;
}
export const guide = (segs, color = FIG_COLORS.green) => segs.map((s) => asLine(s, color, true));
export const solved = (segs) => segs.map((s) => asLine(s, FIG_COLORS.green, false));

// spec: { key, prompt, cols, rows, shape?, fixed? [[x1,y1,x2,y2]], marks? [{ at, label }], goal, example [[x1,y1,x2,y2]],
//   hints: (picture) => [h1, h2, h3]   picture(lines) returns the grid with those lines drawn,
//   solution: (picture) => html }
// A single Latin letter in a Hebrew sentence (A, M, P, V) is isolated, so a comma next to it stays in place.
const isolate = (html) => html.split(/(<svg[\s\S]*?<\/svg>)/).map((part, i) => (i % 2 ? part : part.replace(/(^|[^\w>"])([A-Z])(?![\w"])/g, '$1<bdi dir="ltr">$2</bdi>'))).join('');

export function drawQuestion(spec) {
  const data = {
    grid: { cols: spec.cols, rows: spec.rows },
    shape: spec.shape || null,
    fixed: (spec.fixed || []).map(([x1, y1, x2, y2]) => ({ a: [x1, y1], b: [x2, y2] })),
    marks: spec.marks || [],
    goal: spec.goal,
  };
  const picture = (lines, extra) => gridPicture(data, lines, extra);
  return {
    key: spec.key, type: 'draw', prompt: isolate(spec.prompt), show: '',
    answer: spec.example, data,
    hints: spec.hints(picture).map(isolate),
    solution: isolate(spec.solution(picture)),
  };
}

// The staircase under a slanted segment: across, then down (or up). Shows how far the segment goes.
export const staircase = ([x1, y1, x2, y2]) => guide([[x1, y1, x2, y1], [x2, y1, x2, y2]], '#9aa8c8');

// The 8 ways to turn and flip a shape on a grid, so one template gives several different pictures.
export const SYMMETRIES = [
  ([x, y]) => [x, y], ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x],
  ([x, y]) => [-x, y], ([x, y]) => [y, x], ([x, y]) => [x, -y], ([x, y]) => [-y, -x],
];
