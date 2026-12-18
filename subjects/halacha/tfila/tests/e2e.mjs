// מעבר מלא על המשחק בדפדפן: node tests/e2e.mjs [url]
// בלי url מרים שרת מקומי (פורט 5188). שומר צילומי מסך ב-tests/shots.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';

let url = process.argv[2];
let server = null;
if (!url) { server = await serve(5188); url = 'http://localhost:5188/'; }
const SHOTS = new URL('./shots/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(SHOTS, { recursive: true });
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('hq-muted', '1'); });
await page.reload({ waitUntil: 'networkidle2' });
// מצב שמור פגום לא מפיל את המסך (שגיאות קונסול נתפסות ב-problems)
for (const raw of ['not json{{', '{}', '{"stars":null}', '5', '[]', '{"stars":{"1":99,"2":-5}}']) {
  await page.evaluate((r) => localStorage.setItem('hq-v1', r), raw);
  await page.reload({ waitUntil: 'networkidle2' });
  if ((await page.$$('.node')).length !== 7) problems.push(`map did not render for saved state ${raw}`);
  const total = await page.$eval('.total', (e) => e.textContent);
  if (raw.includes('99') && !total.includes('3')) problems.push(`stars not clamped for ${raw}: ${total}`);
}
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('hq-muted', '1'); });
await page.reload({ waitUntil: 'networkidle2' });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true });
const log = [];
let wrongTried = false;
let station = 0, learnN = 0, explained = 0;

// אין גלילה אופקית (מובייל 390)
async function noOverflow(label) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (w[0] > w[1] + 1) problems.push(`horizontal overflow on ${label}: ${w[0]} > ${w[1]}`);
}

// ביטויי חשבון וטווחים (span.ltr) חייבים להיראות משמאל לימין: המספר הראשון משמאל למספר האחרון
let ltrSeen = 0;
async function checkLtr(label) {
  const r = await page.evaluate(() => {
    const bad = []; let n = 0;
    for (const sp of document.querySelectorAll('.ltr')) {
      const node = sp.firstChild;
      if (!node || node.nodeType !== 3) continue;
      const nums = [...node.data.matchAll(/\d+/g)];
      if (nums.length < 2) continue;
      n++;
      const left = (m) => { const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length); return r.getBoundingClientRect().left; };
      if (!(left(nums[0]) < left(nums[nums.length - 1]))) bad.push(node.data);
      if (sp.getClientRects().length > 1) bad.push(`broken across lines: ${node.data}`);
    }
    return { n, bad };
  });
  ltrSeen += r.n;
  for (const b of r.bad) problems.push(`visual order wrong on ${label}: "${b}"`);
}

// לוחץ על אלמנט דרך מגע אמיתי (pointer events) כדי לבדוק את מסלול ההקשה-הקשה
async function tap(selector) {
  const el = await page.$(selector);
  if (!el) throw new Error(`missing ${selector}`);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const box = await el.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 12));
}

