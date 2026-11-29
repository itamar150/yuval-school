// The seven learning stations. Game data only — pictures live in assets.js.
// Rewards: passing (60%) gives `wear`, an item worn by the character; 80% gives `bonus` for the
// collection; a perfect round (100%) gives the station's sparkle that circles the character.
export const PASS = 0.6;
export const BONUS = 0.8;
export const PERFECT = 1;

export const STATIONS = [
  { id: 1, name: 'עמק המספרים', topic: 'מספרים בספרות ובמילים', intro: 'בעמק הזה כל מספר נכתב בשתי דרכים: בספרות ובמילים. עזרי לתושבים לתרגם!', color: '#4caf6a', wear: 'item-backpack', bonus: 'collect-crystal' },
  { id: 2, name: 'מערת הערך', topic: 'המבנה העשרוני וערך הספרה', intro: 'במערה כל ספרה זוהרת לפי המקום שלה. גלי כמה שווה כל ספרה.', color: '#6a5ae0', wear: 'item-power-crystal', bonus: 'collect-star' },
  { id: 3, name: 'בית המלאכה למספרים', topic: 'בניית מספרים מספרות', intro: 'בבית המלאכה בונים מספרים! הרכיבי את המספר הקטן ביותר או הגדול ביותר.', color: '#e09a2b', wear: 'item-scarf', bonus: 'collect-compass' },
  { id: 4, name: 'גשר המספרים', topic: 'המספר הקודם והמספר העוקב', intro: 'כדי לחצות את הגשר צריך למצוא את השכנים של כל מספר: הקודם והעוקב.', color: '#2aa7d8', wear: 'item-wand', bonus: 'collect-potion' },
  { id: 5, name: 'שביל הסדר', topic: 'סידור מספרים מהקטן לגדול', intro: 'אבני השביל התבלבלו! סדרי את המספרים מהקטן לגדול כדי להמשיך.', color: '#3f9d4f', wear: 'item-glow-star', bonus: 'collect-chest' },
  { id: 6, name: 'יער הדפוסים', topic: 'סדרות וחוקיות', intro: 'ביער הקסום כל סדרה מסתירה חוקיות. גלי אותה והמשיכי את הסדרה.', color: '#9a4fd6', wear: 'item-ribbon', bonus: 'collect-wings' },
  { id: 7, name: 'טירת החיבור', topic: 'חיבור במאונך', intro: 'שערי הטירה נפתחים רק למי שפותרת תרגילי חיבור. בהצלחה!', color: '#d6557f', wear: 'collect-crown', bonus: 'collect-trophy' },
];


