// The one list of subjects and units. Order of the arrays = order on screen (newest unit on top).
// Adding a unit: a folder subjects/<subject>/<unit>/ with an index.html, plus one object in "units".
// Adding a subject: a folder subjects/<id>/ with a shell index.html (copy one, change data-subject and <title>), plus one object here.
// "date" is 'YYYY-MM-DD' or null. "path" is relative to the subject page and ends with '/'.
export const SUBJECTS = [
  { id: 'math', title: 'מתמטיקה', color: '#4f7cff', units: [
    { id: 'fractions-mixed', title: 'בוחן 28.12 – שברים ומספרים מעורבים', date: '2026-12-28', path: 'fractions-mixed/' },
    { id: 'decimals-tenths', title: 'בוחן 3.12 – שברים עשרוניים', date: '2026-12-03', path: 'decimals-tenths/' },
    { id: 'exam-nov', title: 'מבחן נובמבר', date: null, path: 'exam-nov/' },
  ] },
  { id: 'tora', title: 'תורה', color: '#8b5cf6', units: [
    { id: 'midbar', title: 'מסע במדבר', date: null, path: 'midbar/' },
  ] },
  { id: 'halacha', title: 'הלכה', color: '#0e9f6e', units: [
    { id: 'tfila', title: 'ברכות השחר ותפילת שמונה עשרה', date: '2026-12-23', path: 'tfila/' },
  ] },
];
