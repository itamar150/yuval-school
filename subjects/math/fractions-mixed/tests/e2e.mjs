// Real-browser test: node tests/e2e.mjs [live-url]
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '../../../../tools/serve.mjs';
import { IDS, POOLS, sheetItems, solution } from '../js/engine/stations.js';

const live = process.argv[2];
const server = live ? null : await serve(5190);
const BASE = live || 'http://localhost:5190/subjects/math/fractions-mixed/';
const SHOTS = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
let passed = 0; const failures = [];
const ok = (c, msg) => { if (c) passed += 1; else { failures.push(msg); console.log('  FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
page.on('pageerror', (e) => ok(false, 'pageerror ' + e.message));
page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) ok(false, `HTTP ${r.status()} ${r.url()}`); });

const size = (width, height = 800) => page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const shot = (n) => page.screenshot({ path: `${SHOTS}${n}.png`, fullPage: true });
const text = (s) => page.$eval(s, (e) => e.textContent.trim());
const click = async (s) => { await page.waitForSelector(s, { timeout: 5000 }); await page.$eval(s, (e) => { e.scrollIntoView({ block: 'center' }); }); await page.click(s); };
const go = async (hash, wait) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForSelector(wait, { timeout: 5000 }); };
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mixed.v1') || '{}'));
const byKey = Object.fromEntries(IDS.map((id) => [id, new Map([...[1, 2, 3].flatMap((l) => POOLS[id][l]), ...sheetItems(id)].map((i) => [i.key, i]))]));
const item = async () => { const d = await page.$eval('#q', (e) => ({ ...e.dataset })); return byKey[d.type].get(d.key); };
const fill = async (values) => {
  const boxes = await page.$$eval('.bx', (a) => a.map((b) => b.dataset.box));
  for (let i = 0; i < values.length; i += 1) {
    await click(`.bx[data-box="${boxes[i]}"]`);
    for (let k = 0; k < 3; k += 1) if (await text(`.bx[data-box="${boxes[i]}"]`)) await click('[data-k=back]'); // empties it, also when it is red
    for (const c of values[i]) await click(`[data-k="${c}"]`);
  }
};
const layout = async (label) => {
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no horizontal scroll`);
  const small = await page.$$eval('button, a.back, a.st-card', (a) => a.filter((b) => b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => b.id || b.className));
  eq(small, [], `${label}: touch targets`);
};
/** plays the round on the screen; wrong = indexes answered wrong twice. Returns the keys. */
const playRound = async (n, wrong = []) => {
  const keys = [];
  for (let i = 0; i < n; i += 1) {
    const it = await item(); keys.push(it.key);
    if (wrong.includes(i)) {
      const bad = solution(it).map((v, k) => (k === 0 ? String(Number(v) + 1) : v));
      await fill(bad); await click('#check'); await page.waitForSelector('.fb.hint');
      ok(await page.$eval('#check', (b) => b.disabled), 'check is off until the answer changes');
      eq(await page.$$eval('.bx.bad', (a) => a.length), 1, 'only the wrong box is red');
      await click('[data-k="1"]');
      const box = Number(await text('.bx.active')); // typing in a red box replaces it
      eq(box, 1, 'red box replaced');
      if (Number(solution(it)[0]) === 1) await click('[data-k="1"]');
      await click('#check'); await page.waitForSelector('.fb.reveal');
      eq(await page.$$eval('.bx', (a) => a.map((b) => b.textContent)), solution(it), 'the solution is shown');
    } else {
      await fill(solution(it)); await click('#check'); await page.waitForSelector('.fb.good');
    }
    await click('#next');
  }
  return keys;
};

await size(390);
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle2' });
eq(await page.$$eval('.st-card', (a) => a.length), 4, 'home: 3 stations and the mock');
await layout('home'); await shot('home');

// ---- lessons
for (const id of IDS) {
  await go(`#/s/${id}`, '#lesson'); // the first visit opens the lesson
  for (let s = 0; s < 6; s += 1) {
    const last = Boolean(await page.$('#lesson-done'));
    if (!last) ok(await page.$eval('#lesson-next', (b) => b.disabled), `${id} step ${s + 1} waits for the action`);
    const bad = await page.$('.opt[data-ok="0"]');
    if (bad) { await click('.opt[data-ok="0"]'); await page.waitForSelector('.fb.hint'); await click('.opt[data-ok="1"]'); await page.waitForSelector('.fb.good'); }
    if (await page.$('#add-slice')) for (let k = 0; k < 9; k += 1) await click('#add-slice');
    if (await page.$('[data-cut]')) { await click('[data-cut="0"]'); await click('[data-cut="1"]'); }
    if (await page.$('[data-grp]')) { await click('[data-grp="0"]'); await click('[data-grp="2"]'); }
    for (let k = 0; k < 4 && await page.$('#lesson-go'); k += 1) await click('#lesson-go');
    await layout(`lesson ${id} ${s + 1}`); await shot(`lesson-${id}-${s + 1}`);
    if (last) { await click('#lesson-done'); break; }
    ok(!(await page.$eval('#lesson-next', (b) => b.disabled)), `${id} step ${s + 1} done`);
    await click('#lesson-next');
  }
  await page.waitForSelector('#start-practice');
  await layout(`intro ${id}`);
}
await shot('intro');