async function playStep() {
  if (await page.$('.learn')) {
    learnN++;
    await noOverflow(`learn ${station}.${learnN}`);
    await checkLtr(`learn ${station}.${learnN}`);
    await shot(learnN === 1 ? `learn-s${station}` : `learn-s${station}-${learnN}`);
    await page.click('.station > .btn.next');
    return 'learn';
  }
  if (await page.$('.place-game')) {
    let guard = 40;
    let first = true;
    await noOverflow(`place ${station}`);
    while (await page.$('.tray .chip') && guard--) {
      const target = await page.$eval('.tray .chip', (c) => c.dataset.target);
      if (first) {
        // טעות מכוונת אחת: הצבה במקום לא נכון צריכה להשאיר את הצ'יפ במגש
        const wrong = await page.$$eval('.place-game [data-zone]', (zs, t) => zs.map((z) => z.dataset.zone).find((z) => z !== t), target);
        await tap('.tray .chip');
        await tap(`.place-game [data-zone="${wrong}"] > .slots`);
        if (!(await page.$('.tray .chip'))) problems.push('wrong drop was accepted');
        first = false;
      }
      await tap('.tray .chip');
      await tap(`.place-game [data-zone="${target}"] > .slots`);
      await pause(30);
    }
    if (await page.$('.tray .chip')) problems.push('place game did not finish');
    await noOverflow(`place-done ${station}`);
    await shot(`place-s${station}-${Date.now()}`);
    await page.click('.place-game > .btn.next');
    return 'place';
  }
  if (await page.$('.multi')) {
    const answers = await page.evaluate(() => window.__hq.current.answers);
    await noOverflow(`multi ${station}`);
    // בדיקה שגויה: מסמנים רק תשובה אחת מהנכונות ועוד אחת שגויה
    await page.$$eval('.multi .opt', (os, a) => { os.find((o) => !a.includes(o.dataset.opt)).click(); }, answers);
    await page.click('#multi-check');
    if (await page.$('.multi .btn.next')) problems.push('multi accepted a wrong selection');
    if (!(await page.$eval('.say', (s) => s.textContent.includes('עוד לא')))) problems.push('multi gave no feedback on wrong selection');
    await shot(`multi-wrong-s${station}`);
    await page.$$eval('.multi .opt', (os, a) => { os.forEach((o) => { if (a.includes(o.dataset.opt) !== o.classList.contains('sel')) o.click(); }); }, answers);
    await page.click('#multi-check');
    await page.waitForSelector('.multi .btn.next', { timeout: 3000 });
    await page.click('.multi .btn.next');
    return 'multi';
  }
  if (await page.$('.quiz')) {
    let n = 0;
    await noOverflow(`quiz ${station}`);
    if ((await page.$eval('.quiz h2', (e) => e.textContent)).includes('בונים 100')) await shot('quiz-bonim-100');
    while (!(await page.$('.quiz .btn.next')) && n++ < 40) {
      const ans = await page.evaluate(() => window.__hq.current.answer);
      await checkLtr(`quiz ${station}`);
      if (!wrongTried) {
        wrongTried = true;
        await page.$$eval('.opt', (os, a) => os.find((o) => o.dataset.opt !== a).click(), ans);
        if (!(await page.$eval('.explain.bad', (e) => e.textContent.length > 10).catch(() => false))) problems.push('wrong answer showed no explanation');
        explained++;
        await noOverflow(`quiz-wrong ${station}`);
        const col = await page.$$eval('.opt', (os) => ({ wrong: getComputedStyle(os.find((o) => o.classList.contains('wrong'))).backgroundColor, right: getComputedStyle(os.find((o) => o.classList.contains('right'))).backgroundColor }));
        if (col.wrong !== 'rgb(253, 231, 231)') problems.push(`picked wrong option is not red: ${col.wrong}`);
        if (col.right !== 'rgb(226, 246, 234)') problems.push(`right option is not green: ${col.right}`);
        await shot('quiz-wrong');
        await page.click('#quiz-next');
        continue;
      }
      await page.$$eval('.opt', (os, a) => os.find((o) => o.dataset.opt === a).click(), ans);
      if (!(await page.$('.explain.good'))) problems.push('right answer showed no explanation');
      await page.click('#quiz-next');
    }
    if (!(await page.$('.quiz .btn.next'))) problems.push('quiz did not finish');
    await page.click('.quiz .btn.next');
    return `quiz(${n})`;
  }
  throw new Error('unknown step');
}

await shot('map-start');
await noOverflow('map');
// כל התחנות והמבחן פתוחים מההתחלה: מתחילים מהמבחן ומשחקים בסדר מעורבב
if ((await page.$$('.node')).length !== 7 || (await page.$('.node:disabled'))) problems.push('not all 7 nodes are open at start');
await page.click('.node[data-route="exam"]');
await page.waitForSelector('#exam-go');
await page.goto(url, { waitUntil: 'networkidle2' });
for (const s of [3, 1, 5, 2, 4, 6]) {
  station = s; learnN = 0;
  await page.click(`.node[data-route="s${s}"]`);
  await page.waitForSelector('.station');
  const steps = [];
  while (!(await page.$('.finish'))) steps.push(await playStep());
  const stars = await page.$eval('.big-stars', (e) => e.textContent);
  log.push(`station ${s}: ${steps.join(' > ')} → ${stars}`);
  await shot(`finish-${s}`);
  await page.click('.finish .btn.primary');
  await page.waitForSelector('.map-screen');
}
await shot('map-all-done');
if (!explained) problems.push('no wrong answer with explanation was exercised');

// מבחן, חלק א: טעות אחת ואז הכול נכון (22 שאלות ⟵ 21/22 = 95)
wrongTried = false; station = 7;
await page.click('.node[data-route="exam"]');
await page.waitForSelector('#exam-go');
await shot('exam-intro');
await page.click('#exam-go');
log.push(`exam part 1: ${await playStep()}`);
const score = await page.$eval('.score', (e) => e.textContent);
log.push(`exam score ${score} (expected 95)`);
const weakTxt = await page.$eval('.finish', (e) => e.textContent);
if (weakTxt.includes('1 טעויות') || !weakTxt.includes('טעות אחת')) problems.push(`weak-list plural wrong: ${weakTxt.slice(0, 200)}`);
if (score !== '95') problems.push(`exam score ${score}, expected 95 after one wrong of 22`);
await shot('exam-result');

