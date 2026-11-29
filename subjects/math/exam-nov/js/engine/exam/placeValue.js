// Exam station 101, מכרה הערכים: the decimal structure, numbers up to 1,000,000.
// Not the first world's forms (words <-> digits, value of a digit, build from digits, neighbours, ordering,
// sequences, column addition): here numbers are taken apart, regrouped and compared by their parts.
import * as V from '../visuals.js';
import { ri, pick, sample, shuffle, ltr, num, fmt, withOptions, exampleFor, PLACE_OF } from './kit.js';

// The place table of the first world, with a class of its own so the exam world can make its column names readable (css/style.css).
const placeTable = (n, hiPos) => V.placeTable(n, hiPos).replace('class="pv-table"', 'class="pv-table pv-table-exam"');

export const learn = {
  text: `<p>כל ספרה במספר עומדת במקום, והמקום קובע את הערך שלה: יחידות, עשרות, מאות, אלפים, עשרות אלפים, מאות אלפים.</p>
    <p>כל 10 יחידות עוברות למקום העשרות, כל 10 עשרות עוברות למקום המאות, כל 10 מאות עוברות למקום האלפים, וכך הלאה.</p>
    <p>כשאין כלום במקום מסוים כותבים שם <b>0</b>. למשל ${ltr('40,000 + 300 + 7 = 40,307')}.</p>
    <p><b>ספרת המאות</b> היא רק הספרה שבמקום המאות. <b>מספר המאות</b> הוא כמה מאות שלמות יש בכל המספר.</p>`,
  figure: () => placeTable(40307),
};

const PLACE_COUNT = ['יחידות', 'עשרות', 'מאות', 'אלפים', 'עשרות אלפים', 'מאות אלפים'];
const unit = (pos) => 10 ** pos;
// An expanded form shown under the question: smaller and allowed to wrap, so it fits a phone.
const formShow = (text) => ltr(text).replace('class="num"', 'class="num form"');
const partsOf = (n) => String(n).split('').map((ch, i, a) => ({ pos: a.length - 1 - i, d: Number(ch) })).filter((p) => p.d > 0);
const valuesOf = (n) => partsOf(n).map((p) => p.d * unit(p.pos));
const formOf = (values) => values.slice().sort((a, b) => b - a).map(fmt).join(' + ');

// A number of `len` digits with `nonzero` non-zero digits, and at least one zero between them (like 40,307).
function gappyNumber(rng, len, nonzero) {
  for (;;) {
    const at = new Set([len - 1, ...sample(rng, [...Array(len - 1).keys()], nonzero - 1)]);
    const lowest = Math.min(...at);
    let gap = false;
    for (let p = lowest + 1; p < len - 1; p++) if (!at.has(p)) gap = true;
    if (!gap) continue;
    let n = 0;
    at.forEach((p) => { n += ri(rng, 1, 9) * unit(p); });
    return n;
  }
}

// The place-value table with a "?" in every empty place, so the zeros are the thing to notice.
function gapTable(n) {
  const ds = String(n).split('');
  const cols = ds.map((d, i) => {
    const pos = ds.length - 1 - i;
    return `<div class="pv-col${d === '0' ? ' hi' : ''}"><div class="pv-name">${V.PLACE_NAMES[pos]}</div><div class="pv-digit">${d === '0' ? '?' : d}</div></div>`;
  });
  return `<div class="pv-table pv-table-exam" dir="ltr">${cols.join('')}</div>`;
}

const ZERO_EXAMPLES = [
  { of: [5028], text: `דוגמה: ${ltr('5,000 + 20 + 8')} = ${num(5028)}. אין מאות, ולכן במקום המאות כותבים 0.` },
  { of: [30406], text: `דוגמה: ${ltr('30,000 + 400 + 6')} = ${num(30406)}. אין אלפים ואין עשרות, ולכן בשני המקומות האלה כותבים 0.` },
];
const zeroExample = (n) => exampleFor(ZERO_EXAMPLES, [n]);

