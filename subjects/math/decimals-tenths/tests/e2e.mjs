// Real-browser test of the decimals-tenths game: node tests/e2e.mjs
// Plays every station from the teacher's worksheet, deliberate mistakes, the mock test, reloads, RTL and layout rules.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../../../../tools/serve.mjs';
import { STATIONS, worksheetRound, practiceRound, mockRound, solution, wrongAnswers, hint, explain, evaluate, starsFor } from '../js/engine/stations.js';
import { REMINDER_PLAIN } from '../js/engine/stations.js';
import { textOf } from '../js/engine/text.js';
import { fmt } from '../js/engine/tenths.js';

const PORT = 5186;
const BASE = `http://localhost:${PORT}/subjects/math/decimals-tenths/`;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const SHOTS = new URL('../shots/', import.meta.url);
mkdirSync(SHOTS, { recursive: true });

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed += 1; else { failures.push(msg); console.log('  FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => page.screenshot({ path: new URL(name + '.png', SHOTS).pathname.replace(/^\/(\w:)/, '$1') });

const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.location()?.url || '')) problems.push('console: ' + m.text()); });
page.on('requestfailed', (r) => { if (!/fonts\.g/.test(r.url())) problems.push('request failed: ' + r.url()); });
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

const phone = { width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const tablet = { width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const narrow = { width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

// ------------------------------------------------------------------ helpers
const text = (sel) => page.$eval(sel, (el) => el.textContent.trim());
const has = async (sel) => Boolean(await page.$(sel));
const go = async (hash, wait) => {
  await page.evaluate((h) => { location.hash = h; }, hash);
  if (wait) await page.waitForSelector(wait, { timeout: 5000 });
};
const click = async (sel) => { const el = await page.waitForSelector(sel, { timeout: 5000 }); await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await el.click(); };
const clickText = async (sel, t) => {
  const handle = await page.evaluateHandle((s, x) => [...document.querySelectorAll(s)].find((b) => b.textContent === x) || null, sel, t);
  const el = handle.asElement();
  if (!el) throw new Error(`no ${sel} with text ${t}`);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await el.click();
};
const typePad = async (str) => { for (const c of str) await click(`.key[data-k="${c}"]`); };
const plainOf = (sel) => page.$eval(sel, (el) => {
  const c = el.cloneNode(true);
  c.querySelectorAll('.frac-wrap').forEach((f) => f.replaceWith(f.dataset.plain));
  return c.textContent.replace(/\u00a0/g, ' ').trim();
});

async function enter(item, ans, phase = 0) {
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': case 'f2d': case 'between': case 'd2f': await typePad(ans); break;
    case 'n2w': for (const w of ans) await clickText('.tile-pool .tile', w); break;
    case 'pic-color': for (let i = 0; i < ans.length; i += 1) if (ans[i]) await click(`.cell[data-i="${i}"]`); break;
    case 'lp': {
      const svg = await page.$('.line-svg');
      await svg.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const box = await svg.boundingBox();
      await page.mouse.click(box.x + ((20 + ans * 18) / 400) * box.width, box.y + box.height * 0.6);
      break;
    }
    case 'cmp': await click(`.sign-btn[data-sign="${ans}"]`); break;
    case 'problem':
      if (phase === 0) {
        const first = ans.n1 === item.a ? 0 : 1;
        await click(`.chip[data-chip="${first}"]`); await click(`.chip[data-chip="${1 - first}"]`);
        await click(`.sign-btn[data-op="${ans.op}"]`);
        await typePad(ans.res);
      } else await click(`.opt[data-opt="${ans}"]`);
      break;
    default: throw new Error(item.type);
  }
}
const wrongFor = (item, p) => wrongAnswers(item, p).find((a) => !(Array.isArray(a) && a.length === 0));
async function clearEntry(item) {
  if (['w2n', 'lr', 'pic-id', 'f2d', 'between', 'd2f'].includes(item.type)) for (let i = 0; i < 4; i += 1) await click('.key[data-k="back"]');
}

// every text node with < or > must sit under dir="ltr"
const bidiProblems = () => page.evaluate(() => {
  const out = [];
  const w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (/[<>]/.test(n.nodeValue)) {
      const holder = n.parentElement.closest('[dir]');
      if (!holder || holder.getAttribute('dir') !== 'ltr') out.push(n.nodeValue.trim());
    }
  }
  return out;
});
const layoutProblems = (item) => page.evaluate((type) => {
  const out = [];
  const de = document.documentElement;
  if (de.scrollWidth > innerWidth) out.push(`horizontal scroll ${de.scrollWidth}>${innerWidth}`);
  const small = (sel, minW, minH) => document.querySelectorAll(sel).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width && (r.width < minW - 0.5 || r.height < minH - 0.5)) out.push(`${sel} too small ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  small('.key:not(.blank)', 44, 44); small('.tile', 44, 44); small('.sign-btn', 44, 44); small('.arrow-btn', 44, 44);
  small('.cell', 30, 20);
  const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
  if (type === 'cmp') {
    const l = rect('[data-role="left"]'); const c = rect('[data-role="circle"]'); const r = rect('[data-role="right"]');
    if (!(l.x < c.x && c.x < r.x)) out.push('compare order is not left-to-right');
  }
  if (type === 'between') {
    const l = rect('[data-role="left"]'); const c = rect('[data-role="pad-input"]'); const r = rect('[data-role="right"]');
    if (!(l.x < c.x && c.x < r.x)) out.push('between order is not left-to-right');
  }
  if (type === 'lp' || type === 'lr') {
    const x = (i) => document.querySelector(`.tick[data-i="${i}"]`).getBoundingClientRect().x;
    if (!(x(0) < x(10) && x(10) < x(20))) out.push('number line order');
  }
  if (type === 'd2f' || type === 'f2d') {
    const n = rect('.frac-n'); const d = rect('.frac-d');
    if (!(n.y < d.y)) out.push('fraction numerator is not above the denominator');
  }
  return out;
}, item.type);

async function checkScreen(label, item) {
  const cardText = await page.evaluate(() => (document.getElementById('app')?.innerText || ''));
  ok(!/null|undefined|NaN/.test(cardText), `${label}: card text contains null/undefined/NaN`);
  const lp = await layoutProblems(item ?? { type: '' });
  ok(lp.length === 0, `${label}: layout ${lp.join('; ')}`);
  const bp = await bidiProblems();
  ok(bp.length === 0, `${label}: < or > outside dir=ltr: ${bp.join(' | ')}`);
}

/** opens a station; if its lesson is shown automatically (first visit) skips it, then waits for the intro */
async function openIntro(id) {
  const name = STATIONS.find((s) => s.id === id).name;
  await go(`#/s/${id}`);
  await page.waitForFunction((n, sid) => (document.querySelector('#lesson-skip') && location.hash === `#/s/${sid}/learn`)
    || (document.querySelector('#station-title')?.textContent === n && location.hash === `#/s/${sid}`), { timeout: 5000 }, name, id);
  if (await has('#lesson-skip')) await click('#lesson-skip');
  await page.waitForFunction((n) => document.querySelector('#station-title')?.textContent === n, { timeout: 5000 }, name);
}
async function startStation(id, button) {
  await openIntro(id);
  await click(button);
  await page.waitForSelector('#instruction');
}

/** plays a whole worksheet station with correct answers, checking every heading and layout rule. Returns item count. */
async function playSheet(id, { shots = [] } = {}) {
  await startStation(id, '#start-sheet');
  const items = worksheetRound(id);
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    eq(await text('#progress'), `שאלה ${i + 1} מתוך ${items.length}`, `${id} progress`);
    eq(await text('#instruction'), item.instruction, `${id} q${item.q} heading`);
    eq(await text('#q-label'), `שאלה ${item.q}${item.part ? ` – חלק ${item.part}` : ''}`, `${id} label`);
    if (item.type === 'problem') ok(await page.$eval('.story', (e) => e.textContent.replace(/\u00a0/g, ' ')) === textOf(item.story), `${id} story ${item.key}`);
    await checkScreen(`${id}#${i + 1} (${item.type})`, item);
    if (shots.includes(`${item.q}`) && item.indexInQ === 1) await shot(`q${item.q}-${page.viewport().width}`);
    for (let p = 0; p < item.phases; p += 1) {
      await enter(item, solution(item, p), p);
      await click('#check');
      await page.waitForSelector('.fb.good', { timeout: 3000 });
      if (p + 1 < item.phases) { await click('#next'); await page.waitForSelector('#check'); }
    }
    await click('#next');
  }
  await page.waitForSelector('#score');
  eq(await text('#score'), `${items.length} מתוך ${items.length} נכונות בפעם הראשונה`, `${id} summary score`);
  eq(await page.$eval('.stars', (e) => e.dataset.stars), '3', `${id} three stars`);
  const bp = await bidiProblems();
  ok(bp.length === 0, `${id} summary bidi`);
  return items.length;
}

// ------------------------------------------------------------------ start
await page.setViewport(phone);
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('other.key', 'keep'); localStorage.setItem('mathquest.save', '{"x":1}'); });
const foreignBefore = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
await page.reload({ waitUntil: 'networkidle2' });

