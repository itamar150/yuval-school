import { TOPICS, BRACHOT13, EXTRA4, NINETEEN, PARTS, TFILOT, HOLD_OK, HOLD_NO, TF, WHERE, CHAPTERS, OPEN, bank, byKind } from './content.js';
import { h, shuffle, bubble, binsBoard, placeGame, quiz, multiPick } from './games.js';
import { sfx, isMuted, setMuted } from './sound.js';
import { normalizeState } from './state.js';

const app = document.getElementById('app');
const KEY = 'hq-v1';
let stored = null;
try { stored = localStorage.getItem(KEY); } catch { /* אחסון חסום */ }
const state = normalizeState(stored);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* אחסון מלא או חסום: ממשיכים בלי שמירה */ } };
window.__hq = { state, current: null };

const confetti = () => window.confetti?.({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
const NSTATIONS = 6;

// משחק מיון על סלים: bins [{id,label}], chips [{label,target,hint,ok,icon}]
const sortGame = ({ title, intro, bins, chips, oneAtATime = false, onDone }) =>
  placeGame({ title, intro, board: binsBoard(bins), chips, oneAtATime: oneAtATime || chips.length >= 12, onDone });
const quizStep = (title, qs, n = qs.length) => (done) => quiz({ title, questions: shuffle(qs).slice(0, n), onDone: done });

// ---------- תחנה 1: ברכות השחר ----------
const learnBrachot1 = () => h('div', { class: 'learn' },
  bubble('שלום יובל! אני <b>תרני התרנגול</b> 🐓. אני זה שמעיר את כולם בבוקר, ולכן אני אלווה אותך בחזרה על <b>ברכות השחר</b> ועל <b>תפילת שמונה עשרה</b>. מתחילה!'),
  h('p', { html: '<b>ברכות השחר</b> הן ברכות שאומרים כל בוקר. בגמרא (מסכת ברכות) מובא שעל <b>כל פעולה</b> שעושים בבוקר, חכמים תיקנו <b>ברכה</b>. (פרק ה הלכה א)' }),
  h('div', { class: 'card' }, h('h3', {}, '✈️ המשל והנמשל: למה תיקנו ברכות כל בוקר? (פרק ה הלכה ב)'),
    h('ul', {},
      h('li', { html: '<b>משל, הטייס:</b> כשהכול תקין במטוס, הטייס לא חושב על כל המכשירים שעובדים. רק <b>כשיש תקלה</b> הוא שם לב כמה הם חשובים.' }),
      h('li', { html: '<b>נמשל, האדם:</b> כשהוא <b>בריא</b>, הוא לא שם לב לכל מה שהגוף עושה (לראות, לקום, ללכת). רק כשחסר לו משהו הוא מעריך.' }),
      h('li', { html: '<b>המסקנה:</b> חכמים תיקנו את ברכות השחר כדי שנודה לה\' <b>לא רק כשחסר</b> משהו, אלא <b>גם כשהכול בסדר</b>, כל בוקר, על הדברים הרגילים.' }))),
  h('div', { class: 'card' }, h('h3', {}, '☀️ 13 ברכות, ברכה לכל פעולה (ברכות ס ע"ב; עמ\' 61)'),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'הפעולה'), h('th', {}, 'הברכה')),
      BRACHOT13.map((b) => h('tr', {}, h('td', {}, String(b.n)), h('td', {}, `${b.icon} ${b.action}`), h('td', {}, h('b', {}, b.text)))))),
  h('div', { class: 'tip', html: '💡 <b>טריק: "כל פעולה, תודה".</b> הסדר בגוף: עיניים ← גוף ← בגדים ← עומדים ← רגליים ← נעליים ← הולכים. מי שעוברת על הבוקר שלה בראש, מקבלת את הברכות לפי הסדר.' }),
);

const learnBrachot2 = () => h('div', { class: 'learn' },
  bubble('עכשיו שאלה מעניינת: ספרנו 13 ברכות מהגמרא, אבל אנחנו אומרים עוד <b>ארבע ברכות</b>. מי הן, ולמה הן לא ברשימה?'),
  h('div', { class: 'card' }, h('h3', {}, '➕ ארבע ברכות שלא נזכרות ברשימה שבגמרא (עמ\' 62)'),
    h('ul', {}, EXTRA4.map((e) => h('li', {}, h('b', {}, e.text), ' (', e.note, ')'))),
    h('p', { html: '<b>למה הן לא ברשימה?</b> כל הברכות שבגמרא קשורות <b>לפעולה</b> שעושים בבוקר. הארבע האלה <b>לא קשורות לפעולה</b> מסוימת. שלוש הראשונות הן תודה על כך שאנחנו עם ישראל ומחויבים במצוות.' })),
  h('div', { class: 'card' }, h('h3', {}, '🔗 למה אומרים את הכול ברצף? (הרב אליעזר מלמד, פניני הלכה)'),
    h('ol', { class: 'story' },
      h('li', { html: '<b>להוציא את מי שלא יודע:</b> תיקנו שהחזן יאמר את הברכות בקול בבית הכנסת, כדי להוציא ידי חובה את מי שלא יודע אותן בעל פה.' }),
      h('li', { html: '<b>טרדת הקימה (הלחץ והבלגן כשקמים):</b> גם מי שיודע, כשקמים ממהרים ועלולים <b>לשכוח</b> ברכה. כשאומרים על הסדר, זוכרים את כולן.' }),
      h('li', { html: '<b>בצורה מכובדת:</b> רצו שנברך בידיים נקיות ובלבוש מכובד.' }),
      h('li', { html: '<b>כוונה:</b> קשה לכוון מיד כשקמים. רק אחרי שמתלבשים ורוחצים פנים אפשר לכוון.' })),
    h('p', { html: '❓ <b>למה היום כל אחד אומר לעצמו ולא החזן?</b> כי <b>היום רוב האנשים יודעים</b> את הברכות, ולכן הטעם הראשון (להוציא את מי שלא יודע) פחות שייך.' })),
  h('div', { class: 'tip', html: '💡 <b>חשוב לזכור:</b> מטרת הברכות היא <b>להודות לה\' על הדברים היומיומיים</b>. לכן חשוב לדעת על מה מודים בכל ברכה, לכוון, ולא לומר מהר בלי מחשבה.' }),
);

// ---------- תחנה 2: מי ששכח ומאה ברכות ----------
const learnForgot = () => h('div', { class: 'learn' },
  bubble('אלעד קם מאוחר, מיהר להתפלל שמונה עשרה עם הציבור, ו<b>שכח</b> לומר ברכות השחר. מה עושים? 🤔 (פרק ה הלכה ז, עמ\' 63)'),
  h('p', { html: '<b>אפשר לומר אותן אחרי התפילה</b>, חוץ <b>משתי ברכות</b>:' }),
  h('div', { class: 'card' },
    h('h3', {}, '📜 ברכות התורה'),
    h('p', { html: 'יוצא בברכת <b>"אהבה רבה"</b> שלפני קריאת שמע. יש בה אותו תוכן: <b>"ותן בלבנו להבין ולהשכיל, לשמוע ללמוד וללמד, לשמור ולעשות ולקיים את כל דברי תלמוד תורתך באהבה"</b>, כמו ברכת התורה: תפילה ותודה על לימוד התורה.' }),
    h('h3', {}, '🌅 אלוקי נשמה'),
    h('p', { html: 'יוצא בברכת <b>"מחיה המתים"</b> שבשמונה עשרה: <b>"מחיה מתים אתה... מחיה מתים ברחמים רבים"</b>. אותו נושא: ה\' מחזיר נשמות.' })),
  h('div', { class: 'tip', html: '💡 <b>הטעם בפשטות:</b> כבר הודה על הדברים האלה בתוך התפילה, ולכן אין לברך עליהם שוב.' }),
);

