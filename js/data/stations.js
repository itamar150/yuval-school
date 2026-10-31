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

export const stationById = (id) => STATIONS.find((s) => s.id === id);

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
