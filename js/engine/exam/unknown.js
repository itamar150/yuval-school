// Exam station 108, מגדל הנעלם: finding the missing number. The unknown (always a box, never a letter) sits in every position; the way to it is the inverse operation, and the check is substituting.
import { ri, pick, ltr, num, fmt, withOptions, divisionAllowed } from './kit.js';

const BOX = '□';
const symbolFor = () => BOX;
const isWhole = (v) => Number.isInteger(v) && v >= 0;

// ---------- one operation, the unknown in any place ----------
// k is the known operand, x the answer. text() writes the equation, inverse() the way to find x, and
// same() what you get by doing the written operation instead of the inverse.
const FORMS = {
  add1: { text: (s, k, x) => `${s} + ${fmt(k)} = ${fmt(x + k)}`, inv: (k, x) => `${fmt(x + k)} − ${fmt(k)} = ${fmt(x)}`, same: (k, x) => x + 2 * k, nudge: 'בחיבור, החלקים ביחד נותנים את השלם. כשחסר חלק, מחסרים מהשלם את החלק שכבר ידוע.' },
  add2: { text: (s, k, x) => `${fmt(k)} + ${s} = ${fmt(k + x)}`, inv: (k, x) => `${fmt(k + x)} − ${fmt(k)} = ${fmt(x)}`, same: (k, x) => 2 * k + x, nudge: 'בחיבור, החלקים ביחד נותנים את השלם. כשחסר חלק, מחסרים מהשלם את החלק שכבר ידוע.' },
  sub1: { text: (s, k, x) => `${s} − ${fmt(k)} = ${fmt(x - k)}`, inv: (k, x) => `${fmt(x - k)} + ${fmt(k)} = ${fmt(x)}`, same: (k, x) => x - 2 * k, nudge: 'חסר המספר שממנו הורידו. אם הורדת ממנו מספר וקיבלת תוצאה, מה היה לפני שהורדת?' },
  sub2: { text: (s, k, x) => `${fmt(k)} − ${s} = ${fmt(k - x)}`, inv: (k, x) => `${fmt(k)} − ${fmt(k - x)} = ${fmt(x)}`, same: (k, x) => 2 * k - x, nudge: 'חסר המספר שהורדנו. מתחילים בשלם ומורידים ממנו את מה שנשאר, וכך מגלים כמה הורדנו.' },
  mul1: { text: (s, k, x) => `${s} × ${fmt(k)} = ${fmt(x * k)}`, inv: (k, x) => `${fmt(x * k)} : ${fmt(k)} = ${fmt(x)}`, same: (k, x) => x * k * k, nudge: 'בכפל, גורם כפול גורם נותן מכפלה. כשחסר גורם, מחלקים את המכפלה בגורם שידוע.' },
  mul2: { text: (s, k, x) => `${fmt(k)} × ${s} = ${fmt(k * x)}`, inv: (k, x) => `${fmt(k * x)} : ${fmt(k)} = ${fmt(x)}`, same: (k, x) => k * k * x, nudge: 'בכפל, גורם כפול גורם נותן מכפלה. כשחסר גורם, מחלקים את המכפלה בגורם שידוע.' },
  div1: { text: (s, k, x) => `${s} : ${fmt(k)} = ${fmt(x / k)}`, inv: (k, x) => `${fmt(x / k)} × ${fmt(k)} = ${fmt(x)}`, same: (k, x) => x / k / k, nudge: 'חילקו מספר וקיבלו תוצאה. כדי לדעת מה חילקו, מחזירים לאחור: כופלים את התוצאה במחלק.' },
  div2: { text: (s, k, x) => `${fmt(k)} : ${s} = ${fmt(k / x)}`, inv: (k, x) => `${fmt(k)} : ${fmt(k / x)} = ${fmt(x)}`, same: (k, x) => k * (k / x), nudge: 'חסר המחלק. אם מחלקים את השלם לחלקים שווים, אפשר לבדוק כמה פעמים התוצאה נכנסת בשלם.' },
};
const EXAMPLES = { add1: [30, 45], add2: [25, 60], sub1: [20, 85], sub2: [90, 35], mul1: [6, 14], mul2: [7, 12], div1: [5, 40], div2: [72, 8] };
const IS_ADDSUB = (f) => f.startsWith('add') || f.startsWith('sub');

