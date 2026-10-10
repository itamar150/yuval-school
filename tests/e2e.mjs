// End-to-end check in a real browser: node tests/e2e.mjs
// Plays the game through the UI: character choice, right and wrong answers, hints,
// unlock thresholds, prizes, saving across reloads, narrow screens and the 3D map.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';

const PORT = 5199;
const BASE = `http://localhost:${PORT}/`;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const SHOTS = new URL('../shots/', import.meta.url);
mkdirSync(SHOTS, { recursive: true });

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed += 1; else { failures.push(msg); console.log('  ✗ ' + msg); } };
const shot = (page, name) => page.screenshot({ path: new URL(name + '.png', SHOTS).pathname.slice(1) });

const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
page.on('requestfailed', (r) => { if (!r.url().includes('fonts.g')) problems.push('request failed: ' + r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

const text = (sel) => page.$eval(sel, (el) => el.textContent.trim());
const exists = async (sel) => Boolean(await page.$(sel));
const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__mq.ctx.state)));
const question = () => page.evaluate(() => { const q = window.__mq.question; return { type: q.type, skill: q.skill, tiles: q.tiles, answer: q.answer, data: q.data }; });
const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function enter(value) {
  const q = await question();
  if (q.type === 'number' || q.type === 'vadd') {
    await page.$eval('#ans', (el) => { el.value = ''; });
    await page.type('#ans', String(value));
  } else if (q.type === 'sequence') {
    const inputs = await page.$$('.seq-in');
    for (let i = 0; i < 3; i++) { await inputs[i].evaluate((el) => { el.value = ''; }); await inputs[i].type(String(value[i])); }
  } else {
    if (await exists('#clear:not([disabled])')) await page.click('#clear');
    const want = q.type === 'digits' ? value.split('').map(Number) : value;
    const used = new Set();
    for (const v of want) {
      const i = q.tiles.findIndex((t, k) => !used.has(k) && t === v);
      used.add(i);
      await page.click(`.bank [data-in="${i}"]`);
    }
  }
}
function wrongFor(q) {
  if (q.type === 'number' || q.type === 'vadd') return q.answer + 11;
  if (q.type === 'sequence') return q.answer.map((n) => n + 1);
  if (q.type === 'digits') return q.answer.split('').reverse().join('');
  return q.answer.slice().reverse();
}
const check = () => page.click('#main-btn');
async function solve() {
  await enter((await question()).answer);
  await check();
  ok(await exists('.bubble.good'), 'correct answer is praised');
  await check();
}
async function failTwice() {
  for (let i = 0; i < 2; i++) { await enter(wrongFor(await question())); await check(); }
}
async function failCompletely() { // original + follow-up, both missed
  await failTwice(); await check();
  await failTwice(); await check();
}
async function openStation(id) {
  await page.waitForSelector(`.marker[data-id="${id}"]`);
  await page.click(`.marker[data-id="${id}"]`);
  await page.waitForSelector('.sheet');
}
async function play(id) {
  await openStation(id);
  await page.click('[data-play]');
  await page.waitForSelector('.mission');
}

// ---------- 1. start screen and character choice ----------
console.log('1. start screen');
await page.goto(BASE + '?flat');
await page.waitForSelector('.start');
ok(await page.$eval('#go', (b) => b.disabled), 'start button is disabled before a character is chosen');
ok((await page.$$('.char-card')).length === 2, 'two characters to choose from');
await shot(page, '01-start');
await page.click('.char-card[data-char="wizard"]');
ok(!(await page.$eval('#go', (b) => b.disabled)), 'start button enabled after choosing');
await page.click('#go');
await page.waitForSelector('.map-screen');

// ---------- 2. map: seven stations, only the first open ----------
console.log('2. map');
const statuses = await page.$$eval('.marker', (ms) => ms.map((m) => m.className));
ok(statuses.length === 7, 'seven stations on the map');
ok(statuses[0].includes('open') && statuses[0].includes('here'), 'station 1 is open and active');
ok(statuses.slice(1).every((c) => c.includes('locked')), 'stations 2-7 start locked');
ok(await exists('.marker.here .marker-char'), 'the chosen character stands on the map');
await shot(page, '02-map-flat');
await openStation(3);
ok((await text('.sheet')).includes('נעולה') && !(await exists('[data-play]')), 'a locked station explains itself and cannot be played');
await page.click('.sheet-close');