// חלק ב: כתבי במחברת. שמונה שאלות; הראשונה "צריך לחזור", השאר "עניתי נכון"
await page.click('#to-part2');
await page.waitForSelector('.open-q');
await noOverflow('exam part 2');
const nOpen = (await page.$$('.open-q')).length;
if (nOpen !== 8) problems.push(`expected 8 open questions, got ${nOpen}`);
if (await page.$('.open-q:not([hidden]) .sample:not([hidden])')) problems.push('sample answer shown before pressing the button');
for (let i = 0; i < nOpen; i++) {
  const sel = `.open-q[data-q="${i}"]`;
  if (!(await page.$eval(`${sel} .where`, (e) => e.textContent.includes('איפה בספר')))) problems.push(`open q ${i} has no where line`);
  await tap(`${sel} .show-ans`);
  if (await page.$eval(`${sel} .sample`, (e) => e.hidden || e.textContent.length < 20)) problems.push(`open q ${i}: sample not shown`);
  await tap(`${sel} .${i === 0 ? 'mark-bad' : 'mark-ok'}`);
}
await checkLtr('exam part 2');
await shot('exam-part2');
const count = await page.$eval('#exam2-count', (e) => e.textContent);
log.push(`exam part 2: ${count}`);
if (!count.includes('7 מתוך 8')) problems.push(`part 2 count "${count}", expected 7 of 8`);

await page.reload({ waitUntil: 'networkidle2' });
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('hq-v1')));
log.push(`after reload: stars ${JSON.stringify(kept.stars)}, exam ${kept.exam?.score}, part2 ${kept.exam2?.ok}/${kept.exam2?.total}`);
if (Object.keys(kept.stars).length !== 6) problems.push('progress not kept');
if (kept.exam?.score !== 95 || kept.exam2?.ok !== 7) problems.push('exam results not kept');
await page.goto(url, { waitUntil: 'networkidle2' });
const starsText = await page.$eval('.total', (e) => e.textContent);
if (!/⭐ \d+ \/ 18/.test(starsText)) problems.push(`stars total looks wrong: ${starsText}`);
await shot('map-after-reload');

await page.goto(url + '#summary', { waitUntil: 'networkidle2' });
await noOverflow('summary');
await checkLtr('summary');
if (ltrSeen < 20) problems.push(`too few ltr expressions seen: ${ltrSeen}`);
log.push(`ltr expressions verified: ${ltrSeen}`);
const rows = await page.$$eval('.summary table tr', (r) => r.length);
if (rows < 35) problems.push(`summary tables look short: ${rows} rows`);
if (!(await page.$eval('.summary', (s) => ['הנותן לשכוי בינה', 'מחיה המתים', 'פרק יז הלכה א', 'ולמלשינים'].every((t) => s.textContent.includes(t))))) problems.push('summary misses key content');
await shot('summary');

// מסך רחב: גרירה אמיתית של "פוקח עורים" לסל "אומרים אחרי התפילה"
await page.setViewport({ width: 1280, height: 900 });
await page.goto(url + '#s2', { waitUntil: 'networkidle2' });
await page.click('.station > .btn.next');
await shot('desktop-place');
{
  const chipEl = await page.$('.chip[data-chip="פוקח עורים"]');
  await chipEl.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const chip = await chipEl.boundingBox();
  const zone = await (await page.$('[data-zone="after"]')).boundingBox();
  await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(chip.x + (zone.x + zone.width / 2 - chip.x) * k / 10, chip.y + (zone.y + zone.height / 2 - chip.y) * k / 10);
  await page.mouse.up();
  const placed = await page.$eval('[data-zone="after"] .slots', (s) => s.textContent);
  log.push(`drag: "after" bin now "${placed}"`);
  if (!placed.includes('פוקח עורים') || (await page.$('.chip[data-chip="פוקח עורים"]'))) problems.push('drag and drop did not place פוקח עורים');
}

await browser.close();
server?.close();
console.log(log.join('\n'));
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join('\n')}` : 'OK: no problems');
process.exit(problems.length ? 1 : 0);
