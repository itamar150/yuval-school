# בית הספר של יובל (yuval-school)

אתר סטטי אחד שמאגד משחקי לימוד לפי מקצוע. בלי build, ES modules בלבד.
כתובת: https://itamar150.github.io/yuval-school/ (GitHub Pages מ-`main`, שורש).

## מבנה
```
index.html        רכזת בחירת מקצוע
subjects/math/    משחק המתמטיקה (כולל קונפיג Firebase: firebase.json, .firebaserc, firestore.rules)
subjects/tora/    משחק התורה
docs/specs/       מסמכי אפיון
```
`node_modules` אחד בשורש בלבד. לכל מקצוע `package.json` עם scripts בלבד.

## הוספת מקצוע
1. תיקייה `subjects/<name>/` עם `index.html` ונתיבים **יחסיים בלבד** (בלי `/` בהתחלה).
2. `tests/e2e.mjs` ו-`tools/serve.mjs` על פורט ייחודי (e2e: math 5199, tora 5179; `npm start` של math: 5173).
3. script ב-`package.json` של המקצוע, ו-script מקביל בשורש (`e2e:<name>`) שנכנס ל-`test`.
4. כרטיס ברכזת (`index.html` בשורש).
5. מפתחות localStorage עם קידומת ייחודית למקצוע.

## טסטים
```
npm install
npm test                # יחידה של math + e2e של math + e2e של tora
npm run live:math       # בדיקה מול האתר החי
```

## Firebase
הקונפיג של math (סנכרון Firestore) נמצא ב-`subjects/math`.