const learn100 = () => h('div', { class: 'learn' },
  bubble('עכשיו נלמד על <b>מאה ברכות</b>. וכן, יש גם חשבון! 🧮 (פרק ה הלכה ח, עמ\' 63)'),
  h('div', { class: 'card' }, h('h3', {}, '💯 מאה ברכות בכל יום'),
    h('p', { html: '<b>חייב אדם לברך בכל יום מאה ברכות.</b> את התקנה תיקן <b>דוד המלך</b> בזמן <b>מגפה</b> שבה מתו <b>מאה נפשות (אנשים) בכל יום</b>. הוא תיקן שיברכו מאה ברכות, ובזכות זה <b>המגפה נעצרה</b>.' }),
    h('p', { html: '<b>רמז בפסוק</b> (שמואל ב כג, א): "נאם הגבר <b>הֻקַם עָל</b>". <b>על = 70 + 30 = 100</b> (ע = 70, ל = 30).' })),
  h('div', { class: 'card' }, h('h3', {}, '🧮 איך מגיעים למאה?'),
    h('p', { html: 'בשמונה עשרה יש <b>19 ברכות</b>, ומתפללים <b>3 תפילות</b> ביום: <b>19 × 3 = 57</b>.' }),
    h('p', { html: 'נשארו <b>100 − 57 = 43</b>. אותן משלימים מברכות השחר, ברכות התורה, ברכות קריאת שמע (בבוקר ובערב), ברכות על אוכל וברכת המזון.' })),
  h('div', { class: 'card' }, h('h3', {}, '🕯️ הקושי בשבת וביום טוב'),
    h('p', { html: 'בשבת בתפילת העמידה יש רק <b>7 ברכות</b> (3 ראשונות + 1 של שבת + 3 אחרונות). ויש <b>4 תפילות</b> (ערבית, שחרית, מוסף, מנחה): <b>7 × 4 = 28</b> במקום 57. <b>חסרות 29 ברכות</b> (57 − 28 = 29).' }),
    h('p', { html: '<b>הפתרון:</b> להשלים בברכות על אוכל (פירות ומיני מתיקה, ברכה ראשונה ואחרונה), ולשמוע את <b>ברכות העולים לתורה</b> ולענות אמן.' })),
);

// ---------- תחנה 3: שמונה עשרה ----------
const learnTfila1 = () => h('div', { class: 'learn' },
  bubble('עכשיו לתפילת <b>שמונה עשרה</b>, התפילה הכי חשובה! קודם נבין למה מתפללים, ואיך היא בנויה. (פרק יג, רמב"ם, עמ\' 64–65)'),
  h('div', { class: 'card' }, h('h3', {}, '🙏 מצוות עשה להתפלל בכל יום'),
    h('p', { html: 'הרמב"ם (הלכות תפילה א, א): "<b>ועבדתם את ה\' אלוקיכם</b>": מפי השמועה (מסורת שעברה בעל פה) למדו שהעבודה הזאת היא <b>תפילה</b>. ו"<b>ולעבדו בכל לבבכם</b>": איזו היא עבודה שבלב? <b>זו תפילה</b>.' }),
    h('p', { html: '<b>למה "עבודה שבלב"?</b> כי התפילה נעשית בלב: במחשבה ובכוונה. בנטילת לולב או בצדקה עושים <b>מעשה בגוף</b>, ובתפילה העיקר הוא <b>הלב</b>.' })),
  h('div', { class: 'card' }, h('h3', {}, '🎯 שלושה חלקים: שבח, בקשה, הודאה'),
    h('ul', {},
      h('li', { html: '<b>3 ראשונות = שבח</b> (אבות, גבורות, אתה קדוש).' }),
      h('li', { html: '<b>13 אמצעיות = בקשות</b> (מ"חונן הדעת" עד "שומע תפילה").' }),
      h('li', { html: '<b>3 אחרונות = הודאה</b> (רצה, מודים, שים שלום).' })),
    h('p', { html: 'משל: כמו עבד לפני המלך. <b>קודם משבח, אחר כך מבקש, ובסוף מודה והולך.</b>' })),
  h('div', { class: 'card' }, h('h3', {}, '📋 19 הברכות לפי הסדר'),
    h('table', { class: 'facts' }, h('tr', {}, ...Object.values(PARTS).map((p) => h('th', {}, p))),
      h('tr', {}, ...['shevach', 'bakasha', 'hoda'].map((k) => h('td', {}, NINETEEN.filter((b) => b.part === k).map((b) => h('div', {}, `${b.n}. ${b.name}`))))))),
  h('div', { class: 'tip', html: '💡 <b>למה "שמונה עשרה" ויש 19?</b> בהתחלה היו 18 ברכות. "ולמלשינים" נוספה אחר כך, ולכן היום 19. השם נשאר.' }),
);

const learnTfila2 = () => h('div', { class: 'learn' },
  bubble('למה מתפללים <b>שלוש תפילות</b> ביום? יש <b>שני טעמים</b>, ושניהם בפרק יג! (הלכות ו–ז)'),
  h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'תפילה'), h('th', {}, 'טעם 1: האבות (הלכה ו)'), h('th', {}, 'טעם 2: הקורבנות (הלכה ז)')),
    TFILOT.filter((t) => t.av).map((t) => h('tr', {}, h('td', {}, h('b', {}, t.name)), h('td', {}, h('b', {}, t.av), h('br'), h('small', {}, `"${t.verse}"`)), h('td', {}, t.korban)))),
  h('div', { class: 'tip', html: '💡 <b>והתפילה הרביעית?</b> <b>מוסף</b> מתפללים רק בחלק מהימים (שבת, ראש חודש וחגים), והיא <b>כנגד קרבן המוסף</b> של אותו יום. לכן היא קשורה לטעם של <b>הקורבנות</b>, ולא לטעם של האבות.' }),
);

const learnTfila3 = () => h('div', { class: 'learn' },
  bubble('פעם כל אחד התפלל בנוסח שחיבר בעצמו. למה בסוף תיקנו נוסח <b>קבוע</b>? (פרק יד, עמ\' 66–67)'),
  h('div', { class: 'card' }, h('h3', {}, '📝 למה נוסח קבוע?'),
    h('p', { html: 'בעבר כל אדם התפלל בנוסח שחיבר בעצמו, ובלבד שהיו בו 3 החלקים (שבח, בקשה, הודאה). <b>אנשי כנסת הגדולה</b> (בתחילת ימי בית המקדש השני) תיקנו <b>נוסח קבוע</b>. הטעמים:' }),
    h('ol', { class: 'story' },
      h('li', { html: 'אחרי גלות בבל רבים לא ידעו לדבר עברית כראוי, ולא הצליחו לחבר תפילה.' }),
      h('li', { html: '<b>תפילה על הכלל:</b> טבעו של אדם לעסוק בענייניו הפרטיים. בנוסח הקבוע מתפללים <b>גם על עם ישראל והעולם כולו</b>.' }),
      h('li', { html: '<b>המילים קדושות ומיוחדות:</b> חיברו אותו גדולי תורה, וביניהם גם נביאים. לכל מילה משמעות עמוקה.' }),
      h('li', { html: '<b>מחבר את כל עם ישראל:</b> אותו נוסח בכל העולם ובכל הדורות.' }))),
  h('div', { class: 'card' }, h('h3', {}, '🧭 הברכות האמצעיות: שני סוגים (פרק יד הלכה ג)'),
    h('ul', {},
      h('li', { html: '<b>למצבו הפרטי של האדם:</b> חונן הדעת, השיבנו, סלח לנו, גואל ישראל, רפאנו, ברך עלינו.' }),
      h('li', { html: '<b>לענייני כלל ישראל:</b> תקע בשופר (קיבוץ גלויות: שכל היהודים יחזרו לארץ ישראל), השיבה שופטינו, ולמלשינים, על הצדיקים, בונה ירושלים, את צמח דוד.' }),
      h('li', { html: '<b>שומע תפילה</b> כוללת את כל הבקשות.' }))),
);