// k and x for a form. Addition and subtraction use three numbers p + q = total, shaped by the tier.
function operands(rng, form, tier) {
  if (IS_ADDSUB(form)) {
    const p = tier === 1 ? 100 * ri(rng, 10, 900) : tier === 2 ? ri(rng, 1000, 99_999) : ri(rng, 10_000, 599_999);
    const q = tier === 1 ? 100 * ri(rng, 5, 400) : tier === 2 ? ri(rng, 100, 9999) : ri(rng, 1000, 399_999);
    const total = p + q;
    if (total >= 1_000_000) return null;
    if (form === 'add1' || form === 'add2') return rng() < 0.5 ? [p, q] : [q, p];
    if (form === 'sub1') return [q, total];
    return [total, p];
  }
  // N : □ = y is solved by dividing N by the printed y, and checked by dividing N by the answer: both are in the times table.
  if (form === 'div2') {
    const top = tier === 1 ? 9 : 12;
    const k = ri(rng, 2, top);
    const y = ri(rng, 2, top);
    return [k * y, y === k ? null : k];
  }
  // □ × k = N and □ : k = y are solved with N : k, so k is a single digit and N stays inside what the tier allows.
  const k = ri(rng, 2, 9);
  const [yLo, yTop] = tier === 1 ? [11, 99] : tier === 2 ? [12, 999] : [12, 9999];
  if (Math.floor(yTop / k) < yLo) return null;
  const y = ri(rng, yLo, Math.floor(yTop / k));
  return form.startsWith('mul') ? [k, y] : [k, k * y];
}

function pickOperands(rng, form, tier) {
  for (;;) {
    const ops = operands(rng, form, tier);
    if (!ops || ops.some((v) => v === null)) continue;
    if (form === 'sub1' && ops[1] - ops[0] < 1) continue;
    if (form === 'sub2' && ops[0] - ops[1] < 1) continue;
    return ops;
  }
}

// A bar picture: the whole above, its parts below, "?" where the unknown is.
function bar(form, k, x) {
  const box = (t) => `<div style="flex:1;border:2px solid currentColor;border-radius:.4rem;padding:.25rem .4rem;margin:.1rem">${t}</div>`;
  const row = (inner) => `<div style="display:flex">${inner}</div>`;
  const wrap = (whole, parts) => `<div dir="ltr" style="max-width:20rem;margin:.5rem auto;text-align:center">${row(box(whole))}${row(parts.map(box).join(''))}</div>`;
  const t = (n) => fmt(n);
  switch (form) {
    case 'add1': return wrap(t(x + k), ['?', t(k)]);
    case 'add2': return wrap(t(k + x), [t(k), '?']);
    case 'sub1': return wrap('?', [t(k), t(x - k)]);
    case 'sub2': return wrap(t(k), ['?', t(k - x)]);
    case 'mul1': case 'mul2': return wrap(t(x * k), Array.from({ length: Math.min(k, 4) }, () => '?').concat(k > 4 ? ['…'] : []));
    case 'div1': return wrap('?', Array.from({ length: Math.min(k, 4) }, () => t(x / k)).concat(k > 4 ? ['…'] : []));
    default: return wrap(t(k), [t(k / x), t(k / x), t(k / x), '…']);
  }
}

const checkLine = (form, k, x, sym) => `בדיקה: מציבים ${fmt(x)} במקום ${sym} ← ${ltr(FORMS[form].text(fmt(x), k, x))}. התוצאה מתאימה.`;
const exampleLines = (form, k, x) => `${ltr(FORMS[form].text(BOX, k, x))}<br>${ltr(FORMS[form].inv(k, x))}<br>${checkLine(form, k, x, BOX)}`;

