// Exam station 104, גן הראשוניים: prime and composite numbers. Identification only, no factorisation into primes.
// Traps on purpose: 1 is neither, 2 is an even prime, and 51, 57, 87, 91 look prime but are not.
import { ri, pick, sample, ltr, num, fmt, withOptions, exampleFor } from './kit.js';

const isPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const divisorsOf = (n) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const smallestFactor = (n) => { let d = 2; while (n % d !== 0) d++; return d; };
// An odd composite not ending in 5: the kind a quick glance takes for a prime (51, 57, 87, 91 ...).
const looksPrime = (n) => n > 1 && n % 2 === 1 && n % 5 !== 0 && !isPrime(n);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const PRIMES = (a, b) => range(a, b).filter(isPrime);
const COMPOSITES = (a, b) => range(a, b).filter((n) => n > 3 && !isPrime(n));
const LOOKS = (a, b) => range(a, b).filter(looksPrime);

export const learn = {
  text: `<p>מספר <b>ראשוני</b> מתחלק בדיוק בשני מספרים שונים: ב-1 ובעצמו. למשל ${ltr('13')}: המחלקים שלו הם ${ltr('1')} ו-${ltr('13')} בלבד.</p>
    <p>למספר <b>פריק</b> יש יותר משני מחלקים. למשל ${ltr('15')}: המחלקים שלו הם ${ltr('1, 3, 5, 15')}.</p>
    <p>המספר ${ltr('1')} הוא מקרה מיוחד: יש לו מחלק אחד בלבד, ולכן הוא <b>לא ראשוני ולא פריק</b>. והמספר ${ltr('2')} הוא ראשוני, אפילו שהוא זוגי.</p>`,
  figure: () => {
    const cells = range(1, 30).map((n) => {
      const style = isPrime(n) ? 'background:#2e9d5b;color:#fff;font-weight:700' : n === 1 ? 'background:#c9d7f0;color:#33415c' : 'background:#e8f1ff;color:#33415c';
      return `<div style="${style};border-radius:6px;padding:6px 0;text-align:center;font-family:Arial,sans-serif">${n}</div>`;
    });
    return `<div dir="ltr" style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;max-width:360px;margin:0 auto">${cells.join('')}</div>`;
  },
};

export const tips = {
  'pr-one': 'המספר 1 הוא לא ראשוני ולא פריק: יש לו מחלק אחד בלבד, ומספר ראשוני צריך בדיוק שני מחלקים שונים.',
  'pr-even': 'המספר 2 הוא ראשוני: המחלקים שלו הם 1 ו-2 בלבד. הוא המספר הזוגי היחיד שהוא ראשוני. כל שאר הזוגיים פריקים, כי הם מתחלקים גם ב-2.',
  'pr-looks': 'יש מספרים שנראים ראשוניים אבל אינם: 51 מתחלק ב-3, 57 ב-3, 87 ב-3 ו-91 ב-7. לפני שמחליטים, בדקי את המחלקים הקטנים: 2, 3, 5, 7.',
  'pr-neither': 'רק המספר 1 הוא לא ראשוני ולא פריק. כל מספר אחר שגדול מ-1 הוא או ראשוני או פריק.',
  'pr-big-factor': 'מחפשים את המחלק הקטן ביותר שגדול מ-1. בדקי לפי הסדר 2, 3, 5, 7, ועצרי במחלק הראשון שמתאים.',
  'pr-one-divisor': 'המספר 1 מחלק כל מספר, ולכן הוא לא מראה שהמספר פריק. מחפשים מחלק שגדול מ-1.',
  'pr-next-self': 'מבקשים ראשוני שגדול מהמספר שבשאלה, לא שווה לו.',
};

const RULES = '<p>כללי התחלקות שיעזרו: ב-2 מתחלק מספר שנגמר בספרה זוגית. ב-3 מתחלק מספר שסכום הספרות שלו מתחלק ב-3. ב-5 מתחלק מספר שנגמר ב-0 או ב-5. ב-7 ובמספרים גדולים יותר בודקים לפי לוח הכפל.</p>';
const DEFINITION = 'מספר ראשוני מתחלק רק ב-1 ובעצמו, כלומר יש לו בדיוק שני מחלקים. למספר פריק יש יותר משני מחלקים.';