// ---------- the exam world ("מסע המבחן") ----------
// Same shape as STATIONS, plus `art` (1-7): which existing picture set (background, island, 3D decor) the
// station reuses. Prizes reuse the existing images too, but the exam world owns its own copy of them:
// every station gives its own prize when passed (`wear`, 7 of them wearable, spread along the path);
// there is no 80% item here (`bonus` is null), and a perfect round gives the sparkle.
// The questions and the reminder card of a topic live in js/engine/exam/<topic>.js; a station whose
// topic is not registered in js/engine/exam/index.js shows as "בקרוב".
const examStation = (id, name, topic, intro, color, art, wear, bonus, extra = {}) => ({ id, name, topic, intro, color, art, wear, bonus, ...extra });
export const MOCK_STATION = 114;
export const EXAM_STATIONS = [
  examStation(101, 'מכרה הערכים', 'מבנה עשרוני', 'במכרה מפרקים מספרים לחלקים ומרכיבים אותם בחזרה. שימי לב לאפסים!', '#6a5ae0', 2, 'item-backpack', null),
  examStation(102, 'מסילת הקפיצות', 'ישר המספרים', 'על המסילה כל קפיצה היא בגודל אחר. גלי את הגודל ומצאי את המקום.', '#2aa7d8', 4, 'collect-crystal', null),
  examStation(103, 'עיר הפסים', 'מקבילות ומאונכות', 'בעיר יש רחובות שלא נפגשים לעולם, ורחובות שנפגשים בפינה ישרה. מי מקביל ומי מאונך?', '#4caf6a', 1, 'item-power-crystal', null),
  examStation(104, 'גן הראשוניים', 'מספרים ראשוניים ופריקים', 'בגן גדלים רק מספרים ראשוניים. תבדקי מי באמת שייך לכאן.', '#3f9d4f', 5, 'collect-star', null),
  examStation(105, 'מפעל הפעולות', 'ארבע פעולות וחילוק בפילוג', 'במפעל מחברים, מחסרים, מכפילים ומחלקים. כל תרגיל נבדק בקפידה.', '#e09a2b', 3, 'item-scarf', null),
  examStation(106, 'מגדל הסוגריים', 'סדר פעולות', 'במגדל יש סדר קבוע: קודם הסוגריים. מה פותרים קודם?', '#9a4fd6', 7, 'collect-compass', null),
  examStation(107, 'מצפן הזוויות', 'זוויות', 'המצפן מראה לכל כיוון זווית אחרת: חדה, ישרה, קהה או שטוחה.', '#17a2c9', 6, 'item-wand', null),
  examStation(108, 'ארמון הנעלם', 'מציאת הנעלם', 'בארמון מסתתר מספר חסר בכל תרגיל. מצאי אותו!', '#d6557f', 7, 'collect-potion', null),
  examStation(109, 'שוק האומדן', 'עיגול ואומדן', 'בשוק לא תמיד צריך תשובה מדויקת. מספיק לדעת בערך כמה.', '#e98b2a', 1, 'item-glow-star', null),
  examStation(110, 'מגרש הדגלים', 'אלכסונים', 'במגרש הדגלים מותחים חבלים בין הקודקודים. איזה חבל הוא אלכסון?', '#c94f4f', 5, 'collect-chest', null),
  examStation(111, 'מאפיית השברים', 'שברים', 'במאפייה כל עוגה נחתכת לחלקים שווים. כמה חלקים לקחנו?', '#e0709a', 3, 'item-ribbon', null),
  examStation(112, 'חוות הגדרות', 'שטח והיקף', 'בחווה מודדים גדרות ושדות. מה מודדים כאן: שטח או היקף?', '#5a9d2f', 6, 'collect-wings', null),
  examStation(113, 'נמל המשימות', 'בעיות דו־שלביות', 'בנמל כל משימה היא סיפור קטן בשני שלבים. הגיעי עד לתשובה המלאה.', '#2a86b8', 4, 'collect-crown', null),
  examStation(MOCK_STATION, 'טירת המבחן', 'מבחן דמה', 'מבחן דמה: שאלה מכל נושא, בלי רמזים ובניסיון אחד. בהצלחה!', '#7a4fd6', 7, 'collect-trophy', null, { exam: true }),
];
export const EXAM_STAGES = [
  { stage: 1, name: 'ניצן קסום', need: 0 },
  { stage: 2, name: 'מגלה המספרים', need: 4 },
  { stage: 3, name: 'שומרת המספרים', need: 8 },
];

export const worldOfStation = (id) => (id >= 100 ? 'exam' : 'main');
export const stationById = (id) => STATIONS.find((s) => s.id === id) || EXAM_STATIONS.find((s) => s.id === id);

// Character growth is separate from the stations: it depends on how many stations were passed.
export const STAGES = [
  { stage: 1, name: 'ניצן קסום', need: 0 },
  { stage: 2, name: 'מגלה המספרים', need: 3 },
  { stage: 3, name: 'שומרת המספרים', need: 7 },
];

export const SKILL_NAMES = {
  w2d: 'ממילים לספרות', d2w: 'מספרות למילים', value: 'ערך הספרה', digitAt: 'ספרה לפי מקום',
  buildMin: 'המספר הקטן ביותר', buildMax: 'המספר הגדול ביותר', prev: 'המספר הקודם', next: 'המספר העוקב',
  secret: 'המספר הסודי', order: 'סידור מספרים', sequence: 'השלמת סדרה', step: 'גילוי החוקיות',
  add2: 'חיבור שני מחוברים', add3: 'חיבור שלושה מחוברים',
};

export const WORLDS = {
  main: { id: 'main', name: 'מסע המספרים', stations: STATIONS, stages: STAGES },
  exam: { id: 'exam', name: 'מסע המבחן', stations: EXAM_STATIONS, stages: EXAM_STAGES },
};
