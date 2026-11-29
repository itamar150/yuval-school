// Text helpers. Every number or math sign goes inside an isolated left-to-right span (".num").
export const N = (x) => `<span class="num" dir="ltr">${x}</span>`;

/** A whole math expression in ONE left-to-right span: EX('2', '>', '1.5'). Signs are escaped. Keeps the order on screen. */
export const EX = (...parts) => N(parts.map((p) => String(p).replace(/</g, '&lt;').replace(/>/g, '&gt;')).join(' '));

/** Stacked fraction n/d (numerator over the line, denominator below). */
export const F = (n, d = 10) =>
  `<span class="num" dir="ltr"><span class="frac-wrap" data-plain="${n}/${d}"><span class="frac"><span class="frac-n">${n}</span><span class="frac-d">${d}</span></span></span></span>`;

export const tc = (n) => (n === 1 ? 'עשירית אחת' : `${N(n)} עשיריות`);
/** same with a leading "ו" attached: "ועשירית אחת" / "ו-4 עשיריות" */
export const vtc = (n) => (n === 1 ? 'ועשירית אחת' : `ו-${N(n)} עשיריות`);
export const wc = (w) => (w === 1 ? 'שלם אחד' : `${N(w)} שלמים`);
export const parts = (n) => (n === 1 ? 'חלק אחד' : `${N(n)} חלקים`);
export const ticks = (n) => (n === 1 ? 'שנתה אחת' : `${N(n)} שנתות`);

/** Wraps every < > = in a teacher's sentence so the browser never mirrors them. */
export const safeSigns = (s) => s.replace(/[<>=]/g, (c) => N(c === '<' ? '&lt;' : c === '>' ? '&gt;' : c));

/** Plain text of one of our html strings (fractions become n/d). */
export function textOf(html) {
  return html
    .replace(/<span class="num" dir="ltr"><span class="frac-wrap" data-plain="([^"]*)">.*?<\/span><\/span><\/span><\/span>/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
export const nbsp = '&nbsp;';