console.log('home and routing');
eq(await page.title(), 'בוחן 3.12 – שברים עשרוניים (העשירית)', 'page title');
eq(await text('#title'), 'בוחן 3.12 – שברים עשרוניים (העשירית)', 'h1');
eq(await page.$$eval('.st-card[data-station]', (a) => a.map((x) => x.dataset.station)), [...STATIONS.map((s) => s.id), 'mock'], 'station cards');
eq(await page.$eval('#back', (a) => a.getAttribute('href')), '../', 'back link');
ok(!(await has('#no-save')), 'no "not saved" banner');
await checkScreen('home');
await shot('home');
for (const bad of ['#/s/xyz', '#/play', '#/foo']) {
  await go(bad);
  await pause(100);
  eq(await page.evaluate(() => location.hash), '#/', `${bad} goes home`);
  ok(await has('.stations'), `${bad} shows home`);
}

console.log('intro with the teacher reminder');
await go('#/s/words', '#reminder');
ok(await page.$eval('#reminder-wrap', (e) => e.tagName === 'DETAILS' && !e.open), 'reminder is a collapsed details');
eq(await text('#reminder-wrap summary'), 'התזכורת של המורה', 'reminder summary text');
ok(!(await has('#how-btn')), 'a station without a lesson has no "how" button');
await click('#reminder-wrap summary');
ok(await page.$eval('#reminder-wrap', (e) => e.open), 'reminder opens');
eq(await plainOf('#reminder'), REMINDER_PLAIN, 'reminder text');
ok(await page.$eval('#reminder .frac-n', (e) => e.getBoundingClientRect().y) < await page.$eval('#reminder .frac-d', (e) => e.getBoundingClientRect().y), 'reminder fraction is stacked');
await checkScreen('intro');
await shot('intro');
ok((await text('#start-sheet')).startsWith('דף העבודה של המורה'), 'sheet button');
ok((await text('#start-practice')).startsWith('תרגול נוסף'), 'practice button');

