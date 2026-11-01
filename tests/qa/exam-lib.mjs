// Shared helpers for tests/qa/exam-audit.mjs. Written independently of the generators' internals:
// everything here reads only what a child sees (prompt, show, options, svg) and recomputes it.
import '../../js/engine/exam/index.js';
import { makeRound, makeRng } from '../../js/engine/generators.js';

export const strip = (h) => String(h ?? '')
  .replace(/<svg[\s\S]*?<\/svg>/g, ' [ציור] ')
  .replace(/<span class="frac-n">(\d+)<\/span><span class="frac-d">(\d+)<\/span>/g, ' $1/$2 ')
  .replace(/<br\s*\/?>|<\/p>|<\/div>/g, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ')
  .replace(/\s+/g, ' ').trim();
export const mask = (s) => s.replace(/\d[\d,.]*/g, '#');
export const num = (s) => Number(String(s).replace(/,/g, ''));
export const nums = (s) => [...String(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => num(m[0]));

export function collect(ids, rounds = 300, seen = []) {
  const out = {};
  for (const id of ids) {
    out[id] = [];
    for (let s = 1; s <= rounds; s++) {
      const seed = s * 7919 + id;
      makeRound(id, makeRng(seed), seen).forEach((q, i) => out[id].push({ q, seed, round: s, i }));
    }
  }
  return out;
}

// ----- arithmetic: a small precedence parser (the generators' own evaluators are not used) -----
export function evalExpr(text) {
  const t = String(text).replace(/,/g, '').replace(/[−–]/g, '-').replace(/[×*]/g, '*').replace(/[:÷]/g, '/').replace(/\s+/g, '');
  let i = 0;
  const peek = () => t[i];
  function atom() {
    if (peek() === '(') { i++; const v = add(); if (peek() !== ')') return NaN; i++; return v; }
    const m = /^\d+(\.\d+)?/.exec(t.slice(i));
    if (!m) return NaN;
    i += m[0].length;
    return Number(m[0]);
  }
  function mul() {
    let v = atom();
    while (peek() === '*' || peek() === '/') {
      const op = t[i++]; const r = atom();
      if (op === '*') v *= r; else { if (r === 0 || v % r !== 0) return NaN; v /= r; }
    }
    return v;
  }
  function add() {
    let v = mul();
    while (peek() === '+' || peek() === '-') { const op = t[i++]; const r = mul(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  const v = add();
  return i === t.length ? v : NaN;
}
export const PLACES = [['עשרות אלפים', 10000], ['מאות אלפים', 100000], ['יחידות', 1], ['עשרות', 10], ['מאות', 100], ['אלפים', 1000]];
// "3 אלפים + 12 מאות" -> 4200
export function placeSum(s) {
  let total = 0, hit = 0;
  for (const m of String(s).matchAll(/(\d[\d,]*)\s*(עשרות אלפים|מאות אלפים|יחידות|עשרות|מאות|אלפים)/g)) {
    total += num(m[1]) * PLACES.find((p) => p[0] === m[2])[1]; hit++;
  }
  return hit ? total : NaN;
}
export const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
export const roundTo = (n, unit) => Math.floor(n / unit + 0.5) * unit;

// ----- svg reading -----
export function svgs(html) { return [...String(html ?? '').matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => m[0]); }
export function polygonPts(svg) {
  const m = /<polygon points="([^"]+)"/.exec(svg);
  return m ? m[1].trim().split(/\s+/).map((p) => p.split(',').map(Number)) : null;
}
export function lineByColor(svg, color) {
  for (const m of String(svg).matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"([^>]*)>/g)) {
    if (m[5].includes(`stroke="${color}"`)) return m.slice(1, 5).map(Number);
  }
  return null;
}
export function circles(svg) {
  return [...String(svg).matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)" fill="(#[0-9a-fA-F]{6})"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]), fill: m[4] }));
}
export const area2 = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
export const sidesOf = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; return [b[0] - a[0], b[1] - a[1]]; });
export const sinCos = (u, v) => { const lu = Math.hypot(...u), lv = Math.hypot(...v); return { sin: (u[0] * v[1] - u[1] * v[0]) / (lu * lv), cos: (u[0] * u[0 + 0] * 0 + u[0] * v[0] + u[1] * v[1]) / (lu * lv) }; };
export { makeRound, makeRng };
