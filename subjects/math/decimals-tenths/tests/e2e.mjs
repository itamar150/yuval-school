// Real-browser test of the decimals-tenths game: node tests/e2e.mjs
// Plays every station from the teacher's worksheet, deliberate mistakes, the mock test, reloads, RTL and layout rules.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../../../../tools/serve.mjs';
import { STATIONS, worksheetRound, practiceRound, mockRound, solution, wrongAnswers, hint, explain, evaluate, starsFor } from '../js/engine/stations.js';
import { REMINDER_PLAIN } from '../js/engine/stations.js';
import { textOf } from '../js/engine/text.js';
import { fmt, FORMAT_NOTES } from '../js/engine/tenths.js';
import { phrase, WH, TE } from '../js/engine/words.js';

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
/** the practice round the app will play for this seed: the saved level and recent questions of the page are part of the draw (QUIZ-004) */
const practiceNow = async (id, seed) => {
  const d = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tenths.v1') || '{}'); } catch { return {}; } });
  return practiceRound(id, seed, { level: d.stations?.[id]?.level || 1, recent: d.recent?.[id] || [] });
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
      await page.mouse.click(box.x + ((36 + ans * 18) / 432) * box.width, box.y + box.height * 0.6);
      break;
    }
    case 'cmp': await click(`.sign-btn[data-sign="${ans}"]`); break;
    case 'lf': for (let k = 0; k < ans.length; k += 1) { await click(`.lf-box[data-k="${k}"]`); await typePad(ans[k]); } break;
    case 'problem':
      if (phase === 0) { // QUIZ-004: the cursor moves by itself after a number with its tenths digit and after the sign
        const t = (v) => (typeof v === 'number' ? fmt(v) : v);
        await typePad(t(ans.n1)); await click(`.sign-btn[data-op="${ans.op}"]`); await typePad(t(ans.n2)); await typePad(ans.res);
      } else await click(`.opt[data-opt="${ans}"]`);
      break;
    default: throw new Error(item.type);
  }
}
const changedAnswer = async (item) => {
  if (item.type === 'pic-color') return Array.from({ length: item.strips * 10 }, (_, i) => i > 0 && i < (item.t === 1 ? 2 : item.t - 1));
  if (item.type === 'lf') return [fmt(item.blanks[0] + 2), fmt(item.blanks[1] + 1), fmt(item.blanks[2] + 1)];
  return wrongFor(item, 0);
};
async function changeWrong(item, wrong, p = 0) {
  const alt = wrongAnswers(item, p).find((a) => JSON.stringify(a) !== JSON.stringify(wrong) && !(Array.isArray(a) && (a.length === 0 || a.every((x) => x === false))));
  switch (item.type) {
    case 'w2n': case 'lr': case 'pic-id': case 'f2d': case 'between': case 'd2f': await clearEntry(item); await typePad(alt); break;
    case 'n2w': await click('.tile-row .tile'); break;
    case 'pic-color': await click('.cell[data-i="0"]'); break;
    case 'lp': case 'cmp': await enter(item, alt); break;
    case 'lf': await click('.lf-box[data-k="0"]'); for (let i = 0; i < 4; i += 1) await click('.key[data-k="back"]'); await typePad(fmt(item.blanks[0] + 2)); break;
    case 'problem': { // the result box is never green after a wrong answer: edit it
      await click('.pbox[data-k="3"]');
      const n = await page.$eval('.pbox[data-k="3"]', (e) => e.textContent.length);
      for (let i = 0; i < n; i += 1) await click('.key[data-k="back"]');
      await typePad(fmt(item.r + 2)); break;
    }
    default: throw new Error(item.type);
  }
}
const nudge = async (pg) => { const t = await pg.$('.tile-pool .tile'); if (t) await t.click(); else { await pg.click('.key[data-k="back"]'); await pg.click('.key[data-k="3"]'); } }; // changes the answer: after a hint "check" waits for a change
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
  small('.key:not(.blank)', 44, 44); small('.pbox', 44, 44); small('.op-big', 44, 44); small('.tile', 44, 44); small('.sign-btn', 44, 44); small('.arrow-btn', 44, 44);
  small('.cell:not(.choco.mini .cell, .choco.small .cell)', 30, 20);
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
  if (type === 'lp') {
    const sv = rect('.line-svg'); const fg = rect('.frog');
    if (sv.height < 44) out.push(`lp touch area ${Math.round(sv.height)}px high`);
    if (fg.left < sv.left - 0.5 || fg.right > sv.right + 0.5 || fg.top < sv.top - 0.5) out.push('the frog is clipped');
  }
  if (type === 'lf') {
    const els = [...document.querySelectorAll('.lf-box, .lf-hint, .lf-lab')].map((e) => ({ n: `${e.className.split(' ')[0]}@${e.dataset.i}`, r: e.getBoundingClientRect(), box: e.classList.contains('lf-box') }));
    for (const e of els) {
      if (e.box && e.r.height < 44 - 0.5) out.push(`${e.n} height ${Math.round(e.r.height)}`);
      if (e.box && e.r.width < 28) out.push(`${e.n} width ${Math.round(e.r.width)}`);
      if (e.r.left < 0 || e.r.right > innerWidth) out.push(`${e.n} outside the screen`);
    }
    for (let i = 0; i < els.length; i += 1) for (let j = i + 1; j < els.length; j += 1) {
      const a = els[i].r; const b = els[j].r;
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`overlap ${els[i].n} / ${els[j].n}`);
    }
    const x = (i) => document.querySelector(`.tick[data-i="${i}"]`).getBoundingClientRect().x;
    if (!(x(0) < x(10) && x(10) < x(20))) out.push('number line order');
    const boxes = [...document.querySelectorAll('.lf-box')].map((e) => e.getBoundingClientRect().x);
    if (boxes.some((v, i) => i && v < boxes[i - 1])) out.push('boxes are not left to right');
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
    if (i === 0) ok(!(await has('#level-tag')), `${id}: the worksheet has no level tag`);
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
  ok(!(await has('#level-msg')), `${id}: no level message after the worksheet`);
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
await openIntro('words');
ok(await page.$eval('#reminder-wrap', (e) => e.tagName === 'DETAILS' && !e.open), 'reminder is a collapsed details');
eq(await text('#reminder-wrap summary'), 'התזכורת של המורה', 'reminder summary text');
ok(await has('#how-btn'), 'every station has the "how" button');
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
    if (/\d/.test(n.nodeValue) && !n.parentElement.closest('.num') && !n.parentElement.closest('svg')) out.push(n.nodeValue.trim());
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
/** the chocolate cells of every big chocolate on the screen are the same box and sit on an exact 5x2 grid (no offset, no crooked cell) */
const settle = async () => { await page.waitForFunction(() => !document.querySelector('.pop, .fr-pop, .zoom.in')); await pause(60); };
async function chocoGeometry(label) {
  const groups = await page.$$eval('.ls-stage .choco:not(.mini):not(.small) .rect', (rects) => rects.map((r) => ({
    rect: r.getBoundingClientRect().toJSON(),
    cells: [...r.querySelectorAll('.cell')].map((c) => c.getBoundingClientRect().toJSON()),
  })));
  groups.forEach((g, gi) => {
    const c = g.cells;
    const w = c[0].width; const hh = c[0].height;
    const same = c.every((b) => Math.abs(b.width - w) < 0.6 && Math.abs(b.height - hh) < 0.6);
    const rowsOk = [0, 1, 2, 3, 4].every((j) => Math.abs(c[j].y - c[0].y) < 0.6 && Math.abs(c[5 + j].y - c[5].y) < 0.6 && Math.abs(c[5 + j].x - c[j].x) < 0.6);
    const stacked = Math.abs(c[5].y - (c[0].y + hh)) < 0.6;
    const step = c[0].x - c[1].x;
    const evenX = [1, 2, 3, 4].every((j) => Math.abs((c[j - 1].x - c[j].x) - step) < 0.6);
    const fills = Math.abs(c[0].right - g.rect.right) < 0.6 && Math.abs(c[4].left - g.rect.left) < 0.6 && Math.abs(c[9].bottom - g.rect.bottom) < 0.6;
    ok(c.length === 10 && same, `${label}: chocolate ${gi + 1} cells are not all the same size (${c.map((b) => `${b.width.toFixed(1)}x${b.height.toFixed(1)}`).join(' ')})`);
    ok(rowsOk && stacked && evenX, `${label}: chocolate ${gi + 1} cells are not on an aligned 5x2 grid`);
    ok(fills, `${label}: chocolate ${gi + 1} cells do not fill the bar exactly`);
  });
  return groups.length;
}
/** the tap "pop" of a chocolate cell: frozen at the middle of the animation the cell must grow around its own centre, sit above its neighbours and not be clipped by any ancestor
 *  (the old bug: the bar had overflow:hidden, so the popping corner cell was cut and looked offset with a crooked border). Returns a list of problems. */
const popProblems = (selector) => page.evaluate((sel) => {
  const out = [];
  const c = document.querySelector(sel);
  const wasOn = c.classList.contains('on');
  if (wasOn) c.click(); // now off
  c.click(); // on -> pop starts
  const anims = c.getAnimations();
  if (!anims.length) out.push('no pop animation started');
  anims.forEach((a) => { a.pause(); a.currentTime = 75; });
  const mid = c.getBoundingClientRect();
  const z = getComputedStyle(c).zIndex;
  for (let e = c; e && e !== document.body; e = e.parentElement) {
    if (e.id === 'lesson') break;
    const o = getComputedStyle(e);
    if (e !== c && (o.overflowX !== 'visible' || o.overflowY !== 'visible')) out.push(`ancestor ${e.className} clips (overflow ${o.overflowX}/${o.overflowY})`);
  }
  anims.forEach((a) => a.cancel());
  c.classList.remove('pop'); // a cancelled animation never fires animationend
  const rest = c.getBoundingClientRect();
  if (Math.abs((mid.x + mid.width / 2) - (rest.x + rest.width / 2)) > 0.6 || Math.abs((mid.y + mid.height / 2) - (rest.y + rest.height / 2)) > 0.6) out.push('the popping cell moved off its centre');
  if (!(mid.width > rest.width + 1)) out.push('the cell did not grow');
  if (z !== '2') out.push(`z-index while popping is ${z}, not 2`);
  c.click(); // off again
  if (wasOn) c.click();
  return out;
}, selector);
async function popCheck(label, selector) {
  const p = await popProblems(selector);
  ok(p.length === 0, `${label}: ${p.join('; ')}`);
  await settle();
}
async function lessonCheck(label) {
  await settle();
  await chocoGeometry(label);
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
  await ls.cell(0);
  for (const i of [0, 4, 5, 9]) await popCheck(`${label} step 2: pop of cell ${i + 1}`, `.ls-stage button.cell[data-i="${i}"]`);
  await lessonCheck(`${label} step 2`);
  await ls.next();
  for (let i = 1; i < 10; i += 1) await ls.cell(i);
  for (const i of [0, 5, 9]) await popCheck(`${label} step 3: pop of cell ${i + 1}`, `.ls-stage button.cell[data-i="${i}"]`);
  await lessonCheck(`${label} step 3`);
  await ls.next();
  for (let i = 0; i < 10; i += 1) await ls.cell(i);
  for (const i of [0, 5, 9]) await popCheck(`${label} step 4: pop of cell ${i + 1} of the second chocolate`, `.ls-choco:last-child button.cell[data-i="${i}"]`);
  await lessonCheck(`${label} step 4 full`);
  await ls.next();
  for (let i = 0; i < 4; i += 1) await ls.cell(i);
  await lessonCheck(`${label} step 5`);
}

console.log('pictures lesson: first visit shows it once, every step reacts, gate, skip, reopen, seen flag');
{
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await go('#/');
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
  eq(await text('.ls-tag'), 'שוקולד שלם: 1', 'first tag');
  eq(await page.$$eval('.ls-tag', (a) => a.map((e) => e.textContent).join('|')), 'שוקולד שלם: 1|השוקולד השני', 'both tags');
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
  for (const bad of ['#/s/mock/learn', '#/s/xyz/learn', '#/s/pictures/learn/x']) {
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


// ------------------------------------------------------------------ LESSONS-001: the other six lessons
// every walk plays the minimum that unlocks each step and runs the screen checks (layout, ltr islands, chocolate grid) on every step
const stageText = (sel) => page.$eval(`.ls-stage ${sel}`, (e) => e.textContent.replace(/ /g, ' ').trim());
const stageCount = (sel) => page.$$eval(`.ls-stage ${sel}`, (a) => a.length);
const sx = (sel) => page.$eval(sel, (e) => e.getBoundingClientRect().x);
const norm = (s) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const ltrOrder = async (sels, msg) => { const xs = []; for (const s of sels) xs.push(await sx(s)); ok(xs.every((x, i) => i === 0 || xs[i - 1] < x), `${msg}: x positions ${xs.map((x) => Math.round(x)).join(' < ')}`); return xs; };
const navBottoms = {}; // measured: bottom of the "next" button on a 390x800 screen, per lesson step
async function snap(id, n, shots) {
  await settle();
  await page.evaluate(() => window.scrollTo(0, 0));
  const nav = await page.$eval('#lesson-next, #lesson-done', (e) => Math.round(e.getBoundingClientRect().bottom + scrollY));
  if (shots) { (navBottoms[id] ||= []).push(nav); await page.screenshot({ path: new URL(`lesson-${id}-${n}.png`, SHOTS).pathname.replace(/^\/(\w:)/, '$1'), fullPage: true }); }
}
const clickN = async (sel, n) => { for (let i = 0; i < n; i += 1) await click(sel); };
const right = (n) => clickN('.arrow-btn[data-dir="right"]', n);
const left = (n) => clickN('.arrow-btn[data-dir="left"]', n);
const frogAt = () => page.$eval('.line-svg', (e) => e.getAttribute('data-selected'));

const WALKS = {
  words: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    await click('.ls-stage .wd-digit[data-role="w"]');
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await click('.ls-stage .wd-digit[data-role="t"]');
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await click('.ls-stage .chip[data-i="1"]');
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await click('.ls-stage .opt[data-opt="1"]');
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
  },
  line: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    await right(1);
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await right(9); await pause(300);
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await right(3); await pause(300);
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await lessonCheck(`${label} step 4 before`);
    await right(1); await pause(1600); // the first box fills, then the frog goes to 1
    await lessonCheck(`${label} step 4 half`);
    await right(2); await pause(300);
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
    await ls.next();
    await right(13); await click('#lesson-check'); await pause(300);
    await lessonCheck(`${label} step 5`); await snap(sid, 5, shots);
  },
  fractions: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    for (const i of [0, 1, 2]) await ls.cell(i);
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await click('.ls-stage .chip[data-i="0"]');
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
  },
  compare: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    await click('.choco-btn[data-v="7"]');
    await click('.sign-btn[data-sign="<"]');
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await click('#lesson-swap');
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await click('.cr-numbtn[data-role="right"]');
    await click('.sign-btn[data-sign="<"]');
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await click('.choco-btn');
    await click('.sign-btn[data-sign="="]');
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
    await ls.next();
    await lessonCheck(`${label} step 5 before`);
    await click('.fd-side[data-role="frac"]'); await click('.fd-side[data-role="dec"]');
    await click('.sign-btn[data-sign="="]');
    await lessonCheck(`${label} step 5`); await snap(sid, 5, shots);
    await ls.next();
    await click('.sign-btn[data-sign="<"]');
    await lessonCheck(`${label} step 6`); await snap(sid, 6, shots);
  },
  between: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    await click('#lesson-zoom'); await pause(350);
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await click('.zq'); await click('.zq');
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await click('.zq'); await click('.zq');
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await click('.ls-stage .chip[data-i="1"]');
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
  },
  problems: async (label, sid, shots) => {
    await lessonCheck(`${label} step 1 before`);
    await click('.sign-btn[data-op="+"]'); await pause(300);
    await lessonCheck(`${label} step 1`); await snap(sid, 1, shots);
    await ls.next();
    await click('.sign-btn[data-op="-"]'); await pause(300);
    await lessonCheck(`${label} step 2`); await snap(sid, 2, shots);
    await ls.next();
    await click('.opt[data-opt="0"]');
    await lessonCheck(`${label} step 3`); await snap(sid, 3, shots);
    await ls.next();
    await click('.sign-btn[data-op="-"]');
    await lessonCheck(`${label} step 4`); await snap(sid, 4, shots);
  },
};
const META = {
  words: { n: 4, say: 'נגעי בספרה משמאל לנקודה.' },
  line: { n: 5, say: 'כל קפיצה קטנה היא עשירית אחת.' },
  fractions: { n: 4, say: 'נגעי בקוביות וראי את שני השמות.' },
  compare: { n: 6, say: 'איזה סימן מתאים? הסתכלי על השוקולדים.' },
  between: { n: 4, say: 'מה מסתתר בין 0.2 ל-0.5?' },
  problems: { n: 4, say: "שומעים 'בסך הכול'? שמים הכול ביחד: פלוס!" },
};
const openLesson = async (id) => { await go('#/', '.stations'); await pause(60); await go(`#/s/${id}/learn`, '#lesson'); await pause(60); };

