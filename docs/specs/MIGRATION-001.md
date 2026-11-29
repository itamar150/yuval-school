# MIGRATION-001 — איחוד math-quest ו-tora-quest לריפו אחד (yuval-school)

סטטוס: טיוטה לאישור · תאריך: 2026-11-28 · רמה: גדולה (מבנה ריפו + אירוח), complexity: low (ההחלטות סגורות)

## 1. רקע וקהל
- **קהל:** ילדה (יובל) שמשחקת בשני משחקי לימוד בטלפון, וההורה שמתחזק אותם.
- **הצורך:** כתובת אחת לכל המקצועות, ריפו אחד לתחזוקה, ובסיס להוספת מקצוע שלישי (גאוגרפיה) בהמשך — **בלי לאבד התקדמות** של הילדה בשום משחק.
- **אילוצים:** שני האתרים סטטיים, בלי build, ES modules, בלי נתיבים מוחלטים (עובדים מתת-תיקייה כמו שהם). הסנכרון של math ב-Firestore נשאר ב-Firebase; רק האירוח עובר.

## 2. מה בונים
- ריפו **ציבורי** `itamar150/yuval-school`, GitHub Pages מ-`main` / root. כתובת: `https://itamar150.github.io/yuval-school/`.
- מבנה:
  ```
  index.html          ← רכזת בחירת מקצוע (עברית, RTL)
  .nojekyll  .gitignore  README.md  package.json  package-lock.json
  subjects/math/      ← math-quest כמו שהוא (כולל היסטוריית git)
  subjects/tora/      ← tora-quest כמו שהוא (כולל היסטוריית git)
  docs/specs/         ← מסמך זה
  ```
- `node_modules` אחד בשורש בלבד.
- שלב סופי, **אחרי אישור המשתמש בלבד:** הפניות מהכתובות הישנות וארכוב הריפואים הישנים.

## 3. מה לא בונים (V1)
- אין חילוץ קוד משותף (אין `shared/`); כפילויות vendor נשארות. יחולץ רק כשמקצוע שלישי יוכיח צורך.
- אין מקצוע גאוגרפיה (משימה נפרדת). אין כרטיס "בקרוב" ברכזת.
- אין שינוי בקוד המשחקים עצמם (js/css/html בתוך `subjects/*`), חוץ מ-`package.json` של כל מקצוע ו-`firebase.json` של math (שלב 13).
- אין העברה אוטומטית של התקדמות math מהדומיין הישן (למשל קוד ב-URL שמצטרף לבד). המעבר הוא דרך הקוד בן 4 הספרות שהילדה מקלידה.
- אין דף 404 מותאם, אין PWA/service worker, אין build, אין CI.
- אין העתקת `shots/` ושל התיקייה המקוננת `math-quest/math-quest/`.
- אין אירועי לוג חדשים (לפרויקט אין קטלוג אירועים ואין טלמטריה).

## 4. זרימה — שלבים לביצוע

> **שונה ב-QUIZ-001, 29.11:** נתיב math → `subjects/math/exam-nov/`, נתיב tora → `subjects/tora/midbar/`. שלבים 12–13 וקריטריונים 8, 11, 12 מעודכנים בהתאם. ההחלטות עצמן לא השתנו. שלבים 1–10 תיארו את המצב שנוצר אז (`subjects/math/`, `subjects/tora/`) ולא עודכנו.

**שלב 0 — בדיקה מקדימה (קריאה בלבד).**
- בשני ריפואי המקור: `git status` נקי, ענף `main`. ב-math-quest: `git rev-parse main` = `ecbea43...`. ב-tora-quest: לרשום את ה-hash של `main` (ייקרא להלן `TORA_HEAD`).
- להריץ ב-math-quest `npm test` ולרשום את מספר הטסטים שעברו (`N_MATH`) — בסיס להשוואה.

**שלב 1 — יצירת ריפו מקומי.** `git init -b main` ב-`C:\projects\yuval-school`. קומיט ראשון: `.nojekyll` (ריק), `.gitignore`, `docs/specs/MIGRATION-001.md`. (subtree דורש קומיט קיים ועץ עבודה נקי.)
- `.gitignore` בשורש: `node_modules/`, `subjects/math/exmples/`, `subjects/math/shots/`, `subjects/math/.firebase/`, `subjects/math/math-quest/`, `subjects/tora/stuff/`, `subjects/tora/tests/shots/`. (קבצי `.gitignore` של כל מקצוע מגיעים עם ה-subtree ונשארים — כפילות מכוונת.)

**שלב 2 — subtree של math.** `git subtree add --prefix=subjects/math C:/projects/math-quest main` (בלי `--squash`).

