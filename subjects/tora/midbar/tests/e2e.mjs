// מעבר מלא על המשחק בדפדפן: node tests/e2e.mjs [url]
// בלי url מרים שרת מקומי. שומר צילומי מסך ב-tests/shots.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';

let url = process.argv[2];
let server = null;
if (!url) { server = await serve(5179); url = 'http://localhost:5179/'; }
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
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('tq-muted', '1'); });
await page.reload({ waitUntil: 'networkidle2' });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true });
const log = [];
let wrongTried = false;

// לוחץ על אלמנט דרך מגע אמיתי (pointer events) כדי לבדוק את מסלול ההקשה-הקשה
async function tap(selector) {
  const el = await page.$(selector);
  if (!el) throw new Error(`missing ${selector}`);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const box = await el.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 12));
}

async function playStep() {
  if (await page.$('.learn')) { await shot(`learn-${await page.evaluate(() => location.hash)}`.replace('#', '')); await page.click('.station > .btn.next'); return 'learn'; }
  if (await page.$('.place-game')) {
    let guard = 40;
    let first = true;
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
    await shot(`place-${Date.now()}`);
    await page.click('.place-game > .btn.next');
    return 'place';
  }
  if (await page.$('.quiz')) {
    let n = 0;
    while (!(await page.$('.quiz .btn.next')) && n++ < 40) {
      const ans = await page.evaluate(() => window.__tq.current.answer);
      if (!wrongTried) {
        wrongTried = true;
        await page.$$eval('.opt', (os, a) => os.find((o) => o.dataset.opt !== a).click(), ans);
        await shot('quiz-wrong');
        await page.click('#quiz-next');
        continue;
      }
      await page.$$eval('.opt', (os, a) => os.find((o) => o.dataset.opt === a).click(), ans);
      await page.click('#quiz-next');
    }
    if (!(await page.$('.quiz .btn.next'))) problems.push('quiz did not finish');
    await page.click('.quiz .btn.next');
    return `quiz(${n})`;
  }
  if (await page.$('.scale-game')) { await page.click('#pair-btn'); await page.waitForSelector('.scale-game .btn.next', { timeout: 5000 }); await shot('scale'); await page.click('.scale-game .btn.next'); return 'scale'; }
  if (await page.$('.lottery')) { for (let k = 0; k < 3; k++) await page.click('#draw-btn'); if (!(await page.$('.paper.five')) && !(await page.$eval('.count', (c) => c.textContent.includes('272')))) problems.push('lottery never showed a 5-shekel note'); await shot('lottery'); await page.click('.lottery .btn.next'); return 'lottery'; }
  throw new Error('unknown step');
}

await shot('map-start');
// כל התחנות והמבחן פתוחים מההתחלה: מתחילים מהמבחן ומשחקים בסדר מעורבב
if ((await page.$$('.node')).length !== 5 || (await page.$('.node:disabled'))) problems.push('not all nodes are open at start');
await page.click('.node[data-route="exam"]');
await page.waitForSelector('#exam-go');
await page.goto(url, { waitUntil: 'networkidle2' });
for (const s of [3, 1, 4, 2]) {
  await page.click(`.node[data-route="s${s}"]`);
  await page.waitForSelector(".station");
  const steps = [];
  while (!(await page.$('.finish'))) steps.push(await playStep());
  const stars = await page.$eval('.big-stars', (e) => e.textContent);
  log.push(`station ${s}: ${steps.join(' > ')} → ${stars}`);
  await shot(`finish-${s}`);
  await page.click('.finish .btn.primary');
  await page.waitForSelector('.map-screen');
}
await shot('map-all-done');

// מבחן: טעות אחת ואז הכול נכון
wrongTried = false;
await page.click('.node[data-route="exam"]');
await page.waitForSelector("#exam-go");
await page.click("#exam-go");
log.push(`exam: ${await playStep()}`);
const score = await page.$eval('.score', (e) => e.textContent);
log.push(`exam score ${score} (expected 94)`);
if (score !== '94') problems.push(`exam score ${score}, expected 94 after one wrong of 16`);
await shot('exam-result');

await page.reload({ waitUntil: 'networkidle2' });
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('tq-v1')));
log.push(`after reload: stars ${JSON.stringify(kept.stars)}, exam ${kept.exam?.score}`);
if (Object.keys(kept.stars).length !== 4) problems.push('progress not kept');

await page.goto(url + '#summary', { waitUntil: 'networkidle2' });
await shot('summary');

// מסך רחב
await page.setViewport({ width: 1280, height: 900 });
await page.goto(url + '#s1', { waitUntil: 'networkidle2' });
await page.click('.station > .btn.next');
await shot('desktop-place');
// גרירה אמיתית: יהודה למזרח
{
  const chip = await (await page.$('.chip[data-chip="יהודה"]')).boundingBox();
  const zone = await (await page.$('[data-zone="camp-east"]')).boundingBox();
  await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(chip.x + (zone.x + zone.width / 2 - chip.x) * k / 10, chip.y + (zone.y + zone.height / 2 - chip.y) * k / 10);
  await page.mouse.up();
  const placed = await page.$eval('[data-zone="camp-east"] .slots', (s) => s.textContent);
  log.push(`drag: east zone now "${placed}"`);
  if (!placed.includes('יהודה') || (await page.$('.chip[data-chip="יהודה"]'))) problems.push('drag and drop did not place יהודה');
}

await browser.close();
server?.close();
console.log(log.join('\n'));
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join('\n')}` : 'OK: no problems');
process.exit(problems.length ? 1 : 0);