// ---------- compose from an expanded form ----------
function compose(rng, tier) {
  const [len, nonzero] = pick(rng, tier === 1 ? [[4, 3]] : tier === 2 ? [[5, 3], [5, 4], [6, 3]] : [[6, 4], [6, 5], [6, 3]]);
  const n = gappyNumber(rng, len, nonzero);
  const values = valuesOf(n);
  const shown = tier === 3 ? shuffle(rng, values) : values;
  const s = String(n);
  const wrong = new Set([Number(s.replace(/0/g, ''))]);
  for (let i = 0; i < s.length; i++) if (s[i] === '0') wrong.add(Number(s.slice(0, i) + s.slice(i + 1)));
  wrong.delete(n);
  return {
    key: `pv-compose|${n}`, type: 'number', answer: n,
    prompt: 'כתבי את המספר שמתאים לפירוק.',
    show: formShow(shown.map(fmt).join(' + ')),
    misses: [...wrong].map((value) => ({ value, tag: 'zero-gap' })),
    hints: [
      'כל חלק בפירוק שייך למקום אחר. כתבי כל חלק במקום שלו, ובמקום שבו אין חלק — כתבי 0.',
      'הנה המקומות. הסימן ? מראה מקום שאין בו חלק בפירוק. מה כותבים שם?' + gapTable(n),
      zeroExample(n),
    ],
    solution: placeTable(n) + `<p>${ltr(shown.map(fmt).join(' + '))} = ${num(n)}. המקומות שבהם אין חלק מקבלים 0.</p>`,
  };
}

// ---------- choose the right expanded form ----------
function pickForm(rng, tier) {
  const n = gappyNumber(rng, tier === 1 ? 4 : tier === 2 ? 5 : 6, tier === 3 ? 4 : 3);
  const vals = valuesOf(n);
  const parts = partsOf(n);
  const label = (list) => ltr(formOf(list));
  const down = () => { const k = ri(rng, 1, vals.length - 1); const v = vals.slice(); v[k] = Math.max(1, v[k] / 10); return { v, tag: 'zero-gap' }; };
  const up = () => { const k = ri(rng, 1, vals.length - 1); const v = vals.slice(); v[k] *= 10; return { v, tag: 'pv-place' }; };
  const swap = () => {
    const [i, j] = sample(rng, parts.map((_, k) => k), 2);
    const v = vals.slice();
    v[i] = parts[j].d * unit(parts[i].pos);
    v[j] = parts[i].d * unit(parts[j].pos);
    return { v, tag: 'pv-swap' };
  };
  const rightLabel = label(vals);
  const wrongs = [];
  for (let tries = 0; tries < 60 && wrongs.length < 3; tries++) {
    const w = pick(rng, [down, up, swap])();
    const text = label(w.v);
    if (w.v.reduce((x, y) => x + y, 0) !== n && text !== rightLabel && !wrongs.some((x) => x.label === text)) wrongs.push({ label: text, tag: w.tag });
  }
  const { options, answer } = withOptions(rng, { label: rightLabel }, wrongs);
  return {
    key: `pv-pick|${n}`, type: 'choice', options, answer,
    prompt: `איזה פירוק מתאים למספר ${num(n)}?`, show: '',
    hints: [
      'בפירוק כל ספרה מוכפלת בערך של המקום שלה. בדקי כל אפשרות: האם הסכום שלה הוא המספר?',
      'הנה המקומות של המספר. כל ספרה שאינה 0 נותנת חלק אחד בפירוק:' + placeTable(n),
      zeroExample(n),
    ],
    solution: placeTable(n) + `<p>הפירוק הנכון: ${rightLabel}</p>`,
  };
}