// ---------- תחנה 4: הכוונה ----------
const learnKavana1 = () => h('div', { class: 'learn' },
  bubble('תפילה בלי כוונה היא כמו שיחה בלי להקשיב. איך מתכוננים? (פרק יג, עמ\' 68–69)'),
  h('div', { class: 'card' }, h('h3', {}, '🕰️ הכנה לתפילה'),
    h('ul', {},
      h('li', { html: '<b>חסידים ראשונים</b> היו שוהים (מחכים) <b>שעה אחת לפני התפילה</b>, כדי <b>לכוון את ליבם</b> לה\' ולהתנתק מענייני היום.' }),
      h('li', { html: 'לבחור מקום <b>בלי דברים שמסיחים את הדעת</b> (חפצים, עיתונים, תמונות) ו<b>להשתיק</b> רדיו וטלפון.' }),
      h('li', { html: 'לשבת <b>כמה דקות לפני</b> ולחשוב על <b>נושא התפילה</b>. כך המחשבות על היום מתחלפות במחשבות על התפילה.' }),
      h('li', { html: 'להתפנות קודם, ללבוש בגדים מכובדים כמו לפני מלך, ולא להתחיל מתוך צחוק וקלות ראש.' }))),
  h('div', { class: 'card' }, h('h3', {}, '⭐ הברכה שחשוב במיוחד לכוון בה'),
    h('p', { html: '<b>ברכת אבות</b>, הברכה הראשונה (הלכה ט). כמו כשנכנסים לפני מלך: הכי חשוב להתחיל נכון.' })),
  h('div', { class: 'card' }, h('h3', {}, '✋ מה מותר ומה אסור להחזיק בידיים (הלכות י–יא)'),
    h('p', { html: '<b>מותר:</b> סידור או מחזור, כי הם עוזרים לתפילה.<br><b>אסור:</b> דברים שחושש שייפלו או שמסיחים את הדעת: כסף, טלפון, צלחת עם אוכל, כלי, סכין, תיק, ספרים שאינם לתפילה.<br><b>הטעם:</b> שדעתו לא תהיה טרודה בהם, ויוכל לכוון.' })),
  h('div', { class: 'tip', html: '💡 <b>הסבא בעמ\' 69:</b> אפילו מי שיודע את התפילה בעל פה, כדאי לו <b>להתפלל מתוך הסידור</b>, כדי לשים לב למילים.' }),
);

const learnKavana2 = () => h('div', { class: 'learn' },
  bubble('איך מתפללים: בקול או בלחש? נלמד מהתפילה של <b>חנה</b>! (פרק יג הלכה יב, עמ\' 69)'),
  h('div', { class: 'card' }, h('h3', {}, '🤫 תפילה בלחש: מהתפילה של חנה'),
    h('p', { html: '"וחנה היא <b>מדברת על ליבה</b>, רק <b>שפתיה נעות</b>, <b>וקולה לא ישמע</b>" (ברכות לא ע"א).' }),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'בפסוק'), h('th', {}, 'מה לומדים')),
      h('tr', {}, h('td', {}, 'מדברת על ליבה'), h('td', {}, 'צריך לכוון בלב')),
      h('tr', {}, h('td', {}, 'שפתיה נעות'), h('td', {}, 'צריך לומר את המילים בשפתיים (לא "בלב" בלבד)')),
      h('tr', {}, h('td', {}, 'קולה לא ישמע'), h('td', {}, 'אסור להגביה את הקול, מתפללים בלחש')))),
  h('div', { class: 'card' }, h('h3', {}, '🙊 לא להפריע למתפלל (הלכות יג–טו)'),
    h('ul', {},
      h('li', { html: '<b>אסור לעבור לפני</b> המתפלל (בתוך ארבע אמות, בערך 2 מטר).' }),
      h('li', { html: '<b>אסור לשבת לידו</b> בתוך ארבע אמות (בערך 2 מטר).' }),
      h('li', { html: 'לא לדבר ולא להרעיש לידו, ולא להתפלל בקול רם בציבור.' }),
      h('li', { html: '<b>לכתחילה</b> (הדרך הנכונה מראש) מתפללים בלחש, גם כשמתפללים לבד.' }))),
  h('div', { class: 'tip', html: '💡 <b>טריק:</b> חנה = <b>3 דברים</b>: לב, שפתיים, בלי קול.' }),
);

// ---------- תחנה 5: חזרת הש"ץ ----------
const learnChazan = () => h('div', { class: 'learn' },
  bubble('אחרי שכולם מתפללים בלחש, <b>שליח הציבור</b> (הש"ץ) חוזר על התפילה בקול. למה? (פרק יז, עמ\' 70–71)'),
  h('div', { class: 'card' }, h('h3', {}, '🔁 למה חוזרים?'),
    h('p', { html: 'פעם רבים <b>לא ידעו להתפלל</b>. לכן תיקנו שהש"ץ יחזור בקול על שמונה עשרה, <b>כדי להוציא ידי חובה את מי שאינו יודע</b>: הוא שומע, מכוון ועונה אמן.' }),
    h('p', { html: '❓ <b>האם מי שיודע להתפלל יוצא בשמיעה?</b> <b>לא.</b> מי שיודע חייב להתפלל בעצמו. החזרה היא בשביל מי שלא יודע.' }),
    h('p', { html: '❓ <b>למה חוזרים גם היום?</b> כדי שתקנת חכמים לא תתבטל, ועוד: בחזרת הש"ץ אומרים <b>קדושה</b> (וגם ברכת כהנים), שאפשר לומר רק בציבור.' })),
  h('div', { class: 'card' }, h('h3', {}, '✨ מה אומרים בחזרה?'),
    h('ul', {},
      h('li', { html: '<b>קדושה:</b> מקיימים מצוות קידוש השם: "<b>ונקדשתי בתוך בני ישראל</b>". <b>דבר שבקדושה</b> (תפילה שאומרים רק במניין, כמו קדושה וקדיש) אומרים רק <b>בעשרה</b>.' }),
      h('li', { html: '<b>מודים דרבנן:</b> כשהחזן אומר "מודים", הציבור אומר בעצמו "מודים דרבנן" בלחש, כי <b>על הודאה אי אפשר לסמוך על שליח</b>. כל אחד מודה לה\' בעצמו.' }),
      h('li', { html: '<b>אמן:</b> עונים אמן אחרי כל ברכה של הש"ץ. <b>העונה אמן מצטרף לברכה</b>, כאילו בירך בעצמו.' }))),
  h('div', { class: 'card' }, h('h3', {}, '🙋 מה הכוונה באמן? (הלכות ג–ז)'),
    h('p', { html: '<b>"אמת היא הברכה שבירך, ואני מאמין בזה."</b> ובשלוש עשרה הברכות האמצעיות (הבקשות) מוסיפים בכוונה: <b>"ויהי רצון שתתקיים הבקשה"</b>.' }),
    h('p', { html: '<b>טירחא דציבורא:</b> לא להטריח ולעכב את הציבור.' }),
    h('p', { html: '🤐 בזמן חזרת הש"ץ <b>לא מדברים</b>: מקשיבים ועונים אמן.' })),
);

