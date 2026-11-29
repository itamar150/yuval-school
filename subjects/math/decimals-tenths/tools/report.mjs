// Reading report for content review: node tools/report.mjs  ->  shots/report.html
// Renders, in a real browser with the game's own components, all 77 worksheet items and 10 generated items per
// generator, each with the correct answer, a sample mistake, the hint and the explanation.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../../tools/serve.mjs';

const PORT = 5188;
const BASE = `http://localhost:${PORT}/subjects/math/decimals-tenths/`;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const outDir = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(outDir, { recursive: true });
const outFile = outDir + 'report.html';

const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
await page.setViewport({ width: 700, height: 900 });
await page.goto(BASE, { waitUntil: 'networkidle2' });

const stats = await page.evaluate(async () => {
  const base = '/subjects/math/decimals-tenths/js/';
  const E = await import(base + 'engine/stations.js');
  const W = await import(base + 'engine/worksheet.js');
  const Wd = await import(base + 'engine/words.js');
  const T = await import(base + 'engine/tenths.js');
  const X = await import(base + 'engine/text.js');
  const UI = await import(base + 'ui/widgets.js');
  const { h } = await import(base + 'ui/dom.js');

  const wrongFor = (item, p) => E.wrongAnswers(item, p).find((a) => !(Array.isArray(a) && a.length === 0));
  const TYPES = ['w2n', 'n2w', 'pic-id', 'pic-color', 'lp', 'lr', 'd2f', 'f2d', 'cmp', 'between', 'problem'];
  const TYPE_NAME = { w2n: 'מילים ⇒ מספר', n2w: 'מספר ⇒ מילים', 'pic-id': 'זיהוי ציור', 'pic-color': 'צביעה', lp: 'מיקום על הישר', lr: 'קריאת נקודה בישר', d2f: 'עשרוני ⇒ שבר', f2d: 'שבר ⇒ עשרוני', cmp: 'השוואה', between: 'מספר באמצע', problem: 'בעיה מילולית' };
  let count = 0;

  const entry = (item, source) => {
    count += 1;
    const w = UI.createWidget(item, { changed() {} });
    w.el.querySelectorAll('.pad').forEach((p) => p.remove());
    w.el.querySelectorAll('.pad-wrap:empty').forEach((p) => p.remove());
    const rows = [];
    const row = (label, html) => rows.push(h('div', { class: 'rp-row' }, h('b', null, label + ' '), h('span', { html })));
    for (let p = 0; p < item.phases; p += 1) {
      const part = item.phases > 1 ? ` (חלק ${p + 1})` : '';
      const wrong = wrongFor(item, p);
      row('תשובה נכונה' + part + ':', E.describeCorrect(item, p));
      row('טעות לדוגמה' + part + ':', E.describeAnswer(item, wrong, p));
      row('רמז (אחרי טעות ראשונה)' + part + ':', E.hint(item, wrong, p));
      row('הסבר (אחרי טעות שנייה)' + part + ':', E.explain(item, wrong, p));
    }
    return h('section', { class: 'card rp-item', 'data-key': item.key, 'data-type': item.type },
      h('div', { class: 'rp-meta' }, `${source} · ${TYPE_NAME[item.type]} · ${item.key}`),
      h('h2', { class: 'instruction', html: X.safeSigns(item.instruction) }),
      w.el, ...rows);
  };

  document.body.replaceChildren();
  document.title = 'דוח קריאה – בוחן 3.12';
  const style = h('style', null, '.rp-item{margin:14px auto;max-width:760px}.rp-meta{color:#55608a;font-size:.85rem}.rp-row{margin-top:6px;padding:6px 10px;border-radius:10px;background:#fff8e6}.rp-row:nth-child(odd){background:#eef6ff}.rp-head{max-width:760px;margin:18px auto}.rp-list li{margin:4px 0}');
  document.head.append(style);
  const main = h('main', { style: 'max-width:800px' });
  document.body.append(main);
  main.append(h('div', { class: 'rp-head' }, h('h1', null, 'דוח קריאה: בוחן 3.12 – שברים עשרוניים (העשירית)'),
    h('p', null, 'לבדיקת תוכן: כל פריט מוצג כמו במשחק, עם התשובה הנכונה, טעות לדוגמה, הרמז שמופיע אחרי טעות ראשונה וההסבר שמופיע אחרי טעות שנייה.')));

  // 1. the worksheet
  main.append(h('h1', { class: 'rp-head' }, 'חלק 1: דף העבודה של המורה (77 פריטים)'));
  let sheet = 0;
  for (const st of E.STATIONS) {
    main.append(h('h2', { class: 'rp-head' }, `תחנה: ${st.name}`));
    for (const item of E.worksheetRound(st.id)) { sheet += 1; main.append(entry(item, `דף: שאלה ${item.q}${item.part ? ' חלק ' + item.part : ''}, פריט ${item.indexInQ}`)); }
  }

  // 2. generators
  main.append(h('h1', { class: 'rp-head' }, 'חלק 2: 10 פריטים מכל מחולל'));
  const stationOf = { w2n: 'words', n2w: 'words', 'pic-id': 'pictures', 'pic-color': 'pictures', lp: 'line', lr: 'line', d2f: 'fractions', f2d: 'fractions', cmp: 'compare', between: 'between', problem: 'problems' };
  const generated = {};
  for (const type of TYPES) {
    main.append(h('h2', { class: 'rp-head' }, `מחולל: ${TYPE_NAME[type]}`));
    const seen = new Set(); const items = [];
    for (let seed = 1; items.length < 10 && seed < 500; seed += 1) {
      for (const it of E.practiceRound(stationOf[type], seed)) if (it.type === type && !seen.has(it.key) && items.length < 10) { seen.add(it.key); items.push(it); }
    }
    // d2f and f2d only have 9 different values: fill up to 10 with a repeat of a different seed
    for (let seed = 500; items.length < 10 && seed < 600; seed += 1) {
      for (const it of E.practiceRound(stationOf[type], seed)) if (it.type === type && items.length < 10) items.push(it);
    }
    generated[type] = items.length;
    items.forEach((it, i) => main.append(entry(it, `מחולל ${i + 1}/10`)));
  }

  // 3. format notes and tile diagnoses
  main.append(h('h1', { class: 'rp-head' }, 'חלק 3: הערות פורמט ואבחוני אריחים'));
  const notes = h('ul', { class: 'rp-head rp-list' });
  for (const [k, v] of Object.entries(T.FORMAT_NOTES)) notes.append(h('li', { html: `<b>${k}:</b> ${v}` }));
  main.append(h('div', { class: 'card rp-item' }, h('h2', null, 'הערות פורמט (לא נספרות כניסיון)'), notes));
  const diag = h('ul', { class: 'rp-list' });
  const tries = [
    [3, ['אפס', 'שלוש', 'עשיריות']], [3, ['שלושה', 'עשיריות']], [14, ['שלם', 'אחד', 'וארבעה', 'עשיריות']],
    [23, ['שתיים', 'שלמים', 'ושלוש', 'עשיריות']], [8, ['שמונה', 'עשירית']], [14, ['וארבע', 'עשיריות', 'שלם', 'אחד']],
    [11, ['שלם', 'אחת', 'ועשירית', 'אחת']], [11, ['שלם', 'אחד', 'ועשירית', 'אחד']],
  ];
  for (const [t, row] of tries) diag.append(h('li', { html: `<b>${X.N(T.fmt(t))}</b> · שורה: ${row.join(' ')} ⇒ ${Wd.diagnoseWords(t, row).html}` }));
  main.append(h('div', { class: 'card rp-item' }, h('h2', null, 'אבחון טעויות באריחי מילים'), diag));
  const rev = h('div', { class: 'card rp-item' }, h('h2', null, 'אבחון היפוך ספרות (מילים ⇒ מספר)'), h('p', { html: `${X.N('1.4')} נכתב ${X.N('4.1')} ⇒ ${E.hint({ type: 'w2n', t: 14 }, '4.1')}` }));
  main.append(rev);
  return { sheet, generated, total: count };
});

if (stats.sheet !== 77) problems.push(`worksheet items rendered: ${stats.sheet} (expected 77)`);
for (const [type, n] of Object.entries(stats.generated)) if (n !== 10) problems.push(`generator ${type}: ${n} items (expected 10)`);

const html = await page.evaluate(() => {
  document.querySelectorAll('script, link[rel="preconnect"]').forEach((e) => e.remove());
  document.getElementById('app')?.remove();
  document.getElementById('modal-root')?.remove();
  const css = document.querySelector('link[rel="stylesheet"][href="css/style.css"]');
  if (css) css.setAttribute('href', '../css/style.css');
  return '<!doctype html>\n' + document.documentElement.outerHTML;
});
writeFileSync(outFile, html, 'utf8');
await browser.close();
server.close();
console.log(`report: ${outFile}`);
console.log(`items: ${stats.total} (worksheet ${stats.sheet}, generated ${Object.values(stats.generated).reduce((a, b) => a + b, 0)})`);
if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