function simpleQuestion(rng, tier, skill) {
  for (;;) {
    const form = pick(rng, Object.keys(FORMS));
    const [k, x] = pickOperands(rng, form, tier);
    const sym = symbolFor(rng, tier);
    const f = FORMS[form];
    const same = f.same(k, x);
    const [ek, ex2] = EXAMPLES[form];
    if (ek === k && ex2 === x) continue;
    const tag = form === 'sub2' || form === 'div2' ? 'unk-wrong-inverse' : 'unk-same-op';
    const shared = {
      key: `${skill}|${form}|${k}|${x}`,
      hints: [
        f.nudge,
        'הנה תמונה של התרגיל. ה-? הוא המספר שמחפשים:' + bar(form, k, x),
        `דוגמה: ${exampleLines(form, ek, ex2)}`,
      ],
    };
    if (skill === 'unk-simple') {
      return {
        ...shared, type: 'number', answer: x,
        misses: isWhole(same) && same !== x ? [{ value: same, tag }] : [],
        prompt: `כתבי את המספר שחסר במקום ה-${BOX}.`,
        show: ltr(f.text(sym, k, x)),
        solution: `<p>${ltr(f.text(sym, k, x))}</p><p>הפעולה ההפוכה: ${ltr(f.inv(k, x))}</p><p>${checkLine(form, k, x, sym)}</p>`,
      };
    }
    const wrongs = new Set([same, x + 10, Math.abs(x - 10), x * 10, x + 1].filter((v) => isWhole(v) && v !== x && v < 1_000_000));
    if (wrongs.size < 3) continue;
    const list = [...wrongs].slice(0, 3);
    const { options, answer } = withOptions(rng, { label: num(x) }, list.map((v) => ({ label: num(v), tag: v === same ? tag : undefined })));
    return {
      ...shared, type: 'choice', options, answer,
      prompt: `איזה מספר מתאים במקום ה-${BOX}? אפשר לבדוק כל מספר בהצבה.`,
      show: ltr(f.text(sym, k, x)),
      solution: `<p>${ltr(f.text(sym, k, x))}</p><p>הפעולה ההפוכה: ${ltr(f.inv(k, x))}</p><p>${checkLine(form, k, x, sym)}</p>`,
    };
  }
}
const simple = (rng, tier) => simpleQuestion(rng, tier, 'unk-simple');
const pickNumber = (rng, tier) => simpleQuestion(rng, tier, 'unk-pick');

// ---------- two steps: 3 × □ + 5 = 26 ----------
// c = result, a = the multiplier/divisor/addend, b = the extra. Undo the last operation first.
const TWO = {
  mulPlus: { text: (s, a, b, c) => `${a} × ${s} + ${fmt(b)} = ${fmt(c)}`, build: (a, x, b) => a * x + b, first: (a, b, c) => c - b, firstText: (a, b, c) => `${fmt(c)} − ${fmt(b)} = ${fmt(c - b)}`, second: (a, b, c) => `${fmt(c - b)} : ${a} = ${fmt((c - b) / a)}`, flow: (a, b) => [`× ${a}`, `+ ${fmt(b)}`], ex: [3, 7, 5] },
  mulMinus: { text: (s, a, b, c) => `${a} × ${s} − ${fmt(b)} = ${fmt(c)}`, build: (a, x, b) => a * x - b, first: (a, b, c) => c + b, firstText: (a, b, c) => `${fmt(c)} + ${fmt(b)} = ${fmt(c + b)}`, second: (a, b, c) => `${fmt(c + b)} : ${a} = ${fmt((c + b) / a)}`, flow: (a, b) => [`× ${a}`, `− ${fmt(b)}`], ex: [4, 9, 6] },
  divPlus: { text: (s, a, b, c) => `${s} : ${a} + ${fmt(b)} = ${fmt(c)}`, build: (a, x, b) => x / a + b, first: (a, b, c) => c - b, firstText: (a, b, c) => `${fmt(c)} − ${fmt(b)} = ${fmt(c - b)}`, second: (a, b, c) => `${fmt(c - b)} × ${a} = ${fmt((c - b) * a)}`, flow: (a, b) => [`: ${a}`, `+ ${fmt(b)}`], ex: [5, 8, 4] },
  addTimes: { text: (s, a, b, c) => `${fmt(b)} + ${a} × ${s} = ${fmt(c)}`, build: (a, x, b) => a * x + b, first: (a, b, c) => c - b, firstText: (a, b, c) => `${fmt(c)} − ${fmt(b)} = ${fmt(c - b)}`, second: (a, b, c) => `${fmt(c - b)} : ${a} = ${fmt((c - b) / a)}`, flow: (a, b) => [`× ${a}`, `+ ${fmt(b)}`], ex: [6, 4, 10] },
  bracketMul: { text: (s, a, b, c) => `(${s} + ${fmt(b)}) × ${a} = ${fmt(c)}`, build: (a, x, b) => (x + b) * a, first: (a, b, c) => c / a, firstText: (a, b, c) => `${fmt(c)} : ${a} = ${fmt(c / a)}`, second: (a, b, c) => `${fmt(c / a)} − ${fmt(b)} = ${fmt(c / a - b)}`, flow: (a, b) => [`+ ${fmt(b)}`, `× ${a}`], ex: [3, 5, 4], tier3: true },
  bracketDiv: { text: (s, a, b, c) => `(${s} − ${fmt(b)}) : ${a} = ${fmt(c)}`, build: (a, x, b) => (x - b) / a, first: (a, b, c) => c * a, firstText: (a, b, c) => `${fmt(c)} × ${a} = ${fmt(c * a)}`, second: (a, b, c) => `${fmt(c * a)} + ${fmt(b)} = ${fmt(c * a + b)}`, flow: (a, b) => [`− ${fmt(b)}`, `: ${a}`], ex: [4, 6, 5], tier3: true },
};
const arrows = (flow, from, to) => `<div class="num" dir="ltr" style="text-align:center;margin:.5rem 0">${from} → (${flow[0]}) → ? → (${flow[1]}) → ${to}</div>`;