// ---------- תחנה 6: איפה בספר ----------
const learnWhere = () => h('div', { class: 'learn' },
  bubble('המבחן הוא עם <b>קיצור שולחן ערוך פתוח</b>! 📖 מי שיודעת <b>איפה כתוב כל דבר</b>, מוצאת את התשובה מהר. הנה המפה:'),
  h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'נושא'), h('th', {}, 'איפה')),
    WHERE.map((r) => h('tr', {}, h('td', {}, r.topic), h('td', {}, h('b', {}, r.loc))))),
  h('div', { class: 'tip', html: '💡 <b>טריק: ה = הבוקר</b> (ברכות השחר), <b>יג–יד = שמונה עשרה</b>, <b>יז = חזרת הש"ץ</b>.' }),
);

// ---------- התחנות ----------
const STATIONS = [
  { id: 1, icon: '☀️', title: 'ברכות השחר', sub: 'למה ועל מה', steps: [
    { kind: 'learn', render: learnBrachot1 },
    { kind: 'game', render: quizStep('בוקר של תודה: איזו ברכה על כל פעולה?', byKind('brachot', 'action')) },
    { kind: 'learn', render: learnBrachot2 },
    { kind: 'game', render: (done) => sortGame({ title: 'נזכרת בגמרא או לא?', intro: 'מייני (גררי או הקישי ואז הקישי על הסל) כל ברכה: האם היא על פעולה והיא ברשימת הגמרא, או אחת מארבע שלא?',
      bins: [{ id: 'gemara', label: 'נזכרת בגמרא (על פעולה)' }, { id: 'extra', label: 'לא נזכרת בגמרא' }],
      chips: [...BRACHOT13.map((b) => ({ label: b.text, icon: b.icon, target: 'gemara', hint: b.why, ok: `נכון! ${b.why}` })),
        ...EXTRA4.map((e) => ({ label: e.text, target: 'extra', hint: 'זו אחת מארבע הברכות שלא נזכרו ברשימה בגמרא: היא לא קשורה לפעולה.', ok: 'נכון! אחת מארבע הברכות שלא קשורות לפעולה.' }))], onDone: done }) },
    { kind: 'game', render: (done) => sortGame({ title: 'למה ברצף? ולמה החזן אמר בקול?', intro: 'מייני כל טעם לשאלה שהוא עונה עליה.',
      bins: [{ id: 'seq', label: 'למה אומרים ברצף?' }, { id: 'loud', label: 'למה החזן אמר בקול?' }, { id: 'today', label: 'למה היום כל אחד אומר לעצמו?' }],
      chips: [
        { label: 'בטרדת הקימה אפשר לשכוח ברכה, ובסדר זוכרים את כולן', target: 'seq', hint: 'כשקמים ממהרים ושוכחים, ולכן אומרים הכול על הסדר.' },
        { label: 'רצו לברך בצורה מכובדת: ידיים נקיות ולבוש מכובד', target: 'seq', hint: 'קודם מתלבשים ורוחצים, ואז מברכים.' },
        { label: 'קשה לכוון מיד כשקמים, ורק אחרי שמתלבשים ורוחצים פנים אפשר לכוון', target: 'seq', hint: 'כוונה מגיעה אחרי שמתעוררים.' },
        { label: 'כדי להוציא ידי חובה את מי שלא יודע אותן בעל פה', target: 'loud', hint: 'החזן אמר בקול כדי שמי שלא יודע ישמע ויצא ידי חובה.' },
        { label: 'היום רוב האנשים כבר יודעים אותן', target: 'today', hint: 'אין צורך שהחזן יוציא אותנו, כי כולם יודעים.' }], onDone: done }) },
    { kind: 'game', render: quizStep('חידון: ברכות השחר', bank('brachot'), 8) },
    { kind: 'game', render: (done) => sortGame({ title: '🏆 אתגר: משל ונמשל', intro: 'בכל סל כתוב דבר מהמשל על הטייס. גררי אליו מה שמתאים לו אצל האדם.',
      bins: [{ id: 'pilot', label: '✈️ הטייס' }, { id: 'ok', label: 'כשהמטוס תקין' }, { id: 'fault', label: 'כשיש תקלה במטוס' }],
      chips: [
        { label: 'האדם', target: 'pilot', hint: 'הטייס הוא המשל, והאדם הוא הנמשל.' },
        { label: 'כשהאדם בריא', target: 'ok', hint: 'המטוס התקין הוא כמו אדם בריא.' },
        { label: 'כשחסר לו משהו או שהוא חולה', target: 'fault', hint: 'תקלה במטוס היא כמו שחסר משהו לאדם.' }], oneAtATime: true, onDone: done }) },
  ] },
  { id: 2, icon: '📿', title: 'מי ששכח ומאה ברכות', sub: 'שכחתי! ומה עם 100', steps: [
    { kind: 'learn', render: learnForgot },
    { kind: 'game', render: (done) => sortGame({ title: 'שכחתי! מה עכשיו?', intro: 'אלעד שכח ברכות השחר ופתח בתפילה. אילו ברכות אומרים אחרי התפילה, ואילו לא?',
      bins: [{ id: 'after', label: 'אומרים אחרי התפילה' }, { id: 'no', label: 'לא אומרים: כבר יצאתי' }],
      chips: [
        { label: 'אלוקי נשמה', target: 'no', hint: 'יצא בברכת "מחיה המתים" בשמונה עשרה.' },
        { label: 'ברכות התורה', target: 'no', hint: 'יצא בברכת "אהבה רבה".' },
        ...['פוקח עורים', 'מלביש ערומים', 'שעשה לי כל צרכי', 'הנותן לשכוי בינה', 'זוקף כפופים', 'על נטילת ידיים'].map((t) => ({ label: t, target: 'after', hint: 'את כל הברכות חוץ משתיים אפשר לומר אחרי התפילה.' }))], onDone: done }) },
    { kind: 'game', render: (done) => sortGame({ title: 'באיזו ברכה יצאתי?', intro: 'לכל אחת משתי הברכות הנשכחות יש ברכה בתפילה שמכסה אותה. התאימי.',
      bins: [{ id: 'ahava', label: '"אהבה רבה"' }, { id: 'mechaye', label: '"מחיה המתים"' }],
      chips: [
        { label: 'ברכות התורה', target: 'ahava', hint: 'ברכות התורה: יצא באהבה רבה.' },
        { label: '"ותן בלבנו להבין ולהשכיל, לשמוע ללמוד וללמד..."', target: 'ahava', hint: 'זה הציטוט מאהבה רבה, והוא על לימוד תורה.' },
        { label: 'אלוקי נשמה', target: 'mechaye', hint: 'אלוקי נשמה: יצא במחיה המתים.' },
        { label: '"מחיה מתים אתה... מחיה מתים ברחמים רבים"', target: 'mechaye', hint: 'זה הציטוט ממחיה המתים, והוא על נשמות.' }], onDone: done }) },
    { kind: 'learn', render: learn100 },
    { kind: 'game', render: quizStep('בונים 100: חשבון ברכות', byKind('forgot', 'calc')) },
    { kind: 'game', render: quizStep('חידון: שכחתי ומאה ברכות', bank('forgot'), 8) },
    { kind: 'game', render: quizStep('🏆 אתגר: דוד המלך והמגפה', byKind('forgot', 'challenge')) },
  ] },
  { id: 3, icon: '🙏', title: 'שמונה עשרה', sub: 'מצווה, מבנה ונוסח', steps: [
    { kind: 'learn', render: learnTfila1 },
    { kind: 'game', render: (done) => sortGame({ title: 'שבח, בקשה או הודאה?', intro: 'מייני את 19 הברכות לשלושת חלקי התפילה.',
      bins: [{ id: 'shevach', label: 'שבח' }, { id: 'bakasha', label: 'בקשה' }, { id: 'hoda', label: 'הודאה' }],
      chips: NINETEEN.map((b) => ({ label: b.name, target: b.part, hint: `זו ברכה מספר ${b.n} מתוך 19: ${PARTS[b.part]}.`, ok: `נכון! ברכה ${b.n}: ${PARTS[b.part]}.` })), onDone: done }) },
    { kind: 'learn', render: learnTfila2 },
    { kind: 'game', render: (done) => sortGame({ title: 'תפילה, אב וקורבן', intro: 'כל תפילה קשורה לאב ולקורבן. גררי כל אחד לתפילה שלו.',
      bins: TFILOT.map((t) => ({ id: t.id, label: t.name })),
      chips: TFILOT.flatMap((t) => [
        t.av && { label: t.av, target: t.id, hint: `${t.av} תיקן ${t.name}: "${t.verse}".` },
        { label: t.korban, target: t.id, hint: `${t.name} כנגד ${t.korban}.` }].filter(Boolean)), onDone: done }) },
    { kind: 'learn', render: learnTfila3 },
    { kind: 'game', render: (done) => sortGame({ title: 'בקשה פרטית או בקשה לכלל?', intro: 'מייני 12 בקשות: האם הן למצבו הפרטי של האדם, או לענייני כלל ישראל? (שומע תפילה כוללת הכול, אז היא לא כאן.)',
      bins: [{ id: 'private', label: 'בשבילי (מצב פרטי)' }, { id: 'klal', label: 'בשביל כל עם ישראל' }],
      chips: NINETEEN.filter((b) => b.scope === 'private' || b.scope === 'klal').map((b) => ({ label: b.name, target: b.scope, hint: b.scope === 'private' ? 'זו בקשה למצבו הפרטי של האדם.' : 'זו בקשה לענייני כלל ישראל.' })), onDone: done }) },
    { kind: 'game', render: quizStep('חידון: שמונה עשרה', bank('tfila'), 8) },
    { kind: 'game', render: (done) => multiPick({ title: '🏆 אתגר: למה נוסח קבוע?', intro: 'סמני את <b>כל</b> הטעמים הנכונים לכך שתיקנו נוסח קבוע לתפילה, ואז לחצי "בדקי".',
      options: [
        { t: 'בנוסח הקבוע מתפללים גם על עם ישראל והעולם, ולא רק על ענייננו הפרטיים', ok: true },
        { t: 'המילים קדושות: חיברו אותו גדולי תורה, וביניהם נביאים', ok: true },
        { t: 'מחבר את כל עם ישראל: אותו נוסח בכל העולם ובכל הדורות', ok: true },
        { t: 'כדי שהתפילה תהיה קצרה יותר', ok: false, why: 'הנוסח הקבוע לא נועד לקצר' },
        { t: 'כי אסור לבקש בקשות אישיות', ok: false, why: 'מותר, ובשומע תפילה מבקשים הכול' },
        { t: 'כדי שהחזן יתפלל במקום כולם', ok: false, why: 'כל אחד מתפלל בעצמו' },
        { t: 'כדי שלא יצטרכו לכוון', ok: false, why: 'כוונה נשארת הכי חשובה' }],
      explain: 'נכון! שלושת הטעמים: תפילה על הכלל, מילים קדושות, וחיבור כל עם ישראל. (עוד טעם בספר: אחרי גלות בבל רבים לא ידעו לדבר עברית כראוי.)', onDone: done }) },
  ] },
  { id: 4, icon: '💭', title: 'הכוונה בתפילה', sub: 'לחש, ידיים וכוונה', steps: [
    { kind: 'learn', render: learnKavana1 },
    { kind: 'game', render: (done) => sortGame({ title: 'מה מותר להחזיק בתפילה?', intro: 'מייני כל חפץ: האם מותר להחזיק אותו ביד בזמן שמונה עשרה?',
      bins: [{ id: 'ok', label: 'מותר להחזיק' }, { id: 'no', label: 'אסור להחזיק' }],
      chips: [...HOLD_OK.map((t) => ({ label: t, target: 'ok', hint: 'סידור ומחזור עוזרים לתפילה, ולכן מותר.' })),
        ...HOLD_NO.map((t) => ({ label: t, target: 'no', hint: 'זה מסיח את הדעת או שחושש שייפול, ואז אי אפשר לכוון.' }))], onDone: done }) },
    { kind: 'learn', render: learnKavana2 },
    { kind: 'game', render: (done) => sortGame({ title: 'חנה מלמדת', intro: 'לכל חלק בפסוק על חנה יש דין. התאימי.',
      bins: [{ id: 'lev', label: '"מדברת על ליבה"' }, { id: 'sfa', label: '"רק שפתיה נעות"' }, { id: 'kol', label: '"וקולה לא ישמע"' }],
      chips: [{ label: 'צריך לכוון בלב', target: 'lev', hint: '"על ליבה": הלב והכוונה.' }, { label: 'צריך לומר את המילים בשפתיים', target: 'sfa', hint: '"שפתיה נעות": המילים יוצאות בשפתיים.' }, { label: 'אסור להגביה את הקול', target: 'kol', hint: '"קולה לא ישמע": מתפללים בלחש.' }], onDone: done }) },
    { kind: 'game', render: (done) => sortGame({ title: 'נכון או לא נכון?', intro: 'קראי כל משפט והחליטי: נכון או לא נכון.', oneAtATime: true,
      bins: [{ id: 'yes', label: '✅ נכון' }, { id: 'no', label: '❌ לא נכון' }],
      chips: TF.map((t) => ({ label: t.s, target: t.t ? 'yes' : 'no', hint: t.why, ok: `נכון! ${t.why}` })), onDone: done }) },
    { kind: 'game', render: quizStep('חידון: הכוונה בתפילה', bank('kavana'), 8) },
    { kind: 'game', render: quizStep('🏆 אתגר: מה עושים?', byKind('kavana', 'challenge')) },
  ] },
  { id: 5, icon: '🔁', title: 'חזרת הש"ץ', sub: 'קדושה, מודים ואמן', steps: [
    { kind: 'learn', render: learnChazan },
    { kind: 'game', render: (done) => sortGame({ title: 'מה אומרים?', intro: 'החזן אומר משהו בחזרה. מה הציבור אומר?', oneAtATime: true,
      bins: [{ id: 'amen', label: 'אמן' }, { id: 'kedusha', label: 'קדושה' }, { id: 'modim', label: 'מודים דרבנן' }],
      chips: [
        { label: 'החזן סיים את ברכת "רפאנו"', target: 'amen', hint: 'אחרי כל ברכה עונים אמן.' },
        { label: 'החזן סיים את ברכת "מגן אברהם" (סוף ברכת אבות)', target: 'amen', hint: 'אחרי כל ברכה עונים אמן.' },
        { label: 'החזן סיים את ברכת "שים שלום"', target: 'amen', hint: 'אחרי כל ברכה עונים אמן.' },
        { label: 'החזן אומר "מודים אנחנו לך"', target: 'modim', hint: 'על הודאה אי אפשר לסמוך על שליח, אז הציבור אומר מודים דרבנן.' },
        { label: 'החזן מתחיל את הקדושה: "נקדש את שמך בעולם"', target: 'kedusha', hint: 'בקדושה הציבור עונה "קדוש קדוש קדוש".' }], onDone: done }) },
    { kind: 'game', render: (done) => sortGame({ title: 'מושג והסבר', intro: 'התאימי כל הסבר למושג שלו.',
      bins: [{ id: 'chazara', label: 'חזרת הש"ץ' }, { id: 'kedusha', label: 'קדושה' }, { id: 'modim', label: 'מודים דרבנן' }, { id: 'amen', label: 'אמן' }, { id: 'tircha', label: 'טירחא דציבורא' }],
      chips: [
        { label: 'הש"ץ חוזר על התפילה בקול כדי להוציא את מי שלא יודע', target: 'chazara', hint: 'זה הטעם של חזרת הש"ץ.' },
        { label: '"ונקדשתי בתוך בני ישראל": רק בעשרה', target: 'kedusha', hint: 'קדושה היא קידוש השם, ואומרים אותה בעשרה.' },
        { label: 'הציבור מודה בעצמו, כי על הודאה אי אפשר לסמוך על שליח', target: 'modim', hint: 'מודים דרבנן: כל אחד מודה בעצמו.' },
        { label: '"אמת היא הברכה שבירך, ואני מאמין בזה"', target: 'amen', hint: 'זה פירוש המילה אמן.' },
        { label: 'לא להטריח ולעכב את הציבור', target: 'tircha', hint: 'טירחא דציבורא: לא להטריח את הציבור.' }], onDone: done }) },
    { kind: 'game', render: quizStep('חידון: חזרת הש"ץ', bank('chazan'), 8) },
    { kind: 'game', render: (done) => sortGame({ title: '🏆 אתגר: אמן של בקשה', intro: 'באילו ברכות מוסיפים באמן בכוונה "ויהי רצון שתתקיים הבקשה"? מייני.',
      bins: [{ id: 'add', label: 'מוסיפים: "ויהי רצון שתתקיים הבקשה"' }, { id: 'no', label: 'לא מוסיפים' }],
      chips: [...['רפאנו', 'ברך עלינו', 'סלח לנו', 'שומע תפילה', 'בונה ירושלים', 'חונן הדעת'].map((t) => ({ label: t, target: 'add', hint: 'זו אחת מ-13 הברכות האמצעיות: בקשה.' })),
        ...['אבות', 'גבורות', 'אתה קדוש', 'רצה', 'מודים', 'שים שלום'].map((t) => ({ label: t, target: 'no', hint: 'זו ברכת שבח או הודאה, ולא בקשה.' }))], onDone: done }) },
  ] },
  { id: 6, icon: '📖', title: 'מוצאים בספר', sub: 'ספר פתוח במבחן', steps: [
    { kind: 'learn', render: learnWhere },
    { kind: 'game', render: quizStep('איפה כתוב?', bank('where'), 8) },
    { kind: 'game', render: (done) => sortGame({ title: '🏆 אתגר: באיזה פרק?', intro: 'לכל נושא יש פרק. מייני: ה (בוקר), יג–יד (שמונה עשרה) או יז (חזרת הש"ץ).',
      bins: CHAPTERS.map((c) => ({ id: c.id, label: c.label })),
      chips: WHERE.map((r) => ({ label: r.topic, target: r.ch, hint: `${r.topic}: ${r.loc}.` })), onDone: done }) },
  ] },
];

