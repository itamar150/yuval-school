// Exam station 113, נמל המשימות: two-step word problems. Each question has three steps:
// the number of step 1, the number of step 2, and the choice of the complete answer sentence.
// 16 story frames. Every number is built so that both steps come out whole and positive, and every count in
// the text is at least 2, so no plural noun is ever written after a count of one.
import { ri, pick, shuffle, ltr, fmt, divisionAllowed } from './kit.js';

export const learn = {
  text: `<p>בבעיה בשני שלבים אי אפשר לענות על השאלה בבת אחת. קודם מוצאים מספר שחסר (שלב 1), ורק איתו עונים על השאלה (שלב 2).</p>
    <p>בסוף כותבים <b>תשובה מלאה</b>: משפט שאומר מה מצאנו, עם המספר ועם היחידה, למשל "בספרייה יש עכשיו 180 ספרים".</p>
    <p>אם יש בסיפור מספר שלא צריך כדי לענות על השאלה, משאירים אותו בצד.</p>`,
};

const CALC = { '+': (a, b) => a + b, '−': (a, b) => a - b, '−r': (a, b) => b - a, '×': (a, b) => a * b, '÷': (a, b) => a / b };
const ALT = { '+': ['−'], '−': ['+'], '−r': ['+', '−'], '×': ['+', '−'], '÷': ['−', '+'] };
const divisorsOf = (n, lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo).filter((k) => n % k === 0);

