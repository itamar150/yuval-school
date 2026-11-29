// Number -> Hebrew words, in the form taught in Israeli primary schools.
// Feminine forms for counting, masculine before "אלף"/"מיליון", and "ו" before the last word.

const F = ['', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע'];
const M = ['', 'אחד', 'שניים', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה'];
const F_TEEN = ['עשר', 'אחת עשרה', 'שתים עשרה', 'שלוש עשרה', 'ארבע עשרה', 'חמש עשרה', 'שש עשרה', 'שבע עשרה', 'שמונה עשרה', 'תשע עשרה'];
const M_TEEN = ['עשרה', 'אחד עשר', 'שנים עשר', 'שלושה עשר', 'ארבעה עשר', 'חמישה עשר', 'שישה עשר', 'שבעה עשר', 'שמונה עשר', 'תשעה עשר'];
const TENS = ['', '', 'עשרים', 'שלושים', 'ארבעים', 'חמישים', 'שישים', 'שבעים', 'שמונים', 'תשעים'];
const HUNDREDS = ['', 'מאה', 'מאתיים', 'שלוש מאות', 'ארבע מאות', 'חמש מאות', 'שש מאות', 'שבע מאות', 'שמונה מאות', 'תשע מאות'];
const SMALL_THOUSANDS = ['', 'אלף', 'אלפיים', 'שלושת אלפים', 'ארבעת אלפים', 'חמשת אלפים', 'ששת אלפים', 'שבעת אלפים', 'שמונת אלפים', 'תשעת אלפים', 'עשרת אלפים'];

export const MAX_NUMBER = 999_999_999;

// One group of up to three digits as a list of "atoms" (hundreds / tens / units).
function groupAtoms(g, masculine) {
  const units = masculine ? M : F;
  const teens = masculine ? M_TEEN : F_TEEN;
  const atoms = [];
  const h = Math.floor(g / 100);
  const r = g % 100;
  if (h) atoms.push(HUNDREDS[h]);
  if (r >= 10 && r < 20) atoms.push(teens[r - 10]);
  else {
    const t = Math.floor(r / 10);
    const u = r % 10;
    if (t) atoms.push(TENS[t]);
    if (u) atoms.push((t ? 'ו' : '') + units[u]);
  }
  return atoms;
}

function withSuffix(atoms, suffix) {
  const out = atoms.slice();
  out[out.length - 1] += ' ' + suffix;
  return out;
}

export function groupsOf(n) {
  return [Math.floor(n / 1_000_000), Math.floor(n / 1000) % 1000, n % 1000];
}

export function toWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > MAX_NUMBER) throw new RangeError('number out of range: ' + n);
  if (n === 0) return 'אפס';
  const [mil, tho, uni] = groupsOf(n);
  let atoms = [];
  if (mil === 1) atoms.push('מיליון');
  else if (mil === 2) atoms.push('שני מיליון');
  else if (mil) atoms = atoms.concat(withSuffix(groupAtoms(mil, true), 'מיליון'));
  if (tho >= 1 && tho <= 10) atoms.push(SMALL_THOUSANDS[tho]);
  else if (tho) atoms = atoms.concat(withSuffix(groupAtoms(tho, true), 'אלף'));
  if (uni) atoms = atoms.concat(groupAtoms(uni, false));
  const last = atoms.length - 1;
  if (last > 0 && !atoms[last].startsWith('ו')) atoms[last] = 'ו' + atoms[last];
  return atoms.join(' ');
}

// The words of a single group, as shown in the "read it in parts" hint.
export function groupWords(n) {
  const [mil, tho, uni] = groupsOf(n);
  return {
    millions: mil ? toWords(mil * 1_000_000) : '',
    thousands: tho ? toWords(tho * 1000) : '',
    units: uni ? toWords(uni) : '',
  };
}

export const fmt = (n) => Number(n).toLocaleString('en-US');