function twoStep(rng, tier) {
  for (;;) {
    const name = pick(rng, Object.keys(TWO).filter((n) => tier === 3 || !TWO[n].tier3));
    const f = TWO[name];
    const a = tier === 2 ? ri(rng, 2, 9) : ri(rng, 3, 9);
    const x = tier === 2 ? ri(rng, 2, 60) : ri(rng, 12, 900);
    const b = tier === 2 ? ri(rng, 2, 60) : ri(rng, 10, 2000);
    const xx = name === 'divPlus' ? a * x : name === 'bracketDiv' ? a * x + b : x;
    const c = f.build(a, xx, b);
    if (!isWhole(c) || c >= 1_000_000 || xx >= 1_000_000) continue;
    if (name === 'mulMinus' && a * xx <= b) continue;
    // The way back, or the division written in the equation once the answer is in it, must follow the division rule (kit.js).
    const dividend = { mulPlus: a * xx, mulMinus: a * xx, addTimes: a * xx, bracketMul: c, divPlus: xx, bracketDiv: xx - b }[name];
    if (!divisionAllowed(dividend, a, tier)) continue;
    const sym = symbolFor(rng, tier);
    const [ea, eb, ec] = f.ex;
    if (ea === a && eb === b && ec === x) continue;
    const exX = name === 'divPlus' ? ea * ec : name === 'bracketDiv' ? ea * ec + eb : ec;
    const exC = f.build(ea, exX, eb);
    const first = f.first(a, b, c);
    const misses = first !== xx && isWhole(first) ? [{ value: first, tag: 'unk-one-step' }] : [];
    const eqText = f.text(sym, a, b, c);
    return {
      key: `unk-two|${name}|${a}|${xx}|${b}`, type: 'number', answer: xx, misses,
      prompt: `כתבי את המספר שחסר במקום ה-${BOX}. צריך כאן שני צעדים.`,
      show: ltr(eqText),
      hints: [
        'כדי להגיע אל הנעלם מבטלים את הפעולות בסדר הפוך: מה שנעשה אחרון מתבטל ראשון.',
        'המספר הנעלם עובר שתי פעולות ומגיע לתוצאה. כדי למצוא אותו חוזרים אחורה:' + arrows(f.flow(a, b), BOX, fmt(c)),
        `דוגמה: ${ltr(f.text(BOX, ea, eb, exC))}<br>${ltr(f.firstText(ea, eb, exC))}<br>${ltr(f.second(ea, eb, exC))}<br>בדיקה: מציבים ${exX} ומקבלים ${fmt(exC)}.`,
      ],
      solution: `<p>${ltr(eqText)}</p><p>צעד ראשון: ${ltr(f.firstText(a, b, c))}</p><p>צעד שני: ${ltr(f.second(a, b, c))}</p><p>בדיקה: מציבים ${fmt(xx)} ← ${ltr(f.text(fmt(xx), a, b, c))}. מתאים.</p>`,
    };
  }
}