// Each frame: x, y, z are the three numbers. Step 1 = x o1 y. Step 2 = s1 o2 z ('−r' is z − s1).
const FRAMES = [
  {
    id: 'bus', skill: 'wp-addsub', ops: ['+', '−'], unit: 'תלמידים', wrongUnit: 'מושבים',
    nums: (rng, big) => { const x = ri(rng, big ? 25 : 15, big ? 70 : 40); const y = ri(rng, big ? 20 : 10, big ? 60 : 30); return [x, y, ri(rng, 5, Math.min(big ? 90 : 40, x + y - 8))]; },
    story: (x, y, z) => [`באוטובוס שיצא לטיול עלו בתחנה הראשונה ${x} תלמידים, ובתחנה השנייה עלו עוד ${y} תלמידים.`, `בחניון ירדו ${z} תלמידים כדי לקנות שתייה.`],
    ask: 'כמה תלמידים נשארו באוטובוס?', q1: 'כמה תלמידים עלו לאוטובוס בסך הכול?',
    say: (n, u) => `באוטובוס נשארו ${n} ${u}.`, extra: (v) => `הנסיעה לטיול נמשכת ${v} שעות.`, range: [2, 6],
  },
  {
    id: 'save', skill: 'wp-addsub', ops: ['+', '−r'], unit: 'ש"ח', wrongUnit: 'חודשים',
    nums: (rng, big) => { const x = ri(rng, big ? 60 : 30, big ? 200 : 90); const y = ri(rng, big ? 40 : 20, big ? 150 : 60); return [x, y, x + y + ri(rng, big ? 20 : 10, big ? 90 : 40)]; },
    story: (x, y, z) => [`אורי חוסך לקורקינט שעולה ${z} ש"ח.`, `בקופת החיסכון שלו יש ${x} ש"ח, וסבתא נתנה לו עוד ${y} ש"ח.`],
    ask: 'כמה ש"ח עוד חסרים לו?', q1: 'כמה כסף יש לאורי עכשיו?',
    say: (n, u) => `לאורי חסרים עוד ${n} ${u}.`, extra: (v) => `אורי הולך לחוג ${v} ימים בשבוע.`, range: [2, 5],
  },
  {
    id: 'park', skill: 'wp-addsub', ops: ['−', '+'], unit: 'מכוניות', wrongUnit: 'חניות',
    nums: (rng, big) => { const x = ri(rng, big ? 60 : 30, big ? 150 : 70); return [x, ri(rng, big ? 15 : 8, big ? 50 : 25), ri(rng, big ? 10 : 5, big ? 60 : 30)]; },
    story: (x, y, z) => [`בחניון היו ${x} מכוניות.`, `יצאו ${y} מכוניות, ואחר כך נכנסו ${z} מכוניות.`],
    ask: 'כמה מכוניות יש עכשיו בחניון?', q1: 'כמה מכוניות נשארו אחרי שיצאו?',
    say: (n, u) => `בחניון יש עכשיו ${n} ${u}.`, extra: (v) => `החניון פתוח ${v} שעות ביום.`, range: [8, 12],
  },
  {
    id: 'bake', skill: 'wp-mul', ops: ['×', '−'], unit: 'עוגיות', wrongUnit: 'מגשים',
    nums: (rng, big) => { const x = ri(rng, big ? 5 : 3, big ? 12 : 7); const y = ri(rng, big ? 12 : 6, big ? 24 : 12); return [x, y, ri(rng, 8, x * y - 8)]; },
    story: (x, y, z) => [`במאפייה אפו ${x} מגשים, ובכל מגש ${y} עוגיות.`, `עד הצהריים נמכרו ${z} עוגיות.`],
    ask: 'כמה עוגיות נשארו?', q1: 'כמה עוגיות נאפו בסך הכול?',
    say: (n, u) => `במאפייה נשארו ${n} ${u}.`, extra: (v) => `המאפייה פתוחה ${v} שעות ביום.`, range: [6, 12],
  },
  {
    id: 'lib', skill: 'wp-mul', ops: ['×', '+'], unit: 'ספרים', wrongUnit: 'ארגזים',
    nums: (rng, big) => [ri(rng, big ? 3 : 2, big ? 9 : 6), ri(rng, big ? 12 : 6, big ? 25 : 12), ri(rng, big ? 120 : 40, big ? 400 : 120)],
    story: (x, y, z) => [`בספרייה של בית הספר היו ${z} ספרים.`, `הגיעו ${x} ארגזים חדשים, ובכל ארגז ${y} ספרים.`],
    ask: 'כמה ספרים יש עכשיו בספרייה?', q1: 'כמה ספרים חדשים הגיעו?',
    say: (n, u) => `בספרייה יש עכשיו ${n} ${u}.`, extra: (v) => `הספרייה פתוחה ${v} ימים בשבוע.`, range: [4, 6],
  },
  {
    id: 'orch', skill: 'wp-mul', ops: ['×', '+'], unit: 'תפוזים', wrongUnit: 'ארגזים',
    nums: (rng, big) => [ri(rng, big ? 5 : 3, big ? 12 : 8), ri(rng, big ? 15 : 10, big ? 40 : 25), ri(rng, big ? 40 : 20, big ? 200 : 80)],
    story: (x, y, z) => [`בפרדס קטפו ביום ראשון ${x} ארגזי תפוזים, ובכל ארגז ${y} תפוזים.`, `ביום שני קטפו עוד ${z} תפוזים.`],
    ask: 'כמה תפוזים נקטפו בשני הימים?', q1: 'כמה תפוזים נקטפו ביום ראשון?',
    say: (n, u) => `בשני הימים נקטפו ${n} ${u}.`, extra: (v) => `בפרדס יש ${v} שורות עצים.`,
  },
  {
    id: 'cine', skill: 'wp-mul', ops: ['×', '−'], unit: 'מושבים', wrongUnit: 'כרטיסים',
    nums: (rng, big) => { const x = ri(rng, big ? 8 : 4, big ? 15 : 9); const y = ri(rng, big ? 10 : 6, big ? 20 : 12); return [x, y, ri(rng, 10, x * y - 10)]; },
    story: (x, y, z) => [`באולם קולנוע יש ${x} שורות, ובכל שורה ${y} מושבים.`, `באולם הזה נמכרו כרטיסים ל-${z} מושבים.`],
    ask: 'כמה מושבים נשארו פנויים?', q1: 'כמה מושבים יש באולם?',
    say: (n, u) => `באולם נשארו ${n} ${u} פנויים.`, extra: (v) => `הקולנוע פתוח ${v} ימים בשבוע.`, range: [3, 6],
  },
  {
    id: 'run', skill: 'wp-mul', ops: ['×', '−r'], unit: 'מטרים', wrongUnit: 'הקפות',
    nums: (rng, big) => { const x = ri(rng, big ? 4 : 3, big ? 12 : 8); const y = 50 * ri(rng, 2, 8); return [x, y, x * y + 50 * ri(rng, 2, big ? 14 : 8)]; },
    story: (x, y, z) => [`יואב רץ ${x} הקפות סביב המגרש, וכל הקפה באורך ${fmt(y)} מטרים.`, `הוא רוצה לרוץ ${fmt(z)} מטרים בסך הכול.`],
    ask: 'כמה מטרים עוד חסרים לו?', q1: 'כמה מטרים יואב רץ עד עכשיו?',
    say: (n, u) => `חסרים לו עוד ${n} ${u}.`, extra: (v) => `יואב מתאמן ${v} פעמים בשבוע.`, range: [2, 5],
  },
  {
    id: 'flwr', skill: 'wp-mul', ops: ['−', '×'], unit: 'פרחים', wrongUnit: 'זרים',
    nums: (rng, big) => { const x = ri(rng, big ? 20 : 12, big ? 50 : 30); return [x, ri(rng, 4, x - 6), ri(rng, big ? 6 : 5, big ? 12 : 9)]; },
    story: (x, y, z) => [`בחנות פרחים היו ${x} זרים.`, `נמכרו ${y} זרים, ובכל זר שנשאר יש ${z} פרחים.`],
    ask: 'כמה פרחים יש בכל הזרים שנשארו?', q1: 'כמה זרים נשארו?',
    say: (n, u) => `בזרים שנשארו יש ${n} ${u}.`, extra: (v) => `החנות פתוחה ${v} ימים בשבוע.`, range: [4, 6],
  },
  {
    id: 'stat', skill: 'wp-mul', ops: ['+', '×'], unit: 'צבעים', wrongUnit: 'קופסאות',
    nums: (rng, big) => [ri(rng, big ? 5 : 3, big ? 15 : 8), ri(rng, big ? 4 : 2, big ? 12 : 9), ri(rng, big ? 12 : 6, big ? 24 : 12)],
    story: (x, y, z) => [`בחנות כלי כתיבה יש ${x} קופסאות צבעים על המדף ו-${y} קופסאות במחסן.`, `בכל קופסה ${z} צבעים.`],
    ask: 'כמה צבעים יש בסך הכול?', q1: 'כמה קופסאות יש בסך הכול?',
    say: (n, u) => `בסך הכול יש ${n} ${u}.`, extra: (v) => `החנות קיימת ${v} שנים.`,
  },
  {
    id: 'sand', skill: 'wp-div', ops: ['−', '÷'], unit: 'שקים', wrongUnit: 'ארגזים',
    nums: (rng, big) => { const z = ri(rng, big ? 3 : 2, big ? 9 : 6); const s1 = z * ri(rng, big ? 5 : 3, big ? 15 : 9); const y = ri(rng, big ? 10 : 8, big ? 60 : 30); return [s1 + y, y, z]; },
    story: (x, y, z) => [`משאית הביאה ${x} שקי חול לגן המשחקים.`, `ליד הנדנדות פרקו ${y} שקים, ואת כל השאר חילקו שווה בשווה בין ${z} ארגזי חול.`],
    ask: 'כמה שקים הוכנסו לכל ארגז חול?', q1: 'כמה שקים נשארו אחרי שפרקו ליד הנדנדות?',
    say: (n, u) => `בכל ארגז חול הוכנסו ${n} ${u}.`, extra: (v) => `המשאית מגיעה ${v} פעמים בשבוע.`, range: [2, 6],
  },
  {
    id: 'sport', skill: 'wp-div', ops: ['×', '÷'], unit: 'חדרי הלבשה', wrongUnit: 'קבוצות',
    nums: (rng, big) => { const x = ri(rng, big ? 4 : 3, big ? 12 : 8); const y = ri(rng, big ? 8 : 5, big ? 15 : 12); return [x, y, pick(rng, divisorsOf(x * y, 2, 12).filter((k) => x * y / k >= 2))]; },
    story: (x, y, z) => [`בטורניר כדורסל השתתפו ${x} קבוצות, ובכל קבוצה ${y} שחקניות.`, `את כל השחקניות חילקו לחדרי הלבשה בלי להתחשב בקבוצות: בכל חדר בדיוק ${z} שחקניות.`],
    ask: 'כמה חדרי הלבשה נדרשו?', q1: 'כמה שחקניות השתתפו בטורניר?',
    say: (n, u) => `נדרשו ${n} ${u}.`, extra: (v) => `הטורניר נמשך ${v} ימים.`, range: [2, 5],
  },
  {
    id: 'field', skill: 'wp-div', ops: ['+', '÷'], unit: 'צוותים', wrongUnit: 'ילדים',
    nums: (rng, big) => { const z = ri(rng, 4, big ? 12 : 9); const s1 = z * ri(rng, big ? 4 : 3, big ? 12 : 8); const x = ri(rng, 4, s1 - 4); return [x, s1 - x, z]; },
    story: (x, y, z) => [`לפעילות בחצר נרשמו ${x} בנות ו-${y} בנים.`, `מחלקים את כולם לצוותים, ובכל צוות ${z} ילדים.`],
    ask: 'כמה צוותים יהיו?', q1: 'כמה ילדים נרשמו בסך הכול?',
    say: (n, u) => `יהיו ${n} ${u}.`, extra: (v) => `בחצר יש ${v} ספסלים.`,
  },
  {
    id: 'cards', skill: 'wp-div', ops: ['−', '÷'], unit: 'קלפים', wrongUnit: 'חברות',
    nums: (rng, big) => { const z = ri(rng, big ? 3 : 2, big ? 8 : 6); const s1 = z * ri(rng, big ? 4 : 3, big ? 12 : 9); const y = ri(rng, big ? 8 : 5, big ? 30 : 20); return [s1 + y, y, z]; },
    story: (x, y, z) => [`למאיה היו ${x} קלפים.`, `היא נתנה ${y} קלפים לאחיה, ואת כל השאר חילקה שווה בשווה בין ${z} חברות.`],
    ask: 'כמה קלפים קיבלה כל חברה?', q1: 'כמה קלפים נשארו למאיה אחרי שנתנה לאחיה?',
    say: (n, u) => `כל חברה קיבלה ${n} ${u}.`, extra: (v) => `מאיה אוספת קלפים כבר ${v} שנים.`, range: [2, 6],
  },
  {
    id: 'bags', skill: 'wp-div', ops: ['÷', '×'], unit: 'ש"ח', wrongUnit: 'שקיות',
    nums: (rng, big) => { const y = ri(rng, big ? 5 : 4, big ? 12 : 10); return [y * ri(rng, big ? 5 : 3, big ? 15 : 9), y, ri(rng, big ? 5 : 3, big ? 15 : 9)]; },
    story: (x, y, z) => [`בשוק ארזו ${x} תפוחים בשקיות, ובכל שקית ${y} תפוחים.`, `כל שקית נמכרת ב-${z} ש"ח.`],
    ask: 'כמה ש"ח יתקבלו ממכירת כל השקיות?', q1: 'כמה שקיות נארזו?',
    say: (n, u) => `ממכירת כל השקיות יתקבלו ${n} ${u}.`, extra: (v) => `השוק פתוח ${v} ימים בשבוע.`, range: [3, 6],
  },
  {
    id: 'green', skill: 'wp-div', ops: ['÷', '−'], unit: 'קופסאות', wrongUnit: 'תפוחים',
    nums: (rng, big) => { const y = ri(rng, big ? 5 : 4, big ? 12 : 10); const q = ri(rng, big ? 12 : 8, big ? 30 : 20); return [y * q, y, ri(rng, 2, q - 3)]; },
    story: (x, y, z) => [`בחנות ירקות ארזו ${x} תפוחים בקופסאות, ובכל קופסה ${y} תפוחים.`, `כבר נמכרו ${z} קופסאות.`],
    ask: 'כמה קופסאות נשארו?', q1: 'כמה קופסאות ארזו בחנות?',
    say: (n, u) => `נשארו ${n} ${u}.`, extra: (v) => `בחנות עובדים ${v} אנשים.`, range: [3, 6],
  },
];