**שלב 3 — subtree של tora.** `git subtree add --prefix=subjects/tora C:/projects/tora-quest main` (בלי `--squash`).

**שלב 4 — תלויות בשורש.** הכרעה: **`package.json` של כל מקצוע נשאר, scripts בלבד** — `devDependencies` נמחק ממנו (רשימת קבצי הטסט של math נשארת במקום אחד, ו-`npm test` מתוך תיקיית המקצוע ממשיך לעבוד). `package-lock.json` של מקצוע, אם קיים — נמחק.
- `package.json` בשורש: `name: yuval-school`, `private: true`, `devDependencies: { "puppeteer-core": "^25.13.0" }`, scripts:
  - `test:math` → `npm run test --prefix subjects/math`
  - `e2e:math` → `npm run e2e --prefix subjects/math`
  - `e2e:tora` → `npm run e2e --prefix subjects/tora`
  - `test` → שלושתם ברצף (`&&`), עוצר בכישלון הראשון
  - `live:math` → `node subjects/math/tests/live.mjs https://itamar150.github.io/yuval-school/subjects/math/`
- `npm install` בשורש בלבד. puppeteer-core נמצא ע"י Node בהליכה כלפי מעלה.

**שלב 5 — רכזת `index.html` בשורש.** `lang="he" dir="rtl"`, viewport לטלפון, CSS מוטבע (בלי קבצים חיצוניים, בלי ספריות). כותרת (ראו שאלה פתוחה 2) ושני כרטיסים גדולים:
  - "מתמטיקה" → `href="subjects/math/"`
  - "תורה" → `href="subjects/tora/"`
  - קישורים **יחסיים** עם `/` בסוף, בלי `/` בהתחלה (האתר יושב תחת `/yuval-school/`).

**שלב 6 — README.md בשורש (עברית).** מה זה · מבנה התיקיות · איך מוסיפים מקצוע (תיקייה `subjects/<name>/` עם `index.html` ונתיבים יחסיים בלבד, `tests/e2e.mjs` + `tools/serve.mjs` על פורט ייחודי, script ב-`package.json` של המקצוע + script מקביל בשורש, כרטיס ברכזת, מפתחות localStorage עם קידומת ייחודית) · איך מריצים טסטים (`npm install` ואז `npm test` בשורש; `npm run live:math` מול האתר החי) · היכן קונפיג Firebase (`subjects/math`).

**שלב 7 — העתקת חומר מקומי (copy, לא move).** `math-quest/exmples` → `subjects/math/exmples`; `tora-quest/stuff` → `subjects/tora/stuff`. שניהם נשארים gitignored ונשארים גם במקור.

**שלב 8 — טסטים מקומיים.** `npm test` בשורש עובר (ראו קריטריונים 1–3).

**שלב 9 — פרסום.** יצירת ריפו ציבורי `itamar150/yuval-school`, push של `main`, הפעלת Pages (main / root). המקורות והאתרים הישנים לא נוגעים בהם.

**שלב 10 — QA מול האתר החי** (קריטריונים 6–10).

**שלב 11 — 🛑 נקודת עצירה: המשתמש בודק את האתר החדש ומאשר במפורש.** בלי אישור — לא ממשיכים לשלבים 12–14.

**שלב 12 — tora הישן.** בריפו `tora-quest`: `index.html` מוחלף בדף הפניה (`<meta http-equiv="refresh" content="0; url=...">` + `location.replace(...)` + קישור גלוי "המשך לאתר החדש") אל `https://itamar150.github.io/yuval-school/subjects/tora/midbar/` (שונה ב-QUIZ-001, 29.11: נתיב tora → midbar). commit + push. לאמת שההפניה עובדת, ואז לארכב את הריפו ולאמת **שוב** שההפניה עדיין עובדת אחרי הארכוב (לא אומת שארכוב משאיר Pages פעיל).
- הערה: אותו origin (`itamar150.github.io`), לכן `tq-v1` כבר זמין בכתובת החדשה — אין צורך להעביר נתונים.