// ---------- prime, composite, or neither: one number ----------
const ONE_RANGE = { 1: [1, 40], 2: [2, 100], 3: [50, 150] };
const TRAPS = [2, 49, 51, 57, 63, 69, 77, 87, 91, 93, 119, 133, 143];
const KINDS = [{ label: 'ראשוני' }, { label: 'פריק' }, { label: 'לא ראשוני ולא פריק' }];
const EXAMPLE_PAIRS = [{ c: 21, p: 3, q: 7, prime: 13 }, { c: 33, p: 3, q: 11, prime: 17 }, { c: 35, p: 5, q: 7, prime: 23 }];

function primeOrComposite(rng, tier) {
  const [lo, hi] = ONE_RANGE[tier];
  let n;
  if (tier === 1 && rng() < 0.12) n = pick(rng, [1, 2]);
  else if (tier === 2 && rng() < 0.06) n = 1;
  else if (tier >= 2 && rng() < 0.4) n = pick(rng, TRAPS.filter((t) => (t >= lo && t <= hi) || (tier === 2 && t === 2)));
  else n = ri(rng, lo, hi);
  const kind = n === 1 ? 2 : isPrime(n) ? 0 : 1;
  const options = KINDS.map((o, i) => ({ ...o }));
  if (n === 1) { options[0].tag = 'pr-one'; options[1].tag = 'pr-neither'; }
  else {
    options[2].tag = 'pr-neither';
    if (n === 2) options[1].tag = 'pr-even';
    if (looksPrime(n)) options[0].tag = 'pr-looks';
  }
  const ds = divisorsOf(n);
  const list = ltr(ds.map(fmt).join(', '));
  const ex = EXAMPLE_PAIRS.find((e) => e.c !== n && e.prime !== n);
  const factor = kind === 1 ? smallestFactor(n) : 0;
  const reason = n === 1
    ? `<p>המחלקים של ${num(1)}: ${list}. יש לו מחלק אחד בלבד, ולכן הוא לא ראשוני וגם לא פריק.</p>`
    : kind === 0
      ? `<p>המחלקים של ${num(n)}: ${list}. יש בדיוק שני מחלקים, ולכן הוא <b>ראשוני</b>${n === 2 ? ' (ואפילו זוגי)' : ''}.</p>`
      : `<p>המחלקים של ${num(n)}: ${list}. יש יותר משני מחלקים, למשל ${ltr(`${factor} × ${fmt(n / factor)} = ${fmt(n)}`)}, ולכן הוא <b>פריק</b>.</p>`;
  return {
    key: `pr-one|${n}`, type: 'choice', options, answer: kind,
    prompt: `המספר ${num(n)} הוא...`, show: '',
    hints: [
      `${DEFINITION} נסי למצוא מספר אחר, חוץ מ-1 ומהמספר עצמו, שמחלק אותו ללא שארית.`,
      'בדקי את המחלקים הקטנים לפי הסדר: 2, 3, 5, 7.' + RULES,
      `דוגמה: ${num(ex.c)} מתחלק גם ב-${ex.p}, כי ${ltr(`${ex.p} × ${ex.q} = ${ex.c}`)}. יש לו יותר משני מחלקים, ולכן הוא פריק. לעומתו ${num(ex.prime)} לא מתחלק באף מספר חוץ מ-1 ומעצמו, ולכן הוא ראשוני.`,
    ],
    solution: reason,
  };
}

// ---------- mark all the primes (several answers) ----------
const MULTI_SPEC = {
  1: { count: 6, primes: [2, 3], low: 2, high: 30, looks: 0 },
  2: { count: 7, primes: [2, 4], low: 2, high: 100, looks: 1 },
  3: { count: 8, primes: [3, 4], low: 20, high: 150, looks: 2 },
};