// What to look for in the story at each step, by the kind of operation (no numbers: the sum is hers to do).
const LOOK1 = {
  '+': 'בשלב הראשון מצרפים: חפשי בסיפור שתי כמויות שמצטרפות לכמות אחת.',
  '−': 'בשלב הראשון מורידים: חפשי בסיפור כמות, ומה שלוקחים ממנה.',
  '×': 'בשלב הראשון חוזרים על אותו מספר: חפשי בסיפור כמה קבוצות שוות יש, וכמה יש בכל קבוצה.',
  '÷': 'בשלב הראשון מחלקים: חפשי בסיפור כמות שארוזה או מחולקת לקבוצות שוות, וכמה יש בכל קבוצה.',
};
const LOOK2 = {
  '+': 'בשלב השני מצרפים אליה כמות נוספת מהסיפור.',
  '−': 'בשלב השני מורידים ממנה כמות מהסיפור.',
  '−r': 'בשלב השני בודקים כמה חסר: חפשי בסיפור לאיזו כמות רוצים להגיע, ומשווים אותה למה שכבר יש.',
  '×': 'בשלב השני חוזרים עליה כמה פעמים שווים: חפשי בסיפור כמה פעמים.',
  '÷': 'בשלב השני מחלקים אותה שווה בשווה: חפשי בסיפור לכמה חלקים, או כמה בכל חלק.',
};