const starsFor = (m) => (m <= 2 ? 3 : m <= 6 ? 2 : 1);

// ---------- מסכים ----------
function topBar(back) {
  return h('div', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה למפה', onclick: () => go('') }, '🗺️ מפה') : h('span', {}),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'צליל', onclick: (e) => { setMuted(!isMuted()); e.currentTarget.textContent = isMuted() ? '🔇' : '🔊'; } }, isMuted() ? '🔇' : '🔊'));
}

function mapScreen() {
  const total = Object.values(state.stars).reduce((a, b) => a + b, 0);
  const examId = NSTATIONS + 1;
  const nodes = [...STATIONS.map((s) => ({ ...s, stars: state.stars[s.id] || 0, route: `s${s.id}` })),
    { id: examId, icon: '📝', title: 'מבחן ניסיון', sub: state.exam ? `ציון אחרון: ${state.exam.score}` : '22 שאלות + כתבי במחברת', stars: 0, route: 'exam' }];
  app.replaceChildren(topBar(false), h('div', { class: 'map-screen' },
    h('h1', {}, 'תפילה ובוקר'), h('p', { class: 'subtitle' }, 'חזרה למבחן בהלכה · 23.12 · ברכות השחר ושמונה עשרה'),
    h('div', { class: 'total' }, `⭐ ${total} / ${NSTATIONS * 3}`),
    h('div', { class: 'path' }, nodes.map((n, i) => h('button', { class: `node ${n.stars ? 'done' : ''} ${i % 2 ? 'odd' : ''}`, type: 'button', 'data-route': n.route,
      onclick: () => { sfx('tap'); go(n.route); } },
      h('span', { class: 'node-icon' }, n.icon),
      h('span', { class: 'node-text' }, h('b', {}, `${n.id}. ${n.title}`), h('small', {}, n.sub)),
      n.id < examId ? h('span', { class: 'node-stars' }, '★'.repeat(n.stars) + '☆'.repeat(3 - n.stars)) : ''))),
    h('div', { class: 'map-foot' },
      h('button', { class: 'btn', type: 'button', onclick: () => go('summary') }, '📄 דף סיכום להדפסה'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (confirm('למחוק את כל ההתקדמות ולהתחיל מחדש?')) { localStorage.removeItem(KEY); location.hash = ''; location.reload(); } } }, 'התחלה מחדש'))));
}

