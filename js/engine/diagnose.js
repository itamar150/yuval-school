// Answer checking and error classification. A tag names the *kind* of mistake, so the game
// can spot a repeating difficulty instead of reacting to a single slip.
import { smallest, largest } from './generators.js';
import { checkDraw } from './drawCheck.js';

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const noZeros = (n) => String(n).replace(/0/g, '');

function tagNumber(q, input) {
  const d = q.data || {};
  switch (q.skill) {
    case 'w2d':
      return noZeros(input) === noZeros(q.answer) ? 'zeros' : 'other';
    case 'value':
      if (input === d.d) return 'digit-not-value';
      return new RegExp(`^${d.d}0*$`).test(String(input)) ? 'wrong-place' : 'other';
    case 'digitAt':
      return input < 10 && String(d.n).includes(String(input)) ? 'wrong-place' : 'other';
    case 'prev': case 'next': case 'secret': {
      if (input === d.shown - d.delta) return 'direction';
      const last = d.shown % 10;
      return (d.delta < 0 && last === 0) || (d.delta > 0 && last === 9) ? 'borrow' : 'other';
    }
    case 'add2': case 'add3': {
      const width = String(q.answer).length;
      let noCarry = 0;
      for (let col = 0; col < width; col++) noCarry += (d.addends.reduce((a, n) => a + (Math.floor(n / 10 ** col) % 10), 0) % 10) * 10 ** col;
      if (input === noCarry || /^10+$/.test(String(Math.abs(input - q.answer)))) return 'carry';
      if (d.addends.length === 3) {
        const [a, b, c] = d.addends;
        if ([a + b, a + c, b + c].includes(input)) return 'missing-addend';
      }
      return 'other';
    }
    default:
      return 'other';
  }
}

function tagSequence(q, input) {
  const { step } = q.data;
  if (input[0] === q.answer[0]) return 'crossing';
  const d = input[1] - input[0];
  if (input[2] - input[1] !== d) return 'other';
  if (d === -step) return 'seq-direction';
  return d === step ? 'other' : 'wrong-step';
}

function tagWords(q, input) {
  const sorted = (a) => a.slice().sort().join('|');
  return sorted(input) === sorted(q.answer) ? 'words-order' : 'other';
}

// Exam-world questions name their expected mistakes: q.misses = [{ value, tag }] (value has the shape of
// the answer), and a choice or multi option may carry a tag of its own.
const missTag = (q, input) => (q.misses || []).find((m) => JSON.stringify(m.value) === JSON.stringify(input))?.tag;

function tagMulti(q, input) {
  const wrong = input.find((i) => !q.answer.includes(i));
  if (wrong === undefined) return 'multi-missing';
  return q.options[wrong]?.tag || 'multi-extra';
}

function tagSteps(q, input) {
  const first = input.findIndex((x, i) => x !== q.answer[i]);
  return first === 0 ? 'steps-first' : 'steps-later';
}

// input: number for 'number'/'vadd', string of digits for 'digits', arrays for the rest.
// 'choice' takes the index of the chosen option, 'multi' the sorted indexes, 'pair' two numbers,
// 'steps' one entry per step (a number, or an option index for a choice step).
const SHAPES = {
  number: Number.isFinite, vadd: Number.isFinite,
  choice: Number.isInteger,
  multi: (x) => Array.isArray(x) && x.length > 0 && x.every(Number.isInteger),
  pair: (x) => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite),
  steps: (x) => Array.isArray(x) && x.length > 0 && x.every(Number.isFinite),
  draw: (x) => Array.isArray(x),
  digits: (x) => typeof x === 'string',
  order: Array.isArray, sequence: (x) => Array.isArray(x) && x.length === 3, words: Array.isArray,
};

export function check(q, input) {
  if (!SHAPES[q.type]) throw new Error('unknown question type: ' + q.type);
  if (!SHAPES[q.type](input)) return { correct: false, tag: 'other' };
  let correct;
  let tag = 'other';
  switch (q.type) {
    case 'number': case 'vadd':
      correct = input === q.answer;
      if (!correct) tag = missTag(q, input) || tagNumber(q, input);
      break;
    case 'choice':
      correct = input === q.answer;
      if (!correct) tag = q.options[input]?.tag || 'other';
      break;
    case 'multi':
      correct = same(input.slice().sort((a, b) => a - b), q.answer);
      if (!correct) tag = tagMulti(q, input);
      break;
    case 'pair':
      correct = same(input, q.answer);
      if (!correct) tag = missTag(q, input) || 'other';
      break;
    case 'draw': {
      const r = checkDraw(q.data.goal, input);
      correct = r.correct;
      tag = r.tag || 'other';
      break;
    }
    case 'steps':
      correct = input.length === q.answer.length && same(input, q.answer);
      if (!correct) tag = missTag(q, input) || tagSteps(q, input);
      break;
    case 'digits':
      correct = input === q.answer;
      if (!correct) {
        const other = q.data.mode === 'min' ? largest(q.data.digits) : smallest(q.data.digits);
        tag = input.startsWith('0') ? 'leading-zero' : input === other ? 'reversed' : 'digit-order';
      }
      break;
    case 'order':
      correct = same(input, q.answer);
      if (!correct) tag = same(input, q.answer.slice().reverse()) ? 'descending' : 'compare';
      break;
    case 'sequence':
      correct = same(input, q.answer);
      if (!correct) tag = tagSequence(q, input);
      break;
    case 'words':
      correct = same(input, q.answer);
      if (!correct) tag = tagWords(q, input);
      break;
    default:
      throw new Error('unknown question type: ' + q.type);
  }
  return { correct, tag: correct ? null : tag };
}