for (const [id, meta] of Object.entries(META)) {
  console.log(`${id} lesson: first visit shows it once, gate, skip, reopen, seen flag, layout at four widths`);
  const name = STATIONS.find((s) => s.id === id).name;
  await page.setViewport(phone);
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await go('#/');
  const hist0 = await page.evaluate(() => history.length);
  await go(`#/s/${id}`, '#lesson-skip');
  eq(await page.evaluate(() => location.hash), `#/s/${id}/learn`, `${id}: first visit goes to its own lesson`);
  if (hist0 < 49) eq(await page.evaluate(() => history.length), hist0 + 1, `${id}: auto-show replaces the history entry`); // (the browser caps history at 50 entries)
  eq(await ls.dots(), `שלב 1 מתוך ${meta.n}`, `${id}: dots label`);
  eq(await text('#lesson .q-label'), name, `${id}: station name label`);
  eq(norm(await ls.say()), meta.say, `${id}: step 1 sentence`);
  ok(!(await has('#lesson-prev')), `${id}: no "previous" on step 1`);
  ok(await ls.nextOff(), `${id}: step 1 next is locked`);
  eq(await ls.seen(), {}, `${id}: not seen before the last step`);
  await WALKS[id](`${id} 390x800`, id, true).catch(async (e) => { console.log('WALK FAILED', id, await page.evaluate(() => location.hash + ' | ' + document.querySelector('.ls-say')?.textContent), e.message); throw e; });
  eq(await ls.dots(), `שלב ${meta.n} מתוך ${meta.n}`, `${id}: reached the last step`);
  eq(await text('.ls-badge'), 'נסי בעצמך', `${id}: try-it badge`);
  ok(!(await has('#lesson-next')), `${id}: no "next" on the last step`);
  eq(await ls.seen(), { [id]: true }, `${id}: seen flag saved on reaching the try-it step`);
  eq(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tenths.v1')).stations).length), 0, `${id}: no stars written by the lesson`);
  await click('#lesson-done');
  await page.waitForSelector('#start-sheet');
  eq(await page.evaluate(() => location.hash), `#/s/${id}`, `${id}: done returns to the station intro`);
  if (hist0 < 49) eq(await page.evaluate(() => history.length), hist0 + 1, `${id}: finishing adds no history entry`);
  ok(await has('#how-btn'), `${id}: the intro has the "how" button`);
  eq(await page.evaluate(() => document.activeElement?.id), 'station-title', `${id}: focus on the station title`);
  await go('#/'); await go(`#/s/${id}`, '#start-sheet');
  ok(!(await has('#lesson')), `${id}: not shown automatically the second time`);
  await click('#how-btn');
  await page.waitForSelector('#lesson');
  eq([await page.evaluate(() => location.hash), await ls.dots()], [`#/s/${id}/learn`, `שלב 1 מתוך ${meta.n}`], `${id}: the how button reopens the lesson from step 1`);
  await click('#lesson-skip');
  await page.waitForSelector('#start-sheet');
  eq(await page.evaluate(() => location.hash), `#/s/${id}`, `${id}: skip returns to the intro`);
  // fresh profile: "back" does not mark it seen, skip does
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await go('#/'); await go(`#/s/${id}`, '#lesson-skip');
  await page.goBack(); await pause(150);
  eq(await page.evaluate(() => location.hash), '#/', `${id}: browser back goes home`);
  eq(await ls.seen(), {}, `${id}: leaving by back does not mark it seen`);
  await go(`#/s/${id}`, '#lesson-skip');
  ok(await has('#lesson'), `${id}: shown again after leaving by back`);
  await click('#lesson-skip'); await page.waitForSelector('#start-sheet');
  eq(await ls.seen(), { [id]: true }, `${id}: skip marks it seen`);
  // the other stations are not marked
  eq(Object.keys(await ls.seen()), [id], `${id}: only its own flag`);
  // layout at the other widths
  for (const [vname, vp] of [['320x568', { width: 320, height: 568 }], ['820x1180', { width: 820, height: 1180 }], ['1024x768', { width: 1024, height: 768 }]]) {
    await page.setViewport({ ...phone, ...vp });
    await openLesson(id);
    await WALKS[id](`${id} ${vname}`, id, false).catch(async (e) => { console.log('WALK FAILED', id, vname, await page.evaluate(() => location.hash + ' | ' + document.querySelector('.ls-say')?.textContent + ' | ' + document.querySelector('#lesson-next')?.disabled), e.message); throw e; });
  }
  await page.setViewport(phone);
}
console.log('  [measure] 390x800: bottom of the "next"/"done" button per step (px, screen is 800 high; > 800 = below the fold)');
for (const [id, v] of Object.entries(navBottoms)) console.log(`    ${id}: ${v.join(' ')}${v.some((x) => x > 800) ? '   <-- below the fold in some steps' : '   all above the fold'}`);

console.log('words lesson: digits, labels, reading in two colours, the engine wrong options');
{
  await page.setViewport(phone);
  await openLesson('words');
  eq(await page.$$eval('.ls-stage .wd-digit', (a) => a.map((e) => e.textContent)), ['1', '4'], 'words: digits 1 and 4');
  await ltrOrder(['.wd-digit[data-role="w"]', '.wd-dot', '.wd-digit[data-role="t"]'], 'words: left digit, dot, right digit run left to right');
  ok(await page.$eval('.wd-digit[data-role="w"]', (e) => e.classList.contains('invite')), 'words step 1: the left digit invites a touch');
  ok(await page.$$eval('.wd-digit', (a) => a.every((e) => { const r = e.getBoundingClientRect(); return r.width >= 80 && r.height >= 88; })), 'words: digit buttons are at least 80x88');
  eq([await stageText('.wd-lab[data-role="wlab"]'), await stageText('.wd-lab[data-role="tlab"]')], ['', ''], 'words step 1: labels are empty');
  await click('.wd-digit[data-role="t"]');
  eq(await ls.fb(), 'זו הספרה מימין. נגעי בספרה השנייה.', 'words step 1: right digit first gives the hint');
  ok(await ls.nextOff(), 'words step 1: still locked');
  await click('.wd-digit[data-role="w"]');
  eq(await stageText('.wd-lab[data-role="wlab"]'), WH[1], 'words step 1: whole label is the engine word');
  eq(await stageCount('.wd-col:first-child .cell.on'), 10, 'words step 1: one full mini chocolate');
  ok(!(await ls.nextOff()), 'words step 1: unlocked');
  ok(!(await page.$eval('.wd-digit[data-role="w"]', (e) => e.classList.contains('invite'))), 'words step 1: invite stops');
  await ls.next();
  eq(norm(await ls.say()), 'עכשיו נגעי בספרה מימין לנקודה.', 'words step 2 sentence');
  eq(await stageText('.wd-read'), '', 'words step 2: no reading yet');
  ok(await page.$eval('.wd-digit[data-role="t"]', (e) => e.classList.contains('invite')), 'words step 2: ring moved to the right digit');
  await click('.wd-digit[data-role="t"]');
  eq(await stageText('.wd-lab[data-role="tlab"]'), TE[4], 'words step 2: tenths label is the engine word');
  eq(await stageCount('.wd-col:last-child .cell.on'), 4, 'words step 2: mini chocolate with 4 yellow');
  eq(await stageText('.wd-read'), phrase(14), 'words step 2: the reading is the engine phrase');
  eq(await stageText('.wd-read .vav'), 'ו', 'words step 2: the "ו" is marked');
  eq(await page.$eval('.vav', (e) => getComputedStyle(e).textDecorationLine), 'underline', 'words step 2: the "ו" is underlined');
  eq(await page.$eval('.wd-w', (e) => getComputedStyle(e).color), 'rgb(11, 111, 164)', 'words: wholes part in --c-deep');
  eq(await page.$eval('.wd-t', (e) => getComputedStyle(e).color), 'rgb(178, 106, 0)', 'words: tenths part in --note');
  ok(!(await ls.nextOff()), 'words step 2: unlocked');
  await ls.next();
  eq(await page.$$eval('.ls-stage .chip', (a) => a.map((e) => e.textContent)), ['1.4', '0.7', '2.3', '3.6'], 'words step 3: chips');
  eq(await page.$$eval('.ls-stage .chip.sel', (a) => a.map((e) => e.textContent)), ['1.4'], 'words step 3: 1.4 selected');
  ok(await ls.nextOff(), 'words step 3: locked until another chip');
  await click('.chip[data-i="1"]');
  eq(await page.$$eval('.ls-stage .wd-digit', (a) => a.map((e) => e.textContent)), ['0', '7'], 'words step 3: 0.7 digits');
  eq(await stageText('.wd-lab[data-role="wlab"]'), 'אין שוקולד שלם', 'words step 3: no wholes label');
  eq([await stageCount('.wd-col:first-child .cell'), await stageCount('.wd-col:first-child .cell.on')], [10, 0], 'words step 3: empty chocolate for no wholes');
  eq(await stageText('.wd-read'), phrase(7), 'words step 3: 0.7 reads as tenths only');
  eq(await ls.fb(), 'אין שוקולד שלם? אז מתחילים ישר מהעשיריות.', 'words step 3: the no-wholes note');
  ok(!(await ls.nextOff()), 'words step 3: unlocked');
  await click('.chip[data-i="2"]');
  eq([await stageText('.wd-read'), await stageText('.wd-lab[data-role="wlab"]'), await stageCount('.wd-col:first-child .choco-wrap')], [phrase(23), WH[2], 2], 'words step 3: 2.3');
  ok(!(await ls.hasFb()), 'words step 3: the note goes away');
  await click('.chip[data-i="3"]');
  eq([await stageText('.wd-read'), await stageCount('.wd-col:first-child .choco-wrap')], [phrase(36), 3], 'words step 3: 3.6 with three whole chocolates');
  await lessonCheck('words 3.6');
  await ls.next();
  eq(await page.$eval('.ls-say .num', (e) => e.textContent), '2.5', 'words try-it: the number');
  const opts = await page.$$eval('.ls-stage .opt', (a) => a.map((e) => e.textContent));
  eq(opts, [phrase(52), phrase(25), phrase(5)], 'words try-it: options are engine phrases, the wrong ones are math mistakes');
  await click('.opt[data-opt="0"]');
  eq(await ls.fb(), 'כמעט! הספרה משמאל לנקודה סופרת שוקולדים שלמים.', 'words try-it: reversed hint');
  await click('.opt[data-opt="2"]');
  eq(await ls.fb(), 'כמעט! שכחת את השוקולדים השלמים שמשמאל לנקודה.', 'words try-it: forgot-the-wholes hint');
  await click('.opt[data-opt="1"]');
  eq(await ls.fb(), 'נכון! 2 שלמים ו-5 עשיריות.', 'words try-it: good');
  ok(await page.$eval('.opt[data-opt="1"]', (e) => e.classList.contains('good')), 'words try-it: option turns green');
  eq(await page.$eval('#lesson-done', (e) => e.classList.contains('primary')), true, 'words try-it: done green');
}

console.log('line lesson: frog, hops, counter, highlighted 1, try it');
{
  await openLesson('line');
  eq([await ls.num(), await ls.words()], ['0', 'הצפרדע בהתחלה'], 'line step 1: start reading');
  eq(await frogAt(), '0', 'line: frog starts on 0');
  eq(await page.$eval('.frog', (e) => e.getAttribute('aria-hidden')), 'true', 'line: the frog is aria-hidden');
  eq(await page.$$eval('.arrow-btn', (a) => a.map((e) => e.getAttribute('aria-label'))), ['קפיצה אחורה', 'קפיצה קדימה'], 'line: hop buttons are named');
  ok(await ls.nextOff(), 'line step 1: locked');
  const f0 = await page.$eval('.frog', (e) => e.getBoundingClientRect().x);
  await right(1); await pause(320);
  eq([await ls.num(), await ls.words(), await frogAt()], ['0.1', 'עשירית אחת', '1'], 'line: one hop');
  ok(await page.$eval('.frog', (e) => e.getBoundingClientRect().x) > f0, 'line: the frog moved to the right');
  ok(!(await ls.nextOff()), 'line step 1: unlocked after a hop');
  const svg = await page.$('.line-svg');
  const box = await svg.boundingBox();
  await page.mouse.click(box.x + ((20 + 5 * 18) / 400) * box.width, box.y + box.height * 0.6);
  eq([await ls.num(), await ls.words()], ['0.5', 'חמש עשיריות'], 'line: a tap on the line moves the frog');
  await left(7);
  eq(await frogAt(), '0', 'line: cannot hop left of 0');
  await ls.next();
  eq(await frogAt(), '0', 'line step 2 continues from the position');
  ok(await ls.nextOff(), 'line step 2: locked until 1');
  eq(await stageText('.ls-count'), 'עוד לא קפצה', 'line step 2: counter at 0');
  await right(1);
  eq(await stageText('.ls-count'), 'קפיצה אחת', 'line step 2: counter at 1');
  await right(4);
  eq(await stageText('.ls-count'), '5 קפיצות', 'line step 2: counter at 5');
  await right(5);
  eq([await ls.num(), await ls.words()], ['1', 'שלם אחד'], 'line step 2: 10 hops = 1');
  eq(await ls.fb(), '10 קפיצות קטנות, והגענו ל-1!', 'line step 2: good message');
  eq(await page.$eval('.tick[data-i="10"]', (e) => getComputedStyle(e).stroke), 'rgb(31, 157, 98)', 'line step 2: the tick of 1 is green');
  ok(!(await ls.nextOff()), 'line step 2: unlocked at 10');
  await right(1);
  ok(!(await ls.hasFb()), 'line step 2: message goes away after 11');
  ok(!(await ls.nextOff()), 'line step 2: the gate stays open');
  await left(1);
  await ls.next();
  eq([await ls.num(), await ls.words(), await frogAt()], ['1', 'שלם אחד', '10'], 'line step 3 continues at 10');
  ok(await ls.nextOff(), 'line step 3: locked until 1.1');
  await right(3);
  eq([await ls.num(), await ls.words()], ['1.3', 'שלם אחד ושלוש עשיריות'], 'line step 3: 1.3');
  ok(!(await ls.nextOff()), 'line step 3: unlocked');
  await right(7);
  eq([await ls.num(), await ls.words()], ['2', 'שניים שלמים'], 'line step 3: 2');
  eq(await ls.fb(), 'הגעת ל-2!', 'line step 3: reached 2');
  await right(2);
  eq(await frogAt(), '20', 'line: cannot hop right of 2');
  await ls.next();
  // QUIZ-003 part C: fill the missing number with the frog (same box style as the lf question)
  eq(norm(await ls.say()), 'לכל שנתה יש מספר. איזה מספר חסר?', 'line fill step: sentence');
  eq(await ls.dots(), 'שלב 4 מתוך 5', 'line fill step: dots');
  ok(await ls.liveHidden(), 'line fill step: no live reading');
  eq(await frogAt(), '3', 'line fill step: the frog stands on 0.3');
  eq(await page.$eval('.seg-lab[data-role="hint"]', (e) => e.textContent), '0.3', 'line fill step: the given number is written under its tick');
  eq(await page.$$eval('.fl-box', (a) => a.map((e) => [e.textContent, e.dataset.i])), [['', '4'], ['', '12']], 'line fill step: two empty boxes, under 0.4 and 1.2');
  ok(await page.$$eval('.fl-box', (a) => a.every((e) => e.classList.contains('lf-box') && e.classList.contains('num') && e.getAttribute('dir') === 'ltr')), 'line fill step: the boxes use the lf box style');
  eq(await page.$$eval('.fl-box', (a) => a.map((e) => getComputedStyle(e).borderTopStyle)), ['solid', 'dashed'], 'line fill step: the active box is solid, the waiting one dashed (as in lf)');
  await ltrOrder(['.fl-box[data-k="0"]', '.fl-box[data-k="1"]'], 'line fill step: the boxes run left to right');
  ok(await ls.nextOff(), 'line fill step: locked');
  await left(1);
  eq([await frogAt(), await ls.fb()], ['2', 'איזו שנתה באה מיד אחרי 0.3?'], 'line fill step: a wrong hop gets a hint');
  eq(await page.$$eval('.fl-box', (a) => a.map((e) => e.textContent)), ['', ''], 'line fill step: boxes stay empty');
  await right(1);
  ok(!(await ls.hasFb()), 'line fill step: no message back on the given tick');
  {
    const sv = await (await page.$('.line-svg')).boundingBox();
    const X = (i) => sv.x + ((20 + i * 18) / 400) * sv.width;
    await page.mouse.move(X(3), sv.y + sv.height * 0.6); await page.mouse.down();
    await page.mouse.move(X(4) + 2, sv.y + sv.height * 0.6, { steps: 4 });
    await page.mouse.up(); await pause(320);
  }
  eq([await frogAt(), await page.$eval('.fl-box[data-k="0"]', (e) => e.textContent), await ls.fb()], ['4', '0.4', 'קפיצה אחת אחרי 0.3 היא 0.4.'], 'line fill step: a drag to 0.4 fills the first box');
  ok(await page.$eval('.fl-box[data-k="0"]', (e) => e.classList.contains('good')), 'line fill step: the filled box is green');
  ok(await page.$eval('.frog-box', (e) => e.classList.contains('ok')), 'line fill step: green frame on the frog');
  ok(await ls.nextOff(), 'line fill step: still locked after the first box');
  await pause(1500);
  eq(await frogAt(), '10', 'line fill step: the frog moves to 1 for the second box');
  ok(!(await ls.hasFb()), 'line fill step: message cleared for the second box');
  await right(1);
  eq([await frogAt(), await ls.fb()], ['11', 'הצפרדע על 1.1. ספרי 2 קפיצות אחרי 1.'], 'line fill step: second box, wrong hop hint');
  await right(1); await pause(300);
  eq([await frogAt(), await page.$eval('.fl-box[data-k="1"]', (e) => e.textContent), await ls.fb()], ['12', '1.2', '2 קפיצות אחרי 1 הן 1.2.'], 'line fill step: the second box fills');
  ok(!(await ls.nextOff()), 'line fill step: unlocked after both boxes');
  await ls.prev(); await ls.next();
  eq([await frogAt(), await page.$$eval('.fl-box', (a) => a.map((e) => e.textContent))], ['12', ['0.4', '1.2']], 'line fill step: coming back keeps both boxes');
  ok(!(await ls.nextOff()), 'line fill step: stays unlocked');
  await ls.next();
  eq(await frogAt(), '0', 'line try-it: the frog starts on 0');
  ok(await ls.liveHidden(), 'line try-it: no live reading');
  eq(norm(await ls.say()), 'הקפיצי את הצפרדע ל-1.3.', 'line try-it sentence');
  await click('#lesson-check');
  eq(await ls.fb(), 'הצפרדע על 0. התחילי מ-1 וספרי 3 קפיצות.', 'line try-it: hint at 0');
  await right(13);
  await click('#lesson-check');
  eq(await ls.fb(), 'יופי! מ-1 עוד 3 קפיצות: 1.3.', 'line try-it: good at 1.3');
  ok(await page.$eval('.frog-box', (e) => e.classList.contains('ok')), 'line try-it: green frame on the frog');
  eq(await page.$eval('#lesson-done', (e) => e.classList.contains('primary')), true, 'line try-it: done green');
  await right(1);
  ok(!(await page.$eval('.frog-box', (e) => e.classList.contains('ok'))), 'line try-it: the frame goes when the frog moves');
  await click('#lesson-check');
  eq(await ls.fb(), 'הצפרדע על 1.4. התחילי מ-1 וספרי 3 קפיצות.', 'line try-it: hint at 1.4');
  // reduced motion: no hop animation is created
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await openLesson('line');
  await right(1);
  eq(await page.evaluate(() => document.querySelector('.frog').getAnimations().length), 0, 'line: reduced motion = no hop animation');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
}

console.log('fractions lesson: one chocolate, two names');
{
  await openLesson('fractions');
  const plain = () => page.$eval('.ls-stage [data-role="frac"] .frac-wrap', (e) => e.dataset.plain);
  const dec = () => stageText('[data-role="dec"]');
  eq([await plain(), await dec()], ['0/10', '0'], 'fractions step 1: start row');
  await ltrOrder(['[data-role="frac"]', '.fr-eq', '[data-role="dec"]'], 'fractions: fraction, =, decimal run left to right');
  eq(await page.$$eval('.fr-lab', (a) => a.map((e) => e.textContent)), ['שבר', 'מספר עשרוני'], 'fractions: the two labels');
  ok(await ls.nextOff(), 'fractions step 1: locked');
  await ls.cell(0);
  eq([await plain(), await dec()], ['1/10', '0.1'], 'fractions: one cube');
  ok(!(await ls.nextOff()), 'fractions step 1: unlocked');
  await ls.cell(1); await ls.cell(2);
  eq([await plain(), await dec()], ['3/10', '0.3'], 'fractions: three cubes');
  for (let i = 3; i < 10; i += 1) await ls.cell(i);
  eq([await plain(), await dec(), await ls.fb()], ['10/10', '1', 'כל השוקולד: 1.'], 'fractions: all ten = 1');
  await ls.cell(9);
  ok(!(await ls.hasFb()), 'fractions: message goes away');
  await ls.next();
  eq(await stageText('.fr-labs .n'), 'כמה בחרת', 'fractions step 2: numerator label');
  eq(await stageText('.fr-labs .d'), 'מתוך 10 קוביות', 'fractions step 2: denominator label');
  eq([await plain(), await dec()], ['9/10', '0.9'], 'fractions step 2 continues');
  await ltrOrder(['[data-role="frac"]', '.fr-labs', '.fr-eq'], 'fractions step 2: labels sit to the right of the fraction');
  ok(!(await ls.nextOff()), 'fractions step 2: no gate');
  await lessonCheck('fractions 9/10 step 2');
  await ls.next();
  ok(await page.$eval('.fr-row', (e) => e.classList.contains('hl')), 'fractions step 3: highlight on');
  eq(await page.$eval('.ls-stage .frac-n', (e) => getComputedStyle(e).backgroundColor), 'rgb(255, 243, 214)', 'fractions step 3: numerator highlighted (--note-soft)');
  eq(await page.$eval('.ls-stage .d-t', (e) => getComputedStyle(e).backgroundColor), 'rgb(255, 243, 214)', 'fractions step 3: tenths digit highlighted (same colour)');
  eq(await stageText('[data-role="nowhole"]'), 'אין שוקולד שלם', 'fractions step 3: no-wholes label');
  await ls.cell(9);
  eq([await plain(), await dec(), await stageCount('.d-t')], ['10/10', '1', 0], 'fractions step 3: at 10 the decimal is 1');
  ok(!(await page.$eval('.fr-row', (e) => e.classList.contains('hl'))), 'fractions step 3: no highlight at 10');
  eq(await stageText('[data-role="nowhole"]'), '', 'fractions step 3: no label at 10');
  await ls.next();
  eq(await page.$eval('.ls-say .frac-wrap', (e) => e.dataset.plain), '7/10', 'fractions try-it: 7/10 in the sentence');
  eq(await stageCount('.fr-support .cell.on'), 7, 'fractions try-it: support picture has 7 yellow cubes');
  eq(await page.$$eval('.ls-stage .chip', (a) => a.map((e) => e.textContent)), ['0.7', '7', '0.1'], 'fractions try-it: chips');
  await click('.chip[data-i="1"]');
  eq(await ls.fb(), '7 זה 7 שוקולדים שלמים! כאן יש רק 7 קוביות.', 'fractions try-it: 7 hint');
  await click('.chip[data-i="2"]');
  eq(await ls.fb(), `0.1 זו ${TE[1]}. כמה קוביות צהובות יש?`, 'fractions try-it: 0.1 hint');
  await click('.chip[data-i="0"]');
  eq(await ls.fb(), 'נכון! 7 קוביות מתוך 10 הן 0.7.', 'fractions try-it: good');
}

console.log('compare lesson: crocodile mouth, order measured by x');
{
  await openLesson('compare');
  const slot = '.cr-slot';
  eq(await page.$$eval('.choco-btn', (a) => a.map((e) => e.getAttribute('aria-label'))), ['שוקולד של 0.2', 'שוקולד של 0.7'], 'compare step 1: chocolates are named buttons');
  eq(await page.$$eval('.choco-btn', (a) => a.map((e) => e.querySelectorAll('.cell.on').length)), [2, 7], 'compare step 1: yellow cubes 2 and 7');
  const xs1 = await ltrOrder(['.choco-btn[data-v="2"]', slot, '.choco-btn[data-v="7"]'], 'compare step 1: 0.2, circle, 0.7 run left to right');
  await ltrOrder(['[data-role="left"]', slot, '[data-role="right"]'], 'compare step 1: numbers around the circle');
  eq(norm(await ls.say()), 'איזה סימן מתאים? הסתכלי על השוקולדים.', 'compare step 1: sentence');
  ok(await ls.nextOff(), 'compare step 1: locked');
  ok(await page.$eval('.signs', (e) => getComputedStyle(e).display !== 'none'), 'compare step 1: the sign buttons are there from the start');
  await shot('quiz003-compare-sign-open-390');
  await click('.choco-btn[data-v="2"]');
  eq(await ls.fb(), 'ספרי את הקוביות הצהובות: איפה יש יותר? הסימן פתוח אל הגדול.', 'compare step 1: a touch on a chocolate is only a hint');
  ok(await ls.nextOff(), 'compare step 1: still locked');
  const signsOf = () => page.$$eval('.signs .sign-btn', (a) => a.map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.sign, b.getAttribute('aria-label'), b.getAttribute('dir'), r.width >= 44 && r.height >= 44]; }));
  eq(await signsOf(), [['<', 'קטן מ', 'ltr', true], ['=', 'שווה ל', 'ltr', true], ['>', 'גדול מ', 'ltr', true]], 'compare step 1: three sign buttons, ltr, 44px or more');
  await ltrOrder(['.sign-btn[data-sign="<"]', '.sign-btn[data-sign="="]', '.sign-btn[data-sign=">"]'], 'compare step 1: the signs run < = > left to right');
  const slotNow = () => page.$eval('.cr-slot', (e) => [e.textContent.trim(), e.classList.contains('bad'), e.classList.contains('good'), Boolean(e.querySelector('.croc')), e.querySelector('.num')?.getAttribute('dir') ?? null]);
  await click('.sign-btn[data-sign=">"]');
  eq(await slotNow(), ['>', true, false, false, 'ltr'], 'compare step 1: a wrong sign goes into the middle, soft red, in an ltr island');
  eq(await ls.fb(), 'ספרי את הקוביות הצהובות: איפה יש יותר? הסימן פתוח אל הגדול.', 'compare step 1: wrong sign hint');
  ok(await ls.nextOff(), 'compare step 1: locked after a wrong sign');
  await shot('quiz003-compare-sign-wrong-390');
  await click('.sign-btn[data-sign="="]');
  eq((await slotNow()).slice(0, 2), ['=', true], 'compare step 1: = also goes in, red');
  await click('.sign-btn[data-sign="<"]');
  eq(await slotNow(), ['', false, true, true, null], 'compare step 1: the right sign turns the slot green with the crocodile');
  eq(await ls.fb(), 'נכון! ב-0.7 יש יותר קוביות, והפה פתוח אליו.', 'compare step 1: good');
  eq(await page.$eval('.choco-btn[data-v="7"]', (e) => getComputedStyle(e).borderTopColor), 'rgb(31, 157, 98)', 'compare step 1: ring on the bigger chocolate');
  eq(await page.$eval('.croc', (e) => [e.getAttribute('role'), e.getAttribute('aria-label'), getComputedStyle(e).transform]), ['img', 'קטן מ', 'none'], 'compare step 1: the mouth opens to the right (not mirrored)');
  ok(!(await ls.nextOff()), 'compare step 1: unlocked after the right sign');
  await shot('quiz003-compare-sign-right-390');
  await ls.next(); await ls.prev();
  eq(await slotNow(), ['', false, true, true, null], 'compare step 1: coming back shows the finished step');
  ok(!(await ls.nextOff()), 'compare step 1: stays unlocked');
  await ls.next();
  await ltrOrder(['[data-role="left"]', slot, '[data-role="right"]'], 'compare step 2: 0.2, mouth, 0.7 run left to right');
  eq([await stageText('[data-role="left"]'), await stageText('[data-role="right"]')], ['0.2', '0.7'], 'compare step 2: numbers');
  eq(await stageText('.cr-read'), '0.2 קטן מ-0.7', 'compare step 2: reading before the swap');
  ok(await ls.nextOff(), 'compare step 2: locked until a swap');
  eq(await page.$eval('.croc', (e) => getComputedStyle(e).transform), 'none', 'compare step 2: mouth open to 0.7 on the right');
  await click('#lesson-swap'); await pause(350);
  eq([await stageText('[data-role="left"]'), await stageText('[data-role="right"]')], ['0.7', '0.2'], 'compare step 2: numbers swapped');
  eq(await stageText('.cr-read'), '0.7 גדול מ-0.2', 'compare step 2: reading after the swap');
  eq(await page.$eval('.croc', (e) => getComputedStyle(e).transform), 'matrix(-1, 0, 0, 1, 0, 0)', 'compare step 2: the mouth turned to the left with scaleX(-1)');
  eq(await page.$eval('.croc', (e) => e.getAttribute('aria-label')), 'גדול מ', 'compare step 2: the mouth name follows');
  ok(await page.$eval('.cr-read .num', (e) => e.getAttribute('dir') === 'ltr'), 'compare step 2: numbers in the reading are ltr islands');
  ok(!(await ls.nextOff()), 'compare step 2: unlocked');
  await ls.next();
  const xs3 = await ltrOrder(['[data-role="left"]', slot, '[data-role="right"]'], 'compare step 3: 1.9, circle, 2.4 run left to right');
  eq([await stageText('[data-role="left"]'), await stageText('[data-role="right"]')], ['1.9', '2.4'], 'compare step 3: the numbers');
  console.log(`  [measure] compare step 3 at 390: x(1.9)=${Math.round(xs3[0])} < x(circle)=${Math.round(xs3[1])} < x(2.4)=${Math.round(xs3[2])}`);
  eq(await page.$eval('.nw', (e) => getComputedStyle(e).backgroundColor), 'rgb(215, 243, 251)', 'compare step 3: whole digits on --c-soft');
  eq(await page.$eval('.nt', (e) => getComputedStyle(e).color), 'rgb(85, 96, 138)', 'compare step 3: tenths digits in --ink-soft (a colour, not opacity)');
  eq(norm(await ls.say()), 'איזה סימן מתאים? קודם בודקים את השלמים.', 'compare step 3: sentence');
  ok(await ls.nextOff(), 'compare step 3: locked');
  ok(await page.$eval('.signs', (e) => getComputedStyle(e).display !== 'none'), 'compare step 3: the sign buttons are there from the start');
  await click('[data-role="left"]');
  eq(await ls.fb(), 'ל-1.9 יש רק 1 שוקולד שלם, ול-2.4 יש 2. הסימן פתוח אל הגדול.', 'compare step 3: a touch on a number is only a hint');
  await click('[data-role="right"]');
  ok(await ls.nextOff(), 'compare step 3: locked until the right sign');
  await click('.sign-btn[data-sign=">"]');
  eq(await page.$eval('.cr-slot', (e) => [e.textContent.trim(), e.classList.contains('bad')]), ['>', true], 'compare step 3: a wrong sign goes into the middle, red');
  eq(await ls.fb(), 'ל-1.9 יש רק 1 שוקולד שלם, ול-2.4 יש 2. הסימן פתוח אל הגדול.', 'compare step 3: wrong sign hint');
  ok(await ls.nextOff(), 'compare step 3: locked after a wrong sign');
  await click('.sign-btn[data-sign="<"]');
  ok(await page.$eval('.cr-slot', (e) => e.classList.contains('good') && Boolean(e.querySelector('.croc'))), 'compare step 3: the right sign: green slot with the crocodile');
  eq(await ls.fb(), 'נכון! 2 שלמים זה יותר משלם אחד, והפה פתוח אל 2.4.', 'compare step 3: good');
  ok(!(await ls.nextOff()), 'compare step 3: unlocked');
  await ls.next(); await ls.prev();
  ok(await page.$eval('.cr-slot', (e) => e.classList.contains('good')) && !(await ls.nextOff()), 'compare step 3: coming back keeps the finished step');
  await ls.next();
  eq(norm(await ls.say()), '1 ו-1.0 הם אותו מספר.', 'compare step 4 sentence');
  eq(await page.$$eval('.choco-btn', (a) => a.map((e) => e.querySelectorAll('.cell.on').length)), [10, 10], 'compare step 4: two full chocolates');
  eq([await stageText('[data-role="left"]'), await stageText('[data-role="right"]'), await stageText('.cr-slot')], ['1', '1.0', ''], 'compare step 4: 1, 1.0 and an empty circle');
  eq(await ls.fb(), 'בחרי סימן.', 'compare step 4: choose a sign');
  eq(await page.$$eval('.signs .sign-btn', (a) => a.length), 3, 'compare step 4: the sign buttons are there at once');
  ok(await ls.nextOff(), 'compare step 4: locked until the right sign');
  await click('.choco-btn');
  eq(await ls.fb(), '1.0 זה שלם אחד ו-0 עשיריות.', 'compare step 4: reveal');
  await click('.sign-btn[data-sign="<"]');
  eq(await page.$eval('.cr-slot', (e) => [e.textContent.trim(), e.classList.contains('bad')]), ['<', true], 'compare step 4: a wrong sign goes into the middle, red');
  eq(await ls.fb(), 'בדקי שוב: יש ביניהם הבדל?', 'compare step 4: wrong sign hint');
  ok(await ls.nextOff(), 'compare step 4: locked after a wrong sign');
  await click('.sign-btn[data-sign="="]');
  eq(await page.$eval('.cr-slot', (e) => [e.textContent.trim(), e.classList.contains('good')]), ['=', true], 'compare step 4: = turns the slot green');
  eq(await ls.fb(), 'נכון! 1.0 זה שלם אחד ו-0 עשיריות, אותו מספר.', 'compare step 4: good');
  ok(!(await ls.nextOff()), 'compare step 4: unlocked');
  await ls.next(); await ls.prev();
  ok(await page.$eval('.cr-slot', (e) => e.classList.contains('good') && e.textContent.trim() === '=') && !(await ls.nextOff()), 'compare step 4: coming back keeps the finished step');
  await ls.next();
  {
    // QUIZ-003 part B: a fraction and a decimal that are the same number, two chocolates
    const fbPlain = () => page.$eval('.ls-fb', (el) => { const c = el.cloneNode(true); c.querySelectorAll('.frac-wrap').forEach((f) => f.replaceWith(f.dataset.plain)); return c.textContent.replace(/\s+/g, ' ').trim(); });
    const lit = () => page.$$eval('.fd-side', (a) => a.map((e) => [e.dataset.role, e.querySelectorAll('.cell.on').length]));
    eq(norm(await ls.say()), 'שבר ומספר עשרוני: איזה סימן מתאים?', 'compare fraction step: sentence');
    eq(await ls.dots(), 'שלב 5 מתוך 6', 'compare fraction step: dots');
    eq(await lit(), [['frac', 6], ['dec', 6]], 'compare fraction step: both chocolates show 6 cubes from the start');
    ok(await page.$eval('.signs', (e) => getComputedStyle(e).display !== 'none'), 'compare fraction step: the sign buttons are there from the start');
    eq(await page.$$eval('.fd-side', (a) => a.map((e) => e.tagName)), ['DIV', 'DIV'], 'compare fraction step: the sides are display only');
    eq(await page.$eval('.fd-side[data-role="frac"] .frac-wrap', (e) => e.dataset.plain), '6/10', 'compare fraction step: the fraction is 6/10');
    ok(await page.evaluate(() => { const n = document.querySelector('.fd-side .frac-n').getBoundingClientRect(); const d = document.querySelector('.fd-side .frac-d').getBoundingClientRect(); return n.y < d.y; }), 'compare fraction step: the fraction is stacked');
    eq(await stageText('.fd-side[data-role="dec"] .fd-num'), '0.6', 'compare fraction step: the decimal is 0.6');
    await ltrOrder(['.fd-side[data-role="frac"]', '.cr-slot', '.fd-side[data-role="dec"]'], 'compare fraction step: fraction, =, decimal run left to right');
    ok(await ls.nextOff(), 'compare fraction step: locked until the right sign');
    await click('.sign-btn[data-sign="<"]');
    eq(await page.$eval('.cr-slot', (e) => [e.textContent.trim(), e.classList.contains('bad')]), ['<', true], 'compare fraction step: a wrong sign goes into the middle, red');
    eq(await fbPlain(), 'הסתכלי על השוקולדים: יש ביניהם הבדל?', 'compare fraction step: wrong sign hint');
    await click('.sign-btn[data-sign="="]');
    eq(await fbPlain(), 'אותה כמות! לכן 6/10 = 0.6.', 'compare fraction step: same amount, therefore 6/10 = 0.6');
    ok(await page.$eval('.cr-slot', (e) => e.classList.contains('good') && e.textContent.trim() === '='), 'compare fraction step: the = circle is green');
    ok(!(await ls.nextOff()), 'compare fraction step: unlocked after the right sign');
    await ls.prev(); await ls.prev(); await ls.next(); await ls.next();
    eq(await lit(), [['frac', 6], ['dec', 6]], 'compare fraction step: coming back keeps both coloured');
    ok(await page.$eval('.cr-slot', (e) => e.classList.contains('good')) && !(await ls.nextOff()), 'compare fraction step: coming back keeps the sign and stays unlocked');
    await ls.next();
  }
  await ltrOrder(['[data-role="left"]', '[data-role="circle"]', '[data-role="right"]'], 'compare try-it: 0.4, circle, 0.9 left to right');
  await click('.sign-btn[data-sign=">"]');
  eq(await ls.fb(), 'הפה פונה אל הגדול. מי גדול, 0.4 או 0.9?', 'compare try-it: > hint');
  await click('.sign-btn[data-sign="="]');
  eq(await ls.fb(), 'אלה מספרים שונים. מי גדול?', 'compare try-it: = hint');
  await click('.sign-btn[data-sign="<"]');
  eq(await ls.fb(), 'נכון! הפה פתוח אל 0.9.', 'compare try-it: good');
  ok(await page.$eval('.cmp-circle', (e) => e.classList.contains('good')), 'compare try-it: circle green');
  await click('.sign-btn[data-sign=">"]');
  ok(!(await page.$eval('.cmp-circle', (e) => e.classList.contains('good'))), 'compare try-it: green goes away after a wrong sign');
  // the 1.9 ◯ 2.4 row at 320 and with the page zoomed to 200% (a 160px / 195px wide viewport)
  for (const [vname, vp] of [['320', { width: 320, height: 568 }], ['390', { width: 390, height: 800 }], ['320 @200% (160 css px)', { width: 160, height: 284 }], ['390 @200% (195 css px)', { width: 195, height: 400 }]]) {
    await page.setViewport({ ...phone, ...vp });
    await openLesson('compare');
    await click('.choco-btn[data-v="7"]'); await click('.sign-btn[data-sign="<"]'); await ls.next(); await click('#lesson-swap'); await ls.next();
    const m = await page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const box = (q) => { const b = r(q); return { x: b.x, left: b.left, right: b.right }; };
      return { scroll: document.documentElement.scrollWidth, inner: innerWidth, l: box('[data-role="left"]'), c: box('.cr-slot'), rr: box('[data-role="right"]') };
    });
    const inOrder = m.l.right <= m.c.left + 0.5 && m.c.right <= m.rr.left + 0.5;
    console.log(`  [measure] compare 1.9 ◯ 2.4 at ${vname}: scrollWidth ${m.scroll} / ${m.inner}, x ${Math.round(m.l.x)} < ${Math.round(m.c.x)} < ${Math.round(m.rr.x)}, ${inOrder ? 'no overlap' : 'OVERLAP'}${m.scroll > m.inner ? ', HORIZONTAL SCROLL' : ''}`);
    if (vp.width >= 320) { ok(m.scroll <= m.inner, `compare 1.9 ◯ 2.4 at ${vname}: horizontal scroll`); ok(inOrder, `compare 1.9 ◯ 2.4 at ${vname}: overlap`); }
  }
  await page.setViewport(phone);
  await page.goto(BASE, { waitUntil: 'networkidle2' }); // a fresh page: the tiny viewports above leave the mobile page scale off
}

