// Visual aids for hints. Pure functions that return HTML strings (no DOM), so they run in tests too.
import { groupWords, groupsOf, fmt } from './hebrewNumbers.js';

export const PLACE_NAMES = ['יחידות', 'עשרות', 'מאות', 'אלפים', 'עשרות אלפים', 'מאות אלפים', 'מיליונים', 'עשרות מיליונים', 'מאות מיליונים'];
export const PLACE_OF = ['היחידות', 'העשרות', 'המאות', 'האלפים', 'עשרות האלפים', 'מאות האלפים', 'המיליונים', 'עשרות המיליונים', 'מאות המיליונים'];

const digitsOf = (n) => String(n).split('').map(Number);

// Place-value table: one column per digit, the highlighted column is the one in question.
export function placeTable(n, hiPos = -1) {
  const ds = digitsOf(n);
  const cols = ds.map((d, i) => {
    const pos = ds.length - 1 - i;
    const hi = pos === hiPos ? ' hi' : '';
    return `<div class="pv-col${hi}"><div class="pv-name">${PLACE_NAMES[pos]}</div><div class="pv-digit">${d}</div></div>`;
  });
  return `<div class="pv-table" dir="ltr">${cols.join('')}</div>`;
}

// Millions / thousands / units boxes. With reveal=false the digits stay hidden.
export function groupsHint(n, reveal) {
  const w = groupWords(n);
  const g = groupsOf(n);
  const first = g.findIndex((x) => x > 0);
  const cell = (title, words, value, idx) => {
    if (idx < first) return '';
    const digits = idx === first ? String(value) : String(value).padStart(3, '0');
    const shown = reveal ? digits : digits.replace(/\d/g, '?');
    const said = words || 'לא אומרים כלום — כותבים 000';
    return `<div class="grp"><div class="grp-title">${title}</div><div class="grp-digits" dir="ltr">${shown}</div><div class="grp-words">${said}</div></div>`;
  };
  return `<div class="grp-row" dir="ltr">${cell('מיליונים', w.millions, g[0], 0)}${cell('אלפים', w.thousands, g[1], 1)}${cell('יחידות', w.units, g[2], 2)}</div>`;
}

// Digits split into groups of three, for reading a number aloud.
export function groupsDigits(n) {
  const g = groupsOf(n);
  const first = g.findIndex((x) => x > 0);
  const titles = ['מיליון', 'אלף', ''];
  const cells = g.map((value, idx) => {
    if (idx < first) return '';
    const digits = idx === first ? String(value) : String(value).padStart(3, '0');
    const note = value === 0 ? 'לא אומרים כלום' : titles[idx] ? `ואז אומרים "${titles[idx]}"` : 'בסוף';
    return `<div class="grp"><div class="grp-digits" dir="ltr">${digits}</div><div class="grp-words">${note}</div></div>`;
  });
  return `<div class="grp-row" dir="ltr">${cells.join('')}</div>`;
}

// previous | number | next
export function neighbors(n, ask) {
  const box = (label, value, cls) => `<div class="nb ${cls}"><div class="nb-label">${label}</div><div class="nb-num">${value}</div></div>`;
  return `<div class="nb-row" dir="ltr">${box('הקודם (1−)', ask === 'prev' ? '?' : '', 'side')}${box('המספר', fmt(n), 'mid')}${box('העוקב (1+)', ask === 'next' ? '?' : '', 'side')}</div>`;
}

// Numbers stacked digit under digit; columns where all digits agree are dimmed.
export function compareTable(nums) {
  const width = Math.max(...nums.map((n) => String(n).length));
  const rows = nums.map((n) => String(n).padStart(width, ' ').split(''));
  let firstDiff = -1;
  for (let c = 0; c < width && firstDiff < 0; c++) if (new Set(rows.map((r) => r[c])).size > 1) firstDiff = c;
  const html = rows.map((r) => `<div class="cmp-row">${r.map((ch, c) => {
    const cls = c < firstDiff ? 'same' : c === firstDiff ? 'diff' : '';
    return `<span class="cmp-cell ${cls}">${ch === ' ' ? '' : ch}</span>`;
  }).join('')}</div>`).join('');
  return `<div class="cmp-table" dir="ltr">${html}</div>`;
}

// 2,584 --(+4)--> 2,588 --(+4)--> 2,592
export function seqDiffs(terms) {
  const parts = [];
  terms.forEach((t, i) => {
    parts.push(`<span class="sq-term">${fmt(t)}</span>`);
    if (i < terms.length - 1) {
      const d = terms[i + 1] - t;
      parts.push(`<span class="sq-jump">${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}<i>→</i></span>`);
    }
  });
  return `<div class="sq-row" dir="ltr">${parts.join('')}</div>`;
}

export function carries(addends) {
  const width = String(addends.reduce((a, b) => a + b, 0)).length;
  const out = new Array(width).fill(0);
  let carry = 0;
  for (let col = 0; col < width; col++) {
    const s = addends.reduce((a, n) => a + (Math.floor(n / 10 ** col) % 10), carry);
    carry = Math.floor(s / 10);
    if (col + 1 < width) out[width - 2 - col] = carry;
  }
  return out; // left to right, aligned to the columns of the sum
}

// Column addition. opts.carry shows the carry row, opts.result shows (part of) the answer.
export function vertical(addends, opts = {}) {
  const sum = addends.reduce((a, b) => a + b, 0);
  const width = String(sum).length;
  const row = (text, cls, sign = '') => {
    const cells = String(text).padStart(width, ' ').split('').map((ch) => `<span class="va-cell">${ch === ' ' ? '' : ch}</span>`).join('');
    return `<div class="va-row ${cls}"><span class="va-sign">${sign}</span>${cells}</div>`;
  };
  const lines = [];
  if (opts.carry) {
    const cs = carries(addends).map((c) => (c ? String(c) : ' ')).join('');
    lines.push(row(cs, 'va-carry'));
  }
  addends.forEach((a, i) => lines.push(row(a, '', i === 0 ? '' : '+')));
  lines.push('<div class="va-line"></div>');
  if (opts.result !== undefined) lines.push(row(opts.result, 'va-result'));
  return `<div class="va" dir="ltr">${lines.join('')}</div>`;
}

export function digitChips(digits) {
  return `<div class="chips" dir="ltr">${digits.map((d) => `<span class="chip">${d}</span>`).join('')}</div>`;
}