**שלב 13 — math הישן (Firebase Hosting `masa-hamisparim-b4vcv.web.app`).**
- ב-`subjects/math/exam-nov/` (בריפו החדש) (שונה ב-QUIZ-001, 29.11: נתיב math → exam-nov): תיקייה `firebase-redirect/` עם `index.html` יחיד. `firebase.json`: `hosting.public: "firebase-redirect"`, rewrite `"**" → "/index.html"` (כל נתיב ישן נוחת על דף ההפניה), header `Cache-Control: no-cache` נשמר, בלוק `firestore.rules` נשאר כמו שהוא. `.firebaserc` ו-`firestore.rules` לא משתנים.
- התנהגות דף ההפניה (עברית, RTL, טלפון):
  - קורא `localStorage['mathquest.save']` (JSON; הקוד בשדה העליון `code`, מחרוזת `^\d{4}$` או `null` — אומת מול `js/state.js`). **קורא בלבד — לא מוחק ולא כותב.**
  - **יש קוד תקין** ⇒ אין הפניה אוטומטית. מוצג: "עברנו לאתר חדש!", הקוד בגדול, הנחיה "באתר החדש הקלידי את הקוד בשדה הצטרפות עם קוד במסך הפתיחה" (נוסח השדה יועתק מה-UI של math), וכפתור גדול "המשך לאתר החדש" → `https://itamar150.github.io/yuval-school/subjects/math/exam-nov/` (ישר למשחק, כי שם מקלידים את הקוד).
  - **יש save אבל אין קוד / JSON פגום / שגיאת קריאה** ⇒ אין הפניה אוטומטית. מוצג: "עברנו לאתר חדש" + "לא נמצא קוד מסע במכשיר הזה" + אותו כפתור.
  - **אין מפתח בכלל (`null`)** ⇒ הפניה אוטומטית מיידית (`location.replace`) לכתובת החדשה.
- `firebase deploy --only hosting` מתוך `subjects/math/exam-nov`. commit + push לריפו החדש. אחרי אימות — ארכוב ריפו `math-quest`.
- הערה: הדף ייחשף גם ב-GitHub Pages תחת `subjects/math/exam-nov/firebase-redirect/` — לא מזיק (שם הוא קורא את ה-save של האתר החדש).

**שלב 14 — אימות סופי** (קריטריונים 11–14).

## 5. מקרי קצה
| מקרה | התנהגות מוגדרת |
|---|---|
| נכנסים ל-`.../subjects/math` בלי `/` בסוף | GitHub Pages מפנה ל-`/` בסוף; נתיבים יחסיים תקינים. לאמת ב-QA. |
| ה-API key של Firebase מוגבל ל-HTTP referrer | סנכרון נכשל ב-github.io. **לא אומת.** QA בודק (קריטריון 8); אם חסום — פעולת משתמש ב-Google Cloud console (הוספת `itamar150.github.io/*`). לא ממשיכים לנקודת העצירה עד שזה עובד. |
| ילדה עם save בדומיין הישן ובלי קוד | מוצגת הודעת "לא נמצא קוד"; ההתקדמות המקומית לא עוברת. סיכון מקובל (כל מסע מקבל קוד בהתחלה, אז נדיר). |
| ההתקדמות האחרונה בדומיין הישן לא הספיקה להסתנכרן לענן (שיחקה אופליין) | הקוד יטען את מה שבענן — עלול לחסר את האחרון. ראו שאלה פתוחה 3. |
| `mathquest.round` (סבב באמצע) בדומיין הישן | לא עובר. סבב פתוח אובד; ההתקדמות השמורה עוברת דרך הקוד. |
| localStorage חסום (גלישה פרטית) בדף ההפניה | שגיאת קריאה ⇒ מסלול "לא נמצא קוד" + כפתור. |
| הרצת e2e של שני המקצועות | ברצף, פורטים שונים (math 5199, tora 5179) — אין התנגשות. |
| `git subtree` נכשל בגלל עץ עבודה מלוכלך | לעשות commit/ניקוי ולחזור; לא `--squash` כפתרון עוקף. |
| ארכוב ריפו מפסיק את Pages שלו | אם ההפניה מ-tora-quest מפסיקה לעבוד אחרי ארכוב — לבטל ארכוב ולדווח למשתמש. |
| מפתח ה-API ציבורי בריפו ציבורי | מפתח Firebase web הוא ציבורי מטבעו (כבר מוגש ב-JS); האבטחה ב-`firestore.rules`. GitHub עשוי לשלוח התראת secret scanning — צפוי, לא תקלה. |

## 6. קריטריוני קבלה
**מקומי (לפני push):**
1. `npm test` בשורש: exit 0. מספר טסטי היחידה של math שעברו = `N_MATH` משלב 0. שני ה-e2e עוברים (exit 0).
2. רק `node_modules` בשורש: `subjects/math/node_modules` ו-`subjects/tora/node_modules` לא קיימים; ב-`subjects/*/package.json` אין `devDependencies`.
3. היסטוריה: `git merge-base --is-ancestor ecbea43 HEAD` ו-`git merge-base --is-ancestor <TORA_HEAD> HEAD` — שניהם exit 0. אין קומיט squash.
4. `git ls-files` לא מכיל אף נתיב תחת `exmples/`, `stuff/`, `shots/`, `math-quest/math-quest/`, `node_modules/`. התיקיות `subjects/math/exmples` ו-`subjects/tora/stuff` קיימות מקומית עם אותו מספר קבצים כמו במקור.
5. המקורות לא נגעו: בשני הריפואים הישנים `git status` נקי ו-HEAD זהה לשלב 0; `exmples/` ו-`stuff/` עדיין קיימים במקור.