console.log('between lesson: zoom, hidden numbers, exercises');
{
  await openLesson('between');
  eq(norm(await ls.say()), 'מה מסתתר בין 0.2 ל-0.5?', 'between step 1 sentence');
  eq(await page.$$eval('.seg-lab', (a) => a.map((e) => e.textContent)), ['0.2', '0.5'], 'between step 1: segment ends labelled');
  ok(await has('.line-svg .seg'), 'between step 1: the segment is drawn');
  eq(await text('#lesson-zoom'), 'להתקרב', 'between step 1: zoom button');
  eq(await page.$eval('#lesson-zoom svg', (e) => e.getAttribute('aria-hidden')), 'true', 'between step 1: magnifier icon aria-hidden');
  ok(await ls.nextOff(), 'between step 1: locked');
  await click('#lesson-zoom'); await pause(350);
  eq(await page.$$eval('.zoom-col', (a) => a.map((e) => e.textContent)), ['0.2', '?', '?', '0.5'], 'between step 1: enlarged view 0.2 ? ? 0.5');
  ok(!(await ls.nextOff()), 'between step 1: unlocked after zooming');
  await ls.next(); await ls.prev();
  ok(await has('.zoom'), 'between step 1: back keeps the enlarged view');
  await ls.next();
  eq(await page.$$eval('.zq', (a) => a.map((e) => [e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)])), [['מספר נסתר', 56, 56], ['מספר נסתר', 56, 56]], 'between step 2: two 56px hidden-number buttons');
  await ltrOrder(['.zoom-col:nth-child(1)', '.zoom-col:nth-child(2)', '.zoom-col:nth-child(3)', '.zoom-col:nth-child(4)'], 'between: the four columns run left to right');
  await click('.zq');
  eq(await stageText('.zoom-col:nth-child(2)'), '0.3', 'between step 2: first hidden number is 0.3');
  eq(await page.$eval('.zq-num.shown', (e) => getComputedStyle(e).color), 'rgb(31, 157, 98)', 'between step 2: revealed number is green');
  ok(await ls.nextOff(), 'between step 2: one reveal is not enough');
  await click('.zq');
  eq(await stageText('.zoom-col:nth-child(3)'), '0.4', 'between step 2: second hidden number is 0.4');
  eq(await page.$$eval('.ex-lines .num', (a) => a.map((e) => e.textContent)), ['0.2 < 0.3 < 0.5', '0.2 < 0.4 < 0.5'], 'between step 2: the two exercises');
  eq(await ls.fb(), 'שניהם באמצע!', 'between step 2: good');
  ok(!(await ls.nextOff()), 'between step 2: unlocked');
  await ls.next();
  eq(norm(await ls.say()), 'גם ליד 1: מה בין 0.8 ל-1.1?', 'between step 3 sentence');
  eq(await page.$$eval('.zoom-col', (a) => a.map((e) => e.textContent)), ['0.8', '?', '?', '1.1'], 'between step 3: 0.8 ? ? 1.1');
  await click('.zq'); await click('.zq');
  eq(await page.$$eval('.zoom-col', (a) => a.map((e) => e.textContent)), ['0.8', '0.9', '1', '1.1'], 'between step 3: revealed 0.9 and 1');
  eq(await ls.fb(), 'את 1 אפשר לכתוב גם 1.0.', 'between step 3: 1 = 1.0 note');
  await ls.prev(); await ls.next();
  eq(await page.$$eval('.zoom-col', (a) => a.map((e) => e.textContent)), ['0.8', '?', '?', '1.1'], 'between step 3: reset on every entry');
  ok(!(await ls.nextOff()), 'between step 3: the gate stays open once passed');
  await ls.next();
  eq(await page.$$eval('.ls-stage .eq .num', (a) => a.map((e) => e.textContent)), ['0.6', '<', '□', '<', '0.9'], 'between try-it: 0.6 < □ < 0.9');
  await ltrOrder(['.eq > .num:nth-child(1)', '.eq .slot', '.eq > .num:nth-child(5)'], 'between try-it: row runs left to right');
  await click('.chip[data-i="0"]');
  eq([await ls.fb(), await stageText('.slot')], ['0.6 שווה ל-0.6. צריך מספר גדול מ-0.6.', '0.6'], 'between try-it: 0.6 hint and slot filled at once');
  await click('.chip[data-i="2"]');
  eq(await ls.fb(), '0.9 שווה ל-0.9. צריך מספר קטן מ-0.9.', 'between try-it: 0.9 hint');
  await click('.chip[data-i="1"]');
  eq(await ls.fb(), 'נכון! 0.8 באמצע.', 'between try-it: good');
  ok(await page.$eval('.slot', (e) => e.classList.contains('good')), 'between try-it: slot green');
  // reduced motion: no zoom animation
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await openLesson('between');
  await click('#lesson-zoom');
  eq(await page.$eval('.zoom', (e) => [e.classList.contains('in'), getComputedStyle(e).animationName]), [false, 'none'], 'between: reduced motion = no zoom animation');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
}