// ---------- regrouping: "3 tens of thousands + 12 hundreds + 5 ones" ----------
const countText = (pos, count) => `${count} ${PLACE_COUNT[pos]}`;
function regroup(rng, tier) {
  for (;;) {
    const size = tier === 1 ? 2 : 3;
    const positions = sample(rng, [0, 1, 2, 3, 4, 5].slice(0, tier === 1 ? 4 : 6), size).sort((a, b) => b - a);
    const big = tier === 3 ? sample(rng, positions, 2) : [pick(rng, positions)];
    const items = positions.map((pos) => ({ pos, count: big.includes(pos) ? ri(rng, 10, tier === 3 ? 39 : 19) : ri(rng, 2, 9) }));
    const n = items.reduce((a, it) => a + it.count * unit(it.pos), 0);
    if (n >= 1_000_000 || n < 1000) continue;
    const lost = items.reduce((a, it) => a + (it.count % 10) * unit(it.pos), 0);
    const glued = Number(items.map((it) => it.count).join(''));
    const misses = [lost, glued].filter((v, i, a) => v !== n && a.indexOf(v) === i).map((value) => ({ value, tag: 'regroup' }));
    const shown = tier === 3 ? shuffle(rng, items) : items;
    const example = items.find((it) => big.includes(it.pos));
    return {
      key: `pv-regroup|${items.map((it) => `${it.pos}:${it.count}`).join(',')}`, type: 'number', answer: n,
      prompt: 'כתבי את המספר שמתקבל.',
      show: `<span class="words">${shown.map((it) => countText(it.pos, it.count)).join(' + ')}</span>`,
      misses,
      hints: [
        'כשיש 10 או יותר מאותו מקום, אפשר להמיר: 10 מאות הן אלף אחד, 10 עשרות הן מאה אחת, וכן הלאה.',
        `מצאי את הערך של כל חלק: למשל ${countText(example.pos, example.count)} שווים ${num(example.count * unit(example.pos))}. חשבי כך כל חלק, ורק אז חברי.`,
        exampleFor([
          { of: [1403], text: `דוגמה: ${countText(2, 14)} + ${countText(0, 3)} = ${num(1400)} + ${num(3)} = ${num(1403)}.` },
          { of: [2150], text: `דוגמה: ${countText(3, 2)} + ${countText(1, 15)} = ${num(2000)} + ${num(150)} = ${num(2150)}.` },
        ], [n]),
      ],
      solution: `<p>${items.map((it) => `${countText(it.pos, it.count)} = ${num(it.count * unit(it.pos))}`).join('<br>')}</p><p>ביחד: ${num(n)}</p>`,
    };
  }
}

// ---------- how many whole hundreds are in 34,200? ----------
// "6318 | 4": the digits from a place leftwards, a bar, and what is to the right of that place.
const splitOf = (n, pos) => {
  const cut = String(n).length - pos;
  return `<p class="num" dir="ltr">${String(n).slice(0, cut)} | ${String(n).slice(cut) || '–'}</p>`;
};
const WHOLE = { 1: ['עשרות שלמות', 'העשרות', 'השלמות'], 2: ['מאות שלמות', 'המאות', 'השלמות'], 3: ['אלפים שלמים', 'האלפים', 'השלמים'] };
function wholes(rng, tier) {
  const pos = tier === 1 ? 2 : pick(rng, tier === 2 ? [1, 2, 3] : [1, 2, 3]);
  const len = tier === 1 ? 4 : tier === 2 ? 5 : 6;
  for (;;) {
    const n = ri(rng, 10 ** (len - 1), 10 ** len - 1);
    const rest = n % unit(pos);
    if (tier === 1 && rest !== 0 && rng() < 0.5) continue;
    if (n % unit(pos + 1) === 0 && tier > 1) continue;
    const answer = Math.floor(n / unit(pos));
    const digit = answer % 10;
    const misses = [{ value: digit, tag: 'digit-vs-count' }];
    if (rest > 0) misses.push({ value: answer + 1, tag: 'round-up' });
    const [what, name, whole] = WHOLE[pos];
    const split = splitOf(n, pos);
    // the method is shown on another number, never on the question's own
    const sample0 = [63_184, 25_907].find((s) => s !== n && Math.floor(s / unit(pos)) !== answer);
    return {
      key: `pv-wholes|${pos}|${n}`, type: 'number', answer, misses,
      prompt: `כמה ${what} יש במספר ${num(n)}?`, show: '',
      hints: [
        `מספר ${name} הוא כמה פעמים ${num(unit(pos))} נכנס במספר. את מה שנשאר לא סופרים, כי מבקשים רק שלמים.`,
        `מפרידים בקו את ספרת ${name} ואת הספרות שמשמאלה מהספרות שמימין לה. מה שבצד שמאל הוא מספר ${what}. למשל ב-${fmt(sample0)}:` + splitOf(sample0, pos),
        exampleFor([
          { of: [7450, 74], text: `דוגמה: ב-${fmt(7450)} יש 74 מאות שלמות (${fmt(7400)}), ונשארו 50. ספרת המאות היא 4, אבל מספר המאות הוא 74.` },
          { of: [52380, 523], text: `דוגמה: ב-${fmt(52380)} יש 523 מאות שלמות (${fmt(52300)}), ונשארו 80. ספרת המאות היא 3, אבל מספר המאות הוא 523.` },
        ], [n, answer]),
      ],
      solution: split + `<p>מספר ${name} ${whole} הוא <b>${fmt(answer)}</b>. ספרת ${name} היא רק ${digit}.</p>`,
    };
  }
}