// One worked example per pair of operations, on numbers that belong to no story.
const EXAMPLES = {
  '+−': [[20, 15, 9], [12, 18, 7], [31, 24, 13], [8, 6, 5]], '+−r': [[25, 15, 60], [12, 8, 50], [30, 20, 90], [16, 9, 70]],
  '−+': [[40, 12, 7], [55, 15, 10], [90, 30, 25], [33, 13, 9]], '×−': [[6, 8, 12], [5, 9, 15], [7, 6, 10], [4, 12, 18]],
  '×+': [[4, 9, 15], [7, 6, 20], [5, 8, 25], [3, 11, 14]], '×−r': [[4, 50, 300], [3, 30, 150], [5, 40, 350], [6, 20, 200]],
  '−×': [[20, 8, 4], [15, 5, 6], [30, 9, 5], [18, 6, 7]], '+×': [[6, 4, 5], [3, 9, 7], [8, 7, 4], [5, 5, 9]],
  '−÷': [[50, 10, 5], [37, 7, 6], [45, 9, 4], [70, 10, 6]], '×÷': [[5, 6, 3], [4, 9, 6], [8, 5, 4], [6, 6, 9]],
  '+÷': [[14, 10, 6], [9, 15, 8], [11, 19, 5], [20, 16, 9]], '÷×': [[48, 6, 5], [36, 4, 3], [72, 8, 6], [60, 5, 4]],
  '÷−': [[40, 5, 3], [54, 6, 4], [63, 7, 2], [80, 8, 4]],
};