console.log('problems lesson: key words, signs, sentence');
{
  await openLesson('problems');
  eq(norm(await stageText('.story')), 'לנועם יש 0.3 שוקולד. הוא קיבל עוד 0.4. כמה יש לו בסך הכול?', 'problems step 1: story');
  eq(await stageText('.story b'), 'בסך הכול', 'problems step 1: key phrase is bold');
  eq(await stageCount('.choco .cell.on'), 3, 'problems step 1: 3 yellow cubes');
  ok(await ls.nextOff(), 'problems step 1: locked');
  await click('.sign-btn[data-op="-"]');
  eq(await ls.fb(), "'בסך הכול' זה ביחד. נסי את +.", 'problems step 1: wrong sign hint');
  ok(await ls.nextOff(), 'problems step 1: still locked');
  await click('.sign-btn[data-op="+"]');
  eq(await stageCount('.choco .cell.on'), 7, 'problems step 1: 7 yellow cubes after adding');
  eq(await stageCount('.choco .cell.added'), 4, 'problems step 1: the 4 added cubes are marked');
  eq(await stageText('.pb-ex'), '0.3 + 0.4 = 0.7', 'problems step 1: the exercise');
  eq(await page.$eval('.pb-ex .num', (e) => e.getAttribute('dir')), 'ltr', 'problems step 1: exercise is an ltr island');
  eq(await ls.fb(), 'ביחד: 0.7.', 'problems step 1: good');
  ok(!(await ls.nextOff()), 'problems step 1: unlocked');
  await ls.next();
  eq(norm(await stageText('.story')), 'למאיה היו 0.7 שוקולד. היא אכלה 0.3. כמה נשארו?', 'problems step 2: story');
  eq(await stageCount('.choco .cell.on'), 7, 'problems step 2: 7 yellow cubes');
  await click('.sign-btn[data-op="+"]');
  eq(await ls.fb(), "'נשארו' זה מה שלא אכלו. נסי את −.", 'problems step 2: wrong sign hint');
  await click('.sign-btn[data-op="-"]');
  eq(await stageCount('.choco .cell.on'), 4, 'problems step 2: 4 cubes stay yellow');
  eq(await stageText('.pb-ex'), '0.7 − 0.3 = 0.4', 'problems step 2: the exercise');
  eq(await ls.fb(), 'נשארו 0.4.', 'problems step 2: good');
  await ls.next();
  eq(await page.$$eval('.ls-stage .opt', (a) => a.map((e) => e.textContent)), ['למאיה נשארו 0.4 שוקולד.', 'למאיה נשארו 1 שוקולד.'], 'problems step 3: both options are full sentences, the wrong one is a math mistake');
  ok(await ls.nextOff(), 'problems step 3: locked');
  await click('.opt[data-opt="1"]');
  eq(await ls.fb(), "חיברת במקום לחסר. 'נשארו' אומר שמחסרים.", 'problems step 3: added instead of subtracted hint');
  await click('.opt[data-opt="0"]');
  eq(await ls.fb(), 'נכון! משפט שלם.', 'problems step 3: good');
  ok(await page.$eval('.opt[data-opt="0"]', (e) => e.classList.contains('good')), 'problems step 3: sentence turns green');
  ok(!(await ls.nextOff()), 'problems step 3: unlocked');
  await ls.next();
  eq(norm(await stageText('.story')), 'לדנה היה חבל באורך 0.5 מטר. היא גזרה ממנו 0.2 מטר. כמה מטר נשארו מהחבל?', 'problems try-it: the game story, word for word');
  ok(await page.$eval('.story', (e) => e.innerHTML.includes('0.5</span>&nbsp;מטר')), 'problems try-it: number and unit joined by a non-breaking space');
  eq(norm(await ls.say()), 'מחברים או מורידים?', 'problems try-it sentence');
  await click('.sign-btn[data-op="+"]');
  eq(await ls.fb(), "המילה 'נשארו' אומרת שמורידים. נסי שוב.", 'problems try-it: + hint');
  await click('.sign-btn[data-op="-"]');
  eq(await ls.fb(), "נכון! 'נשארו' = מורידים: 0.5 − 0.2 = 0.3.", 'problems try-it: good');
  eq(await page.$eval('#lesson-done', (e) => e.classList.contains('primary')), true, 'problems try-it: done green');
}
// leave the profile clean for the rest of the run
await page.evaluate(() => localStorage.removeItem('tenths.v1'));
await go('#/');
await page.setViewport(phone);

