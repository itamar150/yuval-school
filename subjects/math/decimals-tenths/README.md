# בוחן 3.12 – שברים עשרוניים (העשירית)

משחק תרגול לבוחן של יום חמישי 3.12.2026. טלפון/טאבלט קודם, עברית RTL, בלי build, ES modules, התקדמות מקומית בלבד (`localStorage['tenths.v1']`).
אפיון: `docs/specs/QUIZ-001.md` (בשורש הריפו).

## הפעלה
```
npm start        # http://localhost:5185/subjects/math/decimals-tenths/
npm test         # טסטי יחידה (node --test)
npm run e2e      # דפדפן אמיתי, פורט 5186
node tools/report.mjs   # דוח קריאה לביקורת תוכן: shots/report.html
node tests/live.mjs <url>   # בדיקת עשן מול האתר החי
```

## מבנה
- `js/engine/` — בלי DOM: `tenths.js` (מספרים כעשיריות שלמות), `words.js`, `stations.js` (מחוללים, בדיקה, רמזים והסברים), `worksheet.js` (דף המורה מילה במילה), `text.js`, `rng.js`.
- `js/ui/` — מסכים ורכיבים. `js/store.js` — התקדמות.
- ערכי שאלה 1 בדף העבודה **אינם מהדף** (הסריקה לא קריאה): 8 ערכים משלנו, מסומנים ב-`worksheet.js`. אם יגיעו הערכים האמיתיים — מחליפים רק את `Q1_NOT_FROM_SHEET`.
- בדיקת e2e מקבלת מנוע זהה לדפדפן (אותם מודולים), ולכן התשובות הנכונות מגיעות מ-`solution()`.
