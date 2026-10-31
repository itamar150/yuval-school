// End-to-end check in a real browser: node tests/e2e.mjs
// Plays the game through the UI: character choice, right and wrong answers, hints,
// unlock thresholds, prizes, saving across reloads, narrow screens and the 3D map,
// and the exam world (reminder card, every input type, the mock exam, 14 islands).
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
// ---------- fake cloud: answers the game's Firestore requests from memory ----------
const cloud = new Map();
async function attachFakeCloud(pg) {
  await pg.setRequestInterception(true);
  pg.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== 'firestore.googleapis.com') { req.continue(); return; }
    const reply = (status, body) => req.respond({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH', 'access-control-allow-headers': 'content-type' } }); return; }
    const parts = url.pathname.split('/');
    if (req.method() === 'POST') {
      const code = url.searchParams.get('documentId');
      if (cloud.has(code)) { reply(409, { error: { status: 'ALREADY_EXISTS' } }); return; }
      cloud.set(code, JSON.parse(req.postData()));
      reply(200, cloud.get(code));
      return;
    }
    const code = parts[parts.length - 1];
    if (req.method() === 'GET') { if (cloud.has(code)) reply(200, cloud.get(code)); else reply(404, { error: { status: 'NOT_FOUND' } }); return; }
    if (req.method() === 'PATCH') { if (!cloud.has(code)) { reply(404, {}); return; } cloud.set(code, JSON.parse(req.postData())); reply(200, cloud.get(code)); return; }
    reply(400, {});
  });
}
const cloudState = (code) => JSON.parse(cloud.get(code).fields.data.stringValue);
const expected404 = (url) => url.includes('/assets/island-') || url.includes('firestore.googleapis.com');