// Shown when the same kind of mistake repeats. `aid` is the hint level that helps most.
export const TAG_TIPS = {
  zeros: 'נראה שהאפסים מבלבלים קצת. בכל חלק (מיליונים, אלפים, יחידות) כותבים שלוש ספרות — וכשלא אומרים כלום, כותבים אפסים.',
  'words-order': 'המילים נכונות, רק הסדר צריך תיקון: קודם המיליונים, אחר כך האלפים, ובסוף היחידות.',
  'digit-not-value': 'הספרה עצמה היא לא הערך שלה. הערך תלוי במקום: 7 במקום האלפים שווה 7,000.',
  'wrong-place': 'כדאי לבדוק שוב באיזה מקום הספרה עומדת. טבלת המבנה העשרוני תעזור.',
  'leading-zero': 'מספר לא מתחיל ב-0. שמים בהתחלה את הספרה הקטנה ביותר שאינה 0, ומיד אחריה את ה-0.',
  reversed: 'שימי לב מה מבקשים: את המספר הקטן ביותר או את הגדול ביותר?',
  'digit-order': 'זכרי: הספרה השמאלית שווה הכי הרבה, ולכן היא הכי חשובה.',
  direction: 'הקודם קטן ב-1 והעוקב גדול ב-1. כדאי לבדוק לאיזה כיוון מבקשים.',
  borrow: 'כשהמספר נגמר ב-0 או ב-9, משתנות כמה ספרות בבת אחת. חשבי: מה הקודם ל-100? מה העוקב של 99?',
  descending: 'מהקטן לגדול — מתחילים במספר הקטן ביותר.',
  compare: 'משווים ספרה מול ספרה משמאל לימין, עד שמוצאים את המקום הראשון שבו הספרות שונות.',
  'wrong-step': 'כדאי לבדוק שוב בכמה משתנה כל מספר: חשבי את ההפרש בין שני מספרים סמוכים.',
  'seq-direction': 'בדקי: האם הסדרה עולה או יורדת?',
  crossing: 'ההתחלה נכונה! שימי לב למעבר — כשעוברים עשרת, מאה או אלף, משתנות כמה ספרות.',
  carry: 'אל תשכחי את ההמרה: כשהסכום בטור הוא 10 או יותר, מעבירים 1 לטור הבא.',
  'missing-addend': 'יש שלושה מחוברים — בדקי שחיברת את כולם בכל טור.',
  // exam world
  'zero-gap': 'נראה שחסר 0. כשאין חלק במקום מסוים כותבים שם 0. למשל ב-40,000 + 300 + 7 אין אלפים ואין עשרות, ולכן כותבים 40,307.',
  'pv-place': 'כל חלק בפירוק צריך לעמוד במקום שלו. בדקי שוב: ספרת העשרות היא כפול 10, ספרת המאות כפול 100.',
  'pv-swap': 'שימי לב: הספרות הן אותן ספרות, אבל כל ספרה צריכה לעמוד במקום שלה במספר.',
  regroup: 'כשיש 10 או יותר מאותו מקום, מעבירים למקום שמשמאלו: 12 מאות הן אלף אחד ועוד 2 מאות.',
  'digit-vs-count': 'ספרת המאות היא רק הספרה שבמקום המאות. מספר המאות הוא כל מה שכתוב משמאל לקו, כולל האלפים.',
  'round-up': 'מבקשים רק שלמים. מה שנשאר ולא מספיק לעוד אחד — לא סופרים.',
  'change-digit': 'ההפרש בין הספרות הוא לא התשובה. צריך להכפיל בערך של המקום: ספרה במקום המאות שווה פי 100.',
  'swap-pair': 'הסדר חשוב: קודם כמה אריזות מלאות, ואחר כך כמה נשארו.',
  'multi-missing': 'מצאת נכון, אבל יש עוד כתובים שמתאימים. בדקי את כל האפשרויות.',
  'multi-extra': 'אחת האפשרויות שסימנת לא מתאימה. בדקי כל אחת בנפרד.',
  'steps-first': 'השלב הראשון עוד לא נכון. כל השלבים הבאים נשענים עליו.',
  'steps-later': 'השלבים הראשונים נכונים! בדקי שוב את השלב הבא.',
  'side-as-diagonal': 'צלע היא קטע שמחבר שני קודקודים שכנים. אלכסון מחבר שני קודקודים שאינם שכנים.',
  'midline-as-diagonal': 'אלכסון חייב להתחיל וגם להסתיים בקודקוד. קטע שמגיע לאמצע של צלע אינו אלכסון.',
  'kind-mixup': 'בדקי את שני הקצוות של הקטע האדום: האם שניהם קודקודים? ואם כן, האם הם שכנים?',
  'count-sides': 'מספר האלכסונים אינו מספר הצלעות. אלכסון מחבר שני קודקודים שאינם שכנים, וכל אלכסון נספר פעם אחת.',
  'one-vertex': 'מקודקוד אחד יוצאים רק חלק מהאלכסונים. כדי לספור את כולם עוברים על כל הקודקודים, בלי לספור אלכסון פעמיים.',
  'concave-one': 'גם במרובע קעור יש 2 אלכסונים. האלכסון שיוצא מחוץ לצורה הוא עדיין אלכסון.',
  'vertex-all': 'לא לכל קודקוד אחר מגיע אלכסון: אל שני השכנים מגיעות צלעות, ואי אפשר לחבר קודקוד לעצמו.',
  'equal-always': 'האלכסונים שווים תמיד רק במלבן ובריבוע. בצורות אחרות הם יכולים להיות שונים באורכם.',
  'perp-always': 'האלכסונים מאונכים זה לזה תמיד רק במעוין ובריבוע.',
  'bisect-always': 'בדלתון רק אחד האלכסונים חוצה את השני. שני האלכסונים חוצים זה את זה — זו תכונה של מקבילית.',
  'shape-mixup': 'בדקי כל מרובע מול התכונות: מקבילית — חוצים זה את זה; מלבן — גם שווים; מעוין — גם מאונכים; ריבוע — כל אלה.',
  'half-forgot': 'האלכסונים חוצים זה את זה. הקטע שמהקודקוד עד נקודת המפגש הוא חצי מהאלכסון.',
  'half-wrong': 'במלבן וריבוע האלכסון השני שווה לראשון, בלי לחלק בשניים.',
};