// ------------------------------------------------------------------ LESSONS-001: the "pictures" lesson
const ls = {
  say: () => text('.ls-say'),
  num: () => page.$eval('.ls-num', (e) => e.textContent.trim()),
  words: () => text('.ls-words'),
  fb: () => page.$eval('.ls-fb', (e) => e.textContent.trim()),
  hasFb: () => has('.ls-fb .fb'),
  nextOff: () => page.$eval('#lesson-next', (e) => e.disabled),
  dots: () => page.$eval('.ls-dots', (e) => e.getAttribute('aria-label')),
  liveHidden: () => page.$eval('.ls-live', (e) => getComputedStyle(e).display === 'none'),
  cell: (i) => click(`.ls-stage button.cell[data-i="${i}"]`),
  pressed: () => page.$$eval('.ls-stage button.cell', (a) => a.map((c) => c.getAttribute('aria-pressed'))),
  seen: () => page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1') || '{}').lessons || {}),
  next: async () => { await click('#lesson-next'); await pause(130); },
  prev: async () => { await click('#lesson-prev'); await pause(130); },
};
const digitsOutsideNum = () => page.evaluate(() => {
  const out = [];
  const w = document.createTreeWalker(document.getElementById('lesson'), NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (/\d/.test(n.nodeValue) && !n.parentElement.closest('.num')) out.push(n.nodeValue.trim());
  }
  document.querySelectorAll('#lesson .num').forEach((e) => {
    if (e.getAttribute('dir') !== 'ltr' || getComputedStyle(e).unicodeBidi !== 'isolate') out.push('not an ltr isolate: ' + e.textContent);
  });
  return out;
});
/** layout rules of a lesson screen: no horizontal scroll, every tap target at least 44x44 */
const lessonProblems = () => page.evaluate(() => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push(`horizontal scroll ${document.documentElement.scrollWidth}>${innerWidth}`);
  document.querySelectorAll('#lesson button, #lesson-skip').forEach((b) => {
    const r = b.getBoundingClientRect();
    if (r.width && (r.width < 43.5 || r.height < 43.5)) out.push(`${b.id || b.className} too small ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  return out;
});
async function lessonCheck(label) {
  await checkScreen(label);
  const lp = await lessonProblems();
  ok(lp.length === 0, `${label}: ${lp.join('; ')}`);
  const d = await digitsOutsideNum();
  ok(d.length === 0, `${label}: numbers outside an ltr island: ${d.join(' | ')}`);
}
/** plays the whole lesson with the minimum needed to unlock each step, checking every screen */
async function lessonWalk(label) {
  await lessonCheck(`${label} step 1 before`);
  await click('.choco-hit'); await pause(300);
  await lessonCheck(`${label} step 1`);
  await ls.next();
  await ls.cell(0); await lessonCheck(`${label} step 2`);
  await ls.next();
  for (let i = 1; i < 10; i += 1) await ls.cell(i);
  await lessonCheck(`${label} step 3`);
  await ls.next();
  for (let i = 0; i < 10; i += 1) await ls.cell(i);
  await lessonCheck(`${label} step 4 full`);
  await ls.next();
  for (let i = 0; i < 4; i += 1) await ls.cell(i);
  await lessonCheck(`${label} step 5`);
}

console.log('pictures lesson: first visit shows it once, every step reacts, gate, skip, reopen, seen flag');
{
  const hist0 = await page.evaluate(() => history.length);
  await go('#/s/pictures', '#lesson-skip');
  eq(await page.evaluate(() => location.hash), '#/s/pictures/learn', 'first visit goes to the lesson');
  eq(await page.evaluate(() => history.length), hist0 + 1, 'auto-show replaces the history entry');
  eq(await ls.dots(), 'שלב 1 מתוך 5', 'dots label');
  eq(await text('#lesson .q-label'), 'ציורים של עשיריות', 'station name label');
  eq(await ls.say(), 'נגעי בשוקולד כדי לחלק אותו.', 'step 1 sentence');
  ok(await ls.liveHidden(), 'step 1 has no live reading');
  ok(!(await has('#lesson-prev')), 'no "previous" on step 1');
  ok(await ls.nextOff(), 'step 1: next is locked');
  eq(await page.$eval('#lesson-next', (e) => e.getBoundingClientRect().width > 300), true, 'step 1: next is full width');
  eq(await page.$$eval('.ls-stage .cell', (a) => a.length), 10, 'ten cells');
  const border = () => page.$eval('.ls-stage .cell', (e) => getComputedStyle(e).borderTopColor);
  eq(await border(), 'rgb(178, 106, 0)', 'before dividing: no grooves (border = fill)');
  await lessonCheck('lesson step 1 before');
  await shot('lesson-1-before');
  await click('.choco-hit'); await pause(300);
  eq(await border(), 'rgb(255, 243, 214)', 'after dividing: grooves appear');
  eq(await ls.fb(), '10 קוביות שוות', 'step 1 feedback');
  ok(!(await ls.nextOff()), 'step 1: next unlocked after dividing');
  eq(await page.$$eval('.ls-stage .cell', (a) => a.map((c) => c.dataset.n).join(',')), '1,2,3,4,5,6,7,8,9,10', 'cell numbers 1-10');
  eq(await page.$eval('.ls-stage .cell[data-i="0"]', (c) => getComputedStyle(c, '::after').content), '"1"', 'cell 1 shows its number');
  const xs = await page.$$eval('.ls-stage .cell', (a) => a.map((c) => c.getBoundingClientRect()).map((r) => [Math.round(r.x), Math.round(r.y)]));
  ok(xs[0][0] > xs[4][0] && xs[0][1] === xs[4][1] && xs[5][1] > xs[0][1] && xs[5][0] === xs[0][0], 'cell 1 is top-right, 5 top-left, 6 below 1');
  ok(!(await has('.choco-hit')), 'the chocolate cannot be divided again');
  await lessonCheck('lesson step 1');
  await shot('lesson-1');

  await ls.next();
  eq(await ls.dots(), 'שלב 2 מתוך 5', 'dots step 2');
  eq(await ls.say(), 'נגעי בקובייה: כל קובייה היא עשירית.', 'step 2 sentence');
  ok(!(await ls.liveHidden()), 'step 2 shows the live reading');
  eq([await ls.num(), await ls.words()], ['0', 'עוד לא נגעת בקובייה'], 'step 2 start reading');
  ok(await ls.nextOff(), 'step 2: next is locked');
  ok(await has('#lesson-prev'), 'step 2 has "previous"');
  eq((await ls.pressed()).every((v) => v === 'false'), true, 'all cells aria-pressed=false');
  eq(await page.$eval('.ls-stage button.cell', (c) => c.getAttribute('aria-label')), 'קובייה 1', 'cell aria-label');
  eq(await page.$eval('.ls-stage .choco-wrap', (c) => c.getAttribute('role') + '|' + c.getAttribute('aria-label')), 'group|שוקולד עם 10 קוביות', 'chocolate group label');
  await ls.cell(0);
  eq([await ls.num(), await ls.words()], ['0.1', 'עשירית אחת'], 'one cell');
  eq((await ls.pressed())[0], 'true', 'aria-pressed true');
  eq(await page.$eval('.ls-stage button.cell', (c) => getComputedStyle(c).backgroundColor), 'rgb(255, 184, 0)', 'selected cell is gold');
  ok(!(await ls.nextOff()), 'step 2: next unlocked');
  await ls.cell(1);
  eq([await ls.num(), await ls.words()], ['0.2', 'שתי עשיריות'], 'two cells');
  await ls.cell(7);
  eq([await ls.num(), await ls.words()], ['0.3', 'שלוש עשיריות'], 'three cells');
  await ls.cell(7);
  eq([await ls.num(), await ls.words()], ['0.2', 'שתי עשיריות'], 'toggle off');
  await ls.cell(1);
  eq([await ls.num(), await ls.words()], ['0.1', 'עשירית אחת'], 'back to one');
  ok(!(await ls.nextOff()), 'step 2: next stays unlocked');
  await lessonCheck('lesson step 2');

  await ls.next();
  eq(await ls.say(), 'נגעי בכל 10 הקוביות.', 'step 3 sentence');
  eq([await ls.num(), await ls.words()], ['0.1', 'עשירית אחת'], 'step 3 continues from step 2');
  eq((await ls.pressed()).filter((v) => v === 'true').length, 1, 'step 3 keeps the chosen cell');
  ok(await ls.nextOff(), 'step 3: next locked until 10');
  for (let i = 1; i < 9; i += 1) await ls.cell(i);
  eq([await ls.num(), await ls.words()], ['0.9', 'תשע עשיריות'], 'nine cells');
  ok(await ls.nextOff() && !(await ls.hasFb()), 'nine cells: still locked, no message');
  await ls.cell(9);
  eq([await ls.num(), await ls.words()], ['1', 'שלם אחד'], 'ten cells = 1');
  eq(await ls.fb(), 'כל השוקולד! 10 עשיריות הן 1.', 'step 3 good feedback');
  eq(await page.$eval('.ls-fb .fb', (e) => e.className), 'fb good', 'good class');
  ok(!(await ls.nextOff()), 'step 3: next unlocked');
  await ls.cell(9);
  eq([await ls.num(), await ls.words()], ['0.9', 'תשע עשיריות'], 'one removed');
  ok(!(await ls.hasFb()), 'message disappears');
  ok(!(await ls.nextOff()), 'gate stays open after reaching 10 once');
  await ls.cell(9);
  await lessonCheck('lesson step 3');
  await shot('lesson-3');

  await ls.next();
  eq(await ls.say(), 'נגעי בקוביות של השוקולד השני.', 'step 4 sentence');
  eq([await ls.num(), await ls.words()], ['1', 'שלם אחד'], 'step 4 start reading');
  eq(await text('.ls-tag'), 'שוקולד שלם = 1', 'first tag');
  eq(await page.$$eval('.ls-tag', (a) => a.map((e) => e.textContent).join('|')), 'שוקולד שלם = 1|השוקולד השני', 'both tags');
  ok(await ls.nextOff(), 'step 4: next locked');
  eq(await page.$$eval('.ls-choco:first-child .cell.on', (a) => a.length), 10, 'first chocolate is all yellow');
  eq(await page.$$eval('.ls-choco:first-child button', (a) => a.length), 0, 'first chocolate is locked (no buttons)');
  eq(await page.$$eval('.ls-choco:last-child .cell.on', (a) => a.length), 0, 'second chocolate starts empty');
  const [y1, y2] = await page.$$eval('.ls-choco', (a) => a.map((e) => Math.round(e.getBoundingClientRect().y)));
  ok(y1 < y2, 'phone: first chocolate above the second');
  const nav4 = await page.$eval('#lesson-next', (e) => Math.round(e.getBoundingClientRect().bottom + scrollY));
  console.log(`  [measure] 390x800 step 4: next button bottom at ${nav4}px of a ${await page.evaluate(() => innerHeight)}px screen (${nav4 > 800 ? 'below the fold' : 'above the fold'})`);
  for (let i = 0; i < 3; i += 1) await page.$$eval('.ls-choco:last-child button.cell', (a, k) => a[k].click(), i);
  eq([await ls.num(), await ls.words()], ['1.3', 'שלם אחד ושלוש עשיריות'], 'one and three tenths');
  ok(!(await ls.nextOff()), 'step 4: next unlocked');
  for (let i = 3; i < 10; i += 1) await page.$$eval('.ls-choco:last-child button.cell', (a, k) => a[k].click(), i);
  eq([await ls.num(), await ls.words()], ['2', 'שניים שלמים'], 'two wholes');
  eq(await ls.fb(), 'שני שוקולדים שלמים: 2.', 'step 4 good feedback');
  await lessonCheck('lesson step 4');
  await shot('lesson-4');
  eq(await ls.seen(), {}, 'not marked as seen before the last step');

  // previous keeps step 3, coming back to step 4 resets it
  await ls.prev();
  eq(await ls.say(), 'נגעי בכל 10 הקוביות.', 'previous goes to step 3');
  eq([await ls.num(), await ls.words()], ['1', 'שלם אחד'], 'step 3 state kept');
  await ls.next();
  eq([await ls.num(), await ls.words()], ['1', 'שלם אחד'], 'step 4 is reset on every entry');
  eq(await page.$$eval('.ls-choco:last-child .cell.on', (a) => a.length), 0, 'second chocolate is empty again');
  await page.$$eval('.ls-choco:last-child button.cell', (a) => a[0].click());
  await ls.next();

  eq(await ls.dots(), 'שלב 5 מתוך 5', 'dots step 5');
  eq(await text('.ls-badge'), 'נסי בעצמך', 'try-it badge');
  eq(await ls.say(), 'צבעי 0.3 בציור.', 'step 5 sentence');
  ok(await ls.liveHidden(), 'step 5 shows no live number');
  ok(!(await has('#lesson-next')), 'no "next" on the last step');
  eq(await page.$eval('#lesson-done', (e) => [e.disabled, e.classList.contains('primary')]), [false, false], 'done is active and white at first');
  eq(await ls.seen(), { pictures: true }, 'seen flag saved on reaching the try-it step');
  eq(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tenths.v1')).stations).length), 0, 'no stars written by the lesson');
  eq(await page.$eval('.ls-stage .cell', (c) => getComputedStyle(c).backgroundColor), 'rgb(255, 255, 255)', 'practice style: white cells');
  ok(!(await has('.choco')), 'practice style picture, not the chocolate');
  await ls.cell(5);
  eq(await ls.fb(), 'צבעת חלק אחד.', '1 coloured');
  await ls.cell(6);
  eq(await ls.fb(), 'צבעת 2 חלקים.', '2 coloured');
  await ls.cell(7);
  eq(await ls.fb(), 'יופי! שלוש עשיריות הן 0.3.', '3 coloured');
  eq(await page.$eval('#lesson-done', (e) => e.classList.contains('primary')), true, 'done turns green');
  await ls.cell(8);
  eq(await ls.fb(), 'יותר מדי! נגעי בחלק צבוע כדי למחוק.', '4 coloured');
  eq(await page.$eval('#lesson-done', (e) => e.classList.contains('primary')), false, 'done is white again');
  await ls.cell(8);
  await ls.cell(5); await ls.cell(6); await ls.cell(7);
  ok(!(await ls.hasFb()), 'no message at 0');
  await ls.cell(2); await ls.cell(3); await ls.cell(4);
  eq(await ls.fb(), 'יופי! שלוש עשיריות הן 0.3.', 'any 3 cells are right (only the number counts)');
  await lessonCheck('lesson step 5');
  await shot('lesson-5');
  await click('#lesson-done');
  await page.waitForSelector('#start-sheet');
  eq(await page.evaluate(() => location.hash), '#/s/pictures', 'done returns to the station intro');
  eq(await page.evaluate(() => history.length), hist0 + 1, 'finishing the lesson adds no history entry');
  ok(await has('#how-btn'), 'the intro has the "how" button');
  eq(await text('#how-btn'), '?איך עושים את זה?', 'how button text (circle + label)');
  ok(await page.$eval('#how-btn', (e) => e.getBoundingClientRect().height >= 44), 'how button is at least 44 high');
  eq(await page.evaluate(() => document.activeElement?.id), 'station-title', 'focus moves to the station title');
  await checkScreen('intro with how button');
  await shot('intro-pictures');

  // seen: no auto-show again, even after a reload
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForSelector('#start-sheet');
  await go('#/'); await go('#/s/pictures', '#start-sheet');
  ok(!(await has('#lesson')), 'not shown automatically the second time');

  // reopen
  const hist1 = await page.evaluate(() => history.length);
  await click('#how-btn');
  await page.waitForSelector('#lesson');
  eq([await page.evaluate(() => location.hash), await ls.dots()], ['#/s/pictures/learn', 'שלב 1 מתוך 5'], 'how button reopens the lesson from step 1');
  eq(await page.evaluate(() => history.length), hist1, 'reopening adds no history entry');
  await click('#lesson-skip');
  await page.waitForSelector('#start-sheet');
  eq(await page.evaluate(() => location.hash), '#/s/pictures', 'skip returns to the station intro');
  eq(await page.evaluate(() => history.length), hist1, 'skip adds no history entry');

  // direct load of the lesson route starts at step 1
  await page.goto(BASE + '#/s/pictures/learn', { waitUntil: 'networkidle2' });
  await page.waitForSelector('#lesson');
  eq(await ls.dots(), 'שלב 1 מתוך 5', 'direct load starts at step 1');
  for (const bad of ['#/s/words/learn', '#/s/mock/learn', '#/s/xyz/learn', '#/s/pictures/learn/x']) {
    await go(bad); await pause(100);
    eq(await page.evaluate(() => location.hash), '#/', `${bad} goes home`);
  }

  // fresh profile: skip on step 1 marks it seen; browser back does not
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await go('#/'); await go('#/s/pictures', '#lesson-skip');
  await page.goBack(); await pause(150);
  eq(await page.evaluate(() => location.hash), '#/', 'browser back from the lesson goes home');
  eq(await ls.seen(), {}, 'leaving by "back" does not mark it seen');
  await go('#/s/pictures', '#lesson-skip');
  ok(await has('#lesson'), 'shown again after leaving by back');
  await click('#lesson-skip');
  await page.waitForSelector('#start-sheet');
  eq(await ls.seen(), { pictures: true }, 'skip marks it seen');
  await go('#/'); await go('#/s/pictures', '#start-sheet');
  ok(!(await has('#lesson')), 'skipped lessons are not auto-shown again');

  // stations without a lesson are not touched
  for (const st of STATIONS.filter((x) => x.id !== 'pictures')) {
    await go(`#/s/${st.id}`, '#reminder-wrap');
    ok(!(await has('#lesson')), `${st.id}: no lesson`);
    ok(!(await has('#how-btn')), `${st.id}: no how button`);
  }
  // the teacher reminder is word for word on every station
  for (const st of STATIONS) {
    await openIntro(st.id);
    ok(await page.$eval('#reminder-wrap', (e) => !e.open), `${st.id}: reminder closed`);
    await click('#reminder-wrap summary');
    eq(await plainOf('#reminder'), REMINDER_PLAIN, `${st.id}: reminder text`);
  }

  // layout of every step at four widths, and again with the page zoomed to 200%
  for (const [name, vp] of [['320x568', { width: 320, height: 568 }], ['390x800', { width: 390, height: 800 }], ['820x1180', { width: 820, height: 1180 }], ['1024x768', { width: 1024, height: 768 }]]) {
    await page.setViewport({ ...phone, ...vp });
    await page.evaluate(() => localStorage.removeItem('tenths.v1'));
    await go('#/'); await go('#/s/pictures', '#lesson-skip');
    await lessonWalk(`lesson ${name}`);
  }
  // side by side on a wide screen, first chocolate on the right
  await page.setViewport(tablet);
  await go('#/'); await go('#/s/pictures/learn', '#lesson-skip');
  await click('.choco-hit'); await ls.next(); await ls.cell(0); await ls.next();
  for (let i = 1; i < 10; i += 1) await ls.cell(i);
  await ls.next();
  const [r1, r2] = await page.$$eval('.ls-choco', (a) => a.map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.x), Math.round(r.y)]));
  ok(r1[0] > r2[0] && r1[1] === r2[1], 'wide: the first chocolate is on the right, same row');
  await shot('lesson-4-wide');
  // measured cell sizes
  await page.setViewport(narrow);
  await go('#/'); await go('#/s/pictures/learn', '#lesson-skip');
  await click('.choco-hit'); await pause(300);
  const c320 = await page.$eval('.ls-stage .cell', (e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; });
  console.log(`  [measure] 320 wide: chocolate cell ${c320}`);
  await page.setViewport(phone);
  await go('#/'); await go('#/s/pictures/learn', '#lesson-skip');
  await click('.choco-hit'); await pause(300);
  console.log(`  [measure] 390 wide: chocolate cell ${await page.$eval('.ls-stage .cell', (e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; })}`);

  // reduced motion: no pulsing ring
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await go('#/'); await go('#/s/pictures/learn', '#lesson-skip');
  eq(await page.$eval('.choco-wrap', (e) => getComputedStyle(e).animationName), 'none', 'reduced motion: no pulse');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await go('#/'); await go('#/s/pictures/learn', '#lesson-skip');
  eq(await page.$eval('.choco-wrap', (e) => getComputedStyle(e).animationName), 'invite', 'normal motion: pulse');

  // leave the profile clean for the rest of the run: the next visit to pictures shows the lesson again
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await go('#/');
}
await page.setViewport(phone);

