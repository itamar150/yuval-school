// Independent oracles for tests/qa/exam-audit.mjs. Each one judges a question from what the child sees
// (prompt, show, options, svg) and recomputes the truth; `answer` is only compared at the end.
// An oracle returns true when fine, or a string describing the problem. Signature: (q, flag) where
// flag(kind, msg) records an extra finding that does not make the answer wrong.
import { strip, num, nums, evalExpr, placeSum, isPrime, roundTo, svgs, polygonPts, lineByColor, circles, area2, sidesOf, sinCos } from './exam-lib.mjs';

export const OUT_OF_SCOPE = 1000000;
const T = strip;
const opt = (q, i) => T(q.options[i].label);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const idxs = (arr, f) => arr.map((x, i) => (f(x, i) ? i : -1)).filter((i) => i >= 0);
export const O = {};

const PLACE_WORD = { 'היחידות': 1, 'העשרות': 10, 'המאות': 100, 'האלפים': 1000, 'עשרות האלפים': 10000, 'מאות האלפים': 100000 };
const WHOLE_WORD = { 'עשרות': 10, 'מאות': 100, 'אלפים': 1000, 'עשרות אלפים': 10000 };
const decomp = (s) => { const p = placeSum(s); return Number.isNaN(p) ? evalExpr(s) : p; };

// ---------- 101 place value
O['pv-compose'] = (q) => evalExpr(T(q.show)) === q.answer || `show=${T(q.show)} answer=${q.answer}`;
O['pv-regroup'] = (q) => placeSum(T(q.show)) === q.answer || `show=${T(q.show)} answer=${q.answer}`;
O['pv-wholes'] = (q) => {
  const m = /כמה (עשרות אלפים|עשרות|מאות|אלפים) שלמ\S* יש במספר ([\d,]+)/.exec(T(q.prompt)); if (!m) return 'unparsed prompt';
  return Math.floor(num(m[2]) / WHOLE_WORD[m[1]]) === q.answer || `${T(q.prompt)} answer=${q.answer}`;
};
O['pv-change'] = (q) => {
  const p = T(q.prompt);
  const m = /במספר ([\d,]+) החליפי את הספרה (\d) שבמקום (עשרות האלפים|מאות האלפים|היחידות|העשרות|המאות|האלפים) בספרה (\d)/.exec(p); if (!m) return 'unparsed ' + p;
  const N = num(m[1]), pl = PLACE_WORD[m[3]], d = Number(m[2]), e = Number(m[4]);
  if (Math.floor(N / pl) % 10 !== d) return `digit at that place is not ${d}: ${p}`;
  if (e <= d) return `says "גדל" but new digit ${e} <= old ${d}: ${p}`;
  return (e - d) * pl === q.answer || `${p} answer=${q.answer}`;
};
O['pv-pack'] = (q) => { const [N, K] = nums(T(q.prompt)); return same(q.answer, [Math.floor(N / K), N % K]) || `${N}/${K} answer=${q.answer}`; };
O['pv-pick'] = (q) => {
  const N = nums(T(q.prompt))[0]; const ok = idxs(q.options, (_, i) => decomp(opt(q, i)) === N);
  return (ok.length === 1 && ok[0] === q.answer) || `N=${N} correct options=${ok} answer=${q.answer}`;
};
O['pv-forms'] = (q) => {
  const N = nums(T(q.prompt))[0]; const ok = idxs(q.options, (_, i) => decomp(opt(q, i)) === N);
  return same(ok, [...q.answer].sort((a, b) => a - b)) || `N=${N} true=${ok} answer=${q.answer}`;
};
O['pv-cmp'] = (q) => {
  const m = /הראשון: (.+) השני: (.+)$/.exec(T(q.show)); if (!m) return 'unparsed';
  const a = decomp(m[1]), b = decomp(m[2]); const lab = T(q.steps[2].options[q.answer[2]].label);
  return (q.answer[0] === a && q.answer[1] === b && lab.includes(b > a ? 'השני' : 'הראשון') && a !== b) || `a=${a} b=${b} answer=${q.answer} label=${lab}`;
};

// ---------- 102 number line (read from the svg: tick positions and labels)
function line(q) {
  const s = svgs(q.show)[0]; if (!s) return null;
  const ticks = [...s.matchAll(/<text x="([\d.]+)" y="72"[^>]*>([^<]+)<\/text>/g)].map((m) => ({ x: +m[1], v: m[2] === '?' ? null : num(m[2]) }));
  const marks = [...s.matchAll(/<circle cx="([\d.]+)" cy="44" r="6"[^>]*\/><text x="[\d.]+" y="28"[^>]*>([^<]+)<\/text>/g)].map((m) => ({ x: +m[1], l: m[2] }));
  const known = ticks.filter((t) => t.v !== null); if (known.length < 2) return { bad: 'fewer than 2 labelled ticks' };
  const a = known[0], b = known[known.length - 1]; const k = (b.v - a.v) / (b.x - a.x); const fit = (x) => a.v + (x - a.x) * k;
  const lin = known.every((t) => Math.abs(fit(t.x) - t.v) < 0.01 + 1e-6 * Math.abs(t.v));
  return { ticks, marks, fit, k, lin, known };
}
const lineErr = (L) => (!L ? 'no svg' : L.bad ? L.bad : !L.lin ? 'labelled ticks are not linear' : null);
O['nl-value'] = (q) => { const L = line(q); const e = lineErr(L); if (e) return e; const v = L.fit(L.marks[0].x); return Math.abs(v - q.answer) < 0.5 || `marked point reads ${v}, answer=${q.answer}`; };
O['nl-fill'] = (q) => { const L = line(q); const e = lineErr(L); if (e) return e; const miss = L.ticks.filter((t) => t.v === null).map((t) => Math.round(L.fit(t.x))); const ans = [].concat(q.answer); return same(ans, miss) || `? ticks read ${miss} answer=${ans}`; };
O['nl-jump'] = (q) => { const L = line(q); const e = lineErr(L); if (e) return e; const xs = [...svgs(q.show)[0].matchAll(/<line x1="([\d.]+)" y1="(?:35|39)"/g)].map((m) => +m[1]).sort((a, b) => a - b); const jump = L.k * (xs[1] - xs[0]); return Math.abs(jump - q.answer) < 1e-6 || `jump reads ${jump} answer=${q.answer}`; };
O['nl-segment'] = (q) => {
  const L = line(q); const e = lineErr(L); if (e) return e; const N = nums(T(q.prompt)).pop(); const xs = L.ticks.map((t) => t.x);
  const x = (N - L.known[0].v) / L.k + L.known[0].x; const seg = xs.findIndex((a, i) => i < xs.length - 1 && x > a && x < xs[i + 1]);
  const mark = L.marks.findIndex((m) => seg >= 0 && m.x > xs[seg] && m.x < xs[seg + 1]);
  return (seg >= 0 && mark === q.answer) || `N=${N} lies in segment ${seg}, letter index ${mark}, answer=${q.answer}`;
};