const symbol = (op) => (op === '−r' ? '−' : op === '÷' ? ':' : op);
const expr1 = (f, x, y, s1) => `${fmt(x)} ${symbol(f.ops[0])} ${fmt(y)} = ${fmt(s1)}`;
const expr2 = (f, s1, z, s2) => (f.ops[1] === '−r' ? `${fmt(z)} − ${fmt(s1)} = ${fmt(s2)}` : `${fmt(s1)} ${symbol(f.ops[1])} ${fmt(z)} = ${fmt(s2)}`);

function exampleText(f, s1, s2) {
  const [x, y, z] = EXAMPLES[f.ops.join('')].find(([a, b, c]) => {
    const e1 = CALC[f.ops[0]](a, b);
    const e2 = CALC[f.ops[1]](e1, c);
    return e1 !== s1 && e2 !== s2 && e1 !== s2 && e2 !== s1;
  }) || EXAMPLES[f.ops.join('')][0];
  const e1 = CALC[f.ops[0]](x, y);
  const e2 = CALC[f.ops[1]](e1, z);
  return `דוגמה עם מספרים אחרים, בלי קשר לסיפור: שלב 1: ${ltr(expr1(f, x, y, e1))}. שלב 2: ${ltr(expr2(f, e1, z, e2))}. רק אחרי שני החישובים כותבים משפט תשובה, עם תוצאת השלב השני ועם מה שספרנו, למשל "בקופסה יש ${e2} גולות".`;
}