// ---------- change one digit: by how much did the number grow? ----------
function change(rng, tier) {
  for (;;) {
    const len = tier === 1 ? 4 : tier === 2 ? 5 : 6;
    const pos = tier === 1 ? ri(rng, 0, 2) : tier === 2 ? ri(rng, 1, 4) : ri(rng, 1, len - 1);
    const n = ri(rng, 10 ** (len - 1), 10 ** len - 1);
    const d = Math.floor(n / unit(pos)) % 10;
    const grow = tier < 3 || rng() < 0.5;
    const lo = pos === len - 1 ? 1 : 0;
    const choices = [];
    for (let e = lo; e <= 9; e++) if (grow ? e > d : e < d) choices.push(e);
    if (!choices.length) continue;
    const e = pick(rng, choices);
    const answer = Math.abs(e - d) * unit(pos);
    const misses = [Math.abs(e - d), e * unit(pos)].filter((v, i, a) => v !== answer && a.indexOf(v) === i).map((value) => ({ value, tag: 'change-digit' }));
    return {
      key: `pv-change|${n}|${pos}|${e}`, type: 'number', answer, misses,
      prompt: `במספר ${num(n)} החליפי את הספרה <b>${d}</b> שבמקום ${PLACE_OF[pos]} בספרה <b>${e}</b>. בכמה ${grow ? 'גדל' : 'קטן'} המספר?`, show: '',
      hints: [
        'ספרה שמחליפים משנה את המספר לפי הערך של המקום שלה, לא לפי הספרה עצמה.',
        'הנה המקומות. מה הערך של הספרה הישנה במקום המסומן, ומה הערך של הספרה החדשה?' + placeTable(n, pos),
        exampleFor([
          { of: [3562, 300], text: `דוגמה: במספר ${num(3562)} מחליפים 5 ב-8 במקום המאות. הערך החדש הוא ${num(800)}, הישן ${num(500)}, וההפרש הוא ${num(300)} — לא 3.` },
          { of: [47190, 6000], text: `דוגמה: במספר ${num(47190)} מחליפים 7 ב-1 במקום האלפים. הערך החדש הוא ${num(1000)}, הישן ${num(7000)}, וההפרש הוא ${num(6000)} — לא 6.` },
        ], [n, answer]),
      ],
      solution: placeTable(n, pos) + `<p>הערך הישן: ${num(d * unit(pos))}. הערך החדש: ${num(e * unit(pos))}.</p><p>${ltr(`${fmt(Math.max(d, e) * unit(pos))} − ${fmt(Math.min(d, e) * unit(pos))} = ${fmt(answer)}`)}</p>`,
    };
  }
}

// ---------- which written forms equal the number? (several answers) ----------
// counts[p] is how many of place p. A form is written "31 אלפים + 2 מאות + 5 יחידות".
const formText = (counts) => counts.map((c, p) => (c ? { p, c } : null)).filter(Boolean).reverse().map(({ p, c }) => countText(p, c)).join(' + ');
const valueOfCounts = (counts) => counts.reduce((a, c, p) => a + c * unit(p), 0);
const noOnes = (counts) => counts.every((c) => c !== 1);