// ---------- 103 parallel / perpendicular (from polygon coordinates)
const relOf = (u, v) => { const r = sinCos(u, v); return Math.abs(r.sin) < 0.02 ? 'par' : Math.abs(r.cos) < 0.02 ? 'perp' : 'none'; };
const polyStats = (pts) => { const sd = sidesOf(pts); let par = 0, perp = 0; for (let i = 0; i < sd.length; i++) for (let j = i + 1; j < sd.length; j++) { const r = relOf(sd[i], sd[j]); if (r === 'par') par++; if (r === 'perp') perp++; } return { par, perp, n: pts.length }; };
O['pp-count'] = (q) => {
  const pts = polygonPts(svgs(q.show)[0] || ''); if (!pts) return 'no polygon'; const st = polyStats(pts); const p = T(q.prompt);
  for (const [nme, n] of Object.entries({ ריבוע: 4, מלבן: 4, מעוין: 4, מקבילית: 4, טרפז: 4, משושה: 6, משולש: 3, מחומש: 5 })) if (p.includes(nme) && n !== st.n) return `prompt says ${nme} but figure has ${st.n} sides`;
  const want = p.includes('מאונכות') ? st.perp : st.par; return want === q.answer || `${p} figure gives ${want} (par=${st.par} perp=${st.perp}) answer=${q.answer}`;
};
const redBlue = (svg) => { const r = lineByColor(svg, '#e53935'), b = lineByColor(svg, '#1e6fd9'); return r && b ? relOf([r[2] - r[0], r[3] - r[1]], [b[2] - b[0], b[3] - b[1]]) : null; };
O['pp-pair'] = (q) => { const rel = redBlue(svgs(q.show)[0] || ''); if (!rel) return 'no red/blue'; const lab = opt(q, q.answer); const exp = rel === 'par' ? 'מקבילות' : rel === 'perp' ? 'מאונכות' : 'לא מקבילות ולא מאונכות'; return lab === exp || `figure is ${rel}, answer "${lab}"`; };
O['pp-which'] = (q) => { const want = T(q.prompt).includes('מאונכות') ? 'perp' : 'par'; const ok = idxs(q.options, (o) => redBlue(svgs(o.pic || o.label)[0] || '') === want); return (ok.length === 1 && ok[0] === q.answer) || `matching options=${ok} answer=${q.answer}`; };
O['pp-multi'] = (q) => {
  const p = T(q.prompt);
  const ok = idxs(q.options, (o) => { const pts = polygonPts(svgs(o.pic || o.label)[0] || ''); if (!pts) return false; const st = polyStats(pts); return p.includes('אין בהן אף זוג צלעות מקבילות') ? st.par === 0 : p.includes('מאונכות') ? st.perp > 0 : st.par > 0; });
  return (ok.length > 0 && same(ok, [...q.answer].sort((a, b) => a - b))) || `true=${ok} answer=${q.answer}`;
};
const PP_TF = {
  'ישרים מקבילים לא נפגשים אף פעם, גם אם ממשיכים אותם.': 1, 'בכל מרובע יש לפחות זוג אחד של צלעות מקבילות.': 0, 'ישרים מאונכים נפגשים בזווית של 90°.': 1,
  'בטרפז ישר-זווית יש זוג אחד של צלעות מקבילות, ושני זוגות של צלעות מאונכות.': 1, 'במלבן יש זוג אחד בלבד של צלעות מקבילות.': 0, 'בריבוע יש 4 זוגות של צלעות מאונכות.': 1,
  'שני קטעים מקבילים הם תמיד באותו אורך.': 0, 'במלבן כל שתי צלעות נגדיות מקבילות.': 1, 'קטע מאונך לקטע אחר רק אם אחד מהם עומד זקוף והשני שוכב.': 0,
  'ישרים שנפגשים בזווית חדה הם מאונכים.': 0, 'במלבן כל שתי צלעות סמוכות מאונכות זו לזו.': 1, 'בריבוע יש שני זוגות של צלעות מקבילות.': 1, 'במעוין יש שני זוגות של צלעות מקבילות.': 1,
  'בטרפז יש בדיוק זוג אחד של צלעות מקבילות.': 1, 'במשולש יש תמיד זוג אחד של צלעות מקבילות.': 0, 'שני קטעים יכולים להיות גם מקבילים וגם מאונכים בו זמנית.': 0,
  'שני קטעים מקבילים נמצאים באותו מרחק זה מזה לכל אורכם.': 1, 'במקבילית שאינה מלבן אין אף זוג צלעות מאונכות.': 1, 'במחומש משוכלל אין אף זוג צלעות מקבילות.': 1,
  'אם שני קטעים מאונכים לאותו קטע שלישי, הם מקבילים זה לזה.': 1, 'בטרפז יש שני זוגות של צלעות מקבילות.': 0,
};
const AN_TF = {
  'זווית שטוחה היא זווית קהה.': 0, 'זווית ישרה היא רק זווית שאחת מהזרועות שלה זקופה והשנייה שוכבת.': 0, 'זווית קהה גדולה מזווית ישרה.': 1, 'זווית עם זרועות קצרות היא תמיד חדה.': 0,
  'מחוגי השעון בשעה 6:00 יוצרים זווית שטוחה.': 1, 'אם הזרועות של זווית ארוכות יותר, הזווית גדולה יותר.': 0, 'זווית של 91° היא זווית חדה.': 0, 'מחוגי השעון בשעה 1:00 יוצרים זווית חדה.': 1,
  'זווית חדה יכולה להיות גדולה מזווית קהה.': 0, 'זווית של 180° היא זווית ששתי זרועותיה על ישר אחד.': 1, 'מחוגי השעון בשעה 3:00 יוצרים זווית ישרה.': 1, 'מחוגי השעון בשעה 5:00 יוצרים זווית חדה.': 0,
  'בזווית ישרה הזרועות מאונכות זו לזו.': 1, 'שתי זוויות ישרות שמחברים יחד יוצרות זווית שטוחה.': 1, 'בכל מלבן כל הזוויות ישרות.': 1, 'זווית של 179° היא זווית קהה.': 1, 'כל זווית חדה קטנה מ-90°.': 1,
};
const DG_PROP = {
  'במעוין האלכסונים מאונכים זה לזה.': 1, 'בריבוע האלכסונים חוצים זה את זה.': 1, 'בריבוע האלכסונים שווים באורכם.': 1, 'במעוין האלכסונים חוצים זה את זה.': 1, 'במלבן האלכסונים שווים באורכם.': 1,
  'במקבילית האלכסונים שווים באורכם.': 0, 'במלבן האלכסונים חוצים זה את זה.': 1, 'במעוין האלכסונים שווים באורכם.': 0, 'במלבן האלכסונים מאונכים זה לזה.': 0, 'במקבילית האלכסונים מאונכים זה לזה.': 0,
  'במקבילית האלכסונים חוצים זה את זה.': 1, 'בדלתון האלכסונים חוצים זה את זה.': 0,
};
const tf = (table) => (q) => { const s = T(q.show); if (!(s in table)) return 'statement not in oracle table: ' + s; return (opt(q, q.answer) === 'נכון') === (table[s] === 1) || `"${s}" truth=${table[s]} answer="${opt(q, q.answer)}"`; };
O['pp-tf'] = tf(PP_TF); O['an-tf'] = tf(AN_TF);
// the statements say "תמיד" ("always"); the table is keyed by the statement without it
O['dg-prop'] = (q) => tf(DG_PROP)({ ...q, show: String(q.show).replace(' תמיד', '') });
const LIFE = {
  par: ['שתי הצלעות הארוכות של סרגל', 'שני קווי הצד הארוכים במגרש כדורגל', 'שתי הקורות הארוכות של סולם', 'שורות הכתיבה במחברת', 'המדפים בספרייה, אחד מעל השני', 'שני קצוות של מזרן, זה מול זה', 'שני פסי הברזל של מסילת רכבת ישרה', 'שני עמודי הברזל הזקופים של שער'],
  perp: ['שני רחובות שנפגשים בפינה ישרה', 'שתי צלעות סמוכות של לוח שחמט', 'עמוד דגל זקוף והרצפה שהוא עומד עליה', 'פינה של דף נייר מלבני', 'שני קצוות סמוכים של חלון מלבני', 'הקיר והרצפה בפינת החדר'],
  none: ['שני להבי המספריים כשהם פתוחים מעט', 'שתי רגליים של מחוגה פתוחה מעט'],
};
O['pp-life'] = (q) => {
  const p = T(q.prompt); const want = p.includes('אינם מקבילים ואינם מאונכים') ? 'none' : p.includes('מאונכים') ? 'perp' : 'par';
  const cls = (l) => { for (const k of Object.keys(LIFE)) if (LIFE[k].includes(l)) return k; const m = /בשעה (\d+):(\d+)/.exec(l); if (m) { let a = Math.abs(30 * (+m[1] % 12) - 5.5 * +m[2]) % 360; if (a > 180) a = 360 - a; return a === 90 ? 'perp' : (a === 0 || a === 180) ? 'line' : 'none'; } return '?' + l; };
  const cl = q.options.map((_, i) => cls(opt(q, i))); const ok = idxs(cl, (c) => c === want);
  return (ok.length === 1 && ok[0] === q.answer) || `classes=${cl} want=${want} answer=${q.answer}`;
};