// ---------- 3. a failed round (50%) keeps the next station locked ----------
console.log('3. station 1, 4 of 8');
await play(1);
ok((await text('#count')).includes('1 מתוך 8'), 'progress shows question 1 of 8');
await check();
ok((await text('#feedback')).length > 5 && !(await exists('.bubble.good')), 'empty answer gets a gentle note, not a wrong mark');
await shot(page, '03-mission');
for (let i = 0; i < 4; i++) await solve();
for (let i = 0; i < 4; i++) {
  if (i === 0) {
    await enter(wrongFor(await question())); await check();
    ok(!(await exists('.bubble.good')) && (await text('#main-btn')) === 'בדיקה', 'first wrong answer allows another try');
    await enter(wrongFor(await question())); await check();
    ok((await text('#hint')).includes('כך פותרים'), 'after two wrong answers the worked solution is shown');
    ok((await text('#main-btn')).includes('שאלה דומה'), 'then a similar question is offered');
    await check();
    ok((await text('#count')).includes('תרגול נוסף'), 'follow-up question is marked as extra practice');
    await failTwice(); await check();
  } else await failCompletely();
}
await page.waitForSelector('.summary');
ok((await text('.score')).includes('4'), 'summary reports 4 solved');
ok(!(await text('.summary')).includes('נפתחה תחנה חדשה'), '50% does not unlock the next station');
await shot(page, '04-summary-fail');
await page.click('#to-map');
await page.waitForSelector('.map-screen');
ok(await exists('.marker[data-id="2"].locked'), 'station 2 still locked after 50%');

// ---------- 4. 5 of 8 (62.5%) unlocks; a recovered question counts ----------
console.log('4. station 1, 5 of 8 with one recovered question');
await play(1);
for (let i = 0; i < 4; i++) await solve();
await failTwice(); await check(); // follow-up appears
await solve();                    // solving the follow-up recovers the question
for (let i = 0; i < 3; i++) await failCompletely();
await page.waitForSelector('.summary');
ok((await text('.score')).includes('5'), 'recovered question counts: 5 solved');
ok((await text('.summary')).includes('נפתחה תחנה חדשה'), '62.5% unlocks the next station');
ok((await state()).items.length === 0, 'no prize below 80%');
await page.click('#to-map');
await page.waitForSelector('.map-screen');
ok(await exists('.marker[data-id="2"].open.here'), 'station 2 is open and the character moved to it');
ok(await exists('.marker[data-id="1"].done'), 'station 1 is marked as completed');

// ---------- 5. progress survives a reload ----------
console.log('5. reload');
await page.reload();
await page.waitForSelector('.map-screen');
ok(await exists('.marker[data-id="2"].open'), 'progress is kept after a page reload');
ok((await state()).character === 'wizard', 'character is kept after a page reload');

// ---------- 6. hints: on request, and offered only when a mistake repeats ----------
console.log('6. station 2, hints');
await play(2);
let q = await question();
ok(q.skill === 'value', 'station 2 starts with digit-value questions');
for (let level = 1; level <= 3; level++) {
  await page.click('#hint-btn');
  ok((await text('.hint-title')).includes(`רמז ${level} מתוך 3`), `hint level ${level} is shown`);
}
ok(await exists('#hint .pv-table') || (await text('#hint')).includes('דוגמה'), 'detailed hint has an example or a visual aid');
ok(await page.$eval('#hint-btn', (b) => b.disabled), 'hint button is disabled after the last hint');
await solve();
q = await question();
await enter(q.data.d); await check();           // the digit itself instead of its value
ok(!(await exists('#offer')), 'a single mistake does not trigger targeted help');
await solve();
q = await question();
await enter(q.data.d); await check();           // the same kind of mistake again
ok(await exists('#offer'), 'a repeated mistake of the same kind offers targeted help');
await shot(page, '05-offer-help');
await page.click('#offer');
ok(await exists('#hint .pv-table'), 'the offered help shows the place-value table');
await shot(page, '06-place-value-hint');
await solve();
for (let i = 0; i < 5; i++) await solve();
await page.waitForSelector('.summary');
let st = await state();
ok(st.stations[2].best === 1, 'station 2 finished with 8 of 8');
ok(st.items.includes('collect-star') && st.items.includes('item-power-crystal'), '100% gives the bonus prize and the special prize');
ok((await page.$$('.prize')).length === 2, 'both new prizes are shown');
ok(st.skills.value.hints >= 3 && st.skills.value.independent < st.skills.value.solved, 'hints and independence are tracked apart from success');
await shot(page, '07-summary-perfect');
await page.click('#to-map');

