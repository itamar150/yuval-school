# בית הספר של יובל (yuval-school)

אתר סטטי אחד שמאגד משחקי לימוד לפי מקצוע. בלי build, ES modules בלבד, נתיבים יחסיים בלבד.
כתובת: https://itamar150.github.io/yuval-school/ (GitHub Pages מ-`main`, שורש).

## מבנה
```
index.html                      רכזת: כרטיס לכל מקצוע (מרונדר מהקטלוג)
site/catalog.js                 הרשימה היחידה של מקצועות ויחידות
site/render.js, site/site.css   רינדור הרכזת ודפי המקצוע
subjects/<מקצוע>/index.html     דף מקצוע (מעטפת קטנה עם data-subject)
subjects/<מקצוע>/<יחידה>/       משחק אחד = יחידה אחת (בוחן / מבחן)
subjects/math/exam-nov/         מבחן נובמבר (כולל קונפיג Firebase: firebase.json, .firebaserc, firestore.rules)
subjects/math/decimals-tenths/  בוחן 3.12 – שברים עשרוניים
subjects/math/fractions-mixed/  בוחן 28.12 – שברים גדולים מ-1, מספרים מעורבים, חלק מכמות
subjects/tora/midbar/            מסע במדבר (משחק התורה)
subjects/halacha/tfila/         ברכות השחר ותפילת שמונה עשרה (מבחן הלכה 23.12; שיטת משחק התורה)
tools/serve.mjs                 שרת סטטי לשורש הריפו
tests/                          טסטי הקטלוג והרכזת
docs/specs/                     מסמכי אפיון
```
`node_modules` אחד בשורש בלבד. לכל משחק `package.json` עם scripts בלבד.

## הוספת יחידה (בוחן/מבחן חדש במקצוע קיים)
1. תיקייה `subjects/<מקצוע>/<יחידה>/` עם `index.html` (נתיבים **יחסיים בלבד**, בלי `/` בהתחלה).
2. אובייקט אחד ב-`units` של המקצוע ב-`site/catalog.js`: `{ id, title, date: 'YYYY-MM-DD' או null, path: '<יחידה>/' }`. הסדר במערך הוא סדר התצוגה (החדש למעלה).
3. בדיקה: `npm run test:site`.

## הוספת מקצוע
1. תיקייה `subjects/<מקצוע>/` עם `index.html` שהוא העתק של `subjects/math/index.html`: משנים את `data-subject` ואת `<title>` (`<מקצוע> – בית הספר של יובל`).
2. אובייקט ב-`SUBJECTS` ב-`site/catalog.js`: `{ id, title, color, units: [...] }`.
3. מפתחות localStorage עם קידומת ייחודית למשחק. פורט ייחודי ל-e2e של כל משחק (בשימוש: math/exam-nov 5199, tora 5179, decimals-tenths 5186, רכזת 5187, halacha/tfila 5188, fractions-mixed 5190; `npm start` של exam-nov: 5173, של decimals-tenths: 5185, של fractions-mixed: 5189).
4. script `e2e:<שם>` בשורש, ושילובו ב-`test`.

## טסטים
```
npm install
npm test                # הכול: יחידה (math, tenths, mixed, halacha, קטלוג) + e2e (math, tenths, mixed, tora, halacha, רכזת)
npm run test:math       # יחידה של exam-nov
npm run test:tenths     # יחידה של decimals-tenths
npm run test:mixed      # יחידה של fractions-mixed
npm run test:halacha    # יחידה של halacha/tfila (תוכן)
npm run test:site       # תקינות הקטלוג
npm run e2e:math | e2e:tenths | e2e:mixed | e2e:tora | e2e:halacha | e2e:site
npm run live:math | live:tenths | live:site    # מול האתר החי
```
e2e של exam-nov איטי (כרבע שעה) ופורט 5199 צריך להיות פנוי.

## Firebase
הקונפיג של math (סנכרון Firestore) נמצא ב-`subjects/math/exam-nov`. פקודות Firebase רצות משם.