// ---------- 104 primes
const nextPrime = (n) => { let k = n + 1; while (!isPrime(k)) k++; return k; };
O['pr-one'] = (q) => { const n = nums(T(q.prompt))[0]; const want = n === 1 ? 'לא ראשוני ולא פריק' : isPrime(n) ? 'ראשוני' : 'פריק'; return opt(q, q.answer) === want || `n=${n} answer="${opt(q, q.answer)}" want="${want}"`; };
O['pr-next'] = (q) => { const n = nums(T(q.prompt))[0]; return nextPrime(n) === q.answer || `after ${n} answer=${q.answer} want ${nextPrime(n)}`; };
O['pr-least'] = (q) => { const [n, g] = nums(T(q.prompt)); let d = g + 1; while (n % d) d++; return d === q.answer || `smallest divisor of ${n} above ${g} = ${d}, answer=${q.answer}`; };
O['pr-multi'] = (q) => { const ns = q.options.map((_, i) => nums(opt(q, i))[0]); const ok = idxs(ns, isPrime); return (ok.length > 0 && same(ok, [...q.answer].sort((a, b) => a - b))) || `numbers=${ns} primes idx=${ok} answer=${q.answer}`; };
O['pr-why'] = (q) => { const n = nums(T(q.prompt))[0]; const ds = q.options.map((_, i) => nums(opt(q, i))[0]); const ok = idxs(ds, (d) => d > 1 && d < n && n % d === 0); return (!isPrime(n) && n > 1 && ok.length === 1 && ok[0] === q.answer) || `n=${n} options=${ds} dividing=${ok} answer=${q.answer}`; };
const CLAIMS = [
  [/^המספר (\d+) הוא מספר ראשוני\.$/, (n) => isPrime(n)], [/^כל המספרים האי-זוגיים הם מספרים ראשוניים\.$/, () => false], [/^כל מספר ראשוני שגדול מ-2 הוא מספר אי-זוגי\.$/, () => true],
  [/^למספר ראשוני יש שלושה מחלקים\.$/, () => false], [/^המספר (\d+) הוא מספר ראשוני, אפילו שהוא זוגי\.$/, (n) => n === 2], [/^המספר (\d+) הוא מספר פריק, כי הוא זוגי\.$/, (n) => n % 2 === 0 && n > 2],
  [/^המספר (\d+) אינו ראשוני וגם אינו פריק\.$/, (n) => n === 1], [/^אין אף מספר ראשוני שהוא זוגי\.$/, () => false], [/^כל המספרים הזוגיים הם מספרים פריקים\.$/, () => false],
  [/^המספר (\d+) הוא מספר פריק\.$/, (n) => n > 1 && !isPrime(n)], [/^לכל מספר פריק יש יותר משני מחלקים\.$/, () => true], [/^למספר ראשוני יש בדיוק שני מחלקים\.$/, () => true],
];
O['pr-claim'] = (q) => {
  const truth = q.options.map((_, i) => { const s = opt(q, i); for (const [re, f] of CLAIMS) { const m = re.exec(s); if (m) return f(+m[1]); } return '?' + s; });
  const bad = truth.find((t) => typeof t === 'string'); if (bad) return 'claim not in oracle: ' + bad;
  const ok = idxs(truth, Boolean); return (ok.length === 1 && ok[0] === q.answer) || `true options=${ok} answer=${q.answer}: ${q.options.map((_, i) => opt(q, i)).join(' | ')}`;
};

// ---------- 105 operations, 106 order of operations
O['op-mul'] = (q) => { const [a, b] = nums(T(q.show)); return (a * b === q.answer && q.answer <= OUT_OF_SCOPE) || `${a}x${b}=${a * b} answer=${q.answer}`; };
O['op-sub'] = (q) => { const [a, b] = nums(T(q.show)); return (a - b === q.answer && a > b && a <= OUT_OF_SCOPE) || `${a}-${b} answer=${q.answer}`; };
O['op-div'] = (q) => {
  // a : b by splitting. Recomputed from the text alone: a number answer when it divides exactly, a pair (quotient, remainder) otherwise.
  const [a, b] = nums(T(q.show)); const limit = [0, 99, 999, 9999][q.tier];
  if (!(b >= 2 && b <= 9)) return `divisor ${b} is not a single digit`;
  if (a > limit) return `dividend ${a} over the tier-${q.tier} limit ${limit}`;
  if (q.type === 'pair') {
    const [qq, r] = q.answer;
    if (q.tier === 1) return 'a pair (remainder) question at tier 1';
    if (a > (q.tier === 2 ? 99 : 999)) return `a remainder with dividend ${a}`;
    if (Math.floor(a / b) !== qq || a % b !== r) return `${a}:${b} answer=${q.answer}`;
    return r < b || 'remainder >= divisor';
  }
  if (a % b !== 0) return `${a}:${b} does not divide exactly but the answer is a number`;
  return a / b === q.answer || `${a}:${b}=${a / b} answer=${q.answer}`;
};
O['op-split-pick'] = (q) => {
  const [N, d] = nums(T(q.prompt)); if (!(N % d === 0 && d >= 2 && d <= 9)) return `bad exercise ${N}:${d}`;
  const fits = q.options.map((_, i) => { const [x, y] = nums(opt(q, i)); return x + y === N && x % d === 0 && y % d === 0; });
  const ok = idxs(fits, Boolean); return (ok.length === 1 && ok[0] === q.answer) || `${N}:${d} splits that fit=${ok} answer=${q.answer}: ${q.options.map((_, i) => opt(q, i)).join(' | ')}`;
};
O['op-split-steps'] = (q) => {
  const [N, d, , a, b] = nums(T(q.prompt)); if (a + b !== N) return `split ${a}+${b} is not ${N}`; if (a % d || b % d) return `a part does not divide by ${d}`;
  const [s1, s2, s3] = q.steps.map((s) => nums(T(s.prompt)));
  if (s1[0] !== a || s2[0] !== b || s1[1] !== d || s2[1] !== d || s3[0] !== N || s3[1] !== d) return `the steps ask something else than ${a}:${d}, ${b}:${d}, ${N}:${d}`;
  return same(q.answer, [a / d, b / d, N / d]) || `answer=${q.answer} want ${[a / d, b / d, N / d]}`;
};
O['op-mixed'] = (q) => {
  const s = T(q.show); const v = evalExpr(s); if (Number.isNaN(v)) return 'non-integer or unparsed ' + s; const first = evalExpr(s.replace(/ [+−] [\d,]+$/, ''));
  const dv = /^([\d,]+) : (\d+) /.exec(s); if (dv && !(num(dv[2]) >= 2 && num(dv[2]) <= 9 && num(dv[1]) <= [0, 99, 999, 9999][q.tier])) return `the division ${dv[1]} : ${dv[2]} is outside the splitting range of tier ${q.tier}`;
  return (v === q.answer[q.answer.length - 1] && first === q.answer[0] && v >= 0) || `${s}: first=${first} total=${v} answer=${q.answer}`;
};
O['ord-calc'] = (q) => { const v = evalExpr(T(q.show)); return (v === q.answer && v >= 0) || `${T(q.show)}=${v} answer=${q.answer}`; };
O['ord-first'] = (q) => {
  let s = T(q.show).replace(/,/g, ''); const par = /\(([^()]+)\)/.exec(s); if (par) s = par[1]; const toks = s.split(' '); let idx = toks.findIndex((t) => t === '×' || t === ':'); if (idx < 0) idx = toks.findIndex((t) => t === '+' || t === '−');
  const want = `${toks[idx - 1]} ${toks[idx]} ${toks[idx + 1]}`; const ok = idxs(q.options, (_, i) => opt(q, i).replace(/,/g, '') === want);
  return (ok.length === 1 && ok[0] === q.answer) || `${s}: first=${want} answer="${opt(q, q.answer)}"`;
};
O['ord-parens'] = (q) => { const target = nums(T(q.prompt))[0]; const ev = q.options.map((_, i) => evalExpr(opt(q, i).replace(/\(בלי סוגריים\)/, ''))); const ok = idxs(ev, (v) => v === target); return (ok.length === 1 && ok[0] === q.answer) || `target=${target} option values=${ev} answer=${q.answer}`; };
O['ord-cmp'] = (q) => {
  const m = /א\. (.+) ב\. (.+)$/.exec(T(q.show)); const a = evalExpr(m[1]), b = evalExpr(m[2]); const lab = T(q.steps[2].options[q.answer[2]].label); const want = a === b ? 'שווים' : a > b ? 'תרגיל א' : 'תרגיל ב';
  return (q.answer[0] === a && q.answer[1] === b && lab === want) || `a=${a} b=${b} answer=${q.answer} label=${lab}`;
};