function stationScreen(st) {
  let i = 0, mistakes = 0;
  const host = h('div', { class: 'station' });
  const dots = h('div', { class: 'dots' });
  app.replaceChildren(topBar(true), h('div', { class: 'station-head' }, h('span', { class: 'st-icon' }, st.icon), h('h1', {}, st.title)), dots, host);
  const show = () => {
    dots.replaceChildren(...st.steps.map((_, k) => h('span', { class: `dot ${k < i ? 'past' : k === i ? 'now' : ''}` })));
    const step = st.steps[i];
    window.scrollTo({ top: 0 });
    if (step.kind === 'learn') {
      host.replaceChildren(step.render(), h('button', { class: 'btn primary next', type: 'button', onclick: advance }, 'הבנתי, ממשיכה! ←'));
    } else host.replaceChildren(step.render((m) => { mistakes += m; advance(); }));
  };
  const advance = () => {
    i++;
    if (i < st.steps.length) return show();
    const stars = starsFor(mistakes);
    state.stars[st.id] = Math.max(state.stars[st.id] || 0, stars);
    save();
    confetti(); sfx('win');
    dots.replaceChildren();
    host.replaceChildren(h('div', { class: 'finish' },
      h('div', { class: 'big-stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
      h('h2', {}, `סיימת את תחנה ${st.id}!`),
      bubble(stars === 3 ? 'מדהים! את ממש יודעת את זה 🌟' : 'כל הכבוד! אפשר לחזור לתחנה ולשפר כוכבים 💪', 'good'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => go('') }, 'חזרה למפה')));
  };
  show();
}

function examScreen() {
  const pick = Object.keys(TOPICS).flatMap((t) => shuffle(bank(t)).slice(0, t === 'where' ? 2 : 4));
  const wrongBy = {}, firstTry = new Set();
  const host = h('div', { class: 'station' });
  app.replaceChildren(topBar(true), h('div', { class: 'station-head' }, h('span', { class: 'st-icon' }, '📝'), h('h1', {}, 'מבחן ניסיון')), host);
  host.append(bubble(`חלק א׳: ${pick.length} שאלות בחירה מכל התחנות. אם טועים, השאלה חוזרת בסוף. אחר כך חלק ב׳: שאלות פתוחות "כתבי במחברת", כמו במבחן האמיתי. בהצלחה! 🍀`),
    h('button', { class: 'btn primary next', type: 'button', id: 'exam-go', onclick: start }, 'יאללה, מתחילה! ←'));
  function start() {
    host.replaceChildren(quiz({ title: 'מבחן ניסיון: חלק א׳', questions: shuffle(pick),
      onAnswer: (item, ok) => { if (!item.retry) { if (ok) firstTry.add(item.q); else wrongBy[item.topic] = (wrongBy[item.topic] || 0) + 1; } },
      onDone: () => {
        const score = Math.round((firstTry.size / pick.length) * 100);
        state.exam = { score, at: Date.now() }; save();
        if (score >= 85) confetti();
        const weak = Object.entries(wrongBy).sort((a, b) => b[1] - a[1]);
        host.replaceChildren(h('div', { class: 'finish' },
          h('div', { class: 'score' }, score), h('h2', {}, 'חלק א׳: הציון שלך (בניסיון הראשון)'),
          bubble(score >= 90 ? 'וואו! את מוכנה למבחן! 🏆' : score >= 70 ? 'יפה מאוד! עוד חזרה קטנה וזה מושלם 💪' : 'כדאי לחזור על התחנות ולנסות שוב 🙂', 'good'),
          weak.length ? h('div', { class: 'card' }, h('h3', {}, 'כדאי לחזור על:'), h('ul', {}, weak.map(([t, n]) => h('li', {}, h('a', { href: `#s${TOPICS[t].station}` }, `${TOPICS[t].name}`), ` (${n === 1 ? 'טעות אחת' : `${n} טעויות`})`)))) : '',
          h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', id: 'to-part2', onclick: () => go('exam2') }, 'חלק ב׳: כתבי במחברת ←'), h('button', { class: 'btn', type: 'button', onclick: () => examScreen() }, 'מבחן חדש'), h('button', { class: 'btn', type: 'button', onclick: () => go('') }, 'מפה'))));
      } }));
  }
}

function exam2Screen() {
  const marks = new Array(OPEN.length).fill(null);
  const host = h('div', { class: 'station' });
  const result = h('div', { class: 'exam2-result' });
  app.replaceChildren(topBar(true), h('div', { class: 'station-head' }, h('span', { class: 'st-icon' }, '✍️'), h('h1', {}, 'כתבי במחברת')), host);
  const update = () => {
    const done = marks.filter((m) => m !== null).length, ok = marks.filter((m) => m === true).length;
    if (done === OPEN.length) {
      state.exam2 = { ok, total: OPEN.length, at: Date.now() }; save();
      result.replaceChildren(h('div', { class: 'finish' }, h('h2', { id: 'exam2-count' }, `עניתי נכון על ${ok} מתוך ${OPEN.length}`),
        bubble(ok === OPEN.length ? 'מצוין! את מוכנה לשאלות הפתוחות 🏆' : 'כדאי לחזור על השאלות שסימנת "צריך לחזור", ולנסות לכתוב שוב 💪', 'good'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => go('') }, 'מפה'))));
      if (ok === OPEN.length) confetti();
    } else result.replaceChildren(h('p', { class: 'subtitle' }, `סימנת ${done} מתוך ${OPEN.length}`));
  };
  host.append(bubble('חלק ב׳: במבחן האמיתי יהיו שאלות פתוחות. קראי כל שאלה, <b>כתבי תשובה במחברת</b>, ואז לחצי "הראי תשובה לדוגמה" והשווי. בסוף סמני לעצמך אם ענית נכון. אין ציון לחלק הזה, רק ספירה.'));
  OPEN.forEach((o, i) => {
    const sample = h('div', { class: 'sample', hidden: true }, h('b', {}, 'תשובה לדוגמה: '), o.sample);
    const marksRow = h('div', { class: 'row', hidden: true });
    const card = h('div', { class: 'open-q', 'data-q': String(i) });
    const mark = (v) => { marks[i] = v; card.classList.toggle('ok', v); card.classList.toggle('again', !v); sfx(v ? 'good' : 'bad'); update(); };
    marksRow.append(h('button', { class: 'btn mark-ok', type: 'button', onclick: () => mark(true) }, '✔ עניתי נכון'), h('button', { class: 'btn mark-bad', type: 'button', onclick: () => mark(false) }, '✘ צריך לחזור'));
    card.append(h('h3', {}, `${i + 1}. ${o.q}`), h('div', { class: 'where' }, `📖 איפה בספר: ${o.where}`),
      h('button', { class: 'btn show-ans', type: 'button', onclick: (e) => { sample.hidden = false; marksRow.hidden = false; e.currentTarget.hidden = true; } }, 'הראי תשובה לדוגמה'),
      sample, marksRow);
    host.append(card);
  });
  host.append(result);
  update();
}

function summaryScreen() {
  const row = (...cells) => h('tr', {}, cells.map((c) => h('td', {}, c)));
  app.replaceChildren(topBar(true), h('div', { class: 'summary' },
    h('div', { class: 'no-print row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨️ הדפסה')),
    h('h1', {}, 'סיכום למבחן בהלכה: ברכות השחר ותפילת שמונה עשרה'),
    h('h2', {}, '1. ברכות השחר (פרק ה הלכות א–ב; עמ\' 60–62)'),
    h('ul', {},
      h('li', {}, 'על כל פעולה שעושים בבוקר, חכמים תיקנו ברכה (מקור מהגמרא, מסכת ברכות).'),
      h('li', {}, h('b', {}, 'משל ונמשל: '), 'הטייס לא שם לב למכשירים כשהכול תקין, רק כשיש תקלה. כך האדם הבריא. לכן תיקנו ברכות כל בוקר, גם כשהכול בסדר.')),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'הפעולה'), h('th', {}, 'הברכה')),
      BRACHOT13.map((b) => row(String(b.n), `${b.icon} ${b.action}`, h('b', {}, b.text)))),
    h('p', {}, h('b', {}, 'ארבע ברכות שלא נזכרו בגמרא: '), EXTRA4.map((e) => e.text).join(', '), '. (אישה אומרת "שעשני כרצונו".) הן לא קשורות לפעולה מסוימת.'),
    h('p', {}, h('b', {}, 'למה ברצף? '), 'בטרדת הקימה אפשר לשכוח; רצו לברך בצורה מכובדת (ידיים נקיות ולבוש מכובד); קשה לכוון מיד כשקמים. החזן אמר בקול כדי להוציא את מי שלא יודע, והיום רוב האנשים יודעים.'),
    h('h2', {}, '2. מי ששכח ומאה ברכות (פרק ה הלכות ז–ח; עמ\' 63)'),
    h('ul', {},
      h('li', {}, 'מי ששכח ברכות השחר אומר אותן אחרי התפילה, חוץ משתיים: ברכות התורה (יצא ב"אהבה רבה") ו"אלוקי נשמה" (יצא ב"מחיה המתים"). כבר הודה על כך בתפילה.'),
      h('li', {}, 'חייב אדם לברך בכל יום 100 ברכות. תיקן דוד המלך בזמן מגפה שמתו בה מאה נפשות בכל יום. "הֻקַם עָל": על = 70 + 30 = 100.'),
      h('li', {}, 'יום חול: 19 × 3 = 57, ו-100 − 57 = 43 משלימים משאר הברכות.'),
      h('li', {}, 'שבת: 7 ברכות בעמידה × 4 תפילות = 28, חסרות 29. משלימים בברכות על אוכל (פירות ומיני מתיקה) ובשמיעת ברכות העולים לתורה ולענות אמן.')),
    h('h2', {}, '3. שמונה עשרה: מצווה ומבנה (פרק יג הלכות ו–ח, פרק יד; עמ\' 64–67)'),
    h('ul', {},
      h('li', {}, 'מצוות עשה להתפלל כל יום (רמב"ם): "ועבדתם את ה\' אלוקיכם", "ולעבדו בכל לבבכם": איזו עבודה שבלב? זו תפילה. העיקר הוא הכוונה בלב.'),
      h('li', {}, h('b', {}, 'שלושה חלקים: '), 'שבח, בקשה, הודאה. כמו עבד לפני המלך.')),
    h('table', { class: 'facts' }, h('tr', {}, ...Object.values(PARTS).map((p) => h('th', {}, p))),
      h('tr', {}, ...['shevach', 'bakasha', 'hoda'].map((k) => h('td', {}, NINETEEN.filter((b) => b.part === k).map((b) => h('div', {}, `${b.n}. ${b.name}`)))))),
    h('p', {}, '"שמונה עשרה": בהתחלה היו 18, ו"ולמלשינים" נוספה אחר כך, ולכן היום 19.'),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'תפילה'), h('th', {}, 'אב (הלכה ו)'), h('th', {}, 'קורבן (הלכה ז)')),
      TFILOT.map((t) => row(h('b', {}, t.name), t.av ? `${t.av}: "${t.verse}"` : 'אין (רק קשורה לקורבנות)', t.korban))),
    h('ul', {},
      h('li', {}, h('b', {}, 'למה נוסח קבוע (אנשי כנסת הגדולה)? '), 'בעבר כל אחד חיבר בעצמו. הטעמים: רבים לא ידעו עברית כראוי; תפילה על הכלל; המילים קדושות (גדולי תורה ונביאים); מחבר את כל עם ישראל בכל העולם ובכל הדורות.'),
      h('li', {}, h('b', {}, 'ברכות אמצעיות, פרטי: '), 'חונן הדעת, השיבנו, סלח לנו, גואל ישראל, רפאנו, ברך עלינו. ', h('b', {}, 'כלל: '), 'תקע בשופר, השיבה שופטינו, ולמלשינים, על הצדיקים, בונה ירושלים, את צמח דוד. שומע תפילה כוללת הכול.')),
    h('h2', {}, '4. הכוונה בתפילה (פרק יג; עמ\' 68–69)'),
    h('ul', {},
      h('li', {}, 'חסידים ראשונים שהו שעה אחת לפני התפילה כדי לכוון את ליבם.'),
      h('li', {}, 'הכנה: מקום בלי דברים מסיחים, להשתיק טלפון ורדיו, לשבת כמה דקות ולחשוב על נושא התפילה.'),
      h('li', {}, 'חשוב במיוחד לכוון בברכת אבות (הברכה הראשונה).'),
      h('li', {}, h('b', {}, 'בידיים: '), 'מותר סידור ומחזור. אסור כסף, טלפון, צלחת אוכל, כלי, סכין, תיק וספרים שאינם לתפילה, כי דעתו תהיה טרודה בהם.'),
      h('li', {}, h('b', {}, 'חנה: '), '"מדברת על ליבה" = לכוון בלב; "שפתיה נעות" = לומר את המילים בשפתיים; "קולה לא ישמע" = בלחש. לכתחילה בלחש גם ביחידות, ובציבור לא מגביהים קול.'),
      h('li', {}, 'לא להפריע למתפלל: לא לעבור לפניו, לא לשבת לידו (בתוך ארבע אמות, בערך 2 מטר), לא להרעיש.'),
      h('li', {}, 'גם מי שיודע בעל פה כדאי שיתפלל מתוך הסידור.')),
    h('h2', {}, '5. חזרת הש"ץ (פרק יז; עמ\' 70–71)'),
    h('ul', {},
      h('li', {}, 'תיקנו חזרה כדי להוציא ידי חובה את מי שלא יודע להתפלל. מי שיודע חייב להתפלל בעצמו.'),
      h('li', {}, 'גם היום חוזרים: כדי שתקנת חכמים לא תתבטל, ובחזרה אומרים קדושה (רק בעשרה).'),
      h('li', {}, 'קדושה = קידוש השם, "ונקדשתי בתוך בני ישראל". מודים דרבנן: על הודאה אי אפשר לסמוך על שליח.'),
      h('li', {}, 'אמן: העונה אמן מצטרף לברכה. הכוונה: "אמת היא הברכה שבירך, ואני מאמין בזה". בשלוש עשרה האמצעיות: "ויהי רצון שתתקיים הבקשה".'),
      h('li', {}, 'לא מדברים בזמן חזרת הש"ץ, מקשיבים ועונים אמן. טירחא דציבורא: לא להטריח את הציבור.')),
    h('h2', {}, '6. איפה בספר'),
    h('table', { class: 'facts' }, h('tr', {}, h('th', {}, 'נושא'), h('th', {}, 'איפה')), WHERE.map((r) => row(r.topic, h('b', {}, r.loc)))),
    h('p', {}, h('b', {}, 'טריק: '), 'ה = הבוקר, יג–יד = שמונה עשרה, יז = חזרת הש"ץ.')));
}

// ---------- ניתוב ----------
function go(route) { location.hash = route; }
function render() {
  const r = location.hash.slice(1);
  const st = STATIONS.find((s) => `s${s.id}` === r);
  if (st) stationScreen(st);
  else if (r === 'exam') examScreen();
  else if (r === 'exam2') exam2Screen();
  else if (r === 'summary') summaryScreen();
  else mapScreen();
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', render);
render();