// ---------- 7. every remaining station can be played to the end ----------
console.log('7. stations 3-7');
for (const id of [3, 4, 5, 6, 7]) {
  await play(id);
  if (id === 3 || id === 5 || id === 6 || id === 7) await shot(page, `08-station-${id}`);
  for (let i = 0; i < 8; i++) await solve();
  await page.waitForSelector('.summary');
  st = await state();
  ok(st.stations[id].best === 1, `station ${id} played to the end`);
  if (id === 3) ok(st.stage === 2 && (await text('.summary')).includes('מגלה המספרים'), 'character grows to stage 2 after three stations');
  if (id === 7) ok(st.stage === 3 && (await text('.summary')).includes('כל שבע התחנות'), 'character reaches stage 3 after all seven');
  await page.click('#to-map');
  await page.waitForSelector('.map-screen');
}
ok((await page.$$('.marker.done')).length === 7, 'all seven stations are marked as completed');

// ---------- 8. profile, switching character, persistence ----------
console.log('8. profile');
await page.click('#profile');
await page.waitForSelector('.profile');
ok((await page.$$('.item.got')).length === (await state()).items.length, 'collected prizes are shown in the profile');
ok((await page.$$('.stage.got')).length === 3, 'all three growth stages are shown as reached');
ok((await page.$$('.lvl.mastered')).length === 0, 'one good round is not enough for mastery');
await page.click('#back');
await play(5);
for (let i = 0; i < 8; i++) await solve();
await page.waitForSelector('.summary');
await page.click('#to-map');
await page.click('#profile');
await page.waitForSelector('.profile');
ok((await page.$$('.lvl.mastered')).length === 1, 'a skill solved alone over two rounds reaches mastery');
await shot(page, '09-profile');
const before = await state();
await page.click('#switch');
await page.waitForSelector('.start');
await page.click('.char-card[data-char="warrior"]');
await page.click('#go');
await page.waitForSelector('.map-screen');
const after = await state();
ok(after.character === 'warrior' && after.items.length === before.items.length && after.stage === before.stage, 'switching character keeps prizes and growth stage');
await page.reload();
await page.waitForSelector('.map-screen');
st = await state();
ok(st.character === 'warrior' && st.stage === 3 && st.items.length === before.items.length, 'everything is kept after another reload');

// ---------- 9. narrow phone screen ----------
console.log('9. narrow screen (360px)');
await page.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.reload();
await page.waitForSelector('.map-screen');
ok(await noSideScroll(), 'map: no sideways scrolling at 360px');
await shot(page, '10-phone-map-flat');
for (const id of [1, 2, 5, 6, 7]) {
  await play(id);
  ok(await noSideScroll(), `station ${id}: no sideways scrolling at 360px`);
  await page.click('#hint-btn'); await page.click('#hint-btn');
  ok(await noSideScroll(), `station ${id} with hint open: no sideways scrolling at 360px`);
  await shot(page, `11-phone-station-${id}`);
  await page.click('#exit');
  await page.waitForSelector('.modal');
  await page.click('.modal [data-v="0"]');
  await page.waitForSelector('.map-screen');
}
await page.click('#profile');
await page.waitForSelector('.profile');
ok(await noSideScroll(), 'profile: no sideways scrolling at 360px');
await page.click('#back');

// ---------- 10. the 3D map ----------
console.log('10. 3D map');
await page.goto(BASE);
await page.waitForSelector('.map-screen');
const three = await page.waitForSelector('.map-view.three canvas', { timeout: 15000 }).then(() => true, () => false);
ok(three, '3D map starts (WebGL canvas present)');
if (three) {
  await new Promise((r) => setTimeout(r, 1500));
  ok(await noSideScroll(), '3D map: no sideways scrolling at 360px');
  await shot(page, '12-phone-map-3d');
  await page.setViewport({ width: 1280, height: 800 });
  await new Promise((r) => setTimeout(r, 1500));
  const visible = await page.$$eval('.marker', (ms) => ms.filter((m) => m.style.visibility !== 'hidden').length);
  ok(visible >= 2, `3D map shows station badges over the islands (${visible} in view)`);
  await shot(page, '13-map-3d');
  await page.click('.map-nav.prev');
  await new Promise((r) => setTimeout(r, 1500));
  ok(await page.$eval('.marker[data-id="6"]', (m) => m.style.visibility !== 'hidden' && Math.abs(m.getBoundingClientRect().left + m.offsetWidth / 2 - innerWidth / 2) < 120), 'the arrow moves the camera to the previous island');
  await page.click('.marker[data-id="6"]');
  ok(await exists('.sheet [data-play]'), 'a station can be opened from the 3D map');
  await shot(page, '14-map-3d-sheet');
  await page.click('[data-play]');
  ok(await page.waitForSelector('.mission').then(() => true, () => false), 'a mission starts from the 3D map');
}

await browser.close();
server.close();
console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (problems.length) console.log('browser problems:\n  ' + [...new Set(problems)].join('\n  '));
process.exit(failures.length || problems.length ? 1 : 0);