// ---------- 108 unknown (substitute the answer; v appears once so the solution is unique unless x0)
const solves = (eq, v) => { const [l, r] = eq.replace(/□|\bx\b/g, `(${v})`).split('='); const a = evalExpr(l), b = evalExpr(r); return !Number.isNaN(a) && a === b; };
O['unk-simple'] = (q) => { const e = T(q.show); return (solves(e, q.answer) && q.answer >= 0) || `${e} answer=${q.answer}`; };
O['unk-two'] = O['unk-simple']; O['unk-both'] = O['unk-simple'];
O['unk-pick'] = (q) => { const e = T(q.show); const ok = idxs(q.options, (_, i) => solves(e, nums(opt(q, i))[0])); return (ok.length === 1 && ok[0] === q.answer) || `${e} fits options=${ok} answer=${q.answer}`; };

// ---------- 109 estimation
const UNITS = { 'עשרות': 10, 'מאות': 100, 'אלפים': 1000 };
const lead = (n) => { const p = 10 ** (String(n).length - 1); return Math.round(n / p) * p; };
O['es-round'] = (q) => { const m = /עגלי את ([\d,]+) ל(עשרות|מאות|אלפים)/.exec(T(q.prompt)); return roundTo(num(m[1]), UNITS[m[2]]) === q.answer || `${T(q.prompt)} answer=${q.answer}`; };
const digitsFit = (p) => {
  const m = /המספר (\S+) מעוגל ל(עשרות|מאות|אלפים) ל-([\d,]+)/.exec(p); if (!m) return null; const out = [];
  for (let d = 0; d <= 9; d++) { const s = m[1].replace('□', String(d)); if (/^0/.test(s.replace(/,/g, ''))) continue; if (roundTo(num(s), UNITS[m[2]]) === num(m[3])) out.push(d); } return out;
};
O['es-digit'] = (q) => { const f = digitsFit(T(q.prompt)); if (!f) return 'unparsed ' + T(q.prompt); return (f.length === 1 && f[0] === q.answer) || `${T(q.prompt)} valid digits=${f} answer=${q.answer}`; };
O['es-digits'] = (q) => { const f = digitsFit(T(q.prompt)); if (!f) return 'unparsed'; const got = [...q.answer].map((i) => nums(opt(q, i))[0]).sort((a, b) => a - b); return (f.length > 0 && same(f, got)) || `${T(q.prompt)} valid=${f} chosen=${got}`; };
O['es-larger'] = (q) => {
  const v = q.options.map((_, i) => evalExpr(opt(q, i))); const ok = v[0] > v[1] ? 0 : 1;
  const est = q.options.map((_, i) => evalExpr(opt(q, i).replace(/\d[\d,]*/g, (x) => lead(num(x))))); const eok = est[0] > est[1] ? 0 : 1;
  if (v[0] === v[1]) return 'equal values'; if (est[0] === est[1]) return `leading-digit estimates tie (${est}) while true values are ${v}`; if (eok !== ok) return `estimate and truth disagree: true ${v} est ${est}`;
  return ok === q.answer || `values=${v} answer=${q.answer}`;
};
O['es-plaus'] = (q) => {
  const m = /חישב\S* ([\d,]+) ([×+]) ([\d,]+) וקיבל\S* ([\d,]+)/.exec(T(q.prompt)); if (!m) return 'unparsed ' + T(q.prompt);
  const a = num(m[1]), b = num(m[3]), r = num(m[4]); const tru = m[2] === '×' ? a * b : a + b; const lab = opt(q, q.answer); const ratio = r / tru;
  if (lab.startsWith('כן') && r !== tru && (ratio < 0.8 || ratio > 1.25)) return `says plausible but ${a}${m[2]}${b}=${tru}, shown ${r}`;
  if (!lab.startsWith('כן') && ratio > 0.8 && ratio < 1.25) return `says implausible but ratio ${ratio.toFixed(2)} (${a}${m[2]}${b}=${tru}, shown ${r})`;
  if (!lab.startsWith('כן') && !lab.includes(r > tru ? 'גדולה' : 'קטנה')) return `direction wrong: ${tru} vs ${r}, "${lab}"`;
  return true;
};
O['es-gt'] = (q) => {
  const m = /האם ([\d,]+) ([×+]) ([\d,]+) גדול מ-([\d,]+)/.exec(T(q.prompt)); if (!m) return 'unparsed'; const a = num(m[1]), b = num(m[3]), n = num(m[4]);
  const tru = m[2] === '×' ? a * b : a + b; const est = m[2] === '×' ? lead(a) * lead(b) : lead(a) + lead(b);
  if ((est > n) !== (tru > n)) return `estimate (${est}) and truth (${tru}) disagree about > ${n}`; return (opt(q, q.answer).startsWith('כן') === tru > n) || `${a}${m[2]}${b}=${tru} vs ${n} answer "${opt(q, q.answer)}"`;
};
O['es-calc'] = (q) => {
  const m = /ל-([\d,]+) ([×+]) ([\d,]+)/.exec(T(q.prompt)); const a = num(m[1]), b = num(m[3]); const tru = m[2] === '×' ? a * b : a + b;
  const vals = q.options.map((_, i) => evalExpr(opt(q, i))); const err = vals.map((v) => Math.abs(v - tru) / tru); const best = err.indexOf(Math.min(...err));
  const close = err.filter((e, i) => e < 0.1 && i !== q.answer).length; const labs = q.options.map((_, i) => opt(q, i)).join(' | ');
  if (close > 0 && !/הטוב ביותר/.test(T(q.prompt))) return `"a good estimate" asked, but ${close} other option(s) within 10% of ${tru}: ${labs}`; return best === q.answer || `true ${tru}, options ${labs} answer=${q.answer}`;
};