function build(rng, tier, frame) {
  const big = tier > 1;
  for (let tries = 0; tries < 80; tries++) {
    const [x, y, z] = frame.nums(rng, big);
    const s1 = CALC[frame.ops[0]](x, y);
    const s2 = CALC[frame.ops[1]](s1, z);
    if (![s1, s2].every((v) => Number.isInteger(v) && v >= 2) || s1 === s2) continue;
    if (![x, y, z].every((v) => Number.isInteger(v) && v >= 2)) continue;
    // a story divides only as the division rule allows (kit.js), always without a remainder
    if (frame.ops[0] === '÷' && !divisionAllowed(x, y, tier)) continue;
    if (frame.ops[1] === '÷' && !divisionAllowed(s1, z, tier)) continue;
    const used = new Set([s1, s2]);
    let wrongOp = null;
    for (const alt of ALT[frame.ops[1]]) {
      const v = alt === '−' ? Math.abs(s1 - z) : CALC[alt](s1, z);
      if (Number.isInteger(v) && v >= 2 && !used.has(v)) { wrongOp = v; break; }
    }
    if (wrongOp === null) continue;
    used.add(wrongOp);
    let extraValue = null;
    let extraWrong = null;
    if (tier === 3) {
      const [lo, hi] = frame.range || [3, 9];
      extraValue = ri(rng, lo, hi);
      extraWrong = s2 + extraValue;
      if (used.has(extraWrong) || [x, y, z].includes(extraValue)) continue; // the extra number differs from every number in the story
    }
    return { x, y, z, s1, s2, wrongOp, extraValue, extraWrong };
  }
  throw new Error(`no numbers for ${frame.id}`);
}

