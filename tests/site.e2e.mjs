// Hub and subject pages in a real browser: node tests/site.e2e.mjs [hub-url]
// Without a url it serves the repo on port 5187. With a url (e.g. the live site) it only reads that site.
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';
import { SUBJECTS } from '../site/catalog.js';

let base = process.argv[2];
let server = null;
if (!base) { server = await serve(5187); base = 'http://localhost:5187/'; }
if (!base.endsWith('/')) base += '/';
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed += 1; else { failures.push(m); console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.location()?.url || '') && !(m.location()?.url || '').includes('/assets/island-')) problems.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/assets/island-') && !r.url().includes('favicon')) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

const texts = (sel) => page.$$eval(sel, (a) => a.map((x) => x.textContent.trim()));
const noScroll = async (label) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no horizontal scroll`);

// ---- hub
console.log('hub');
await page.goto(base, { waitUntil: 'networkidle2' });
await page.waitForSelector('#subjects a.card');
eq(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]), ['he', 'rtl'], 'hub lang/dir');
eq(await page.title(), 'בית הספר של יובל', 'hub title');
eq(await texts('h1'), ['בית הספר של יובל'], 'hub h1');
eq(await texts('#subjects a.card'), SUBJECTS.map((s) => s.title), 'hub cards from the catalog');
eq(await page.$$eval('#subjects a.card', (a) => a.map((x) => x.getAttribute('href'))), SUBJECTS.map((s) => `subjects/${s.id}/`), 'hub hrefs');
eq(await page.$$eval('#subjects a.card', (a) => a.map((x) => x.style.background.includes('rgb'))), SUBJECTS.map(() => true), 'cards are coloured');
await noScroll('hub');

// ---- math page
console.log('math page');
await page.goto(base + 'subjects/math/', { waitUntil: 'networkidle2' });
await page.waitForSelector('#units a.unit');
eq(await page.title(), 'מתמטיקה – בית הספר של יובל', 'math page title');
eq(await texts('h1'), ['מתמטיקה'], 'math h1');
const math = SUBJECTS.find((s) => s.id === 'math');
eq(await page.$$eval('#units a.unit', (a) => a.length), 3, 'math has exactly 3 cards');
eq(await texts('#units .unit-title'), math.units.map((u) => u.title), 'math cards in catalog order');
eq(await texts('#units .unit-date'), ['28.12.2026', '3.12.2026'], 'the two quizzes have a date');
eq(await page.$$eval('#units a.unit', (a) => a.map((x) => x.getAttribute('href'))), ['fractions-mixed/', 'decimals-tenths/', 'exam-nov/'], 'unit hrefs');
eq(await page.$eval('#all-subjects', (a) => a.getAttribute('href')), '../../', 'back link');
await noScroll('math page');

// each card opens its game
for (const [unit, ready] of [['fractions-mixed', '.stations'], ['decimals-tenths', '.stations'], ['exam-nov', '.start']]) {
  await page.goto(base + 'subjects/math/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('#units a.unit');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click(`a.unit[data-unit="${unit}"]`)]);
  ok(page.url().endsWith(`/subjects/math/${unit}/`), `${unit} card goes to ${page.url()}`);
  await page.waitForSelector(ready, { timeout: 15000 });
  ok(true, `${unit} game shows ${ready}`);
}

// back to the hub
await page.goto(base + 'subjects/math/', { waitUntil: 'networkidle2' });
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#all-subjects')]);
eq(page.url(), base, 'back goes to the hub');
await page.waitForSelector('#subjects a.card');

// hub card -> math page
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('a[data-subject="math"]')]);
ok(page.url().endsWith('/subjects/math/'), 'hub card opens the math page');

// ---- tora page
console.log('tora page');
await page.goto(base + 'subjects/tora/', { waitUntil: 'networkidle2' });
await page.waitForSelector('#units a.unit');
eq(await page.title(), 'תורה – בית הספר של יובל', 'tora page title');
eq(await texts('h1'), ['תורה'], 'tora h1');
eq(await texts('#units .unit-title'), ['מסע במדבר'], 'tora has one card');
eq(await page.$$eval('#units .unit-date', (a) => a.length), 0, 'tora card has no date line');
eq(await page.$eval('#units a.unit', (a) => a.getAttribute('href')), 'midbar/', 'tora card href');
eq(await page.$eval('#all-subjects', (a) => a.getAttribute('href')), '../../', 'tora back link');
await noScroll('tora page');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('a.unit[data-unit="midbar"]')]);
ok(page.url().endsWith('/subjects/tora/midbar/'), 'midbar card goes to ' + page.url());
await page.waitForSelector('#app *', { timeout: 15000 });
ok(true, 'midbar game rendered');
await page.goto(base + 'subjects/tora/', { waitUntil: 'networkidle2' });
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#all-subjects')]);
eq(page.url(), base, 'tora back goes to the hub');
await page.waitForSelector('#subjects a.card');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('a[data-subject="tora"]')]);
ok(page.url().endsWith('/subjects/tora/'), 'hub card opens the tora page');

// ---- unknown subject and empty subject, through the same render function
console.log('not found and empty');
await page.goto(base + 'subjects/math/', { waitUntil: 'networkidle2' });
await page.waitForSelector('#units');
const edge = await page.evaluate(async () => {
  const m = await import(new URL('../../site/render.js', location.href).href);
  m.renderSubject('does-not-exist');
  const notFound = { text: document.getElementById('not-found')?.textContent, title: document.getElementById('title')?.textContent, back: document.getElementById('all-subjects')?.getAttribute('href') };
  m.renderSubject('x', document.body, [{ id: 'x', title: 'ריק', color: '#000000', units: [] }]);
  const empty = { text: document.getElementById('no-units')?.textContent, title: document.getElementById('title')?.textContent };
  return { notFound, empty };
});
eq(edge.notFound.title, 'המקצוע לא נמצא', 'unknown subject title');
eq(edge.notFound.back, '../../', 'unknown subject link to the hub');
ok(Boolean(edge.notFound.text), 'unknown subject has an explanation');
eq(edge.empty, { text: 'עוד אין כאן משחקים', title: 'ריק' }, 'subject without units');

await browser.close();
server?.close();
console.log(`\n${passed} checks passed, ${failures.length} failed, ${problems.length} page problems`);
if (problems.length) console.log(problems.slice(0, 20).join('\n'));
process.exit(failures.length || problems.length ? 1 : 0);
