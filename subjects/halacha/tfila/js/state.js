// טעינת מצב שמור: כל ערך פגום (JSON שבור, סוג לא נכון, כוכבים מחוץ לטווח) מתנרמל, ואף פעם לא מפיל את המסך.
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const int = (x, lo, hi) => (Number.isInteger(x) && x >= lo && x <= hi ? x : null);

export function normalizeState(raw) {
  let data = null;
  try { data = JSON.parse(raw); } catch { /* שבור: מתחילים מחדש */ }
  if (!isObj(data)) data = {};
  const stars = {};
  if (isObj(data.stars)) {
    for (const [k, v] of Object.entries(data.stars)) {
      const n = typeof v === "number" ? v : NaN;
      if (/^[1-6]$/.test(k) && Number.isFinite(n)) stars[k] = Math.min(3, Math.max(0, Math.trunc(n)));
    }
  }
  const at = (x) => (Number.isFinite(x?.at) ? x.at : 0);
  const exam = isObj(data.exam) && int(data.exam.score, 0, 100) !== null ? { score: data.exam.score, at: at(data.exam) } : null;
  const e2 = data.exam2;
  const exam2 = isObj(e2) && int(e2.total, 1, 50) !== null && int(e2.ok, 0, e2.total) !== null ? { ok: e2.ok, total: e2.total, at: at(e2) } : null;
  return { stars, exam, exam2 };
}
