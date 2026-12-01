// Smoke test against the deployed game: node tests/live.mjs <url-of-the-game-folder>
// Loads it, plays one question in every station, finishes one short round, reloads and checks the progress is kept.
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { STATIONS, worksheetRound, solution } from '../js/engine/stations.js';
import { fmt } from '../js/engine/tenths.js';

const url = process.argv[2];
if (!url) { console.error('usage: node tests/live.mjs <url>'); process.exit(2); }
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const problems = [];
const steps = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

const click = async (sel) => { const el = await page.waitForSelector(sel, { timeout: 10000 }); await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await el.click(); };
const clickText = async (sel, t) => {
  const handle = await page.evaluateHandle((s, x) => [...document.querySelectorAll(s)].find((b) => b.textContent === x) || null, sel, t);
  const el = handle.asElement(); if (!el) throw new Error(`no ${sel} ${t}`);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await el.click();
};
/** opens a station; the lesson of a station is shown automatically on the first visit - skip it */
const openStation = async (id) => {
  await page.evaluate((h) => { location.hash = h; }, `#/s/${id}`);
  await page.waitForSelector('#start-sheet, #lesson-skip', { timeout: 10000 });
  if (await page.$('#lesson-skip')) { await click('#lesson-skip'); await page.waitForSelector('#start-sheet', { timeout: 10000 }); }
};
const typePad = async (str) => { for (const c of str) await click(`.key[data-k="${c}"]`); };
async function enter(item, ans, phase) {
  switch (item.type) {
    case 'w2n': case 'pic-id': case 'f2d': case 'between': case 'd2f': await typePad(ans); break;
    case 'n2w': for (const w of ans) await clickText('.tile-pool .tile', w); break;
    case 'pic-color': for (let i = 0; i < ans.length; i += 1) if (ans[i]) await click(`.cell[data-i="${i}"]`); break;
    case 'lp': {
      const svg = await page.$('.line-svg');
      await svg.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const box = await svg.boundingBox();
      await page.mouse.click(box.x + ((36 + ans * 18) / 432) * box.width, box.y + box.height * 0.6);
      break;
    }
    case 'cmp': await click(`.sign-btn[data-sign="${ans}"]`); break;
    case 'problem':
      if (phase === 0) {
        const t = (v) => (typeof v === 'number' ? fmt(v) : v); // QUIZ-004 guided entry: number, sign, number, result
        await typePad(t(ans.n1)); await click(`.sign-btn[data-op="${ans.op}"]`); await typePad(t(ans.n2)); await typePad(ans.res);
      } else await click(`.opt[data-opt="${ans}"]`);
      break;
    default: throw new Error(item.type);
  }
}
async function answer(item) {
  for (let p = 0; p < item.phases; p += 1) {
    await enter(item, solution(item, p), p);
    await click('#check');
    await page.waitForSelector('.fb.good', { timeout: 5000 });
    if (p + 1 < item.phases) { await click('#next'); await page.waitForSelector('#check'); }
  }
}