console.log('two stars survive a reload (compare practice with one reveal)');
await page.goto(BASE + '?seed=500', { waitUntil: 'networkidle2' });
{
  const items = await practiceNow('compare', 500);
  await startStation('compare', '#start-practice');
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (i === 0) { // two wrong answers in a row: the right sign is shown, no point
      const wrong = wrongFor(item, 0);
      await enter(item, wrong); await click('#check'); await page.waitForSelector('.fb.hint');
      await changeWrong(item, wrong); await click('#check'); await page.waitForSelector('.fb.reveal');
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
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1')).stations.compare), { stars: 2, bestPct: 88, level: 2 }, 'stored value (7 of 8 on the first try also moved the practice level up)');
}

console.log('format notes are not attempts; double taps count once');
{
  await page.goto(BASE + '?seed=7', { waitUntil: 'networkidle2' });
  const items = await practiceNow('between', 7);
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
  const lr = (await practiceNow('line', 100)).find((i) => i.type === 'lr');
  const targets = [];
  for (const st of STATIONS) {
    for (const it of worksheetRound(st.id)) if (!seen.has(it.type)) { seen.add(it.type); targets.push({ st: st.id, it, mode: 'sheet' }); }
  }
  targets.push({ st: 'line', it: lr, mode: 'practice' });
  targets.push({ st: 'line', it: (await practiceNow('line', 100)).find((i) => i.type === 'lf'), mode: 'practice' });
  eq(targets.length, 12, 'twelve question types');
  for (const { st, it, mode } of targets) {
    await page.goto(BASE + '?seed=100', { waitUntil: 'networkidle2' });
    await startStation(st, mode === 'sheet' ? '#start-sheet' : '#start-practice');
    const items = mode === 'sheet' ? worksheetRound(st) : await practiceNow('line', 100);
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
      ok(await page.$eval('#check', (b) => b.disabled), `check stays off after the hint until the answer changes (${item.type})`);
      await changeWrong(item, wrong, p);
      ok(!(await page.$eval('#check', (b) => b.disabled)), `check is on again after a change (${item.type})`);
      await click('#check');
      await page.waitForSelector('.fb.reveal');
      const shown = await changedAnswer(item);
      eq(await plainOf('.fb.reveal .fb-text'), textOf(explain(item, shown, p)), `explanation for ${item.type}`);
      ok(await has('#next'), `next button after reveal (${item.type})`);
      await checkScreen(`reveal ${item.type}`, item);
      if (item.type === 'pic-color') eq((await page.$$('.cell.sol')).length, item.t, 'green frame on the right cells');
      if (item.type === 'lp') {
        ok(await has('[data-role="solution"]'), 'the right tick is shown');
        eq(await frogAt(), String(item.t), 'lp solution: the frog hops to the right tick');
        ok(await page.$eval('.frog-box', (e) => e.classList.contains('ok')), 'lp solution: green frame on the frog');
        eq(await page.$$eval('.tick.hl', (a) => a.map((t) => t.dataset.i)), [String(item.t)], 'lp solution: the right tick is green');
      }
      if (item.type === 'lf') eq(await page.$$eval('.lf-box.good', (a) => a.map((b) => b.textContent)), solution(item), 'lf: every box shows the solution in green');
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

console.log('QUIZ-002: fill the missing numbers on the line (lf)');
const playTo = async (station, items, index, viewport) => {
  await page.setViewport(viewport);
  await page.goto(BASE + '?seed=100', { waitUntil: 'networkidle2' });
  await startStation(station, '#start-practice');
  for (let i = 0; i < index; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
};
{
  const items = await practiceNow('line', 100);
  const first = items.findIndex((i) => i.type === 'lf');
  const lf = items[first];
  const second = items.findIndex((i, k) => k > first && i.type === 'lf');
  await playTo('line', items, first, phone);
  eq(await text('#instruction'), 'השלימו את המספרים החסרים על ישר המספרים', 'lf instruction');
  eq(await page.$$eval('.lf-box', (a) => a.length), 3, 'three empty boxes');
  eq(await page.$$eval('.lf-hint', (a) => a.map((e) => e.textContent)), lf.hints.map((t) => fmt(t)), 'two numbers are written on the line');
  eq(await page.$$eval('.lf-lab', (a) => a.map((e) => e.textContent)), ['0', '1', '2'], '0, 1, 2 are marked');
  eq(await page.$$eval('.lf-box', (a) => a.map((e) => Number(e.dataset.i))), lf.blanks, 'boxes sit on their ticks, left to right');
  eq(await page.$eval('.lf-box.active', (e) => Number(e.dataset.k)), 0, 'the first box (left) is active');
  await checkScreen('lf 390', lf);
  await shot('lf-390');
  ok(await page.$eval('#check', (b) => b.disabled), 'check is off while the boxes are empty');
  await typePad(fmt(lf.blanks[0]));
  eq(await page.$eval('.lf-box[data-k="0"]', (e) => e.textContent), fmt(lf.blanks[0]), 'typing goes to the active box');
  eq(await page.$eval('.lf-box.active', (e) => Number(e.dataset.k)), 0, 'no automatic jump to the next box');
  await click('.lf-box[data-k="2"]');
  eq(await page.$eval('.lf-box.active', (e) => Number(e.dataset.k)), 2, 'tapping a box makes it active');
  await typePad('.5');
  eq(await page.$eval('.lf-box[data-k="2"]', (e) => e.textContent), '.5', 'a badly written number stays in its box');
  await click('.lf-box[data-k="1"]'); await typePad(fmt(lf.blanks[1]));
  ok(!(await page.$eval('#check', (b) => b.disabled)), 'check is on when the 3 boxes are full');
  await click('#check');
  await page.waitForSelector('.fb.note');
  eq(await text('.fb.note .fb-text'), 'כשאין שלמים כותבים 0 לפני הנקודה, למשל 0.5.', 'format note, not an attempt');
  ok(!(await has('.fb.hint')), 'the format note is not an attempt');
  // box 0 right, box 1 right, box 2 wrong -> hint, green and red
  await click('.lf-box[data-k="2"]');
  for (let i = 0; i < 4; i += 1) await click('.key[data-k="back"]');
  await typePad(fmt(lf.blanks[2] + 1));
  await click('#check');
  await page.waitForSelector('.fb.hint');
  eq(await plainOf('.fb.hint .fb-text'), textOf(hint(lf, [fmt(lf.blanks[0]), fmt(lf.blanks[1]), fmt(lf.blanks[2] + 1)])), 'lf hint');
  eq(await page.$$eval('.lf-box', (a) => a.map((e) => (e.classList.contains('good') ? 'good' : e.classList.contains('bad') ? 'bad' : 'idle'))), ['good', 'good', 'bad'], 'right boxes green, wrong box red');
  eq(await page.$$eval('.lf-box', (a) => a.map((e) => e.disabled)), [true, true, false], 'right boxes are locked');
  eq(await page.$eval('.lf-box.active', (e) => Number(e.dataset.k)), 2, 'the red box is the active one');
  await checkScreen('lf after a wrong try', lf);
  for (let i = 0; i < 4; i += 1) await click('.key[data-k="back"]');
  await typePad(fmt(lf.blanks[2]));
  eq(await page.$eval('.lf-box[data-k="2"]', (e) => e.classList.contains('bad')), false, 'editing clears the red mark');
  await click('#check');
  await page.waitForSelector('.fb.good');
  eq(await text('.fb.good .fb-text'), 'יפה שתיקנת!', 'fixed on the second try');
  eq(await page.$$eval('.lf-box.good', (a) => a.length), 3, 'all boxes green when right');
  await click('#next');
  // the second lf: wrong twice -> the solution
  for (let i = 1; i < second - first; i += 1) { const it = items[first + i]; await enter(it, solution(it)); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
  const lf2 = items[second];
  const w2 = wrongAnswers(lf2)[1]; // first box right, the others wrong
  await enter(lf2, w2); await click('#check'); await page.waitForSelector('.fb.hint');
  ok(await page.$eval('#check', (b) => b.disabled), 'lf: check stays off after the hint');
  eq(await page.$$eval('.lf-box', (a) => a.map((e) => (e.classList.contains('good') ? 'good' : e.classList.contains('bad') ? 'bad' : 'idle'))), ['good', 'bad', 'bad'], 'partly right: green, red, red');
  await click('.lf-box[data-k="1"]'); for (let i = 0; i < 4; i += 1) await click('.key[data-k="back"]'); await typePad(fmt(lf2.blanks[1] + 2));
  const w2b = [w2[0], fmt(lf2.blanks[1] + 2), w2[2]];
  await click('#check'); await page.waitForSelector('.fb.reveal');
  eq(await plainOf('.fb.reveal .fb-text'), textOf(explain(lf2, w2b)), 'lf explanation');
  eq(await page.$$eval('.lf-box.good', (a) => a.map((b) => b.textContent)), solution(lf2), 'solution shown in the boxes');
  ok(await has('#next'), 'next after the solution');
  eq(await bidiProblems(), [], 'lf bidi');
  // layout at every width: no horizontal scroll, boxes 44px tall and never over a label
  for (const [vp, name] of [[narrow, 320], [phone, 390], [tablet, 820]]) {
    await playTo('line', items, first, vp);
    await checkScreen(`lf ${name}`, lf);
    await shot(`lf-${name}`);
    const wl = wrongAnswers(lf)[1];
    await enter(lf, wl);
    await checkScreen(`lf ${name} with numbers`, lf);
    await click('#check'); await page.waitForSelector('.fb.hint');
    await checkScreen(`lf ${name} hint`, lf);
    await shot(`lf-${name}-hint`);
  }
}

console.log('after a hint, check stays off until the answer changes (double tap never uses the second try)');
{
  const items = await practiceNow('compare', 500);
  const it = items[0];
  await page.setViewport(phone);
  await page.goto(BASE + '?seed=500', { waitUntil: 'networkidle2' });
  await startStation('compare', '#start-practice');
  const [w1, w2] = wrongAnswers(it);
  await enter(it, w1);
  await click('#check');
  await page.waitForSelector('.fb.hint');
  await page.click('#check', { count: 2, delay: 20 }).catch(() => {});
  await pause(150);
  ok(!(await has('.fb.reveal')), 'a double tap after the hint does not reveal the answer');
  ok(await page.$eval('#check', (b) => b.disabled), 'check is off while the answer is the one that got the hint');
  await enter(it, w2);
  ok(!(await page.$eval('#check', (b) => b.disabled)), 'a different answer turns check on');
  await enter(it, w1);
  ok(await page.$eval('#check', (b) => b.disabled), 'going back to the hinted answer turns check off again');
  await enter(it, w2); await click('#check');
  await page.waitForSelector('.fb.reveal');
  ok(await has('.fb.reveal'), 'a changed (still wrong) answer reaches the explanation');
}

console.log('QUIZ-002: fraction against decimal in the compare station');
{
  const items = await practiceNow('compare', 500);
  const idx = items.findIndex((i) => i.a.frac || i.b.frac);
  const it = items[idx];
  const fside = it.a.frac ? 'left' : 'right';
  const frac = it.a.frac ? it.a : it.b;
  const dsd = it.a.frac ? it.b : it.a;
  for (const [vp, name] of [[narrow, 320], [phone, 390], [tablet, 820]]) {
    await page.setViewport(vp);
    await page.goto(BASE + '?seed=500', { waitUntil: 'networkidle2' });
    await startStation('compare', '#start-practice');
    for (let i = 0; i < idx; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
    await checkScreen(`frac compare ${name}`, it);
    const geo = await page.evaluate((role) => {
      const side = document.querySelector(`[data-role="${role}"]`);
      const n = side.querySelector('.frac-n').getBoundingClientRect(); const d = side.querySelector('.frac-d').getBoundingClientRect();
      const other = document.querySelector(`[data-role="${role === 'left' ? 'right' : 'left'}"]`);
      return { n: side.querySelector('.frac-n').textContent, d: side.querySelector('.frac-d').textContent, above: n.y < d.y, inRow: side.parentElement.getAttribute('dir') === 'ltr', slash: side.textContent.includes('/'), otherText: other.textContent.trim(), rowFits: document.querySelector('.cmp-row').scrollWidth <= document.querySelector('.cmp-row').clientWidth + 1 };
    }, fside);
    eq([geo.n, geo.d, geo.above, geo.inRow, geo.slash, geo.otherText, geo.rowFits], [String(frac.frac), '10', true, true, false, dsd.text, true], `stacked fraction ${name}`);
    if (name === 390 || name === 320) await shot(`cmp-frac-${name}`);
    if (name === 390) {
      const wrong = wrongFor(it, 0);
      await enter(it, wrong); await click('#check'); await page.waitForSelector('.fb.hint');
      eq(await plainOf('.fb.hint .fb-text'), textOf(hint(it, wrong)), 'fraction hint');
      ok((await page.$$eval('.fb.hint .frac-n', (a) => a.length)) === 1, 'the hint shows the fraction stacked');
      await changeWrong(it, wrong); await click('#check'); await page.waitForSelector('.fb.reveal');
      eq(await plainOf('.fb.reveal .fb-text'), textOf(explain(it, wrong)), 'fraction explanation');
      ok((await page.$$eval('.fb.reveal .frac-n', (a) => a.length)) === (it.a.t === it.b.t ? 1 : 2), 'the explanation shows the fraction stacked (once for an equal pair, twice otherwise)');
      await checkScreen('frac compare reveal', it);
      eq(await bidiProblems(), [], 'frac compare bidi');
      await shot('cmp-frac-reveal-390');
    }
  }
  // a right answer on the first try
  await page.setViewport(phone);
  await page.goto(BASE + '?seed=500', { waitUntil: 'networkidle2' });
  await startStation('compare', '#start-practice');
  for (let i = 0; i < idx; i += 1) { await enter(items[i], solution(items[i])); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next'); }
  await enter(it, solution(it)); await click('#check'); await page.waitForSelector('.fb.good');
  eq(await text('.fb.good .fb-text').then((t) => t.length > 0), true, 'right answer on a fraction pair');
}
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.setViewport(phone);

console.log('lp question (QUIZ-003): a frog on the line - drag with mouse and touch, tap, arrows, long press, keyboard, snap, check off until placed');
{
  const lpShot = (n) => page.screenshot({ path: new URL(n + '.png', SHOTS).pathname.replace(/^\/(\w:)/, '$1') });
  const state = () => page.evaluate(() => {
    const f = document.querySelector('.frog');
    return { sel: document.querySelector('.line-svg').getAttribute('data-selected'), invite: f.classList.contains('invite'), cue: Boolean(document.querySelector('.lp-cue')) && document.querySelector('.lp-cue').getAttribute('visibility') !== 'hidden', drag: f.classList.contains('drag'), hl: [...document.querySelectorAll('.tick.hl')].map((t) => t.dataset.i), checkOff: document.querySelector('#check')?.disabled };
  });
  const geo = async () => {
    await page.$eval('.line-svg', (e) => e.scrollIntoView({ block: 'center' }));
    const sv = await (await page.$('.line-svg')).boundingBox();
    return { sv, X: (i) => sv.x + ((36 + i * 18) / 432) * sv.width, Y: sv.y + sv.height * 0.6, rowY: sv.y + sv.height * (132 / 182), step: (18 / 432) * sv.width };
  };
  const open = async (w, hgt) => {
    await page.setViewport({ ...phone, width: w, height: hgt });
    await page.goto(BASE, { waitUntil: 'networkidle2' });
    await startStation('line', '#start-sheet');
  };
  const item0 = worksheetRound('line')[0];
  const sheetLp = worksheetRound('line').filter((i) => i.type === 'lp');
  ok(sheetLp.length === 16 && item0.t === 5, 'the sheet line station starts with lp items (t=5 first)');
  const frogInside = () => page.evaluate(() => { const sv = document.querySelector('.line-svg').getBoundingClientRect(); const f = document.querySelector('.frog').getBoundingClientRect(); return f.left >= sv.left - 0.5 && f.right <= sv.right + 0.5 && f.top >= sv.top - 0.5 && f.bottom <= sv.bottom + 0.5; });

  for (const [name, w, hgt] of [['390', 390, 800], ['320', 320, 640], ['820', 820, 1180]]) {
    await open(w, hgt);
    let g = await geo();
    // before the first move: the frog stands on 0, wiggles, a cue invites a drag, check is off
    let st = await state();
    ok(st.sel === '0' && st.invite && st.cue && st.checkOff, name + ': the frog starts on 0 with the invitation, check is off: ' + JSON.stringify(st));
    // the wiggle is a CSS animation: freeze it at its start (rest position) for the position check, and at its widest point (36%) for the overlap check
    const freeze = (ms) => page.evaluate((t) => document.querySelector('.line-svg').getAnimations({ subtree: true }).forEach((a) => { a.pause(); a.currentTime = t; }), ms);
    await freeze(0);
    ok(await page.evaluate(() => { const f = document.querySelector('.frog-box').getBoundingClientRect(); const t = document.querySelector('.tick[data-i="0"]').getBoundingClientRect(); return Math.abs(f.x + f.width / 2 - (t.x + t.width / 2)) < 2 && f.bottom <= t.top + 1; }), name + ': the frog stands right above tick 0');
    eq(await page.evaluate(() => document.querySelector('.frog-in').getAnimations().length), 1, name + ': the frog wiggles (CSS animation)');
    await freeze(576);
    eq(await text('.lp-ask'), 'הזיזי את הצפרדע למקום של 0.5 על הישר.', name + ': the line under the instruction');
    eq(await text('#instruction'), item0.instruction, name + ': the teacher instruction is unchanged');
    ok(await page.evaluate(() => { const c = document.querySelector('.lp-cue').getBoundingClientRect(); const o = document.querySelector('.chip-box').getBoundingClientRect(); const f = document.querySelector('.frog-box').getBoundingClientRect(); const sv = document.querySelector('.line-svg').getBoundingClientRect(); const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return !hit(c, o) && !hit(f, o) && !hit(c, f) && c.right <= sv.right && c.width > 90; }), name + ': the cue is visible and covers neither the chip nor the frog');
    ok(await page.$eval('.lp-cue', (e) => e.textContent.includes('גררי אותי') && e.textContent.includes('◀ ▶')), name + ': the cue text');
    await page.mouse.click(g.X(0), g.Y); await pause(250);
    st = await state();
    ok(st.sel === '0' && st.invite && st.cue && st.checkOff, name + ': a tap on the frog at 0 moves nothing: the cue stays, check stays off');
    eq(await text('[data-role="chip"]'), '0.5', name + ': the number to place is written on top');
    eq(await page.$$eval('.line-svg .mk', (a) => a.length), 0, name + ': no marker and no line from the chip');
    ok(g.sv.height >= 44, name + ': the touch area is at least 44px high (' + Math.round(g.sv.height) + ')');
    eq(await page.$eval('.line-svg', (e) => getComputedStyle(e).touchAction), 'pan-y', name + ': touch-action pan-y on the line (a vertical swipe scrolls the page)');
    const fsz = await page.$eval('.frog-box', (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; });
    ok(fsz[0] >= 44 && fsz[1] >= 44, name + ': the frog is at least 44px on screen: ' + fsz.join('x'));
    console.log('  [measure] lp ' + name + ': svg ' + Math.round(g.sv.width) + 'px wide, tick spacing ' + (Math.round(g.step * 10) / 10) + 'px, frog ' + fsz.join('x') + 'px');
    await checkScreen('lp before ' + name, item0);
    if (w !== 820) await lpShot('quiz003-lp-before-' + name);
    // drag with the mouse from the frog's side: the nearest tick lights up, the frog follows
    await page.mouse.move(g.X(0), g.Y); await page.mouse.down();
    await page.mouse.move(g.X(7) + 0.3 * g.step, g.Y, { steps: 6 });
    st = await state();
    ok(st.drag && st.hl.length === 1 && st.hl[0] === '7' && st.sel === '0' && st.checkOff && !st.cue && !st.invite, name + ': while dragging the nearest tick (7) is lit, nothing is placed yet: ' + JSON.stringify(st));
    if (w !== 820) await lpShot('quiz003-lp-drag-' + name);
    await page.mouse.up(); await pause(320);
    st = await state();
    ok(st.sel === '7' && st.hl.length === 0 && !st.drag && !st.checkOff && !st.cue && !st.invite, name + ': release snaps to tick 7, the light goes off, check is on: ' + JSON.stringify(st));
    // the frog never covers the number chip (ticks 8..12 are under it)
    for (const i of [8, 10, 12]) {
      await page.mouse.click(g.X(i), g.Y); await pause(320);
      const hit = await page.evaluate(() => { const a = document.querySelector('.frog-box').getBoundingClientRect(); const b = document.querySelector('.chip-box').getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; });
      ok(!hit, name + ': the frog on tick ' + i + ' does not cover the number chip');
    }
    // the frog is never clipped at 0 and at 2
    await page.mouse.click(g.X(0), g.Y); await pause(320);
    ok((await state()).sel === '0' && await frogInside(), name + ': the frog on 0 is not clipped');
    await page.mouse.click(g.X(20), g.Y); await pause(320);
    ok((await state()).sel === '20' && await frogInside(), name + ': the frog on 2 is not clipped');
    await checkScreen('lp at 2 ' + name, item0);
    // a tap hops to the nearest tick; check right
    await page.mouse.click(g.X(5), g.Y); await pause(320);
    eq((await state()).sel, '5', name + ': a tap hops to the nearest tick');
    await click('#check'); await page.waitForSelector('.fb.good'); await pause(300);
    st = await state();
    ok(st.hl.length === 1 && st.hl[0] === '5', name + ': a right answer turns its tick green');
    ok(await page.$eval('.frog-box', (e) => e.classList.contains('ok')), name + ': a right answer gives the frog a green frame');
    await checkScreen('lp correct ' + name, item0);
    if (w !== 820) await lpShot('quiz003-lp-correct-' + name);
    // locked after the answer
    await page.mouse.move(g.X(5), g.Y); await page.mouse.down(); await page.mouse.move(g.X(1), g.Y, { steps: 4 }); await page.mouse.up(); await pause(300);
    eq((await state()).sel, '5', name + ': after the answer the frog cannot be moved');
  }

  // the detailed interaction suite at 390
  await open(390, 800);
  {
    let g = await geo();
    // a finger moves in many small steps (puppeteer's touchMove is one jump, which Chrome may treat as a scroll)
    const cdp = await page.createCDPSession();
    const tStart = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    const tMove = async (x0, y0, x1, y1, n = 8) => { for (let k = 1; k <= n; k += 1) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * k) / n, y: y0 + ((y1 - y0) * k) / n }] }); await pause(16); } };
    const tEnd = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const dragTo = async (from, toX) => { await page.mouse.move(g.X(from), g.Y); await page.mouse.down(); await page.mouse.move(Math.max(1, Math.min(388, toX)), g.Y, { steps: 5 }); await page.mouse.up(); await pause(300); };
    // a touch tap on the frog does nothing; a vertical swipe does not move it; the slider says so
    const fb0 = await page.$eval('.frog-box', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.touchscreen.tap(fb0[0], fb0[1]); await pause(200);
    let st0 = await state();
    ok(st0.sel === '0' && st0.checkOff && st0.cue, 'a touch tap on the frog at 0 moves nothing');
    await tStart(g.X(10), g.rowY);
    await tMove(g.X(10), g.rowY, g.X(10) + 3, g.rowY + 90);
    st0 = await state();
    ok(st0.sel === '0' && !st0.drag && st0.hl.length === 0 && st0.cue, 'a vertical swipe does not move the frog: ' + JSON.stringify(st0));
    await tEnd(); await pause(250);
    st0 = await state();
    ok(st0.sel === '0' && st0.checkOff && st0.cue, 'after a vertical swipe nothing moved and check is off');
    eq(await page.$eval('.line-svg', (e) => [e.getAttribute('aria-valuemin'), e.getAttribute('aria-valuemax'), e.getAttribute('aria-valuenow'), e.getAttribute('aria-valuetext')]), ['0', '20', '0', 'הצפרדע ב-0, עוד לא הוזזה'], 'slider before the first move: min, max, 0, text');
    await page.mouse.click(g.X(9), g.Y); await pause(300);
    eq(await page.$eval('.line-svg', (e) => [e.getAttribute('aria-valuenow'), e.getAttribute('aria-valuetext')]), ['9', '0.9'], 'slider after placing: now and text');
    await dragTo(9, g.X(9) - 0.3 * g.step);
    eq((await state()).sel, '9', 'mouse: released between 8 and 9 (closer to 9) snaps to 9');
    await dragTo(9, g.X(2) + 0.3 * g.step);
    eq((await state()).sel, '2', 'mouse: released between 2 and 3 (closer to 2) snaps to 2');
    await dragTo(2, g.sv.x - 40);
    eq((await state()).sel, '0', 'mouse: dragged past the left end snaps to 0');
    await dragTo(0, g.sv.x + g.sv.width + 40);
    eq((await state()).sel, '20', 'mouse: dragged past the right end snaps to 2');
    // a drag may start anywhere on the line, not only on the frog
    await dragTo(13, g.X(16));
    eq((await state()).sel, '16', 'mouse: a drag that starts away from the frog works');
    // touch: drag and tap
    await page.touchscreen.touchStart(g.X(8), g.Y);
    await page.touchscreen.touchMove(g.X(3) + 2, g.Y);
    let st = await state();
    ok(st.drag && st.hl.join() === '3', 'touch: dragging lights the nearest tick (3): ' + JSON.stringify(st));
    await page.touchscreen.touchEnd(); await pause(300);
    eq((await state()).sel, '3', 'touch: release snaps to 3');
    g = await geo(); // the page may have scrolled since
    // a held touch drag lifts the frog well above the finger, with a stem down to the lit tick
    await tStart(g.X(8), g.rowY);
    await tMove(g.X(8), g.rowY, g.X(11), g.rowY);
    const lift = await page.evaluate(() => { const f = document.querySelector('.frog-box').getBoundingClientRect(); const t = document.querySelector('.tick.hl'); const tr = t && t.getBoundingClientRect(); const sm = document.querySelector('.drag-stem'); return { frogBottom: f.bottom, hlTop: tr ? tr.top : null, hlH: tr ? tr.height : null, hl: t ? t.dataset.i : null, stem: sm.getAttribute('visibility'), hlStroke: t ? getComputedStyle(t).stroke : null }; });
    ok(lift.frogBottom <= g.rowY - 40, 'touch drag: the frog is at least 40px above the finger (bottom ' + Math.round(lift.frogBottom) + ' vs finger ' + Math.round(g.rowY) + ')');
    ok(lift.stem === 'visible' && lift.hl === '11', 'touch drag: a stem and the lit tick 11: ' + JSON.stringify(lift));
    ok(lift.hlH >= 30 && lift.hlStroke === 'rgb(31, 157, 98)', 'touch drag: the lit tick is tall and green');
    await lpShot('quiz003-lp-touchdrag-390');
    await tEnd(); await pause(300);
    eq((await state()).sel, '11', 'touch: release after the lifted drag snaps to 11');
    ok(await page.$eval('.drag-stem', (e) => e.getAttribute('visibility')) === 'hidden', 'the stem is gone after release');
    await page.touchscreen.tap(g.X(15), g.Y); await pause(300);
    eq((await state()).sel, '15', 'touch: a tap hops to 15');
    // arrows
    await click('.arrow-btn[data-dir="right"]'); eq((await state()).sel, '16', 'arrow right: one tick');
    await clickN('.arrow-btn[data-dir="left"]', 2); eq((await state()).sel, '14', 'arrow left x2: two ticks');
    await clickN('.arrow-btn[data-dir="left"]', 16); eq((await state()).sel, '0', 'arrow left stops at 0');
    await clickN('.arrow-btn[data-dir="right"]', 22); eq((await state()).sel, '20', 'arrow right stops at 2');
    // keyboard: the line is a slider
    eq(await page.$eval('.line-svg', (e) => [e.getAttribute('role'), e.getAttribute('tabindex')]), ['slider', '0'], 'keyboard: the line is a focusable slider');
    await page.evaluate(() => document.querySelector('.line-svg').focus());
    await page.keyboard.press('ArrowLeft'); eq((await state()).sel, '19', 'keyboard: left arrow = one tick left');
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
    eq((await state()).sel, '20', 'keyboard: right arrow, stops at 2');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
    eq((await state()).sel, '18', 'keyboard: two lefts from 2 = 18');
    // long press on an arrow repeats, release stops
    await page.mouse.click(g.X(0), g.Y); await pause(300);
    const rb = await (await page.$('.arrow-btn[data-dir="right"]')).boundingBox();
    await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2); await page.mouse.down();
    await pause(1370);
    await page.mouse.up();
    const held = Number((await state()).sel);
    ok(held >= 4 && held <= 8, 'long press on the right arrow repeats (about every 180ms after 400ms): reached ' + held);
    await pause(500);
    eq(Number((await state()).sel), held, 'the repeat stops on release');
    await page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2); await pause(100);
    eq(Number((await state()).sel), held + 1, 'a short tap is exactly one hop');
    // check stays off after a hint until the answer changes (and round.js still works with the frog)
    const wrongTick = item0.t + 2;
    await page.mouse.click(g.X(wrongTick), g.Y); await pause(300);
    await click('#check'); await page.waitForSelector('.fb.hint');
    ok(await page.$eval('#check', (b) => b.disabled), 'lp: check is off after the hint');
    await page.evaluate(() => document.querySelector('.line-svg').focus());
    await page.keyboard.press('ArrowLeft'); await pause(100);
    ok(!(await page.$eval('#check', (b) => b.disabled)), 'lp: a keyboard move turns check on again');
  }

  // the first move by arrow or key: right moves and turns check on; left at 0 moves nothing (check stays off)
  for (const [dir, want, off] of [['right', '1', false], ['left', '0', true]]) {
    await open(390, 800);
    await click('.arrow-btn[data-dir="' + dir + '"]');
    const st = await state();
    ok(st.sel === want && st.checkOff === off && st.cue === off, 'the ' + dir + ' arrow from the start: tick ' + want + ', check ' + (off ? 'off, cue stays' : 'on, cue gone') + ': ' + JSON.stringify(st));
  }
  for (const [key, want, off] of [['ArrowRight', '1', false], ['ArrowLeft', '0', true]]) {
    await open(390, 800);
    await page.evaluate(() => document.querySelector('.line-svg').focus());
    await page.keyboard.press(key);
    const st = await state();
    ok(st.sel === want && st.checkOff === off && st.cue === off, key + ' from the start: tick ' + want + ', check ' + (off ? 'off' : 'on') + ': ' + JSON.stringify(st));
  }
  // the cue and the wiggle never come back after the first move, even when the frog returns to 0
  await open(390, 800);
  {
    const g = await geo();
    await page.mouse.click(g.X(6), g.Y); await pause(300);
    await page.mouse.click(g.X(0), g.Y); await pause(300);
    const st = await state();
    ok(st.sel === '0' && !st.cue && !st.invite && !st.checkOff, 'back on 0 after a move: no cue, no wiggle, check on');
  }
  // reduced motion: the wiggle is off but the cue is still there
  await open(390, 800);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await open(390, 800);
  eq(await page.evaluate(() => document.querySelector('.line-svg').getAnimations({ subtree: true }).length), 0, 'reduced motion: no wiggle');
  ok((await state()).cue, 'reduced motion: the cue is still shown');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  // reduced motion: no hop animation; normal motion: a hop animation exists right after a tap
  await open(390, 800);
  {
    const g = await geo();
    await page.evaluate(() => { window.__anim = 0; const f = document.querySelector('.frog'); const o = f.animate.bind(f); f.animate = (...a) => { window.__anim += 1; return o(...a); }; });
    await page.mouse.click(g.X(8), g.Y);
    ok(await page.evaluate(() => window.__anim) >= 1, 'normal motion: the tap makes the frog hop (a hop animation is started)');
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await pause(320);
    await page.mouse.click(g.X(12), g.Y);
    eq(await page.evaluate(() => document.querySelector('.frog').getAnimations().length), 0, 'reduced motion: the frog does not animate');
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  }
  // practice round: the same widget, destroyed cleanly when the round is left (no page errors)
  await go('#/');
  await page.waitForSelector('.stations');
  await page.setViewport(phone);
}