const page = await browser.newPage();
await attachFakeCloud(page);
await page.setViewport({ width: 1280, height: 800 });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !expected404(m.location()?.url || '')) problems.push('console: ' + m.text()); });
page.on('requestfailed', (r) => { if (!r.url().includes('fonts.g')) problems.push('request failed: ' + r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon') && !expected404(r.url())) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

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
function wrongAgain(q) { // a second wrong answer, different from wrongFor()
  if (q.type === 'number' || q.type === 'vadd') return q.answer + 23;
  if (q.type === 'sequence') return q.answer.map((n) => n + 2);
  if (q.type === 'digits') return q.answer.slice(1) + q.answer[0];
  if (q.type === 'words') return q.answer.slice(0, -1); // reversing and rotating are the same for two words
  return q.answer.slice(1).concat(q.answer[0]);
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const check = async () => { await page.click('#main-btn'); await pause(520); };
async function solve() {
  await enter((await question()).answer);
  await check();
  ok(await exists('.bubble.good'), 'correct answer is praised');
  await check();
}
async function failTwice() {
  await enter(wrongFor(await question())); await check();
  await enter(wrongAgain(await question())); await check();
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
await page.waitForSelector('.modal');
const code = (await text('.modal .code-big')).trim();
ok(/^\d{4}$/.test(code) && cloud.has(code), `a 4-digit journey code is created and shown (${code})`);
await page.click('.modal .btn.primary');
await page.waitForSelector('.map-screen');

// ---------- 2. map: seven stations, only the first open ----------
console.log('2. map');
const statuses = await page.$$eval('.marker', (ms) => ms.map((m) => m.className));
ok(statuses.length === 7, 'seven stations on the map');
ok(statuses[0].includes('open') && statuses[0].includes('here'), 'station 1 is open and active');
ok(statuses.slice(1).every((c) => c.includes('locked')), 'stations 2-7 start locked');
ok(await exists('.marker.here .marker-char'), 'the chosen character stands on the map');
ok((await text('#code-btn')).includes(code), 'the journey code is shown at the top of the map');
ok(!(await exists('.all-done')), 'no "everything finished" bar before the journey is finished');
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
    await enter(wrongFor(await question()));
    await page.click('#main-btn'); await page.click('#main-btn'); // a double tap
    await pause(400);
    await check();                                                // and the same wrong answer once more
    ok(!(await exists('.bubble.good')) && (await text('#main-btn')) === 'בדיקה', 'first wrong answer allows another try');
    ok(!(await text('#hint')).includes('כך פותרים') && (await text('#feedback')).includes('אותה תשובה'), 'a double tap or the same wrong answer again does not use up the second try');
    await enter(wrongAgain(await question())); await check();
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
ok(JSON.stringify((await state()).items) === '["item-backpack"]', 'passing (62.5%) gives a wearable and no collection prize');
ok(await exists('.summary .cv-item.fresh'), 'the new item is put on the character in the summary');
await shot(page, '04b-summary-wear');
await page.click('#to-map');
await page.waitForSelector('.map-screen');
ok(await exists('.marker[data-id="2"].open.here'), 'station 2 is open and the character moved to it');
ok(await exists('.marker[data-id="1"].done'), 'station 1 is marked as completed');
ok(await exists('.marker.here .cv-item'), 'the character on the map wears the new item');
await pause(1800);
ok(cloudState(code).stations['1'].best === 5 / 8, 'progress reaches the cloud copy');

// ---------- 5. progress survives a reload ----------
console.log('5. reload');
await page.reload();
await page.waitForSelector('.map-screen');
ok(await exists('.marker[data-id="2"].open'), 'progress is kept after a page reload');
ok((await state()).character === 'wizard', 'character is kept after a page reload');

// ---------- 5b. stopping half way: the round continues from the same question ----------
console.log('5b. continue a round');
await play(2);
for (let i = 0; i < 3; i++) await solve();
const beforeExit = await page.evaluate(() => { const q = window.__mq.question; return q.prompt + '|' + q.show; });
await page.click('#exit');
await page.waitForSelector('.modal');
await page.click('.modal [data-v="0"]');
await page.waitForSelector('.map-screen');
await openStation(2);
ok(await exists('[data-resume]') && (await text('[data-resume]')).includes('משאלה 4'), 'a half-finished station offers to continue from question 4');
ok(await exists('[data-play]'), 'and still offers a new round');
await page.click('[data-resume]');
await page.waitForSelector('.mission');
ok((await text('#count')).includes('4 מתוך 8'), 'the continued round is at question 4 of 8');
ok((await page.evaluate(() => { const q = window.__mq.question; return q.prompt + '|' + q.show; })) === beforeExit, 'it is the same question that was on screen when she left');
ok((await page.$$('.dot.solved')).length === 3, 'the three earlier answers are still marked');
await page.reload();                 // closing the browser also keeps it
await page.waitForSelector('.map-screen');
await openStation(2);
await page.click('[data-resume]');
await page.waitForSelector('.mission');
ok((await text('#count')).includes('4 מתוך 8'), 'the round continues after the page was closed and opened again');
await page.click('#exit');
await page.waitForSelector('.modal');
await page.click('.modal [data-v="0"]');
await page.waitForSelector('.map-screen');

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
await enter(q.data.d * 10 ** (q.data.pos + 1)); await check(); // the digit in the wrong place
ok(!(await exists('#offer')), 'a single mistake does not trigger targeted help');
await solve();
q = await question();
await enter(q.data.d * 10 ** (q.data.pos + 1)); await check(); // the same kind of mistake again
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
ok((await page.$$('.summary .cv-sparkles i')).length === 1 && (await text('.summary')).includes('ניצוץ קסם'), 'a perfect round adds a sparkle around the character');
ok(st.skills.value.hints >= 3 && st.skills.value.independent < st.skills.value.solved, 'hints and independence are tracked apart from success');
await shot(page, '07-summary-perfect');
await page.click('#to-map');

// ---------- 7. every remaining station can be played to the end ----------
console.log('7. stations 3-7');
for (const id of [3, 4, 5, 6, 7]) {
  await play(id);
  if (id === 3 || id === 5 || id === 6 || id === 7) await shot(page, `08-station-${id}`);
  if (id === 4) { // the Enter key checks the answer and must not skip the feedback
    await enter((await question()).answer);
    await page.keyboard.press('Enter');
    await pause(420);
    ok(await exists('.bubble.good') && (await text('#count')).includes('1 מתוך 8'), 'Enter checks the answer and stays on the question');
    ok((await page.$eval('#ans', (el) => el.value)) !== '', 'the typed answer stays visible after checking');
    await check();
    for (let i = 0; i < 7; i++) await solve();
  } else for (let i = 0; i < 8; i++) await solve();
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

// ---------- 8b. the code at the top, and going through the finished journey again ----------
console.log('8b. code dialog and replay');
await page.waitForSelector('.map-screen');
ok(await exists('.all-done'), 'a finished journey shows the replay bar');
await page.click('#code-btn');
await page.waitForSelector('.sheet .code-big');
ok((await text('.sheet .code-big')) === code, 'the code dialog shows the journey code');
await page.type('#join-code', '9999');
await page.click('#join-go');
await pause(600);
ok((await text('#join-msg')).includes('לא מצאתי'), 'entering an unknown code gets a clear message');
await page.$eval('#join-code', (el) => { el.value = ''; });
await page.type('#join-code', code);
await page.click('#join-go');
await pause(300);
ok((await text('#join-msg')).includes('כבר'), 'entering the current code says it is already this journey');
await page.click('.sheet-close');
await page.click('#pick-station');
ok((await page.$$('.pick-list [data-play]')).length === 7, 'the finished journey lets her pick any of the seven stations');
await page.click('.sheet-close');
const stBefore = await state();
await page.click('#replay-run');
await page.waitForSelector('.mission');
ok((await text('.mission-title')).includes('עמק המספרים'), 'repeating the journey starts at station 1');
for (let i = 0; i < 8; i++) await solve();
await page.waitForSelector('.summary');
ok(await exists('#next-run'), 'after a station in a repeat run, the next station is offered');
await page.click('#next-run');
await page.waitForSelector('.mission');
ok((await text('.mission-title')).includes('מערת הערך'), 'the repeat run continues to station 2');
await page.click('#exit');
await page.waitForSelector('.modal');
await page.click('.modal [data-v="0"]');
await page.waitForSelector('.map-screen');
const stAfter = await state();
ok(stBefore.items.every((id) => stAfter.items.includes(id)) && stAfter.stage === 3 && (await page.$$('.marker.done')).length === 7, 'repeating never takes away stars, prizes or growth');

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

// ---------- 9b. a damaged save must not break the game ----------
console.log('9b. damaged saves');
const goodSave = await page.evaluate(() => localStorage.getItem('mathquest.save'));
for (const bad of ['garbage{', '{"v":1,"character":"doesNotExist"}', '{"v":1,"character":"wizard","stations":null,"stage":99,"items":null,"skills":null}']) {
  await page.evaluate((v) => localStorage.setItem('mathquest.save', v), bad);
  await page.reload();
  const up = await page.waitForSelector('.start, .map-screen .marker', { timeout: 5000 }).then(() => true, () => false);
  ok(up, 'the game starts with a damaged save: ' + bad.slice(0, 34));
}
await page.evaluate((v) => localStorage.setItem('mathquest.save', v), goodSave);

// ---------- 9c. a second device continues the same journey with the code ----------
console.log('9c. second device');
await pause(1800);
const deviceB = await (await browser.createBrowserContext()).newPage();
await attachFakeCloud(deviceB);
deviceB.on('pageerror', (e) => problems.push('device B pageerror: ' + e.message));
await deviceB.goto(BASE + '?flat');
await deviceB.waitForSelector('.start');
await deviceB.click('#join-open');
await deviceB.type('#join-code', '9999');
await deviceB.click('#join-go');
await pause(500);
ok((await deviceB.$eval('#join-msg', (el) => el.textContent)).includes('לא מצאתי'), 'a wrong code gets a clear message');
await deviceB.$eval('#join-code', (el) => { el.value = ''; });
await deviceB.type('#join-code', code);
await deviceB.click('#join-go');
await deviceB.waitForSelector('.map-screen');
const a = JSON.parse(goodSave); // device A's real progress (its open tab still holds a damaged test save)
const b = await deviceB.evaluate(() => JSON.parse(JSON.stringify(window.__mq.ctx.state)));
ok(b.code === code && b.stage === a.stage && b.items.length === a.items.length && b.stations['7'].best === a.stations['7'].best, 'the second device has the same progress, items and stage');
ok((await deviceB.$$('.marker.done')).length === 7, 'the second device shows all stations completed');
await deviceB.close();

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
  const clipped = await page.$$eval('.marker', (ms) => {
    const top = document.querySelector('.map-view').getBoundingClientRect().top;
    return ms.filter((m) => m.style.visibility !== 'hidden' && m.getBoundingClientRect().top < top - 1).length;
  });
  ok(clipped === 0, 'no station label is cut off at the top of the map');
  ok(await page.$eval('.hero3d', (h) => !h.hidden && h.getBoundingClientRect().height > 40 && h.querySelectorAll('.cv-item').length > 0), 'the character with its items stands on the 3D map');
  const box = await page.$eval('.map-view canvas', (c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.62 }; });
  await page.mouse.click(box.x, box.y);
  await pause(300);
  ok((await exists('.sheet [data-play]')) && (await text('.sheet h2')).includes('יער הדפוסים'), 'tapping the island itself opens its station');
  await shot(page, '14-map-3d-sheet');
  await page.click('[data-play]');
  ok(await page.waitForSelector('.mission').then(() => true, () => false), 'a mission starts from the 3D map');
}

// ---------- 11. the exam world ----------
console.log('11. exam world');
const fullQuestion = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__mq.question)));
async function enterAny(q) {
  if (q.type === 'number') {
    await page.$eval('#ans', (el) => { el.value = ''; });
    await page.type('#ans', String(q.answer));
  } else if (q.type === 'choice') await page.click(`.opt[data-opt="${q.answer}"]`);
  else if (q.type === 'multi') for (const i of q.answer) await page.click(`.opt[data-opt="${i}"]`);
  else if (q.type === 'pair') for (let i = 0; i < 2; i++) await page.type(`input[data-pair="${i}"]`, String(q.answer[i]));
  else if (q.type === 'steps') {
    for (let i = 0; i < q.steps.length; i++) {
      if (q.steps[i].type === 'choice') await page.click(`.opt[data-step="${i}"][data-opt="${q.answer[i]}"]`);
      else await page.type(`input[data-step="${i}"]`, String(q.answer[i]));
    }
  }
}
function wrongAny(q, shift = 1) { // a wrong answer of the right shape, entered with the same helper
  if (q.type === 'number') return { ...q, answer: q.answer + 13 * shift };
  if (q.type === 'choice') return { ...q, answer: (q.answer + shift) % q.options.length };
  if (q.type === 'multi') { const others = q.options.map((_, i) => i).filter((i) => !q.answer.includes(i)); return { ...q, answer: [others[(shift - 1) % others.length]] }; }
  if (q.type === 'pair') return { ...q, answer: [q.answer[0] + shift, q.answer[1] + shift] };
  return { ...q, answer: q.answer.map((v, i) => (q.steps[i].type === 'choice' ? (v + shift) % q.steps[i].options.length : v + 3 * shift)) };
}
async function clearInputs() {
  await page.$$eval('#input input', (els) => els.forEach((el) => { el.value = ''; }));
  await page.$$eval('#input .opt.on', (els) => els.forEach((el) => el.click()));
}
async function solveAny(types, keys) {
  const q = await fullQuestion();
  types.add(q.type);
  keys.push(q.key);
  await enterAny(q);
  await check();
  ok(await exists('.bubble.good'), `exam question "${q.skill}" (${q.type}) accepts its answer`);
  await check();
}
const exitMission = async () => {
  await page.click('#exit');
  await page.waitForSelector('.modal');
  await page.click('.modal [data-v="0"]');
  await page.waitForSelector('.map-screen');
};

await page.goto(BASE + '?flat');
await page.waitForSelector('.map-screen');
const mainBefore = await state();
ok(await exists('.world-btn.on[data-world="main"]'), 'the map opens in the first world');
await page.click('.world-btn[data-world="exam"]');
await page.waitForSelector('.map-screen .world-btn.on[data-world="exam"]');
ok((await page.$$('.marker')).length === 14, 'the exam world has 14 stations');
ok((await page.$$('.marker.soon')).length === 11 && (await page.$$('.marker.open')).length === 3, 'three stations are open (101, 110, 114) and eleven say "soon"');
ok(!(await exists('.marker.locked')), 'nothing in the exam world is locked');
ok(await exists('.marker.here[data-id="101"] .rec-tag'), 'the recommended station is marked');
ok(!(await exists('.marker.here .cv-item')), 'the exam character starts with no worn items, although the first world gave her some');
await openStation(102);
ok((await text('.sheet')).includes('בקרוב') && !(await exists('[data-play]')), 'a station without questions says "soon" and cannot be played');
await page.click('.sheet-close');
await shot(page, '15-exam-map-flat');

const types = new Set();
const keys1 = [];
await play(101);
ok((await page.$eval('#learn', (l) => !l.hidden)) && (await page.$eval('#task', (t) => t.hidden)), 'the reminder card comes first');
ok(await exists('#learn .pv-table'), 'the reminder card has a definition and a picture');
await shot(page, '16-learn-card');
await page.click('#learn-go');
ok((await text('#count')).includes('1 מתוך 8'), 'after the reminder, question 1 of 8');
await page.click('#hint-btn'); await page.click('#hint-btn'); await page.click('#hint-btn');
ok((await text('.hint-title')).includes('רמז 3 מתוך 3'), 'three hints work on an exam question');
q = await fullQuestion();
await enterAny(wrongAny(q, 1)); await check();
ok(!(await exists('.bubble.good')) && (await text('#main-btn')) === 'בדיקה', 'a wrong exam answer allows a second try');
await clearInputs();
await enterAny(wrongAny(q, 2)); await check();
ok((await text('#hint')).includes('כך פותרים') && (await text('#main-btn')).includes('שאלה דומה'), 'two wrong exam answers show the solution and offer a similar question');
await check();
ok((await text('#count')).includes('תרגול נוסף'), 'the follow-up exam question is marked as extra practice');
const follow = await fullQuestion();
ok(follow.skill === q.skill && follow.key !== q.key, 'the similar question has the same skill and a new key');
types.add(q.type);
keys1.push(q.key);
await enterAny(follow); await check(); await check();
for (let i = 0; i < 7; i++) await solveAny(types, keys1);
ok(await page.waitForSelector('.summary').then(() => true, () => false), 'an exam round ends in the summary');
const st2 = await state();
ok(st2.exam.stations[101] && st2.exam.stations[101].best >= 7 / 8, 'the exam station is scored in state.exam');
ok(JSON.stringify(st2.stations) === JSON.stringify(mainBefore.stations) && JSON.stringify(st2.items) === JSON.stringify(mainBefore.items) && st2.stage === mainBefore.stage, 'the first world progress is untouched');
ok(st2.exam.seen.length >= 8, 'the questions of the round are remembered');
await shot(page, '17-exam-summary');
await page.click('#to-map');
await page.waitForSelector('.map-screen');
await play(101);
const keys2 = [];
await page.click('#learn-go');
for (let i = 0; i < 8; i++) await solveAny(types, keys2);
await page.waitForSelector('.summary');
ok(keys2.every((k) => !keys1.includes(k)), 'a second round of the same station has no question of the first round');
ok((await state()).exam.stations[101].best === 1, 'a perfect exam round scores 8 of 8');
await page.click('#to-map');
await page.waitForSelector('.map-screen');
ok((await exists('.marker[data-id="101"].done')) && (await exists('.marker.here[data-id="110"]')), 'the recommendation moves to the next open station');
ok(await exists('.marker.here .cv-item') || (await exists('.marker.done')), 'the exam character wears its own prizes');

// station 110: picture cards, multi, steps. Play rounds until every input type has been seen.
let sawCards = false;
for (let round = 0; round < 8; round++) {
  await play(110);
  if (round === 0) {
    ok(await exists('#learn .fig'), 'station 110 shows a drawing on its reminder card');
    await shot(page, '18-learn-110');
  }
  await page.click('#learn-go');
  const n = await page.$$eval('.dot', (d) => d.length);
  for (let i = 0; i < n; i++) {
    const cur2 = await fullQuestion();
    if (cur2.options && cur2.options.some((o) => o.pic)) {
      ok((await page.$$('.opt .fig')).length === cur2.options.length, 'picture cards show one drawing each');
      if (!sawCards) await shot(page, '19-cards-' + cur2.type);
      sawCards = true;
    }
    await solveAny(types, []);
  }
  await page.waitForSelector('.summary');
  await page.click('#to-map');
  await page.waitForSelector('.map-screen');
  if (['choice', 'multi', 'pair', 'steps', 'number'].every((t) => types.has(t))) break;
}
ok(sawCards, 'station 110 uses picture cards');
ok(['choice', 'multi', 'pair', 'steps', 'number'].every((t) => types.has(t)), `all input types were played (${[...types].join(', ')})`);

// the mock exam: no reminder, no hints, one try, a readiness list
await play(114);
ok((await page.$eval('#learn', (l) => l.hidden)) && (await text('#count')).includes('1 מתוך 2'), 'the mock exam has one question per registered topic and no reminder card');
ok(await page.$eval('#hint-btn', (b) => b.hidden), 'the mock exam has no hint button');
q = await fullQuestion();
await enterAny(wrongAny(q, 1)); await check();
ok((await text('#hint')).includes('כך פותרים') && (await text('#main-btn')) === 'לשאלה הבאה', 'one wrong answer ends the question, with no follow-up');
await check();
await solveAny(types, []);
await page.waitForSelector('.summary');
ok((await page.$$('.readiness li')).length === 2 && (await page.$$('.readiness [data-practice]')).length === 2, 'the summary shows readiness per topic with a link to each station');
ok((await page.$$('.readiness li.weak')).length === 1, 'the topic she missed is marked for strengthening');
await shot(page, '20-mock-summary');
await page.click('.readiness li.weak [data-practice]');
await page.waitForSelector('.mission');
ok((await text('.mission-title')).length > 3 && (await exists('#learn')), 'the link opens that station');
await exitMission();

// growth: 4 passed stations make stage 2 (the other stations only exist in the saved state here)
await page.evaluate(() => {
  const s = window.__mq.ctx.state;
  for (const id of [101, 102, 103, 104]) s.exam.stations[id] = { best: 0.75, plays: 1 };
  window.__mq.ctx.store.save();
});
await page.reload();
await page.waitForSelector('.map-screen');
const grown = await state();
ok(grown.exam.stage === 2 && grown.stage === 3, 'four passed exam stations grow the exam character to stage 2 and leave the first world at 3');
await page.click('#profile');
await page.waitForSelector('.profile');
ok((await text('.profile')).includes('מסע המבחן') && (await page.$$('.skill-block')).length === 2, 'the profile shows the exam world and the skills of the open stations');
ok((await page.$$('.stage.got')).length === 2, 'the profile shows two growth stages reached in the exam world');
await shot(page, '21-exam-profile');
await page.click('#back');
await pause(1800);
ok(cloudState(code).exam.stations['101'].best === 1 && cloudState(code).exam.seen.length >= 8, 'the exam progress and the remembered questions reach the cloud copy');

// narrow screen
await page.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.reload();
await page.waitForSelector('.map-screen');
ok(await noSideScroll(), 'exam map: no sideways scrolling at 360px');
await shot(page, '22-phone-exam-map');
for (const id of [101, 110]) {
  for (let tries = 0; tries < 5; tries++) {
    await play(id);
    await page.click('#learn-go');
    ok(await noSideScroll(), `exam station ${id}: no sideways scrolling at 360px`);
    await page.click('#hint-btn'); await page.click('#hint-btn');
    ok(await noSideScroll(), `exam station ${id} with a hint open: no sideways scrolling at 360px`);
    const t = (await fullQuestion()).type;
    if (tries === 0 || ['multi', 'steps', 'pair'].includes(t)) await shot(page, `23-phone-exam-${id}-${t}`);
    await exitMission();
    if (['multi', 'steps', 'pair'].includes(t) || id === 101) break;
  }
}

// the 3D map with 14 islands
await page.setViewport({ width: 1280, height: 800 });
await page.goto(BASE);
await page.waitForSelector('.map-screen');
const three14 = await page.waitForSelector('.map-view.three canvas', { timeout: 15000 }).then(() => true, () => false);
ok(three14 && (await page.$$('.marker')).length === 14, 'the 3D map starts with 14 islands in the exam world');
if (three14) {
  await pause(2000);
  ok((await page.$$eval('.marker', (ms) => ms.filter((m) => m.style.visibility !== 'hidden').length)) >= 2, 'the 3D exam map shows station badges');
  for (let i = 0; i < 13; i++) await page.click('.map-nav.next');
  await pause(2500);
  ok(await page.$eval('.marker[data-id="114"]', (m) => m.style.visibility !== 'hidden' && Math.abs(m.getBoundingClientRect().left + m.offsetWidth / 2 - innerWidth / 2) < 200), 'the camera reaches the last (14th) island');
  await shot(page, '24-exam-map-3d-end');
  for (let i = 0; i < 13; i++) await page.click('.map-nav.prev');
  await pause(2500);
  await shot(page, '25-exam-map-3d-start');
}

await browser.close();
server.close();
console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (problems.length) console.log('browser problems:\n  ' + [...new Set(problems)].join('\n  '));
process.exit(failures.length || problems.length ? 1 : 0);