console.log('two stars survive a reload (compare practice with one reveal)');
await page.goto(BASE + '?seed=500', { waitUntil: 'networkidle2' });
{
  const items = practiceRound('compare', 500);
  await startStation('compare', '#start-practice');
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (i === 0) { // two wrong answers in a row: the right sign is shown, no point
      const wrong = wrongFor(item, 0);
      await enter(item, wrong); await click('#check'); await page.waitForSelector('.fb.hint');
      await click('#check'); await page.waitForSelector('.fb.reveal');
    } else {
      await enter(item, solution(item)); await click('#check'); await page.waitForSelector('.fb.good');
    }
    await click('#next');
  }
  await page.waitForSelector('#score');
  eq(await text('#score'), '7 מתוך 8 נכונות בפעם הראשונה', 'practice score');
  eq(await page.$eval('.stars', (e) => e.dataset.stars), '2', 'two stars');
  eq(starsFor(7, 8), 2, 'engine agrees');
  await shot('summary');
  await page.reload({ waitUntil: 'networkidle2' });
  await go('#/');
  await page.waitForSelector('.stations');
  eq(await page.$eval('.st-card[data-station="compare"] .stars', (e) => e.dataset.stars), '2', 'two stars after reload');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1')).stations.compare), { stars: 2, bestPct: 88 }, 'stored value');
}