// ---------- 107 angles
const KIND = (d) => (d < 90 ? 'חדה' : d === 90 ? 'ישרה' : d < 180 ? 'קהה' : d === 180 ? 'שטוחה' : '?');
O['an-deg'] = (q) => { const d = nums(T(q.prompt))[0]; return opt(q, q.answer) === KIND(d) || `${d} answer=${opt(q, q.answer)}`; };

// ---------- 110 diagonals
O['dg-count'] = (q) => { const n = q.data.n; return (q.answer === n * (n - 3) / 2 && n === q.data.points.length) || `n=${n} answer=${q.answer}`; };
O['dg-vertex'] = (q) => { const n = nums(T(q.prompt))[0]; return q.answer === n - 3 || `n=${n} answer=${q.answer}`; };
O['dg-sides'] = (q) => { const k = nums(T(q.prompt))[0]; return q.answer === k + 3 || `k=${k} answer=${q.answer}`; };
const RED = '#e53935', BLUE = '#1e6fd9';
const lenOf = (l) => Math.hypot(l[2] - l[0], l[3] - l[1]);
const midOf = (l) => [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2];
// The red and the blue diagonal of a quadrilateral picture: they must cross at their middle points when the shape bisects (all the shapes asked here do).
function diagPair(svg) {
  const lines = [...String(svg).matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"([^>]*)>/g)];
  const red = lines.find((m) => m[5].includes(`stroke="${RED}"`) && !m[5].includes('stroke-width="2.5"'));
  const blue = lines.find((m) => m[5].includes(`stroke="${BLUE}"`) && !m[5].includes('stroke-width="2.5"'));
  return red && blue ? { red: red.slice(1, 5).map(Number), blue: blue.slice(1, 5).map(Number) } : null;
}
const pictureProblem = (q, shape) => {
  const d = diagPair(svgs(q.show)[0] || ''); if (!d) return 'no red and blue diagonals in the picture';
  const mr = midOf(d.red), mb = midOf(d.blue); if (Math.hypot(mr[0] - mb[0], mr[1] - mb[1]) > 0.6) return 'the drawn diagonals do not cross at their middles';
  if ((shape === 'מלבן' || shape === 'ריבוע') && Math.abs(lenOf(d.red) - lenOf(d.blue)) > 0.6) return 'the drawn diagonals of a ' + shape + ' are not equal';
  return null;
};
O['dg-half'] = (q) => {
  const p = T(q.prompt); const len = nums(/אורכו (\d+) ס"מ/.exec(p)[0])[0]; const shape = /^ב(מלבן|ריבוע|מקבילית|מעוין)/.exec(p)[1];
  const bad = pictureProblem(q, shape); if (bad) return bad;
  const whole = /מה האורך של האלכסון הכחול/.test(p); const toBlue = /עד קצה האלכסון הכחול/.test(p); const toRed = /עד קצה האלכסון האדום/.test(p);
  if (whole + toBlue + toRed !== 1) return 'cannot tell what is asked: ' + p;
  if (shape === 'מקבילית' || shape === 'מעוין') return (toRed && q.answer === len / 2) || `ask is not derivable from the red diagonal alone in a ${shape}: ${p}`;
  return q.answer === (whole ? len : len / 2) || `${p} answer=${q.answer}`;
};
O['dg-steps'] = (q) => {
  const p = T(q.prompt); const shape = /^ב(מלבן|מעוין)/.exec(p)[1]; const [len, other] = nums(p.replace(/ס"מ/g, ' ')).slice(0);
  const bad = pictureProblem(q, shape); if (bad) return bad;
  const want = shape === 'מלבן' ? [len, len / 2] : [len / 2, other / 2];
  if (shape === 'מלבן' && !/האלכסון הכחול/.test(T(q.steps[0].prompt))) return 'step 1 of a rectangle should ask for the blue diagonal';
  return same(q.answer.slice(0, 2), want) || `${p} answer=${q.answer}`;
};
const SHAPE_PROPS = { מקבילית: [1, 0, 0], מלבן: [1, 1, 0], מעוין: [1, 0, 1], ריבוע: [1, 1, 1], דלתון: [0, 0, 1] };
O['dg-shape'] = (q) => {
  const p = T(q.prompt); const need = [p.includes('חוצים זה את זה'), p.includes('שווים באורכם'), p.includes('מאונכים')];
  const ok = idxs(q.options, (_, i) => { const pr = SHAPE_PROPS[opt(q, i)]; return pr && need.every((n, k) => !n || pr[k]); });
  return (ok.length === 1 && ok[0] === q.answer) || `shapes satisfying: ${ok.map((i) => opt(q, i))} answer=${opt(q, q.answer)}`;
};
const redDiag = (svg) => {
  const pts = polygonPts(svg); const r = lineByColor(svg, '#e53935'); if (!pts || !r) return null; const n = pts.length; const near = (x, y) => pts.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < 0.6);
  const a = near(r[0], r[1]), b = near(r[2], r[3]); if (a < 0 || b < 0 || a === b) return 'neither'; return (a - b + n) % n === 1 || (b - a + n) % n === 1 ? 'side' : 'diag';
};
O['dg-kind'] = (q) => { const k = redDiag(svgs(q.show)[0] || ''); if (!k) return 'no red segment'; const want = k === 'diag' ? 'אלכסון' : k === 'side' ? 'צלע של המצולע' : 'לא אלכסון ולא צלע'; return opt(q, q.answer) === want || `figure red is ${k}, answer ${opt(q, q.answer)}`; };
O['dg-which'] = (q) => { const ok = idxs(q.options, (o) => redDiag(svgs(o.pic)[0] || '') === 'diag'); return (ok.length === 1 && ok[0] === q.answer) || `diagonal options=${ok} answer=${q.answer}`; };
O['dg-multi'] = (q) => { const ok = idxs(q.options, (o) => redDiag(svgs(o.pic)[0] || '') === 'diag'); return (ok.length > 0 && same(ok, [...q.answer].sort((a, b) => a - b))) || `diagonal options=${ok} answer=${q.answer}`; };
O['dg-dr-all'] = (q) => { const n = q.data.shape.length; return q.data.goal.segs.length === n * (n - 3) / 2 || `n=${n} goal has ${q.data.goal.segs.length} segs`; };
O['dg-dr-vertex'] = (q) => { const n = q.data.shape.length; const v = q.data.marks[0]; if (!v || v.label || !q.data.shape.some((c) => c[0] === v.at[0] && c[1] === v.at[1])) return 'the marked point is missing, has a letter, or is not a corner'; return q.data.goal.segs.every((sg) => sg.some((_, k) => k % 2 === 0 && sg[k] === v.at[0] && sg[k + 1] === v.at[1])) && q.data.goal.segs.length === n - 3 || `n=${n}, ${q.data.goal.segs.length} diagonals from the marked corner`; };

// ---------- 111 fractions
const FR_NAMES = { חצי: [1, 2], שליש: [1, 3], רבע: [1, 4], חמישית: [1, 5], שישית: [1, 6], שביעית: [1, 7], שמינית: [1, 8], תשיעית: [1, 9], עשירית: [1, 10] };
const NUMW = { שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שש: 6, שבעה: 7, שבע: 7, שמונה: 8, תשעה: 9, תשע: 9, עשרה: 10, עשר: 10 };
const DENW = { חצאים: 2, שלישים: 3, רבעים: 4, חמישיות: 5, שישיות: 6, שביעיות: 7, שמיניות: 8, תשיעיות: 9, עשיריות: 10 };
const frParse = (w) => { if (FR_NAMES[w]) return FR_NAMES[w]; const m = /^(\S+) (\S+)$/.exec(w); return m && NUMW[m[1]] && DENW[m[2]] ? [NUMW[m[1]], DENW[m[2]]] : null; };
const fracOf = (s) => { const m = /(\d+)\/(\d+)/.exec(s); return m ? [+m[1], +m[2]] : null; };
O['fr-write'] = (q) => { const w = /נקרא "([^"]+)"/.exec(T(q.prompt))[1]; const f = frParse(w); if (!f) return 'unparsed name ' + w; return same(fracOf(opt(q, q.answer)), f) || `"${w}" answer ${opt(q, q.answer)}`; };
O['fr-words'] = (q) => { const f = fracOf(T(q.prompt)) || (q.data?.n ? [q.data.n, q.data.d] : null); if (!f) return 'no fraction source'; return same(frParse(opt(q, q.answer)), f) || `fraction ${f} answer label "${opt(q, q.answer)}"`; };
O['fr-cmp'] = (q) => {
  const [l, r] = T(q.show).split('?').map((s) => s.trim()); const fr = (s) => fracOf(s) || [num(s), 1]; const A = fr(l), B = fr(r);
  if (!(A[1] === B[1] || A[0] === B[0] || A[1] === 1 || B[1] === 1)) return `out of scope comparison ${l} ? ${r}`;
  const c = A[0] * B[1] - B[0] * A[1]; const want = c < 0 ? '<' : c === 0 ? '=' : '>'; return opt(q, q.answer) === want || `${l} ? ${r} answer "${opt(q, q.answer)}" want ${want}`;
};
O['fr-big'] = (q) => {
  const fs = q.options.map((_, i) => fracOf(opt(q, i))); const sn = fs.every((f) => f[0] === fs[0][0]), sd = fs.every((f) => f[1] === fs[0][1]); if (!sn && !sd) return 'mixed num & den ' + JSON.stringify(fs);
  const val = fs.map((f) => f[0] / f[1]); const t = /הגדול/.test(T(q.prompt)) ? Math.max(...val) : Math.min(...val); return (val.filter((v) => v === t).length === 1 && val[q.answer] === t) || `values ${val} answer=${q.answer}`;
};
O['fr-name'] = (q) => {
  const f = fracOf(opt(q, q.answer)); const lab = /aria-label="[^"]*?(\d+) (?:חלקים|עיגולים), (\d+)/.exec(q.show); const sv = svgs(q.show)[0] || '';
  if (!f || !lab) return `cannot read figure label: ${sv.slice(0, 120)}`; return (f[1] === +lab[1] && f[0] === +lab[2]) || `figure label ${lab.slice(1)} vs answer ${f}`;
};

// ---------- 112 area & perimeter
const cellsPerimeter = (cells, u) => { const s = new Set(cells.map((c) => `${c.x},${c.y}`)); let e = 0; for (const c of cells) for (const [dx, dy] of [[u, 0], [-u, 0], [0, u], [0, -u]]) if (!s.has(`${c.x + dx},${c.y + dy}`)) e++; return e; };
O['ap-grid'] = (q) => {
  const g = q.data.grid; const n = new Set(g.cells.map((c) => `${c.x},${c.y}`)).size; if (n !== g.cells.length) return 'duplicate cells'; const [k] = nums(T(q.prompt));
  const val = q.data.measure === 'area' ? n * k * k : cellsPerimeter(g.cells, g.unit) * k; return val === q.answer || `${q.data.measure} computed ${val} answer=${q.answer}`;
};
O['ap-same'] = (q) => {
  const per = q.data.grids.map((g) => cellsPerimeter(g.cells, g.unit)); const cnt = q.data.grids.map((g) => g.cells.length); if (!cnt.every((c) => c === cnt[0])) return 'different cell counts ' + cnt;
  const t = q.data.ask === 'max' ? Math.max(...per) : Math.min(...per); if (per.filter((p) => p === t).length !== 1) return `perimeters ${per} not unique for ${q.data.ask}`; return per.indexOf(t) === q.answer || `perimeters ${per} answer=${q.answer}`;
};
O['ap-rect'] = (q) => {
  const p = T(q.prompt); const ns = nums(p); const sq = p.startsWith('ריבוע'); const [a, b] = sq ? [ns[0], ns[0]] : ns; const isArea = p.includes('מה השטח'); const v = isArea ? a * b : 2 * (a + b);
  return v === q.answer || `${p} computed ${v} answer=${q.answer}`;
};
O['ap-fence'] = (q) => { const [A, F] = nums(T(q.prompt)); const s = Math.sqrt(A); if (!Number.isInteger(s)) return 'non-square area ' + A; return opt(q, q.answer).startsWith('כן') === (F >= 4 * s) || `A=${A} fence=${F} perimeter=${4 * s} answer=${opt(q, q.answer)}`; };
O['ap-missing'] = (q) => { const p = T(q.prompt); const [V, s] = nums(p); const want = p.startsWith('היקף') ? V / 2 - s : V / s; if (!Number.isInteger(want) || want <= 0) return `invalid ${want}: ${p}`; return want === q.answer || `${p} want ${want} answer=${q.answer}`; };
function figure(q) {
  const f = q.data.figure; const pts = polygonPts(svgs(q.show)[0]); const sc = f.scale; const n = pts.length; const sd = sidesOf(pts);
  return { pts, sc, n, sd, lens: sd.map((v) => (Math.abs(v[0]) + Math.abs(v[1])) / sc), eu: sd.map((v) => Math.hypot(...v) / sc), lab: new Map(f.sides.map((s) => [s.side, s.text])) };
}
O['ap-poly'] = (q) => {
  const F = figure(q); const p = T(q.prompt); const reg = /כל \d+ הצלעות שוות/.test(p);
  if (reg) { const e = F.eu; if (Math.max(...e) - Math.min(...e) > 0.03 * e[0]) return 'regular polygon is not equilateral in the drawing'; if (F.n !== nums(p)[0]) return `says ${nums(p)[0]} sides, drawing has ${F.n}`; }
  else for (const [i, t] of F.lab) if (t !== '' && Math.abs(F.eu[i] - t) > 0.06 * Math.max(1, t)) return `side ${i} labelled ${t} but drawn ${F.eu[i].toFixed(2)}`; let per; if (/כל \d+ הצלעות שוות/.test(p)) per = nums(p)[0] * nums(p)[1]; else if (F.lab.size === F.n) per = [...F.lab.values()].reduce((a, b) => a + b, 0); else return `not all sides labelled (${F.lab.size}/${F.n})`;
  return per === q.answer || `perimeter ${per} answer=${q.answer}`;
};
function rectilinear(q, flag) {
  // the teacher: area only of a rectangle, a square or a shape on a grid, so an L or a slotted shape is asked for its perimeter only
  if (q.data.measure !== 'perimeter' || !/ההיקף/.test(T(q.prompt)) || /שטח|סמ"ר|מ"ר/.test(T(q.prompt))) return `an L or U shape must ask for the perimeter only: ${T(q.prompt)}`;
  const F = figure(q);
  for (const [i, t] of F.lab) if (t !== '' && Math.abs(F.lens[i] - t) > 0.06 * Math.max(1, t)) return `side ${i} labelled ${t} but drawn ${F.lens[i].toFixed(2)}`;
  const area = Math.abs(area2(F.pts)) / 2 / F.sc / F.sc; const per = F.lens.reduce((a, b) => a + b, 0); const val = q.data.measure === 'area' ? area : per;
  if (Math.abs(val - q.answer) > 0.5) return `${q.data.measure} from drawing ${val.toFixed(2)} answer=${q.answer}`;
  let uh = 0, uv = 0; F.sd.forEach((v, i) => { if (!F.lab.has(i)) { if (Math.abs(v[1]) < 1e-6) uh++; else uv++; } });
  if (uh > 1 || uv > 1) flag('insufficient-labels', `${q.data.measure}: ${uh} unlabelled horizontal + ${uv} unlabelled vertical sides (${F.lab.size}/${F.n} labelled, no equal-side marks): symmetry must be assumed`);
  return true;
}
O['ap-ush'] = rectilinear; O['ap-lsh'] = rectilinear;

// ---------- word problems (113): recompute from the story's own numbers, by frame
const FRAMES = {
  bus: ([a, b, c]) => [a + b, a + b - c], orch: ([a, b, c]) => [a * b, a * b + c], bags: ([n, k, p]) => [n / k, (n / k) * p], cards: ([t, g, f]) => [t - g, (t - g) / f],
  sport: ([t, p, r]) => [t * p, (t * p) / r], stat: ([a, b, k]) => [a + b, (a + b) * k], park: ([s, o, i]) => [s - o, s - o + i], bake: ([t, k, s]) => [t * k, t * k - s],
  save: ([h, g, pr]) => [h + g, pr - (h + g)], field: ([g, b, k]) => [g + b, (g + b) / k], green: ([n, k, s]) => [n / k, n / k - s], run: ([l, len, goal]) => [l * len, goal - l * len],
  cine: ([r, s, sold]) => [r * s, r * s - sold], flwr: ([t, s, k]) => [t - s, (t - s) * k], sand: ([t, u, b]) => [t - u, (t - u) / b], lib: ([n, m, h]) => [n * m, h + n * m],
};
const wp = (q) => {
  const f = FRAMES[q.data.frame]; if (!f) return 'frame not in oracle: ' + q.data.frame;
  const [s1, s2] = f(q.data.nums); const story = T(q.show);
  for (const n of q.data.nums) if (!new RegExp(`(?<![\\d,])${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',?')}(?![\\d,])`).test(story)) return `number ${n} of the data is not in the story text`;
  if (![s1, s2].every((v) => Number.isInteger(v) && v > 0)) return `non-integer or non-positive step: ${s1}, ${s2}`;
  if (q.answer[0] !== s1 || q.answer[1] !== s2) return `steps should be ${s1}, ${s2}; answer=${q.answer}`;
  const lab = T(q.steps[2].options[q.answer[2]].label); const step2 = T(q.steps[1].prompt);
  const noun = (lab.replace(/[\d,]+/, '#').split(' ').slice(-1)[0] || '').replace(/[.]/, '');
  if (!nums(lab).includes(s2)) return `chosen sentence "${lab}" does not state ${s2}`;
  if (!(step2.includes(noun) || step2.includes(noun.replace(/ים$/, '')) || step2.includes(noun.replace(/ות$/, '')))) return `sentence unit "${noun}" is not what step 2 asks ("${step2}")`;
  return true;
};
O['wp-addsub'] = wp; O['wp-mul'] = wp; O['wp-div'] = wp;

// ---------- area & perimeter, steps types
O['ap-story'] = (q) => {
  const p = T(q.prompt); const [a, b] = nums(p); const area = a * b, per = 2 * (a + b);
  const wantPer = /כמה מטרים|גדר|הקפה|מקיפה|מסגרת/.test(p) && !/מ"ר/.test(p); if (/מ"ר/.test(p) && wantPer) return 'ambiguous: both m2 and perimeter words: ' + p;
  return (wantPer ? per : area) === q.answer || `${p} area=${area} per=${per} answer=${q.answer}`;
};
O['ap-sqs'] = (q) => { const p = T(q.prompt); const V = nums(p)[0]; const side = p.startsWith('היקף') ? V / 4 : Math.sqrt(V); if (!Number.isInteger(side)) return 'non-integer side'; const want = p.startsWith('היקף') ? [side, side * side] : [side, 4 * side]; return same(q.answer, want) || `${p} want ${want} answer=${q.answer}`; };
O['ap-fence2'] = (q) => {
  const [A, L] = nums(T(q.prompt)); const F = nums(T(q.steps[2].prompt))[0]; const w = A / L; if (!Number.isInteger(w)) return 'non-integer width'; const per = 2 * (w + L);
  return (same(q.answer.slice(0, 2), [w, per]) && T(q.steps[2].options[q.answer[2]].label) === (F >= per ? 'כן' : 'לא')) || `A=${A} L=${L} w=${w} per=${per} fence=${F} answer=${q.answer}`;
};