function markPrimes(rng, tier) {
  const spec = MULTI_SPEC[tier];
  for (;;) {
    const primeCount = ri(rng, spec.primes[0], spec.primes[1]);
    const nums = new Set(sample(rng, PRIMES(spec.low, spec.high), primeCount));
    if (tier === 3 && rng() < 0.3) nums.add(1);
    if (tier >= 2 && rng() < 0.25) nums.add(2);
    const looksCount = tier === 1 ? 0 : ri(rng, 1, spec.looks + (tier === 2 ? 1 : 0));
    for (const n of sample(rng, LOOKS(Math.max(spec.low, 21), spec.high), looksCount)) nums.add(n);
    const pool = COMPOSITES(spec.low, spec.high);
    let guard = 0;
    while (nums.size < spec.count && guard++ < 60) nums.add(pick(rng, pool));
    const sorted = [...nums].sort((a, b) => a - b).slice(0, spec.count);
    const rights = sorted.filter(isPrime);
    if (sorted.length < spec.count || !rights.length || rights.length === sorted.length) continue;
    const options = sorted.map((n) => (n === 1 ? { label: fmt(n), tag: 'pr-one' } : looksPrime(n) ? { label: fmt(n), tag: 'pr-looks' } : { label: fmt(n) }));
    const sets = [['9, 11, 15, 17, 21', '9 מתחלק ב-3, 15 ב-3 וגם ב-5, ו-21 ב-3. הם פריקים. רק 11 ו-17 ראשוניים.'], ['8, 23, 25, 29, 33', '8 זוגי, 25 מתחלק ב-5, ו-33 ב-3. הם פריקים. רק 23 ו-29 ראשוניים.'], ['14, 31, 35, 37, 39', '14 זוגי, 35 מתחלק ב-5, ו-39 ב-3. הם פריקים. רק 31 ו-37 ראשוניים.']];
    const ex = sets.find(([text]) => !text.split(', ').some((x) => sorted.includes(Number(x)))) || sets[0];
    return {
      key: `pr-multi|${sorted.join('.')}`, type: 'multi', options,
      answer: sorted.map((n, i) => (isPrime(n) ? i : -1)).filter((i) => i >= 0),
      prompt: 'סמני את כל המספרים הראשוניים.', show: '',
      hints: [
        `${DEFINITION} בדקי כל מספר בנפרד, ואל תדלגי על מספר שנראה ראשוני.`,
        'התחילי בזוגיים ובמספרים שנגמרים ב-5, ואחר כך בדקי את השאר: האם הם מתחלקים ב-3 או ב-7?' + RULES,
        `דוגמה: מתוך ${ltr(ex[0])}: ${ex[1]}`,
      ],
      solution: `<p>${sorted.map((n) => {
        const ds = divisorsOf(n);
        return `${num(n)}: מחלקים ${ltr(ds.map(fmt).join(', '))} — ${n === 1 ? 'מחלק אחד, לא ראשוני' : isPrime(n) ? 'ראשוני' : 'פריק'}`;
      }).join('<br>')}</p>`,
    };
  }
}

// ---------- why is it composite? "91 is composite because it divides by ..." ----------
const WHY_RANGE = { 1: [8, 40], 2: [20, 100], 3: [50, 150] };
const WHY_EXAMPLES = [{ n: 28, d: 4, q: 7 }, { n: 45, d: 5, q: 9 }, { n: 33, d: 3, q: 11 }];