console.log('format notes are not attempts; double taps count once');
{
  await page.goto(BASE + '?seed=7', { waitUntil: 'networkidle2' });
  const items = practiceRound('between', 7);
  await startStation('between', '#start-practice');
  const item = items[0];
  await typePad('.5'); await click('#check');
  await page.waitForSelector('.fb.note');
  eq(await text('.fb.note .fb-text'), 'כשאין שלמים כותבים 0 לפני הנקודה, למשל 0.5.', 'leading-dot note');
  await clearEntry(item);
  const wrong = wrongAnswers(item)[0];
  await typePad(wrong); await click('#check');
  await page.waitForSelector('.fb.hint');
  ok(!(await has('.fb.reveal')), 'the note did not use up the first try');
  eq(await text('.fb.hint .fb-text'), textOf(hint(item, wrong)), 'between hint');
  eq(await text('.fb.hint .try-again'), 'נסי שוב.', 'try again');
  // double click on "check" evaluates once
  await clearEntry(item);
  await typePad(fmt(item.a + 1));
  await page.click('#check', { count: 2, delay: 10 });
  await page.waitForSelector('.fb.good');
  eq(await text('.fb.good .fb-text'), 'יפה שתיקנת!', 'fixed on the second try');
  // double click on "next" moves one step only
  await page.click('#next', { count: 2, delay: 10 });
  await pause(150);
  eq(await text('#progress'), 'שאלה 2 מתוך 8', 'double next moves once');
  // leaving mid-round asks first and saves nothing
  await click('#exit');
  await page.waitForSelector('#confirm-no');
  await click('#confirm-no');
  ok(await has('#instruction') && !(await has('.modal')), 'staying works');
  await click('#exit'); await click('#confirm-yes');
  await page.waitForSelector('.stations');
  ok(await page.evaluate(() => !JSON.parse(localStorage.getItem('tenths.v1')).stations.between), 'an abandoned round saves nothing');
}

