// Numbers are whole counts of tenths (1.4 -> 14). No parseFloat, toFixed or decimal arithmetic here.

/** fmt(14) -> "1.4", fmt(10) -> "1", fmt(10, true) -> "1.0" */
export function fmt(t, withZero = false) {
  if (t % 10 === 0) return withZero ? `${t / 10}.0` : String(t / 10);
  return `${Math.floor(t / 10)}.${t % 10}`;
}

const OK = /^(0|[1-9]\d?)(?:\.(\d))?$/;

/** Reads what the child typed. "1" and "1.0" give the same t. */
export function parse(raw) {
  const s = String(raw).trim().replace(/,/g, '.');
  if (s === '') return { ok: false, reason: 'empty' };
  if (s.startsWith('.')) return { ok: false, reason: 'leading-dot' };
  if (s.endsWith('.')) return { ok: false, reason: 'trailing-dot' };
  const m = OK.exec(s);
  if (m) return { ok: true, t: Number(m[1]) * 10 + Number(m[2] || 0) };
  if (/^0\d/.test(s)) return { ok: false, reason: 'leading-zero' };
  return { ok: false, reason: 'bad' };
}

export const FORMAT_NOTES = {
  'leading-dot': 'כשאין שלמים כותבים 0 לפני הנקודה, למשל 0.5.',
  'trailing-dot': 'אחרי הנקודה צריך לכתוב ספרה.',
  'leading-zero': 'לא כותבים 0 לפני מספר שלם.',
  bad: 'המספר לא כתוב נכון. נסי שוב.',
};

export const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const signOf = (a, b) => ['<', '=', '>'][cmp(a, b) + 1];

/** One press on the on-screen keypad. key: '0'-'9', '.', ',' or 'back'. */
export function applyKey(value, key, { dot = true } = {}) {
  if (key === 'back') return { value: value.slice(0, -1), rejected: false };
  if (key === '.' || key === ',') {
    if (!dot || value.includes('.')) return { value, rejected: false };
    return { value: value + '.', rejected: false };
  }
  if (!/^\d$/.test(key)) return { value, rejected: false };
  const i = value.indexOf('.');
  if (i >= 0) {
    if (value.length - i - 1 >= 1) return { value, rejected: true };
    return { value: value + key, rejected: false };
  }
  if (value === '0') return { value: key, rejected: false };
  if (value.length >= 2) return { value, rejected: true };
  return { value: value + key, rejected: false };
}