function makeFor(skill) {
  const frames = FRAMES.filter((f) => f.skill === skill);
  return (rng, tier) => {
    const f = pick(rng, frames);
    const { x, y, z, s1, s2, wrongOp, extraValue, extraWrong } = build(rng, tier, f);
    const sentences = f.story(x, y, z);
    if (extraValue !== null) sentences.splice(1, 0, f.extra(extraValue));
    const options = [
      { value: s2, unit: f.unit, ok: true },
      { value: s1, unit: f.unit, tag: 'wp-one-step' },
      { value: wrongOp, unit: f.unit, tag: 'wp-wrong-op' },
      { value: s2, unit: f.wrongUnit, tag: 'wp-unit' },
      ...(extraValue !== null ? [{ value: extraWrong, unit: f.unit, tag: 'wp-extra-data' }] : []),
    ];
    const list = shuffle(rng, options);
    const answerIdx = list.findIndex((o) => o.ok);
    const right = f.say(fmt(s2), f.unit);
    const misses = [];
    list.forEach((o, j) => {
      if (j === answerIdx) return;
      misses.push({ value: [s1, o.value, j], tag: o.tag });
      if (o.value !== s2) misses.push({ value: [s1, s2, j], tag: 'wp-sentence' });
    });
    return {
      key: `${skill}|${f.id}|${x}|${y}|${z}${extraValue !== null ? `|${extraValue}` : ''}`,
      type: 'steps',
      steps: [
        { prompt: f.q1, type: 'number' },
        { prompt: f.ask, type: 'number' },
        { prompt: 'איזה משפט הוא תשובה מלאה?', type: 'choice', options: list.map((o) => ({ label: f.say(fmt(o.value), o.unit), ...(o.tag ? { tag: o.tag } : {}) })) },
      ],
      answer: [s1, s2, answerIdx], misses,
      prompt: 'קראי את הסיפור ופתרי אותו בשלושה שלבים: מספר לשלב הראשון, מספר לשלב השני, ואז משפט תשובה מלא.',
      show: `<p>${sentences.join(' ')}</p><p><b>${f.ask}</b></p>`,
      data: { frame: f.id, nums: [x, y, z], extra: extraValue, unit: f.unit, wrongUnit: f.wrongUnit },
      hints: [
        `לפני שעונים על השאלה, צריך לדעת כמות אחת שהסיפור לא אומר ישירות. ${LOOK1[f.ops[0]]}${tier === 3 ? ' ושימי לב: לא בטוח שכל המספרים שבסיפור נחוצים.' : ''}`,
        `התוצאה של השלב הראשון נכנסת לחישוב של השלב השני. ${LOOK2[f.ops[1]]} אחרי שני החישובים כותבים משפט שעונה על מה ששאלו, עם היחידה הנכונה.`,
        exampleText(f, s1, s2),
      ],
      solution: `<p>שלב 1: ${f.q1}<br>${ltr(expr1(f, x, y, s1))}</p><p>שלב 2: ${f.ask}<br>${ltr(expr2(f, s1, z, s2))}</p>${extraValue !== null ? `<p>המספר ${extraValue} שבסיפור לא היה נחוץ לפתרון.</p>` : ''}<p>משפט תשובה מלא: <b>${right}</b></p>`,
    };
  };
}

export const generators = [
  { skill: 'wp-addsub', name: 'בעיות בשני שלבים: חיבור וחיסור', tiers: [1, 2, 3], make: makeFor('wp-addsub') },
  { skill: 'wp-mul', name: 'בעיות בשני שלבים: כפל', tiers: [1, 2, 3], make: makeFor('wp-mul') },
  { skill: 'wp-div', name: 'בעיות בשני שלבים: חילוק', tiers: [2, 3], make: makeFor('wp-div') },
];

export const tips = {
  'wp-one-step': 'נעצרת אחרי שלב אחד. המספר שמצאת בשלב הראשון הוא רק מספר עזר, ועוד צריך לחשב איתו כדי לענות על השאלה.',
  'wp-wrong-op': 'המספרים נכונים, אבל הפעולה בשלב השני לא. שאלי: האם צריך לצרף, להוריד, לחזור על אותו מספר כמה פעמים או לחלק שווה בשווה?',
  'wp-extra-data': 'לא כל מספר בסיפור נחוץ. חפשי את המספר שלא השתמשת בו בחישובים הנכונים, והשאירי אותו בצד.',
  'wp-unit': 'המספר נכון, אבל היחידה לא. משפט תשובה מלא אומר מה ספרנו: קראי שוב את השאלה ובדקי על מה שואלים.',
  'wp-sentence': 'המספרים בשלבים נכונים. עכשיו בדקי שהמשפט שבחרת כולל את התוצאה של השלב השני ועונה על השאלה שבסיפור.',
};
