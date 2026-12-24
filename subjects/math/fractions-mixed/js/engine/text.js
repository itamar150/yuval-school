// Text helpers. Every number or math sign goes inside an isolated left-to-right span (".num").
export const N = (x) => `<span class="num" dir="ltr">${x}</span>`;
const frac = (n, d) => `<span class="frac"><span class="frac-n">${n}</span><span class="frac-d">${d}</span></span>`;
/** stacked fraction n/d, bare: for use inside EX() */
export const f = (n, d) => `<span class="frac-wrap" data-plain="${n}/${d}">${frac(n, d)}</span>`;
/** mixed number w n/d, bare */
export const m = (w, n, d) => `<span class="frac-wrap" data-plain="${w} ${n}/${d}"><span class="mix-w">${w}</span>${frac(n, d)}</span>`;
export const F = (n, d) => N(f(n, d));
export const M = (w, n, d) => N(m(w, n, d));
/** a whole expression in ONE left-to-right island, so its order never flips */
export const EX = (...parts) => N(parts.join(' '));