// ---------- both sides: 45 + □ = 60 − 7 ----------
// a is the known number on the unknown's side, the other side is c op d. step() writes the last inverse step.
const BOTH = {
  addLeft: { text: (s, a, c, d) => `${fmt(a)} + ${s} = ${fmt(c)} − ${fmt(d)}`, right: (c, d) => c - d, x: (a, r) => r - a, rtext: (c, d) => `${fmt(c)} − ${fmt(d)} = ${fmt(c - d)}`, step: (a, r) => `${fmt(r)} − ${fmt(a)} = ${fmt(r - a)}`, ex: [45, 60, 7] },
  addRight: { text: (s, a, c, d) => `${s} + ${fmt(a)} = ${fmt(c)} + ${fmt(d)}`, right: (c, d) => c + d, x: (a, r) => r - a, rtext: (c, d) => `${fmt(c)} + ${fmt(d)} = ${fmt(c + d)}`, step: (a, r) => `${fmt(r)} − ${fmt(a)} = ${fmt(r - a)}`, ex: [30, 50, 14] },
  subLeft: { text: (s, a, c, d) => `${s} − ${fmt(a)} = ${fmt(c)} − ${fmt(d)}`, right: (c, d) => c - d, x: (a, r) => r + a, rtext: (c, d) => `${fmt(c)} − ${fmt(d)} = ${fmt(c - d)}`, step: (a, r) => `${fmt(r)} + ${fmt(a)} = ${fmt(r + a)}`, ex: [12, 40, 9] },
  subFrom: { text: (s, a, c, d) => `${fmt(a)} − ${s} = ${fmt(c)} − ${fmt(d)}`, right: (c, d) => c - d, x: (a, r) => a - r, rtext: (c, d) => `${fmt(c)} − ${fmt(d)} = ${fmt(c - d)}`, step: (a, r) => `${fmt(a)} − ${fmt(r)} = ${fmt(a - r)}`, ex: [90, 70, 15] },
  mulBoth: { text: (s, a, c, d) => `${fmt(a)} × ${s} = ${fmt(c)} × ${fmt(d)}`, right: (c, d) => c * d, x: (a, r) => r / a, rtext: (c, d) => `${fmt(c)} × ${fmt(d)} = ${fmt(c * d)}`, step: (a, r) => `${fmt(r)} : ${fmt(a)} = ${fmt(r / a)}`, ex: [6, 4, 15] },
  divLeft: { text: (s, a, c, d) => `${s} : ${fmt(a)} = ${fmt(c)} − ${fmt(d)}`, right: (c, d) => c - d, x: (a, r) => r * a, rtext: (c, d) => `${fmt(c)} − ${fmt(d)} = ${fmt(c - d)}`, step: (a, r) => `${fmt(r)} × ${fmt(a)} = ${fmt(r * a)}`, ex: [5, 30, 22], tier3: true },
};