console.log('QUIZ-004: the word-problem exercise is entered box by box');
{
  const savedRaw = await page.evaluate(() => localStorage.getItem('tenths.v1'));
  const fresh = async (seed, vp = phone) => {
    await page.setViewport(vp);
    await page.goto(BASE + `?seed=${seed}`, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.removeItem('tenths.v1'));
    await startStation('problems', '#start-practice');
  };
  const seedOf = (op) => { for (let s = 300; s < 500; s += 1) { const it = practiceRound('problems', s, { level: 1 })[0]; if (it.op === op) return [s, it]; } throw new Error('no seed'); };
  const [subSeed, sub] = seedOf('-');
  const [addSeed, add] = seedOf('+');
  const boxes = () => page.$$eval('.pbox', (a) => a.map((e) => ({ t: e.textContent, active: e.classList.contains('active'), good: e.classList.contains('good'), bad: e.classList.contains('bad'), off: e.disabled })));
  const activeK = async () => (await boxes()).findIndex((b) => b.active);
  const guide = () => page.$eval('[data-role="guide"]', (e) => (e.hidden ? '' : e.textContent.trim()));
  const shown = (sel) => page.$eval(sel, (e) => !e.hidden && getComputedStyle(e).display !== 'none');
  const checkOff = () => page.$eval('#check', (b) => b.disabled);
  const hintPlain = () => plainOf('.fb.hint .fb-text');
  const t = (v) => (typeof v === 'number' ? fmt(v) : v);

  for (const [name, vp] of [['390', phone], ['320', { ...phone, width: 320, height: 640 }]]) {
    await fresh(subSeed, vp);
    eq(await text('#instruction'), sub.instruction, name + ': heading');
    eq(await page.$$eval('.chip', (a) => a.length), 0, name + ': no number chips any more');
    eq(await page.$$eval('.pbox', (a) => a.length), 4, name + ': four boxes');
    eq((await boxes()).map((b) => b.t), ['', '?', '', ''], name + ': nothing is filled in for her');
    eq([await activeK(), await guide()], [0, 'כתבי את המספר הראשון בתרגיל.'], name + ': step 1');
    ok(await shown('.pad-wrap') && !(await shown('[data-role="opbtns"]')), name + ': step 1 shows the keypad');
    ok(await checkOff(), name + ': check is off');
    await ltrOrder(['.pbox[data-k="0"]', '.pbox[data-k="1"]', '.pbox[data-k="2"]', '.pbox[data-k="3"]'], name + ': the boxes run left to right');
    await checkScreen(name + ' guided 1', sub);
    await shot('quiz004-problem-1-' + name);
    await typePad(fmt(sub.a));
    eq([await activeK(), await guide()], [1, 'חיבור או חיסור? בחרי סימן.'], name + ': step 2 after a number with its tenths digit');
    ok(!(await shown('.pad-wrap')) && (await shown('[data-role="opbtns"]')), name + ': step 2 shows the two sign buttons instead of the keypad');
    eq(await page.$$eval('.op-big', (a) => a.map((e) => e.textContent.trim())), ['+מחברים', '−מחסרים'], name + ': the sign buttons are named');
    await ltrOrder(['.op-big[data-op="+"] .num', '.op-big[data-op="+"] span[dir="rtl"]'], name + ': the sign comes before its word, on the left');
    await checkScreen(name + ' guided 2', sub);
    await shot('quiz004-problem-2-' + name);
    await click('.sign-btn[data-op="-"]');
    eq([await activeK(), await guide(), (await boxes())[1].t], [2, 'כתבי את המספר השני.', '−'], name + ': step 3 after the sign');
    await checkScreen(name + ' guided 3', sub);
    await shot('quiz004-problem-3-' + name);
    await typePad(fmt(sub.b));
    eq([await activeK(), await guide()], [3, 'כמה יוצא? כתבי את התוצאה.'], name + ': step 4');
    ok(await checkOff(), name + ': check is off until all four are full');
    await typePad(fmt(sub.r));
    ok(!(await checkOff()), name + ': check is on when all four are full');
    eq((await boxes()).map((b) => b.t), [fmt(sub.a), '−', fmt(sub.b), fmt(sub.r)], name + ': the exercise');
    await checkScreen(name + ' guided 4', sub);
    await shot('quiz004-problem-4-' + name);
  }

  // editing: a tap on any box edits it; backspace on an empty box goes back
  await fresh(subSeed);
  await typePad(fmt(sub.a)); await click('.sign-btn[data-op="-"]'); await typePad(fmt(sub.b)); await typePad(fmt(sub.r));
  await click('.pbox[data-k="0"]');
  eq([await activeK(), (await boxes())[0].t], [0, fmt(sub.a)], 'a tap on a filled box makes it the active one');
  for (let i = 0; i < 3; i += 1) await click('.key[data-k="back"]');
  eq([(await boxes())[0].t, await checkOff()], ['', true], 'deleting a number empties its box and check goes off');
  await typePad(fmt(sub.a));
  eq(await activeK(), 0, 'nothing else is empty: the cursor stays on the box she fixed');
  await click('.pbox[data-k="2"]');
  for (let i = 0; i < 3; i += 1) await click('.key[data-k="back"]');
  eq([await activeK(), (await boxes())[2].t], [2, ''], 'box 3 is empty');
  await click('.key[data-k="back"]');
  eq([await activeK(), await guide()], [1, 'חיבור או חיסור? בחרי סימן.'], 'backspace on an empty box goes back to the sign');
  await click('.sign-btn[data-op="-"]');
  eq(await activeK(), 2, 'choosing the sign again moves on to the next empty box');
  await typePad(fmt(sub.b));
  ok(!(await checkOff()), 'all four are full again');
  await click('.pbox[data-k="3"]');
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Backspace');
  eq([(await boxes())[3].t, await checkOff()], ['', true], 'the keyboard Backspace works too');
  for (const c of fmt(sub.r)) await page.keyboard.press(c);
  eq([(await boxes())[3].t, await checkOff()], [fmt(sub.r), false], 'and so do the digit keys');

  // every kind of mistake: its hint, its colours; subtraction only with the bigger number first
  const cases = [
    ['sign', { n1: sub.a, op: '+', n2: sub.b, res: fmt(sub.a + sub.b) }],
    ['operands', { n1: sub.a, op: '-', n2: sub.b === 1 ? 2 : sub.b - 1, res: fmt(sub.a - (sub.b === 1 ? 2 : sub.b - 1)) }],
    ['order', { n1: sub.b, op: '-', n2: sub.a, res: fmt(sub.r) }],
    ['result', { n1: sub.a, op: '-', n2: sub.b, res: fmt(sub.r + 1) }],
  ];
  const HINTS = { sign: 'בדקי: חיבור או חיסור? כשמחפשים מה נשאר, מחסרים.', operands: 'בדקי שוב את המספרים שבסיפור.', order: 'בחיסור מתחילים מהמספר הגדול.', result: 'התרגיל נכון! בדקי שוב את החישוב.' };
  for (const [kind, a] of cases) {
    await fresh(subSeed);
    await enter(sub, a, 0);
    await click('#check');
    await page.waitForSelector('.fb.hint');
    const r = evaluate(sub, a, 0);
    eq(r.kind, kind, kind + ': the engine kind');
    eq(await hintPlain(), HINTS[kind], kind + ': the hint');
    eq((await boxes()).map((b) => (b.good ? 'good' : b.bad ? 'bad' : 'idle')), r.marks.map((m) => (m ? 'good' : 'bad')), kind + ': right boxes green, wrong ones red');
    ok(await checkOff(), kind + ': check is off after the hint');
    eq(await activeK(), r.marks.findIndex((m) => !m), kind + ': the cursor waits on the first wrong box');
    if (kind === 'sign') {
      eq(await guide(), 'חיבור או חיסור? בחרי סימן.', 'the wrong sign: the guide asks for the sign again');
      await shot('quiz004-problem-hint-390');
      await checkScreen('guided hint', sub);
      await page.setViewport({ ...phone, width: 320, height: 640 }); await pause(150);
      await shot('quiz004-problem-hint-320');
      await checkScreen('guided hint 320', sub);
      await page.setViewport(phone);
      const before = await boxes();
      await click('.pbox[data-k="0"]').catch(() => {});
      eq((await boxes()).map((b) => b.t), before.map((b) => b.t), 'a green box cannot be edited');
      await click('.sign-btn[data-op="-"]'); // fix the sign; the result still has to be fixed
      eq((await boxes())[1].bad, false, 'a new sign takes the red away');
      await click('.pbox[data-k="3"]');
      await click('.key[data-k="back"]'); // one ⌫ clears a red box
      eq((await boxes())[3].t, '', 'one ⌫ clears the red result box');
      await typePad(fmt(sub.r));
      ok(!(await checkOff()), 'check is on after the change');
      await click('#check');
      await page.waitForSelector('.fb.good');
      eq((await boxes()).map((b) => b.good), [true, true, true, true], 'a right answer: all four boxes green');
      ok(await page.$eval('.part2', (e) => !e.hidden) === false, 'the sentence part comes after "next"');
      await click('#next');
      ok(await page.$eval('.part2', (e) => !e.hidden), 'then the sentence part (3 sentences)');
      eq(await page.$$eval('.part2 .opt', (a) => a.length), 3, 'three sentences');
    }
    if (kind === 'result') { // a second wrong answer shows the whole exercise
      await click('.pbox[data-k="3"]');
      for (let i = 0; i < 3; i += 1) await click('.key[data-k="back"]');
      await typePad(fmt(sub.r + 2));
      await click('#check');
      await page.waitForSelector('.fb.reveal');
      eq((await boxes()).map((b) => b.t), [fmt(sub.a), '−', fmt(sub.b), fmt(sub.r)], 'the second wrong answer: the whole exercise is shown');
      eq((await boxes()).map((b) => b.good), [true, true, true, true], 'the solution is green');
      eq(await plainOf('.fb.reveal .fb-text'), textOf(explain(sub, null, 0)), 'the explanation');
    }
  }
  // addition: both orders are right
  for (const [x, y] of [[add.a, add.b], [add.b, add.a]]) {
    await fresh(addSeed);
    await enter(add, { n1: x, op: '+', n2: y, res: fmt(add.r) }, 0);
    await click('#check');
    await page.waitForSelector('.fb.good');
    eq((await boxes()).map((b) => b.good), [true, true, true, true], `addition ${fmt(x)} + ${fmt(y)} is right`);
  }
  // a badly written number is not an attempt
  await fresh(addSeed);
  await page.keyboard.type('.'); await page.keyboard.type('5');
  await click('.pbox[data-k="1"]'); await click('.sign-btn[data-op="+"]');
  await typePad('0.1'); await typePad('0.2');
  await click('#check');
  await page.waitForSelector('.fb.note');
  eq(await page.$eval('.fb.note .fb-text', (e) => e.textContent.trim()), FORMAT_NOTES['leading-dot'], 'a number written as .5 gets a format note, not a try');
  if (savedRaw === null) await page.evaluate(() => localStorage.removeItem('tenths.v1')); else await page.evaluate((v) => localStorage.setItem('tenths.v1', v), savedRaw);
}