await page.goto(url, { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.removeItem('tenths.v1'));
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.st-card[data-station]');
steps.push(`loaded, ${await page.$$eval('.st-card[data-station]', (a) => a.length)} cards`);

for (const st of STATIONS) {
  await openStation(st.id);
  await click('#start-sheet');
  await page.waitForSelector('#instruction');
  await answer(worksheetRound(st.id)[0]);
  await click('#exit'); await click('#confirm-yes');
  await page.waitForSelector('.stations');
  steps.push(`${st.id}: first question ok`);
}

// the pictures lesson: shown on a fresh profile, renders, reacts to a tap, the teacher reminder is inside the collapsed details
await page.evaluate(() => localStorage.removeItem('tenths.v1'));
await page.evaluate(() => { location.hash = '#/'; });
await page.evaluate(() => { location.hash = '#/s/pictures'; });
await page.waitForSelector('#lesson-skip', { timeout: 10000 });
if (!(await page.evaluate(() => location.hash)).endsWith('/learn')) problems.push('lesson is not at the /learn route');
await click('.choco-hit');
await page.waitForFunction(() => document.querySelector('.ls-fb')?.textContent.trim() === '10 קוביות שוות', { timeout: 5000 });
await click('#lesson-next');
await page.waitForSelector('.ls-stage button.cell');
await click('.ls-stage button.cell');
const live = await page.$eval('.ls-live', (e) => `${e.querySelector('.ls-num').textContent.trim()} ${e.querySelector('.ls-words').textContent.trim()}`);
if (live !== '0.1 עשירית אחת') problems.push(`lesson live reading: "${live}"`);
if (/null|undefined|NaN/.test(await page.evaluate(() => document.body.innerText))) problems.push('null/undefined/NaN on the lesson screen');
steps.push(`pictures lesson renders and reacts: "${live}"`);
await page.goto(url + '#/s/pictures/learn', { waitUntil: 'networkidle2' });
await page.reload({ waitUntil: 'networkidle2' }); // a real load of the lesson link
await page.waitForSelector('#lesson');
steps.push(`direct link #/s/pictures/learn renders: ${await page.$eval('.ls-say', (e) => e.textContent)}`);
await click('#lesson-skip'); await page.waitForSelector('#start-sheet');
await click('#reminder-wrap summary');
const rem = await page.$eval('#reminder', (e) => e.innerText.startsWith('תזכורת קצרה'));
if (!rem) problems.push('teacher reminder missing inside the details');
steps.push('intro: reminder inside the details, how button ' + (await page.$('#how-btn') ? 'present' : 'MISSING'));

// every other station shows ITS OWN lesson on a fresh profile; one touch unlocks "next"; the direct link survives a real reload
const OWN = {
  words: ['נגעי בספרה משמאל לנקודה.', '.wd-digit[data-role="w"]'],
  line: [null, '.arrow-btn[data-dir="right"]'],
  fractions: ['נגעי בקוביות וראי את שני השמות.', '.ls-stage button.cell'],
  compare: ['איזה סימן מתאים? הסתכלי על השוקולדים.', '.sign-btn[data-sign="<"]'],
  between: ['מה מסתתר בין 0.2 ל-0.5?', '#lesson-zoom'],
  problems: [null, '.sign-btn[data-op="+"]'],
};
for (const [id, [say, act]] of Object.entries(OWN)) {
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForSelector('.stations', { timeout: 10000 });
  await page.evaluate((h) => { location.hash = h; }, `#/s/${id}`);
  await page.waitForSelector('#lesson-skip', { timeout: 10000 });
  if ((await page.evaluate(() => location.hash)) !== `#/s/${id}/learn`) problems.push(`${id}: not at its own /learn route`);
  const said = await page.$eval('.ls-say', (e) => e.textContent.replace(/ /g, ' ').trim());
  if (say && said !== say) problems.push(`${id}: first sentence "${said}"`);
  if (!(await page.$eval('#lesson-next', (e) => e.disabled))) problems.push(`${id}: next is not locked before the action`);
  await click(act);
  if (await page.$eval('#lesson-next', (e) => e.disabled)) problems.push(`${id}: next is still locked after the action`);
  if (/null|undefined|NaN/.test(await page.evaluate(() => document.getElementById('app').innerText))) problems.push(`${id}: null/undefined/NaN on the lesson screen`);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${id}: horizontal scroll on the lesson`);
  await page.goto(url + `#/s/${id}/learn`, { waitUntil: 'networkidle2' });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForSelector('#lesson');
  const dots = await page.$eval('.ls-dots', (e) => e.getAttribute('aria-label'));
  if (!/^שלב 1 מתוך/.test(dots)) problems.push(`${id}: direct link does not start at step 1 (${dots})`);
  await click('#lesson-skip'); await page.waitForSelector('#start-sheet');
  if (!(await page.$('#how-btn'))) problems.push(`${id}: no "how" button on the intro`);
  steps.push(`${id} lesson: own lesson shown first, ${dots}, one touch unlocks next, direct link ok, skip -> intro with the how button`);
}

// one full short round: the word problems of the worksheet (3 items)
await openStation('problems');
await click('#start-sheet');
for (const item of worksheetRound('problems')) { await page.waitForSelector('#instruction'); await answer(item); await click('#next'); }
await page.waitForSelector('#score');
steps.push(`round finished: ${await page.$eval('#score', (e) => e.textContent)}`);
await page.reload({ waitUntil: 'networkidle2' });
await page.evaluate(() => { location.hash = '#/'; });
await page.waitForSelector('.stations');
const stars = await page.$eval('.st-card[data-station="problems"] .stars', (e) => e.dataset.stars);
if (stars !== '3') problems.push(`progress not kept after reload: stars=${stars}`);
steps.push(`after reload: problems stars=${stars}`);

await browser.close();
console.log(steps.join('\n'));
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('live OK');