function forms(rng, tier) {
  for (;;) {
    const n = ri(rng, 12_000, 99_999);
    const total = tier === 2 ? 4 : 5; // every option here means regrouping a whole number in her head
    const digits = String(n).split('').reverse().map(Number);
    const rights = new Map();
    for (let tries = 0; tries < 40 && rights.size < (tier === 3 ? 3 : 2); tries++) {
      const counts = digits.slice();
      for (let b = ri(rng, 1, 2); b > 0; b--) {
        const p = ri(rng, 1, counts.length - 1);
        if (counts[p] > 0) { counts[p] -= 1; counts[p - 1] += 10; }
      }
      if (noOnes(counts)) rights.set(formText(counts), counts);
    }
    if (rights.size < (tier === 3 ? 3 : 2)) continue;
    const wrongs = new Map();
    const baseList = [...rights.values()];
    for (let tries = 0; tries < 60 && wrongs.size < total - rights.size; tries++) {
      const counts = pick(rng, baseList).slice();
      const p = ri(rng, 0, counts.length - 1);
      const how = ri(rng, 0, 2);
      if (how === 0) counts[p] += pick(rng, [1, -1, 2]);
      else if (how === 1 && p > 0) { counts[p - 1] += counts[p]; counts[p] = 0; }
      else counts[p] += 10;
      if (counts.some((c) => c < 0) || !noOnes(counts) || valueOfCounts(counts) === n || valueOfCounts(counts) >= 1_000_000) continue;
      if (!rights.has(formText(counts))) wrongs.set(formText(counts), counts);
    }
    if (rights.size + wrongs.size < total) continue;
    const all = shuffle(rng, [...[...rights].map(([text, counts]) => ({ text, counts, ok: true })), ...[...wrongs].map(([text, counts]) => ({ text, counts, ok: false }))]);
    return {
      key: `pv-forms|${n}`, type: 'multi',
      options: all.map((o) => (o.ok ? { label: o.text } : { label: o.text, tag: 'regroup' })),
      answer: all.map((o, i) => (o.ok ? i : -1)).filter((i) => i >= 0),
      prompt: `אילו מהביטויים שווים למספר ${num(n)}? סמני את כולם.`, show: '',
      hints: [
        'כל ביטוי אפשר לחשב: כמה שווה כל חלק? ביחד, האם יוצא בדיוק המספר?',
        'המירי חלקים גדולים לערך שלהם. למשל 12 מאות הן 1,200.',
        `דוגמה: ${countText(3, 5)} + ${countText(1, 20)} = ${num(5000)} + ${num(200)} = ${num(5200)}.`,
      ],
      solution: `<p>${all.map((o) => `${o.text} = ${num(valueOfCounts(o.counts))} ${o.ok ? '✓' : '✗'}`).join('<br>')}</p>`,
    };
  }
}

// ---------- packing: whole boxes and what is left over (two answers) ----------
const THINGS = [
  { thing: 'חרוזים', one: 'חרוז אחד', them: 'אותם', box: 'שקיות', full: 'מלאות', each: 'אחת' }, { thing: 'כרטיסים', one: 'כרטיס אחד', them: 'אותם', box: 'קופסאות', full: 'מלאות', each: 'אחת' },
  { thing: 'מדבקות', one: 'מדבקה אחת', them: 'אותן', box: 'מעטפות', full: 'מלאות', each: 'אחת' }, { thing: 'ספרים', one: 'ספר אחד', them: 'אותם', box: 'ארגזים', full: 'מלאים', each: 'אחד' },
];
function pack(rng, tier) {
  const t = pick(rng, THINGS);
  const size = tier === 1 ? 100 : pick(rng, tier === 2 ? [10, 100, 1000] : [100, 1000]);
  for (;;) {
    const n = ri(rng, tier === 1 ? 1000 : 10_000, tier === 3 ? 999_999 : 99_999);
    const q = Math.floor(n / size);
    const r = n % size;
    if (r === 0) continue;
    const top = String(q % 10);
    const demo = [38_172, 26_405].find((d) => d !== n);
    return {
      key: `pv-pack|${size}|${n}`, type: 'pair', labels: [`${t.box} ${t.full}`, `${t.thing} שנשארו`], answer: [q, r],
      misses: [{ value: [r, q], tag: 'swap-pair' }, { value: [Number(top), r], tag: 'digit-vs-count' }],
      prompt: `יש ${fmt(n)} ${t.thing}. אורזים ${t.them} ב${t.box} של ${fmt(size)} ${t.thing} בכל ${t.each}. כמה ${t.box} ${t.full} יהיו, וכמה ${t.thing} יישארו?`, show: '',
      hints: [
        `כל אחת מהאריזות מכילה ${fmt(size)}. שואלים כמה פעמים ${fmt(size)} נכנס ב-${fmt(n)}, ומה נשאר.`,
        `הספרות שמשמאל למקום ה${size === 10 ? 'עשרות' : size === 100 ? 'מאות' : 'אלפים'} הן מספר האריזות המלאות, ומה שמימין הוא השארית. למשל אם ארזו ${fmt(demo)} בקבוצות של ${fmt(size)}:` + `<p class="num" dir="ltr">${String(demo).slice(0, String(demo).length - Math.log10(size))} | ${String(demo).slice(String(demo).length - Math.log10(size))}</p>`,
        exampleFor([
          { of: [7450, 74], text: 'דוגמה: 7,450 חרוזים ב-100 בכל שקית: 74 שקיות מלאות ו-50 חרוזים נשארים.' },
          { of: [32650, 326], text: 'דוגמה: 32,650 חרוזים ב-100 בכל שקית: 326 שקיות מלאות ו-50 חרוזים נשארים.' },
        ], [n, q]),
      ],
      solution: `<p class="num" dir="ltr">${String(n).slice(0, String(n).length - Math.log10(size))} | ${String(n).slice(String(n).length - Math.log10(size))}</p><p>${q} ${t.box} ${t.full}, ${r === 1 ? `${t.one.endsWith('אחת') ? 'ונשארה' : 'ונשאר'} ${t.one}` : `ונשארו ${r} ${t.thing}`}.</p>`,
    };
  }
}