console.log('QUIZ-004: levels in practice (badge, round head, summary, rule, memory, no repeats, saved across a reload)');
{
  const savedRaw = await page.evaluate(() => localStorage.getItem('tenths.v1'));
  const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1') || '{}'));
  const round = async (id, seed, wrongFirst, { vp = phone, shotName = null } = {}) => {
    await page.setViewport(vp);
    await page.goto(BASE + `?seed=${seed}`, { waitUntil: 'networkidle2' });
    const items = await practiceNow(id, seed);
    await startStation(id, '#start-practice');
    const level = (await store()).stations?.[id]?.level || 1;
    eq(await text('#level-tag'), `רמה ${level}`, `${id} round head shows the level`);
    eq(await text('#progress'), `שאלה 1 מתוך ${items.length}`, `${id} progress text is unchanged`);
    eq(await page.$eval('#q', (e) => e.dataset.key), items[0].key, `${id} the first question is the one the engine draws for level ${level}`);
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (i < wrongFirst) { await enter(item, wrongFor(item, 0)); await click('#check'); await page.waitForSelector('.fb.hint'); }
      await enter(item, solution(item)); await click('#check'); await page.waitForSelector('.fb.good'); await click('#next');
    }
    await page.waitForSelector('#score');
    if (shotName) await shot(shotName);
    return items;
  };
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.setItem('tenths.v1', JSON.stringify({ v: 1, stations: { compare: { stars: 3, bestPct: 100 } }, mock: { best: 0, stars: 0 }, lessons: {} }))); // old data: no level, no history
  await openIntro('compare');
  eq(await text('#level-badge'), 'רמה 1 מתוך 3●○○', 'old data without a level: level 1');
  await page.evaluate(() => localStorage.removeItem('tenths.v1'));
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await openIntro('compare');
  eq(await page.$eval('#level-badge', (e) => e.firstChild.textContent), 'רמה 1 מתוך 3', 'the intro shows the level');
  await checkScreen('intro with a level badge');
  await shot('quiz004-intro-level-390');
  ok((await text('#start-practice')).startsWith('תרגול נוסף'), 'the practice button still starts with its name');

  // 8 of 8 on the first try: up
  const r1 = await round('compare', 701, 0);
  eq(await text('#level-msg'), 'כל הכבוד! עלית לרמה 2!', 'level up message');
  await checkScreen('summary with a level message');
  await shot('quiz004-summary-up-390');
  await page.setViewport({ ...phone, width: 320, height: 640 }); await pause(150);
  await shot('quiz004-summary-up-320');
  await page.setViewport(phone);
  let d = await store();
  eq([d.stations.compare.level, d.recent.compare], [2, r1.map((i) => i.key)], 'saved: level 2 and the 8 keys of the round');
  await page.reload({ waitUntil: 'networkidle2' });
  await openIntro('compare');
  eq(await page.$eval('#level-badge', (e) => e.firstChild.textContent), 'רמה 2 מתוך 3', 'the level survives a reload');
  await shot('quiz004-intro-level2-390');
  await page.setViewport({ ...phone, width: 320, height: 640 }); await pause(150);
  await checkScreen('intro level badge 320');
  await shot('quiz004-intro-level-320');
  await page.setViewport(phone);

  // level 2: the next questions are new; 6 of 8 stays
  const r2 = await round('compare', 702, 2);
  ok(r2.every((i) => !r1.some((j) => j.key === i.key)), 'no question of the last round comes back');
  eq(await text('#level-msg'), 'נשארים ברמה 2 — עוד סבב ותעלי.', '6 of 8 stays');
  d = await store();
  eq([d.stations.compare.level, d.recent.compare.length, d.recent.compare.slice(-8)], [2, 16, r2.map((i) => i.key)], 'level 2 kept, 16 keys remembered');
  // fewer than 5 of 8: down
  const r3 = await round('compare', 703, 4);
  ok(r3.every((i) => !r2.some((j) => j.key === i.key)), 'no question of the last round comes back (3)');
  eq(await text('#level-msg'), 'חוזרים לרמה 1 כדי להתאמן.', '4 of 8 goes down');
  d = await store();
  eq([d.stations.compare.level, d.recent.compare.length], [1, 16], 'level 1, still at most 16 keys');
  // level 1 cannot go lower
  await round('compare', 704, 4);
  eq(await text('#level-msg'), 'נשארים ברמה 1 — עוד סבב ותעלי.', 'level 1 stays at 1');
  eq((await store()).stations.compare.level, 1, 'no level below 1');
  // level 3: the top
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('tenths.v1')); d.stations.compare.level = 3; localStorage.setItem('tenths.v1', JSON.stringify(d)); });
  await round('compare', 705, 0);
  eq(await text('#level-msg'), 'את ברמה הכי גבוהה!', 'level 3 with 8 of 8');
  eq((await store()).stations.compare.level, 3, 'no level above 3');
  // the other stations have their own level; the worksheet and the mock test do not use or move it
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('tenths.v1')).stations.words?.level ?? 1), 1, 'another station is still at level 1');
  await openIntro('compare');
  await click('#start-sheet'); await page.waitForSelector('#instruction');
  ok(!(await has('#level-tag')), 'the worksheet round has no level tag');
  await go('#/');
  await go('#/s/mock', '#start-mock'); await click('#start-mock'); await page.waitForSelector('#instruction');
  ok(!(await has('#level-tag')), 'the mock test has no level tag');
  eq((await store()).stations.compare.level, 3, 'sheet and mock leave the level alone');
  await go('#/');
  if (savedRaw === null) await page.evaluate(() => localStorage.removeItem('tenths.v1')); else await page.evaluate((v) => localStorage.setItem('tenths.v1', v), savedRaw);
}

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
        if (item.type === 'lp' && !wrongIt) eq(await frogAt(), String(ans), 'mock lp: the frog stands on the answer tick');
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