// ---- practice: levels, no repeats over rounds and reloads
for (const id of IDS) {
  await go(`#/s/${id}`, '#start-practice'); await click('#start-practice'); await page.waitForSelector('#q');
  await layout(`question ${id}`); await shot(`q-${id}`);
  let all = await playRound(8);
  eq(await page.$eval('#level-msg', (e) => e.dataset.change), 'up', `${id} level up`);
  await page.reload({ waitUntil: 'networkidle2' }); // a new visit
  for (let r = 0; r < 2; r += 1) {
    await go(`#/s/${id}`, '#start-practice');
    eq(await page.$eval('#level-badge', (e) => e.dataset.level), r ? '3' : '2', `${id} level is kept`);
    await click('#start-practice'); await page.waitForSelector('#q');
    all = all.concat(await playRound(8, r ? [0, 1, 2, 3] : []));
  }
  eq(await page.$eval('#level-msg', (e) => e.dataset.change), 'down', `${id} level down`);
  eq(new Set(all).size, 24, `${id}: 24 different questions in 3 rounds`);
  eq((await saved()).seen[id], all, `${id}: all are remembered`);
}

// leaving in the middle keeps what was answered
await go('#/s/part', '#start-practice'); await click('#start-practice'); await page.waitForSelector('#q');
const half = await item(); await fill(solution(half)); await click('#check'); await page.waitForSelector('#next');
await click('#exit'); await click('#confirm-yes'); await page.waitForSelector('.stations');
ok((await saved()).seen.part.includes(half.key), 'an answered question is remembered after leaving');

// physical keyboard
await go('#/s/tomixed', '#start-practice'); await click('#start-practice'); await page.waitForSelector('#q');
await page.evaluate(() => document.activeElement?.blur());
const kb = solution(await item());
for (let i = 0; i < 3; i += 1) { await page.keyboard.type(kb[i]); if (i < 2) await page.keyboard.press('Enter'); }
await page.keyboard.press('Enter'); await page.waitForSelector('.fb.good'); ok(true, 'keyboard answer');

// ---- worksheet: every question of every part
for (const id of IDS) {
  await go(`#/s/${id}`, '.sheet-parts');
  let keys = [];
  const n = sheetItems(id).length / 4;
  await click('[data-part="0"]'); await page.waitForSelector('#q');
  for (let p = 0; p < 4; p += 1) { keys = keys.concat(await playRound(n)); await page.waitForSelector('#again'); if (p < 3) { await click('#again'); await page.waitForSelector('#q'); } }
  eq(keys, sheetItems(id).map((i) => i.key), `${id} worksheet in order`);
  await go(`#/s/${id}`, '.sheet-parts');
  eq(await page.$$eval('.sheet-parts .done', (a) => a.length), 4, `${id} parts marked`);
}

// ---- mock
const before = await saved();
await go('#/s/mock', '#start-mock'); await click('#start-mock'); await page.waitForSelector('#q');
await shot('mock');
const mock = [];
for (let i = 0; i < 20; i += 1) {
  const it = await item(); mock.push(it);
  await fill(i % 5 === 0 ? solution(it).map((v) => String(Number(v) + 1)) : solution(it));
  await click('#check');
}
await page.waitForSelector('#score');
eq(await text('#score'), '16 מתוך 20', 'mock score');
eq(await page.$$eval('#mistakes li', (a) => a.length), 4, 'mock mistakes');
ok(mock.every((it) => !(before.seen[it.type] || []).includes(it.key)), 'mock has only new questions');
await layout('mock summary'); await shot('mock-summary');

// ---- other widths
for (const w of [320, 820]) {
  await size(w, w === 320 ? 640 : 1180);
  await go('#/', '.stations'); await layout(`home ${w}`);
  for (const id of IDS) {
    await go(`#/s/${id}`, '#start-practice'); await layout(`intro ${id} ${w}`);
    await click('#start-practice'); await page.waitForSelector('#q');
    await fill(solution(await item()).map(() => '188')); await layout(`question ${id} ${w}`);
    await click('#check'); await page.waitForSelector('.fb.hint'); await layout(`hint ${id} ${w}`); await shot(`hint-${id}-${w}`);
    await go(`#/s/${id}/learn`, '#lesson'); await layout(`lesson ${id} ${w}`);
  }
}
await browser.close(); server?.close();
console.log(`${passed} checks passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