// ---------- angles: compass, counting, quadrilateral letters
const DIRS = { 'צפון': 0, 'צפון-מזרח': 45, 'מזרח': 90, 'דרום-מזרח': 135, 'דרום': 180, 'דרום-מערב': 225, 'מערב': 270, 'צפון-מערב': 315 };
const DIR_RE = 'צפון-מזרח|צפון-מערב|דרום-מזרח|דרום-מערב|צפון|דרום|מזרח|מערב';
O['an-compass'] = (q) => { const m = new RegExp(`כיוונים: (${DIR_RE}) ו(${DIR_RE})\\.`).exec(T(q.prompt)); if (!m) return 'unparsed ' + T(q.prompt); const d = Math.abs(DIRS[m[1]] - DIRS[m[2]]); return Math.min(d, 360 - d) === q.answer || `${m[1]}-${m[2]} answer=${q.answer}`; };
O['an-turn'] = (q) => {
  const m = new RegExp(`פונה ל(${DIR_RE})\\. \\S+ מסתובבת (\\d+)° (בכיוון|נגד כיוון) השעון`).exec(T(q.prompt)); if (!m) return 'unparsed ' + T(q.prompt);
  const d = (DIRS[m[1]] + (m[3] === 'בכיוון' ? 1 : -1) * +m[2] + 720) % 360; const name = Object.keys(DIRS).find((k) => DIRS[k] === d); return opt(q, q.answer) === name || `${m[1]} turn ${m[2]} ${m[3]} -> ${name}, answer ${opt(q, q.answer)}`;
};
const interior = (pts) => { const n = pts.length; const sgn = Math.sign(area2(pts)); return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]]; let ang = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI; ang *= -sgn; if (ang < 0) ang += 360; return ang; }); };
O['an-count'] = (q) => {
  const pts = polygonPts(svgs(q.show)[0] || ''); if (!pts) return 'no polygon'; const ang = interior(pts); const kind = (a) => (Math.abs(a - 90) < 1 ? 'right' : a < 89 ? 'acute' : a < 180 ? 'obtuse' : 'reflex');
  const want = T(q.prompt).includes('קהות') ? 'obtuse' : T(q.prompt).includes('חדות') ? 'acute' : 'right'; const cnt = ang.filter((a) => kind(a) === want).length;
  if (ang.some((a) => Math.abs(a - 90) >= 1 && Math.abs(a - 90) < 4)) return `an angle within 4 degrees of 90 in the drawing: ${ang.map((a) => a.toFixed(1))}`;
  return cnt === q.answer || `drawing angles ${ang.map((a) => a.toFixed(1))} want ${want}=${cnt} answer=${q.answer}`;
};
const WORD_HEX = { 'האדומה': '#e53935', 'הכחולה': '#1e6fd9', 'הירוקה': '#2e9d5b', 'הכתומה': '#f57c00' };
// corner index of every colour word of the picture's four big dots (null when the picture is not a quadrilateral with four coloured corners)
function cornersOfColors(q) {
  const svg = svgs(q.show)[0] || ''; const poly = polygonPts(svg); if (!poly || poly.length !== 4) return null;
  const at = {}; for (const c of circles(svg).filter((x) => x.r === 8)) at[c.fill] = poly.findIndex((v) => Math.hypot(v[0] - c.x, v[1] - c.y) < 0.1);
  return Object.values(at).length === 4 && Object.values(at).every((i) => i >= 0) && new Set(Object.values(at)).size === 4 ? at : null;
}
const namedCorners = (at, text) => [...T(text).matchAll(/ה(אדומה|כחולה|ירוקה|כתומה)/g)].map((m) => at[WORD_HEX[m[0]]]);
const sharesSide = (i, j) => i !== j && (j - i + 4) % 4 !== 2; // two corners of a quadrilateral share a side unless they face each other
O['an-adj'] = (q) => {
  const at = cornersOfColors(q); if (!at) return 'picture has no four coloured corners'; const [i] = namedCorners(at, q.prompt); if (i === undefined) return 'unparsed';
  const want = idxs(q.options, (_, k) => sharesSide(i, namedCorners(at, opt(q, k))[0])); return same(want, [...q.answer].sort((a, b) => a - b)) || `adjacent options ${want}, answer ${q.answer}`;
};
O['an-opp'] = (q) => {
  const at = cornersOfColors(q); if (!at) return 'picture has no four coloured corners'; const [i] = namedCorners(at, q.prompt); if (i === undefined) return 'unparsed';
  const j = namedCorners(at, opt(q, q.answer))[0]; return (j !== i && !sharesSide(i, j)) || `the chosen corner ${j} is not opposite corner ${i}`;
};
O['an-pairkind'] = (q) => {
  const at = cornersOfColors(q); if (!at) return 'picture has no four coloured corners'; const [i, j] = namedCorners(at, q.prompt); if (i === undefined || j === undefined) return 'unparsed';
  return opt(q, q.answer) === (sharesSide(i, j) ? 'סמוכות' : 'נגדיות') || `corners ${i},${j} answer ${opt(q, q.answer)}`;
};
O['an-pcount'] = (q) => {
  const poly = polygonPts(svgs(q.show)[0] || ''); if (!poly || poly.length !== 4) return 'no quadrilateral'; const n = poly.length; const sides = n; const all = n * (n - 1) / 2;
  const want = /סמוכות/.test(T(q.prompt)) ? sides : all - sides; return q.answer === want || `${T(q.prompt)} answer=${q.answer}, polygon says ${want}`;
};