console.log('a deliberate mistake in every kind of question: hint, then the answer');
{
  await page.goto(BASE + '?seed=100', { waitUntil: 'networkidle2' });
  const seen = new Set();
  const lr = practiceRound('line', 100).find((i) => i.type === 'lr');
  const targets = [];
  for (const st of STATIONS) {
    for (const it of worksheetRound(st.id)) if (!seen.has(it.type)) { seen.add(it.type); targets.push({ st: st.id, it, mode: 'sheet' }); }
  }
  targets.push({ st: 'line', it: lr, mode: 'practice' });
  eq(targets.length, 11, 'eleven question types');
  for (const { st, it, mode } of targets) {
    await page.goto(BASE + '?seed=100', { waitUntil: 'networkidle2' });
    await startStation(st, mode === 'sheet' ? '#start-sheet' : '#start-practice');
    const items = mode === 'sheet' ? worksheetRound(st) : practiceRound('line', 100);
    const index = items.findIndex((x) => x.key === it.key);
    for (let i = 0; i < index; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
    const item = items[index];
    console.log('  ' + item.type);
    for (const p of [0]) {
      const wrong = wrongFor(item, p);
      await enter(item, wrong, p); await click('#check');
      await page.waitForSelector('.fb.hint');
      eq(await plainOf('.fb.hint .fb-text'), textOf(hint(item, wrong, p)), `hint for ${item.type}`);
      await checkScreen(`hint ${item.type}`, item);
      await click('#check');
      await page.waitForSelector('.fb.reveal');
      eq(await plainOf('.fb.reveal .fb-text'), textOf(explain(item, wrong, p)), `explanation for ${item.type}`);
      ok(await has('#next'), `next button after reveal (${item.type})`);
      await checkScreen(`reveal ${item.type}`, item);
      if (item.type === 'pic-color') eq((await page.$$('.cell.sol')).length, item.t, 'green frame on the right cells');
      if (item.type === 'lp') ok(await has('[data-role="solution"]'), 'the right tick is shown');
    }
    if (item.type === 'problem') { // second part: wrong sentence
      await click('#next'); await page.waitForSelector('#check');
      const wrong = wrongFor(item, 1);
      await enter(item, wrong, 1); await click('#check');
      await page.waitForSelector('.fb.hint');
      eq(await plainOf('.fb.hint .fb-text'), textOf(hint(item, wrong, 1)), 'problem sentence hint');
    }
    await go('#/');
    await page.waitForSelector('.stations');
  }
}

console.log('explanation of 2 vs 1.5 reads left to right (2 > 1.5), word-problem row stays on one line');
{
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await startStation('compare', '#start-sheet');
  await click('.sign-btn[data-sign="<"]'); // answer to item 1 (0.2 < 0.7): correct, move on
  await click('#check'); await page.waitForSelector('.fb.good'); await click('#next');
  await click('.sign-btn[data-sign="<"]'); await click('#check'); await page.waitForSelector('.fb.hint');
  await click('.sign-btn[data-sign="="]'); await click('#check'); await page.waitForSelector('.fb.reveal');
  const order = await page.evaluate(() => {
    const span = [...document.querySelectorAll('.fb.reveal .num')].find((e) => e.textContent.replace(/s+/g, ' ').trim() === '2 > 1.5');
    if (!span) return { found: false, texts: [...document.querySelectorAll('.fb.reveal .num')].map((e) => e.textContent) };
    const xOf = (needle) => {
      const w = document.createTreeWalker(span, NodeFilter.SHOW_TEXT); const n = w.nextNode();
      const i = n.nodeValue.indexOf(needle); const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + needle.length);
      return r.getBoundingClientRect().x;
    };
    return { found: true, dir: span.getAttribute('dir'), two: xOf('2'), sign: xOf('>'), onefive: xOf('1.5') };
  });
  ok(order.found, 'explanation has one span "2 > 1.5": ' + JSON.stringify(order));
  if (order.found) ok(order.dir === 'ltr' && order.two < order.sign && order.sign < order.onefive, 'x-order 2 < > < 1.5 on screen: ' + JSON.stringify(order));
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await startStation('problems', '#start-sheet');
  const rowY = await page.$eval('.eq', (e) => [...e.children].map((c) => Math.round(c.getBoundingClientRect().y + c.getBoundingClientRect().height / 2)));
  ok(new Set(rowY).size === 1, 'equation row is on one line at 390px: ' + JSON.stringify(rowY));
  const w = await page.evaluate(() => document.querySelector('.eq').scrollWidth <= document.querySelector('.eq').clientWidth + 1);
  ok(w, 'equation row does not overflow');
}