function whyComposite(rng, tier) {
  const [lo, hi] = WHY_RANGE[tier];
  const pool = tier === 1 ? COMPOSITES(lo, hi) : rng() < 0.5 ? LOOKS(lo, hi) : COMPOSITES(lo, hi);
  const n = pick(rng, pool);
  const d = pick(rng, divisorsOf(n).filter((x) => x > 1 && x < n));
  const candidates = range(2, Math.min(14, n - 1)).filter((x) => n % x !== 0);
  const wrongs = sample(rng, candidates, 3).map((x) => ({ label: fmt(x) }));
  const { options, answer } = withOptions(rng, { label: fmt(d) }, wrongs);
  const ex = WHY_EXAMPLES.find((e) => e.n !== n && e.d !== d);
  return {
    key: `pr-why|${n}|${d}`, type: 'choice', options, answer,
    prompt: `המספר ${num(n)} הוא מספר פריק, כי הוא מתחלק ב...`, show: '',
    hints: [
      'למספר פריק יש מחלק נוסף, חוץ מ-1 ומהמספר עצמו. בדקי כל אפשרות: האם היא מחלקת את המספר ללא שארית?',
      'כדי לבדוק אפשרות, כפלי אותה במספרים עוקבים (פעם אחת, פעמיים, שלוש פעמים...) ובדקי אם מגיעים בדיוק למספר.' + RULES,
      `דוגמה: ${num(ex.n)} פריק כי הוא מתחלק ב-${ex.d}: ${ltr(`${ex.d} × ${ex.q} = ${ex.n}`)}. מספר שאינו מחלק, כמו 6 עבור ${num(ex.n)}, לא מראה שהמספר פריק.`,
    ],
    solution: `<p>${ltr(`${fmt(d)} × ${fmt(n / d)} = ${fmt(n)}`)}, ולכן ${num(n)} מתחלק ב-${fmt(d)}. יש לו מחלק נוסף חוץ מ-1 ומעצמו, ולכן הוא פריק.</p>`,
  };
}

// ---------- the smallest divisor above 1 (a number) ----------
function leastDivisor(rng, tier) {
  const [lo, hi] = WHY_RANGE[tier];
  const n = pick(rng, tier === 2 ? [...LOOKS(lo, hi), ...LOOKS(lo, hi), ...COMPOSITES(lo, hi)] : [...LOOKS(lo, hi), ...COMPOSITES(lo, hi)]);
  const p = smallestFactor(n);
  const misses = [{ value: n / p, tag: 'pr-big-factor' }, { value: 1, tag: 'pr-one-divisor' }].filter((m, i, a) => m.value !== p && a.findIndex((x) => x.value === m.value) === i);
  return {
    key: `pr-least|${n}`, type: 'number', answer: p, misses,
    prompt: `מהו המחלק הקטן ביותר של ${num(n)} שגדול מ-1?`, show: '',
    hints: [
      'בדקי את המחלקים לפי הסדר מהקטן לגדול: 2, 3, 4, 5... והמחלק הראשון שמצאת הוא התשובה.',
      'ב-2 מתחלק מספר שנגמר בספרה זוגית. ב-3 מתחלק מספר שסכום הספרות שלו מתחלק ב-3. ב-5 מתחלק מספר שנגמר ב-0 או ב-5. אם אף אחד לא מתאים, נסי 7, 11, 13.',
      exampleFor([
        { of: [35, 5], text: `דוגמה: המחלק הקטן ביותר של ${num(35)} שגדול מ-1: 2 לא מחלק (35 אי-זוגי), 3 לא מחלק (3+5=8), 4 לא, 5 מחלק כי ${ltr('5 × 7 = 35')}. התשובה: 5.` },
        { of: [91, 7], text: `דוגמה: המחלק הקטן ביותר של ${num(91)} שגדול מ-1: 2 לא מחלק (91 אי-זוגי), 3 לא מחלק (9+1=10), 4, 5 ו-6 לא, 7 מחלק כי ${ltr('7 × 13 = 91')}. התשובה: 7.` },
      ], [n, p]),
    ],
    solution: `<p>${ltr(`${fmt(p)} × ${fmt(n / p)} = ${fmt(n)}`)}, ולכן ${p} מחלק את ${num(n)}.${p === 2 ? '' : ` אף מספר קטן יותר (מ-2 עד ${fmt(p - 1)}) לא מחלק אותו.`} המחלק הקטן ביותר הוא <b>${p}</b>.</p>`,
  };
}

// ---------- the next prime ----------
const NEXT_RANGE = { 1: [2, 30], 2: [10, 100], 3: [90, 140] };
const nextPrimeAfter = (n) => { let k = n + 1; while (!isPrime(k)) k++; return k; };
const NEXT_EXAMPLES = [20, 32, 44];