function bothSides(rng, tier) {
  for (;;) {
    const name = pick(rng, Object.keys(BOTH).filter((n) => tier === 3 || !BOTH[n].tier3));
    const f = BOTH[name];
    const big = tier === 3;
    const times = name === 'mulBoth' || name === 'divLeft';
    const a = times ? ri(rng, 2, 9) : big ? ri(rng, 100, 9999) : ri(rng, 5, 99);
    const c = name === 'mulBoth' ? ri(rng, 2, big ? 60 : 12) : name === 'divLeft' ? ri(rng, 100, 999) : big ? ri(rng, 1000, 99_999) : ri(rng, 20, 200);
    const d = name === 'mulBoth' ? ri(rng, 2, big ? 99 : 30) : name === 'divLeft' ? ri(rng, 10, 99) : big ? ri(rng, 10, 999) : ri(rng, 2, 60);
    if (name !== 'mulBoth' && c < d) continue;
    const r = f.right(c, d);
    const x = f.x(a, r);
    if (!isWhole(x) || x < 1 || x >= 1_000_000) continue;
    if (name === 'mulBoth' && (x === c || x === d)) continue;
    if (times && !divisionAllowed(name === 'mulBoth' ? r : x, a, tier)) continue; // r : a to find x, or x : a = r once x is in
    const sym = symbolFor(rng, tier);
    const [ea, ec, ed] = f.ex;
    if (ea === a && ec === c && ed === d) continue;
    const er = f.right(ec, ed);
    const exX = f.x(ea, er);
    const one = f.x(a, c);
    const misses = isWhole(one) && one !== x && one > 0 ? [{ value: one, tag: 'unk-one-side' }] : [];
    const eqText = f.text(sym, a, c, d);
    return {
      key: `unk-both|${name}|${a}|${c}|${d}`, type: 'number', answer: x, misses,
      prompt: `כתבי את המספר שחסר במקום ה-${BOX}.`,
      show: ltr(eqText),
      hints: [
        'בשוויון יש שני צדדים והם שווים. קודם מחשבים את הצד שאין בו נעלם, כולל כל המספרים שבו. אחרי זה נשארת משוואה פשוטה.',
        `הצד שבלי נעלם שווה ${num(r)}. עכשיו חסר מספר אחד בצד השני:${ltr(f.text(BOX, a, c, d).split(' = ')[0] + ' = ' + fmt(r))}`,
        `דוגמה: ${ltr(f.text(BOX, ea, ec, ed))}<br>${ltr(f.rtext(ec, ed))}<br>${ltr(f.step(ea, er))}<br>בדיקה: מציבים ${fmt(exX)} ושני הצדדים שווים ${fmt(er)}.`,
      ],
      solution: `<p>${ltr(eqText)}</p><p>הצד שבלי נעלם: ${ltr(f.rtext(c, d))}</p><p>${ltr(f.step(a, r))}</p><p>בדיקה: ${ltr(f.text(fmt(x), a, c, d))}. שני הצדדים שווים ${num(r)}.</p>`,
    };
  }
}

export const learn = {
  text: `<p>כשחסר מספר בתרגיל, מחפשים אותו בעזרת <b>הפעולה ההפוכה</b>: חיבור וחיסור הפוכים זה לזה, וגם כפל וחילוק.</p>
    <p>למשל ${ltr(`${BOX} + 80,000 = 87,592`)}: אם הנעלם ועוד 80,000 נותנים 87,592, אז הנעלם הוא ${ltr('87,592 − 80,000 = 7,592')}.</p>
    <p>תמיד אפשר לבדוק: מציבים את התשובה במקום הנעלם, ובודקים שהתרגיל נכון.</p>`,
  figure: () => bar('add1', 80_000, 7592),
};

export const tips = {
  'unk-same-op': 'כדי למצוא את הנעלם לא עושים את הפעולה שכתובה, אלא את ההפוכה לה. בודקים בהצבה: האם כשמציבים את התשובה מתקבלת התוצאה שבתרגיל?',
  'unk-wrong-inverse': 'כשהנעלם הוא המחסר או המחלק, הפעולה ההפוכה היא אותה פעולה: אם 20 − □ = 5, מחסרים 20 − 5. כדאי לבדוק בהצבה.',
  'unk-one-step': 'בתרגיל דו-שלבי מבטלים שתי פעולות. עצרת אחרי הראשונה, ועוד פעולה אחת נשארה עד שהנעלם נשאר לבד.',
  'unk-one-side': 'בשוויון יש שני צדדים. קודם מחשבים את כל הצד שאין בו נעלם, כולל כל המספרים שבו, ורק אחר כך מחפשים את הנעלם.',
};

export const generators = [
  { skill: 'unk-simple', name: 'מציאת הנעלם', tiers: [1, 2, 3], make: simple },
  { skill: 'unk-pick', name: 'בחירת המספר החסר', tiers: [1, 2, 3], make: pickNumber },
  { skill: 'unk-two', name: 'נעלם בשני צעדים', tiers: [2, 3], make: twoStep },
  { skill: 'unk-both', name: 'נעלם בשוויון', tiers: [2, 3], make: bothSides },
];