console.log('rotation keeps the colouring; two strips side by side only when wide');
{
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await startStation('pictures', '#start-sheet');
  const items = worksheetRound('pictures');
  const firstColor = items.findIndex((i) => i.type === 'pic-color');
  for (let i = 0; i < firstColor; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
  const twoIdx = items.findIndex((i, k) => k >= firstColor && i.strips === 2);
  for (let i = firstColor; i < twoIdx; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
  for (const i of [0, 1, 2]) await click(`.cell[data-i="${i}"]`);
  const ys = () => page.$$eval('.strip', (s) => s.map((x) => Math.round(x.getBoundingClientRect().y)));
  const stacked = await ys();
  ok(stacked[0] !== stacked[1], 'phone: strips stacked');
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
  await pause(150);
  eq(await page.$$eval('.cell.on', (c) => c.length), 3, 'colouring survived the rotation');
  await page.setViewport(tablet);
  await pause(150);
  const side = await ys();
  ok(side[0] === side[1], 'tablet: strips side by side');
  await checkScreen('tablet two strips', items[twoIdx]);
  await shot('strips-820');
  await page.setViewport(phone);
}

console.log('worksheet at 390x800');
let total = 0;
await page.goto(BASE, { waitUntil: 'networkidle2' });
for (const st of STATIONS) total += await playSheet(st.id, { shots: ['1', '2', '3', '5', '7', '8', '9', '10', '11'] });
eq(total, 77, 'items played from the worksheet');

console.log('worksheet at 820x1180 and the pictures at 320 wide');
await page.setViewport(tablet);
await page.goto(BASE, { waitUntil: 'networkidle2' });
total = 0;
for (const st of STATIONS) total += await playSheet(st.id, { shots: ['3', '7', '8'] });
eq(total, 77, 'items played at 820');
await page.setViewport(narrow);
await page.goto(BASE, { waitUntil: 'networkidle2' });
await checkScreen('home 320');
await playSheet('pictures');
await playSheet('compare');
await playSheet('line');
await page.setViewport(phone);

console.log('stars from the worksheet, kept across a reload; only tenths.v1 is written');
await page.reload({ waitUntil: 'networkidle2' });
eq(await page.$$eval('.st-card[data-station] .stars', (a) => a.map((x) => x.dataset.stars)), ['3', '3', '3', '3', '3', '3', '3', '0'], 'all stations three stars after reload, mock none');
const foreignAfter = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k !== 'tenths.v1').map((k) => [k, localStorage.getItem(k)])));
eq(foreignAfter, foreignBefore, 'other keys unchanged');
eq(await page.evaluate(() => Object.keys(localStorage).filter((k) => !['other.key', 'mathquest.save'].includes(k))), ['tenths.v1'], 'only tenths.v1 added');
await shot('home-stars');