function nextPrime(rng, tier) {
  const [lo, hi] = NEXT_RANGE[tier];
  let n = ri(rng, lo, hi);
  if (tier === 3) for (let t = 0; t < 8 && nextPrimeAfter(n) - n < 6; t++) n = ri(rng, lo, hi);
  const answer = nextPrimeAfter(n);
  const between = range(n + 1, answer - 1);
  const misses = [...between.filter(looksPrime).map((value) => ({ value, tag: 'pr-looks' })), ...(isPrime(n) ? [{ value: n, tag: 'pr-next-self' }] : [])];
  const step = (k) => (k === answer ? `${num(k)} — ראשוני` : k % 2 === 0 ? `${num(k)} — זוגי, מתחלק ב-2` : `${num(k)} — מתחלק ב-${smallestFactor(k)}`);
  const exN = NEXT_EXAMPLES.find((e) => e !== n && nextPrimeAfter(e) !== answer);
  const exAns = nextPrimeAfter(exN);
  return {
    key: `pr-next|${n}`, type: 'number', answer, misses,
    prompt: `מהו המספר הראשוני הקטן ביותר שגדול מ-${num(n)}?`, show: '',
    hints: [
      'בדקי את המספרים אחד אחרי השני, החל מהמספר שבא אחרי המספר שבשאלה. עצרי במספר הראשון שהוא ראשוני.',
      'זוגיים (חוץ מ-2) אף פעם לא ראשוניים, ולכן אפשר לדלג עליהם. בשאר בדקי 3, 5, 7.' + RULES,
      `דוגמה: הראשוני הקטן ביותר שגדול מ-${num(exN)}. ${range(exN + 1, exAns).map((k) => (k === exAns ? `${num(k)} לא מתחלק באף מספר חוץ מ-1 ומעצמו` : k % 2 === 0 ? `${num(k)} זוגי` : `${num(k)} מתחלק ב-${smallestFactor(k)}`)).join('; ')}. התשובה: ${num(exAns)}.`,
    ],
    solution: `<p>${between.concat(answer).map(step).join('<br>')}</p><p>הראשוני הבא אחרי ${num(n)} הוא <b>${fmt(answer)}</b>.</p>`,
  };
}

// ---------- which sentence is true? ----------
const TRUE_SENTENCES = [
  () => ({ id: 't1', text: 'המספר 2 הוא מספר ראשוני, אפילו שהוא זוגי.', why: 'ל-2 יש בדיוק שני מחלקים: 1 ו-2.' }),
  () => ({ id: 't2', text: 'המספר 1 אינו ראשוני וגם אינו פריק.', why: 'ל-1 יש מחלק אחד בלבד.' }),
  () => ({ id: 't3', text: 'לכל מספר פריק יש יותר משני מחלקים.', why: 'זו ההגדרה של מספר פריק.' }),
  () => ({ id: 't6', text: 'כל מספר ראשוני שגדול מ-2 הוא מספר אי-זוגי.', why: 'מספר זוגי שגדול מ-2 מתחלק גם ב-2, ולכן הוא פריק.' }),
  () => ({ id: 't7', text: 'למספר ראשוני יש בדיוק שני מחלקים.', why: 'זו ההגדרה של מספר ראשוני.' }),
  (rng, tier) => { const p = pick(rng, PRIMES(11, hiOf(tier))); return { id: 't4', param: p, text: `המספר ${fmt(p)} הוא מספר ראשוני.`, why: `המחלקים של ${fmt(p)} הם 1 ו-${fmt(p)} בלבד.` }; },
  (rng, tier) => { const l = pick(rng, LOOKS(tier === 1 ? 21 : 49, hiOf(tier))); const f = smallestFactor(l); return { id: 't5', param: l, text: `המספר ${fmt(l)} הוא מספר פריק.`, why: `${fmt(l)} מתחלק ב-${f}: ${f} × ${fmt(l / f)} = ${fmt(l)}.` }; },
];
const FALSE_SENTENCES = [
  () => ({ id: 'f1', tag: 'pr-one', text: 'המספר 1 הוא מספר ראשוני.', why: 'ל-1 יש מחלק אחד בלבד, ומספר ראשוני צריך שני מחלקים.' }),
  () => ({ id: 'f2', tag: 'pr-even', text: 'המספר 2 הוא מספר פריק, כי הוא זוגי.', why: 'ל-2 יש רק שני מחלקים, 1 ו-2, ולכן הוא ראשוני.' }),
  () => ({ id: 'f3', tag: 'pr-even', text: 'כל המספרים הזוגיים הם מספרים פריקים.', why: 'המספר 2 זוגי והוא ראשוני.' }),
  () => ({ id: 'f5', tag: 'pr-looks', text: 'כל המספרים האי-זוגיים הם מספרים ראשוניים.', why: '9 אי-זוגי אבל מתחלק ב-3, ולכן הוא פריק.' }),
  () => ({ id: 'f6', text: 'למספר ראשוני יש שלושה מחלקים.', why: 'למספר ראשוני יש בדיוק שני מחלקים.' }),
  () => ({ id: 'f7', tag: 'pr-one', text: 'המספר 1 הוא מספר פריק.', why: 'ל-1 יש מחלק אחד בלבד, ולא יותר משניים.' }),
  () => ({ id: 'f8', tag: 'pr-even', text: 'אין אף מספר ראשוני שהוא זוגי.', why: 'המספר 2 הוא ראשוני וזוגי.' }),
  (rng, tier) => { const l = pick(rng, LOOKS(tier === 1 ? 21 : 49, hiOf(tier))); const f = smallestFactor(l); return { id: 'f4', param: l, tag: 'pr-looks', text: `המספר ${fmt(l)} הוא מספר ראשוני.`, why: `${fmt(l)} מתחלק ב-${f}: ${f} × ${fmt(l / f)} = ${fmt(l)}.` }; },
  (rng, tier) => { const c = pick(rng, COMPOSITES(10, hiOf(tier)).filter((x) => x % 2 === 0)); return { id: 'f9', param: c, text: `המספר ${fmt(c)} הוא מספר ראשוני.`, why: `${fmt(c)} זוגי, ולכן הוא מתחלק גם ב-2.` }; },
];
const hiOf = (tier) => (tier === 1 ? 40 : tier === 3 ? 150 : 100);
const sentenceId = (s) => (s.param ? `${s.id}:${s.param}` : s.id);