// ---------- drawing questions: the stored expected answer must agree with the figure and the prompt
const inGrid = (g, x, y) => x >= 0 && y >= 0 && x <= g.cols && y <= g.rows;
const cls = (d) => (d < 89.5 ? 'acute' : d <= 90.5 ? 'right' : 'obtuse');
const touches = (s, P) => (s[0] === P[0] && s[1] === P[1]) || (s[2] === P[0] && s[3] === P[1]);
O['pp-dr-par'] = (q) => {
  const g = q.data.grid; const s = q.answer[0]; const f = q.data.fixed[0]; const fv = [f.b[0] - f.a[0], f.b[1] - f.a[1]]; const av = [s[2] - s[0], s[3] - s[1]]; const P = q.data.marks[0].at;
  return (fv[0] * av[1] - fv[1] * av[0] === 0 && touches(s, P) && inGrid(g, s[0], s[1]) && inGrid(g, s[2], s[3]) && Math.hypot(...av) >= Math.hypot(...fv) - 1e-9) || `example answer ${s} not parallel / through P / long enough / in grid (given ${JSON.stringify(f)} P=${P})`;
};
O['pp-dr-perp'] = (q) => {
  const g = q.data.grid; const s = q.answer[0]; const f = q.data.fixed[0]; const fv = [f.b[0] - f.a[0], f.b[1] - f.a[1]]; const av = [s[2] - s[0], s[3] - s[1]]; const P = q.data.marks[0].at;
  const onFixed = P[0] >= Math.min(f.a[0], f.b[0]) && P[0] <= Math.max(f.a[0], f.b[0]) && P[1] >= Math.min(f.a[1], f.b[1]) && P[1] <= Math.max(f.a[1], f.b[1]);
  return (fv[0] * av[0] + fv[1] * av[1] === 0 && touches(s, P) && onFixed && inGrid(g, s[0], s[1]) && inGrid(g, s[2], s[3])) || `example answer ${s} not perpendicular / through P / in grid (given ${JSON.stringify(f)} P=${P})`;
};
O['an-dr-arm'] = (q) => {
  const f = q.data.fixed[0]; const V = q.data.goal.vertex; const fixedArm = f.a[0] === V[0] && f.a[1] === V[1] ? [f.b[0] - V[0], f.b[1] - V[1]] : [f.a[0] - V[0], f.a[1] - V[1]]; const s = q.answer[0];
  const arm = s[0] === V[0] && s[1] === V[1] ? [s[2] - V[0], s[3] - V[1]] : [s[0] - V[0], s[1] - V[1]]; const c = sinCos(fixedArm, arm); const deg = (Math.acos(c.cos) * 180) / Math.PI;
  const want = /חדה/.test(T(q.prompt)) ? 'acute' : /קהה/.test(T(q.prompt)) ? 'obtuse' : 'right';
  return (cls(deg) === want && Math.abs(c.sin) > 1e-9 && touches(s, V) && inGrid(q.data.grid, s[0], s[1]) && inGrid(q.data.grid, s[2], s[3])) || `example arm angle ${deg.toFixed(1)} is ${cls(deg)}, prompt wants ${want}`;
};
O['an-dr-two'] = (q) => {
  const V = q.data.goal.vertex; const [a, b] = q.answer; const c = sinCos([a[2] - a[0], a[3] - a[1]], [b[2] - b[0], b[3] - b[1]]); const deg = (Math.acos(c.cos) * 180) / Math.PI;
  const want = /חדה/.test(T(q.prompt)) ? 'acute' : /קהה/.test(T(q.prompt)) ? 'obtuse' : 'right'; return (cls(deg) === want && touches(a, V) && touches(b, V)) || `example angle ${deg.toFixed(1)} want ${want}`;
};
O['dg-dr-square'] = (q) => {
  const f = q.data.fixed[0]; const M = q.data.marks[0].at; const mid = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]; if (mid[0] !== M[0] || mid[1] !== M[1]) return `M ${M} is not the midpoint ${mid}`;
  const sides = q.answer.map((s) => Math.hypot(s[2] - s[0], s[3] - s[1])); const dots = q.answer.map((s, i) => { const t = q.answer[(i + 1) % 4]; return (s[2] - s[0]) * (t[2] - t[0]) + (s[3] - s[1]) * (t[3] - t[1]); });
  return (sides.every((l) => Math.abs(l - sides[0]) < 1e-9) && dots.every((d) => d === 0) && q.answer.every((s) => inGrid(q.data.grid, s[0], s[1]) && inGrid(q.data.grid, s[2], s[3]))) || `answer is not a square inside the grid: sides ${sides}`;
};
O['dg-dr-rect'] = (q) => {
  const f = q.data.fixed[0]; if (f.a[0] === f.b[0] || f.a[1] === f.b[1]) return 'diagonal is axis-parallel (degenerate rectangle)';
  const xs = q.answer.flatMap((s) => [s[0], s[2]]), ys = q.answer.flatMap((s) => [s[1], s[3]]);
  return (Math.min(...xs) === Math.min(f.a[0], f.b[0]) && Math.max(...xs) === Math.max(f.a[0], f.b[0]) && Math.min(...ys) === Math.min(f.a[1], f.b[1]) && Math.max(...ys) === Math.max(f.a[1], f.b[1]) && q.answer.every((s) => inGrid(q.data.grid, s[0], s[1]) && inGrid(q.data.grid, s[2], s[3]))) || 'answer is not the bounding rectangle of the diagonal, or leaves the grid';
};