console.log('mock test');
{
  await page.goto(BASE + '?seed=900', { waitUntil: 'networkidle2' });
  const run = async (breakFirst, breakBonus) => {
    const items = mockRound(900 + (run.n++));
    await go('#/s/mock', '#start-mock');
    await click('#start-mock');
    await page.waitForSelector('#instruction');
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      eq(await text('#progress'), `שאלה ${i + 1} מתוך 21` + (item.bonus ? ' (בונוס)' : ''), 'mock progress');
      await checkScreen(`mock ${i + 1} ${item.type}`, item);
      const wrongIt = (breakFirst && i === 0) || (breakBonus && item.bonus);
      for (let p = 0; p < item.phases; p += 1) {
        const ans = wrongIt && p === 0 ? wrongFor(item, 0) : solution(item, p);
        await enter(item, ans, p);
        await click('#check');
        if (p + 1 < item.phases) await page.waitForSelector('.part2:not([hidden]) .opt', { visible: true });
      }
      if (i + 1 < items.length) await page.waitForFunction((n) => document.querySelector('#progress').textContent.startsWith(`שאלה ${n}`), {}, i + 2);
      ok(!(await has('.fb.hint')) && !(await has('.fb.good')), 'no feedback in the mock test');
    }
    await page.waitForSelector('#score');
  };
  run.n = 0;
  await run(true, true);
  eq(await text('#score'), '19 מתוך 20', 'mock score with one mistake');
  eq(await text('#bonus'), 'בונוס: לא נכון', 'bonus wrong');
  eq(await page.$eval('.stars', (e) => e.dataset.stars), '2', 'mock stars 19/20');
  eq(await page.$$eval('#mistakes li', (l) => l.length), 2, 'mistake list has the wrong item and the bonus');
  ok((await page.$$eval('#mistakes .explain', (l) => l.every((x) => x.textContent.trim().length > 5))), 'every mistake has an explanation');
  eq(await bidiProblems(), [], 'mock summary bidi');
  await shot('mock-summary');
  await click('#again');
  run.n += 1; // the page used seed 901 for this restarted test
  await page.waitForSelector('#instruction');
  await click('#exit'); await click('#confirm-yes'); await page.waitForSelector('.stations');
  await run(false, false);
  eq(await text('#score'), '20 מתוך 20', 'perfect mock');
  eq(await text('#bonus'), 'בונוס: נכון', 'bonus right');
  eq(await page.$eval('.stars', (e) => e.dataset.stars), '3', 'mock three stars');
  await page.reload({ waitUntil: 'networkidle2' });
  eq(await page.$eval('.st-card[data-station="mock"] .stars', (e) => e.dataset.stars), '3', 'mock stars after reload');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1')).mock), { best: 20, stars: 3 }, 'mock stored');
}

console.log('storage blocked: the game still works and says so');
{
  const p2 = await browser.newPage();
  await p2.evaluateOnNewDocument(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  const errs = [];
  p2.on('pageerror', (e) => errs.push(e.message));
  await p2.setViewport(phone);
  await p2.goto(BASE, { waitUntil: 'networkidle2' });
  ok(Boolean(await p2.$('#no-save')), 'banner is shown');
  eq(await p2.$eval('#no-save', (e) => e.textContent), 'ההתקדמות לא נשמרת במכשיר הזה', 'banner text');
  await p2.close();
  eq(errs, [], 'no page errors without storage');
}

console.log('corrupt progress is replaced, other keys untouched');
{
  await page.evaluate(() => localStorage.setItem('tenths.v1', '{broken'));
  await page.reload({ waitUntil: 'networkidle2' });
  eq(await page.$$eval('.st-card[data-station] .stars', (a) => a.map((x) => x.dataset.stars)), ['0', '0', '0', '0', '0', '0', '0', '0'], 'started from zero');
  eq(await page.evaluate(() => localStorage.getItem('other.key')), 'keep', 'other key kept');
}

await browser.close();
server.close();
console.log(`\n${passed} checks passed, ${failures.length} failed, ${problems.length} page problems`);
if (problems.length) console.log(problems.slice(0, 20).join('\n'));
process.exit(failures.length || problems.length ? 1 : 0);