function whichSentence(rng, tier) {
  for (;;) {
    const right = pick(rng, TRUE_SENTENCES)(rng, tier);
    const wrongs = sample(rng, FALSE_SENTENCES, 3).map((f) => f(rng, tier));
    if (new Set(wrongs.map((w) => w.text)).size < 3) continue;
    const { options, answer } = withOptions(rng, { label: right.text }, wrongs.map((w) => (w.tag ? { label: w.text, tag: w.tag } : { label: w.text })));
    return {
      key: `pr-claim|${sentenceId(right)}|${wrongs.map(sentenceId).sort().join(',')}`, type: 'choice', options, answer,
      prompt: 'איזה משפט נכון?', show: '',
      hints: [
        'בדקי כל משפט בנפרד. כדי להראות שמשפט לא נכון מספיק למצוא דוגמה אחת שסותרת אותו.',
        `${DEFINITION} המספר 1 הוא מקרה מיוחד: יש לו מחלק אחד בלבד.`,
        `דוגמה: המשפט "כל המספרים שנגמרים ב-5 הם ראשוניים" לא נכון, כי ${num(15)} נגמר ב-5 אבל מתחלק גם ב-3.`,
      ],
      solution: `<p>המשפט הנכון: ${right.text} ${right.why}</p><p>${wrongs.map((w) => `${w.text} לא נכון. ${w.why}`).join('<br>')}</p>`,
    };
  }
}

export const generators = [
  { skill: 'pr-one', name: 'ראשוני או פריק', tiers: [1, 2, 3], make: primeOrComposite },
  { skill: 'pr-multi', name: 'סימון כל הראשוניים', tiers: [1, 2, 3], make: markPrimes },
  { skill: 'pr-why', name: 'למה המספר פריק', tiers: [1, 2, 3], make: whyComposite },
  { skill: 'pr-least', name: 'המחלק הקטן ביותר', tiers: [2, 3], make: leastDivisor },
  { skill: 'pr-next', name: 'הראשוני הבא', tiers: [1, 2, 3], make: nextPrime },
  { skill: 'pr-claim', name: 'איזה משפט על ראשוניים נכון', tiers: [1, 2, 3], make: whichSentence },
];