// ---------- two expanded forms: write both, then say which number is bigger (steps) ----------
function compareForms(rng) {
  for (;;) {
    const a = gappyNumber(rng, 6, ri(rng, 3, 4));
    const parts = partsOf(a);
    const k = ri(rng, 1, parts.length - 1);
    const b = a - parts[k].d * unit(parts[k].pos) + parts[k].d * unit(parts[k].pos + (rng() < 0.5 ? 1 : -1));
    if (b === a || b < 100_000 || b >= 1_000_000 || String(b).length !== 6 || valuesOf(b).length !== valuesOf(a).length) continue;
    const fa = formOf(valuesOf(a));
    const fb = formOf(valuesOf(b));
    if (fa === fb) continue;
    return {
      key: `pv-cmp|${a}|${b}`, type: 'steps',
      steps: [
        { prompt: 'כתבי את המספר הראשון.', type: 'number' },
        { prompt: 'כתבי את המספר השני.', type: 'number' },
        { prompt: 'איזה מספר גדול יותר?', type: 'choice', options: [{ label: 'הראשון' }, { label: 'השני' }] },
      ],
      answer: [a, b, a > b ? 0 : 1],
      prompt: 'שני מספרים כתובים בפירוק. כתבי כל אחד מהם בספרות, ואז בחרי את הגדול.',
      show: `<p>הראשון: ${formShow(fa)}</p><p>השני: ${formShow(fb)}</p>`,
      hints: [
        'קודם הרכיבי כל מספר בנפרד, ושימי 0 בכל מקום שאין בו חלק.',
        'כשיש שני מספרים באותו אורך, משווים משמאל לימין עד המקום הראשון שבו הספרות שונות.',
        `דוגמה: ${num(40307)} ו-${num(43007)} — הספרות זהות עד המאות, ושם 3 גדול מ-0, ולכן ${num(43007)} גדול יותר.`,
      ],
      solution: `<p>הראשון: ${num(a)}</p><p>השני: ${num(b)}</p><p>${a > b ? 'הראשון' : 'השני'} גדול יותר.</p>`,
    };
  }
}

export const generators = [
  { skill: 'pv-compose', name: 'הרכבה מפירוק', tiers: [1, 2, 3], make: compose },
  { skill: 'pv-pick', name: 'בחירת הפירוק הנכון', tiers: [1, 2, 3], make: pickForm },
  { skill: 'pv-regroup', name: 'פריטה בין מקומות', tiers: [1, 2, 3], make: regroup },
  { skill: 'pv-wholes', name: 'כמה שלמים יש במספר', tiers: [1, 2, 3], make: wholes },
  { skill: 'pv-change', name: 'שינוי ספרה', tiers: [1, 2, 3], make: change },
  { skill: 'pv-forms', name: 'כתיבות שוות למספר', tiers: [2, 3], make: forms },
  { skill: 'pv-pack', name: 'אריזה ושארית', tiers: [1, 2, 3], make: pack },
  { skill: 'pv-cmp', name: 'השוואת פירוקים', tiers: [3], make: compareForms },
];
