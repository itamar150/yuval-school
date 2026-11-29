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

async function startStation(id, button) {
  await go(`#/s/${id}`, button);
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
eq(await plainOf('#reminder'), REMINDER_PLAIN, 'reminder text');
ok(await page.$eval('#reminder .frac-n', (e) => e.getBoundingClientRect().y) < await page.$eval('#reminder .frac-d', (e) => e.getBoundingClientRect().y), 'reminder fraction is stacked');
await checkScreen('intro');
await shot('intro');
ok((await text('#start-sheet')).startsWith('דף העבודה של המורה'), 'sheet button');
ok((await text('#start-practice')).startsWith('תרגול נוסף'), 'practice button');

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
