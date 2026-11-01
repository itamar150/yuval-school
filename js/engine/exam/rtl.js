// Keeps arithmetic in Hebrew text in its natural left-to-right order.
// In a right-to-left sentence "12 + 4 = 16" would show as "16 = 4 + 12", and "<ltr>20 − 6</ltr> = 14" would put
// "= 14" on the wrong side of the expression. Every topic's question text goes through rtlSafe() once, when the
// question is built, so a whole expression always sits in one left-to-right box, however a topic wrote it.
const OPEN = '<span class="num" dir="ltr">';
const OPS = '[=+−×÷]';
const TAIL = '[\\d,.()\\s+−×÷:=]';

function wrapBare(html) {
  // walk the tags, and wrap expressions found in text that is not already left-to-right
  const parts = html.split(/(<[^>]+>)/);
  const stack = [];
  const VOID = new Set(['br', 'img', 'input', 'hr']);
  return parts.map((part) => {
    if (part.startsWith('<')) {
      const m = part.match(/^<(\/)?([a-zA-Z0-9]+)/);
      if (!m || VOID.has(m[2].toLowerCase()) || part.endsWith('/>')) return part;
      if (m[1]) stack.pop();
      else stack.push(/dir="ltr"/.test(part));
      return part;
    }
    if (stack.some(Boolean)) return part;
    return part.replace(new RegExp(`(^|[^\\w\\d,.])(\\(?\\d+(?:[.,]\\d+)*\\)?(?:\\s*(?:${OPS}|\\s:)\\s*\\(?\\d+(?:[.,]\\d+)*\\)?)+)`, 'g'), (all, pre, expr) => `${pre}${OPEN}${expr}</span>`);
  }).join('');
}

export function rtlSafe(html) {
  if (typeof html !== 'string' || !/\d/.test(html)) return html;
  return html.split(/(<svg[\s\S]*?<\/svg>)/).map((chunk, i) => {
    if (i % 2) return chunk;
    let s = chunk;
    for (let pass = 0; pass < 2; pass++) {
      s = s.replace(new RegExp(`</span>(\\s*(?:${OPS}|\\s:)\\s*)${OPEN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), '$1'); // two boxes joined by an operator
      s = s.replace(new RegExp(`</span>(\\s*${OPS}\\s*[\\d(](?:${TAIL}*[\\d)])?)(?![\\d\\w])`, 'g'), '$1</span>'); // "= 17" after the box
      s = s.replace(new RegExp(`(^|[\\s>(])(\\(?\\d${TAIL}*?)\\s*(${OPS})\\s*${OPEN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), `$1${OPEN}$2 $3 `); // "17 = " before the box
      s = wrapBare(s);
    }
    return s;
  }).join('');
}

// All the text of a question that the child reads.
export function rtlSafeQuestion(q) {
  const fix = (o, k) => { if (o && typeof o[k] === 'string') o[k] = rtlSafe(o[k]); };
  fix(q, 'prompt');
  fix(q, 'show');
  fix(q, 'solution');
  if (Array.isArray(q.hints)) q.hints = q.hints.map(rtlSafe);
  for (const o of q.options || []) fix(o, 'label');
  for (const s of q.steps || []) { fix(s, 'prompt'); for (const o of s.options || []) fix(o, 'label'); }
  if (Array.isArray(q.labels)) q.labels = q.labels.map(rtlSafe);
  return q;
}