**אתר חי (`https://itamar150.github.io/yuval-school/`), viewport טלפון 390×800:**
6. הרכזת: HTTP 200, `dir="rtl"`, שני כרטיסים "מתמטיקה" ו"תורה", אפס שגיאות קונסול ואפס תגובות 4xx/5xx.
7. לחיצה על כל כרטיס פותחת את מסך הפתיחה של המקצוע, ואפשר לשחק שאלה/פעולה אחת — אפס `pageerror` ואפס 4xx/5xx (חוץ מהחריג הקיים ב-`live.mjs` ל-`/assets/island-`).
8. `npm run live:math` (מול הכתובת החדשה `.../subjects/math/exam-nov/`; שונה ב-QUIZ-001, 29.11) exit 0 — כולל יצירת קוד מסע והצטרפות בקוד ממכשיר שני ב-origin של github.io. אם `live.mjs` לא עובר רק בגלל ה-URL — מתאימים אותו; אחרת לא נוגעים בו.
9. tora: התקדמות אחרי פעולה אחת נשמרת אחרי רענון (`tq-v1`). התקדמות שקיימת בדפדפן מ-`itamar150.github.io/tora-quest/` מופיעה בכתובת החדשה באותו דפדפן.
10. האתרים הישנים עדיין מגישים את המשחקים הישנים, בלי שינוי (נבדק מיד לפני נקודת העצירה).

**אחרי נקודת העצירה:**
11. `itamar150.github.io/tora-quest/` מגיע ל-`.../yuval-school/subjects/tora/midbar/` (שונה ב-QUIZ-001, 29.11) תוך פחות משנייה מטעינת הדף — לפני ואחרי ארכוב.
12. `masa-hamisparim-b4vcv.web.app` (וגם נתיב שרירותי, למשל `/x`): עם save שיש בו קוד — הקוד מוצג ואין הפניה אוטומטית; לחיצה על הכפתור פותחת את math החדש (`.../subjects/math/exam-nov/`; שונה ב-QUIZ-001, 29.11); הזנת הקוד שם משחזרת את ההתקדמות. בלי save — הפניה אוטומטית. save בלי קוד — הודעת "לא נמצא קוד". `mathquest.save` לא השתנה אחרי ביקור בדף.
13. ה-deploy של hosting העלה קובץ אחד בלבד (`index.html`); `firebase.json` עדיין מכיל את `firestore.rules`.
14. שני הריפואים הישנים בסטטוס archived.

## 7. אירועי לוג
אין. לא נוספים אירועים חדשים.

## 8. תלויות
- גישת push ל-`itamar150` + יצירת ריפו ציבורי והפעלת Pages.
- Firebase CLI מחובר לפרויקט `masa-hamisparim-b4vcv` (שלב 13).
- Chrome/Edge מקומי ל-puppeteer-core (כמו היום).
- אם ה-API key מוגבל ב-referrer — פעולת משתמש ב-Google Cloud console.
- אישור משתמש בנקודת העצירה (שלב 11).

## 9. שאלות פתוחות
1. **כפתור "חזרה לרכזת" בתוך המשחקים** — כרגע כל משחק "כמו שהוא", בלי דרך לחזור לבחירת מקצוע מתוך המשחק (רק כפתור back של הדפדפן). להוסיף קישור קטן בכל משחק (נגיעה בקוד המשחק) או להשאיר ל-V2? ברירת המחדל של המסמך: לא מוסיפים.
2. **נוסח הכותרת ברכזת ו-`<title>`** — מה כתוב? (למשל "בית הספר של יובל"). עד תשובה — placeholder שהמשתמש יאשר לפני push.
3. **התקדמות שלא הספיקה להסתנכרן בדומיין הישן** — לקבל את הסיכון (ברירת המחדל), או שדף ההפניה יציג גם אזהרה "אם שיחקת בלי אינטרנט לאחרונה, היכנסי פעם אחת לאתר הישן עם אינטרנט" — מה שאי אפשר אחרי שהאתר הישן הוחלף? בפועל: אם חשוב, יובל צריכה לפתוח את האתר הישן עם אינטרנט **לפני** שלב 13.
4. **הכרעה שלי לאישור:** save בלי קוד / פגום ⇒ לא מפנים אוטומטית (מציגים הודעה + כפתור); רק כשאין save בכלל ⇒ הפניה אוטומטית.