console.log('listen button (words station): Avri recordings, practice only, never before an n2w answer');
{
  // every recording the button can ask for exists and is a real mp3 (served by the static server)
  const missing = [];
  for (let t = 1; t <= 59; t += 1) {
    if (t % 10 === 0) continue;
    const r = await fetch(`${BASE}audio/w${String(t).padStart(2, '0')}.mp3`);
    const len = Number(r.headers.get('content-length') || (await r.arrayBuffer()).byteLength);
    if (r.status !== 200 || len < 2000) missing.push(t);
  }
  eq(missing, [], 'all 54 recordings are served and not empty');
  const fakeAudio = () => {
    window.__played = [];
    window.__paused = 0;
    window.Audio = class {
      constructor(src) { this.src = src; }
      play() { window.__played.push(this.src.replace(/^.*\/audio\//, 'audio/')); return Promise.resolve(); }
      pause() { window.__paused += 1; }
    };
  };
  const fileOf = (t) => `audio/w${String(t).padStart(2, '0')}.mp3`;
  const openPractice = async (p) => {
    await p.goto(BASE + '#/s/words', { waitUntil: 'networkidle2' });
    await p.waitForFunction(() => document.querySelector('#lesson-skip') || document.querySelector('#start-practice'), { timeout: 5000 });
    if (await p.$('#lesson-skip')) await p.click('#lesson-skip');
    await p.waitForSelector('#start-practice');
    await p.click('#start-practice');
    await p.waitForSelector('#instruction');
  };
  const p3 = await browser.newPage();
  const errs = [];
  p3.on('pageerror', (e) => errs.push(e.message));
  await p3.evaluateOnNewDocument(fakeAudio);
  await p3.setViewport(phone);
  await openPractice(p3);
  const seen = { w2n: 0, n2w: 0 };
  const visibleSpeak = () => p3.$$eval('.speak-btn', (a) => a.filter((b) => !b.hidden && b.offsetParent).length);
  for (let i = 0; i < 8; i += 1) {
    const type = await p3.$eval('#instruction', (e) => e.dataset.type);
    const shown = await p3.$eval('[data-role="prompt"]', (e) => e.textContent.trim());
    if (type === 'w2n') {
      seen.w2n += 1;
      const t = await p3.$eval('.prompt-row .speak-btn', (b) => Number(b.dataset.t));
      eq(shown, phrase(t), `w2n: the button belongs to the words on screen (${shown})`);
      eq(await visibleSpeak(), 1, `w2n ${shown}: one listen button next to the words`);
      await p3.click('.prompt-row .speak-btn');
      eq(await p3.evaluate(() => window.__played.at(-1)), fileOf(t), `w2n ${shown}: plays its recording`);
      for (const k of ['0', '.', '1']) await p3.click(`.key[data-k="${k}"]`);
    } else {
      eq(type, 'n2w', 'words practice has only w2n / n2w');
      seen.n2w += 1;
      eq(await visibleSpeak(), 0, `n2w ${shown}: no listen button before answering`);
      await p3.click('.tile-pool .tile');
    }
    for (let k = 0; k < 3 && !(await p3.$('#next')); k += 1) { await p3.click('#check'); await pause(60); if (!(await p3.$('#next'))) await nudge(p3); }
    if (type === 'n2w') {
      eq(await visibleSpeak(), 1, `n2w ${shown}: listen button after the question is over`);
      await p3.click('#feedback .speak-btn');
      eq(await p3.evaluate(() => window.__played.at(-1)), fileOf(Math.round(Number(shown) * 10)), `n2w ${shown}: plays the recording of that number`);
    }
    const pausedBefore = await p3.evaluate(() => window.__paused);
    await p3.click('#next');
    await pause(80);
    ok(await p3.evaluate(() => window.__paused) > pausedBefore, `next question stops the reading (${type})`);
    if (!(await p3.$('#instruction'))) break;
  }
  ok(seen.w2n > 0 && seen.n2w > 0, `both directions were met (${JSON.stringify(seen)})`);
  // the mock test: no listen buttons at all
  await p3.goto(BASE + '#/s/mock', { waitUntil: 'networkidle2' });
  await p3.waitForSelector('#start-mock');
  await p3.click('#start-mock');
  await p3.waitForSelector('#instruction');
  ok(['w2n', 'n2w'].includes(await p3.$eval('#instruction', (e) => e.dataset.type)), 'mock starts with a words question');
  eq(await p3.$$eval('.speak-btn', (a) => a.length), 0, 'mock: no listen button');
  await p3.close();
  eq(errs, [], 'no page errors with the listen button');
  // a real (headless) browser without any Hebrew voice still shows the button: it plays a file, not the device voice
  const p4 = await browser.newPage();
  await p4.setViewport(phone);
  await openPractice(p4);
  let metW2n = false;
  for (let i = 0; i < 8; i += 1) {
    if (await p4.$eval('#instruction', (e) => e.dataset.type) === 'w2n') { metW2n = true; break; }
    await p4.click('.tile-pool .tile');
    for (let k = 0; k < 3 && !(await p4.$('#next')); k += 1) { await p4.click('#check'); await pause(60); if (!(await p4.$('#next'))) await nudge(p4); }
    await p4.click('#next'); await pause(80);
  }
  ok(metW2n, 'real-audio run met a w2n question');
  eq(await p4.$$eval('.prompt-row .speak-btn', (a) => a.filter((b) => getComputedStyle(b).display !== 'none').length), 1, 'the listen button shows without any device voice');
  await p4.close();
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