// drawing questions (js/engine/drawCheck.js)
Object.assign(TAG_TIPS, {
  'draw-missing': 'עוד לא סרטטת הכול. בדקי מה מבקשים, וסרטטי את כל הקווים שחסרים.',
  'draw-extra': 'יש בסרטוט קו או חלק של קו שלא התבקשת לסרטט. אפשר למחוק את הקו האחרון או לנקות ולהתחיל מחדש.',
  'draw-side': 'סרטטת צלע של המצולע. צלע מחברת שני קודקודים שכנים, ואלכסון מחבר שני קודקודים שאינם שכנים.',
  'draw-not-par': 'הקו שסרטטת לא הולך באותו כיוון כמו הקטע האדום. מקביל מתקדם באותם צעדים בדיוק: אותו מספר משבצות לרוחב ואותו מספר לגובה.',
  'draw-not-perp': 'הקו שסרטטת לא מאונך לקטע האדום. במאונך מחליפים בין הצעד לרוחב לצעד לגובה, ואחד מהם הופך כיוון.',
  'draw-same-line': 'הקו שסרטטת נמצא על אותו קו כמו הקטע האדום, ולכן הוא לא מקביל לו. מקבילים הם שני קווים שונים שלא נפגשים.',
  'draw-point': 'הקו צריך לעבור דרך הנקודה המסומנת. התחילי מהנקודה או עברי דרכה.',
  'draw-short': 'הקו שסרטטת קצר מדי. הארכי אותו לפי מה שמבקשים בשאלה.',
  'draw-vertex': 'הזרועות של זווית יוצאות מהקודקוד. התחילי את הקו מהנקודה הכחולה ולא ממקום אחר.',
  'draw-arm-line': 'הקו שסרטטת הולך לאורך הזרוע שכבר מסורטטת, ולכן אין כאן זווית. בחרי כיוון אחר.',
  'draw-angle-swap': 'יצאה זווית מהסוג הלא נכון. זווית חדה קטנה מ-90° וקהה גדולה מ-90°: בדקי מול פינה של דף.',
  'draw-angle-wrong': 'הזווית שיצאה לא מהסוג שמבקשים. השוואי לפינה של דף: ישרה בדיוק כמוה, חדה צרה ממנה וקהה רחבה ממנה.',
});

// How many mistakes of one kind before the game offers help on its own.
export const REPEAT_THRESHOLD = 2;
