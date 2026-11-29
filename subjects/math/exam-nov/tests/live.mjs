// Smoke test against a deployed URL: node tests/live.mjs https://example.web.app/
// Uses the real cloud: it creates one real journey code.
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const url = process.argv[2];
if (!url) { console.error('usage: node tests/live.mjs <url>'); process.exit(2); }
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const watch = (page, name) => {
  page.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/assets/island-')) problems.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
};
const phone = { width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

const steps = [];
const page = await browser.newPage();
watch(page, 'device A');
await page.setViewport(phone);
await page.goto(url, { waitUntil: 'networkidle2' });
await page.waitForSelector('.start');
steps.push('start screen');
await page.click('.char-card[data-char="wizard"]');
await page.click('#go');
await page.waitForSelector('.modal .code-big', { timeout: 15000 });
const code = (await page.$eval('.modal .code-big', (el) => el.textContent)).trim();
steps.push(`journey code ${code}`);
await page.click('.modal .btn.primary');
await page.waitForSelector('.map-view.three canvas', { timeout: 20000 });
steps.push('3D map');
await pause(1500);
// a new player starts in the exam world, at its first station
await page.click('.marker[data-id="101"]');
await page.click('[data-play]');
await page.waitForSelector('.mission');
if (await page.$('#learn:not([hidden]) #learn-go')) await page.click('#learn-go');
const q = await page.evaluate(() => { const x = window.__mq.question; return { type: x.type, answer: x.answer }; });
if (q.type === 'number' || q.type === 'choice') {
  if (q.type === 'number') await page.type('#ans', String(q.answer));
  else await page.click(`.opt[data-opt="${q.answer}"]`);
  await page.click('#main-btn');
  await page.waitForSelector('.bubble.good');
  steps.push('correct answer accepted');
} else problems.push(`first question is a ${q.type} question; this smoke test answers only number and choice`);
await pause(3000); // let the answer reach the cloud
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.map-screen');
steps.push('kept after reload');
// answers of both worlds: the first world's skills and the exam world's (state.exam.skills)
const answeredA = await page.evaluate(() => { const st = window.__mq.ctx.state; return [st.skills, st.exam?.skills || {}].flatMap(Object.values).reduce((n, s) => n + s.answered, 0); });

const other = await (await browser.createBrowserContext()).newPage();
watch(other, 'device B');
await other.setViewport(phone);
await other.goto(url, { waitUntil: 'networkidle2' });
await other.waitForSelector('.start');
await other.click('#join-open');
await other.type('#join-code', code);
await other.click('#join-go');
await other.waitForSelector('.map-screen', { timeout: 15000 });
const b = await other.evaluate(() => ({ code: window.__mq.ctx.state.code, character: window.__mq.ctx.state.character, answered: [window.__mq.ctx.state.skills, window.__mq.ctx.state.exam?.skills || {}].flatMap(Object.values).reduce((n, s) => n + s.answered, 0) }));
if (b.code === code && b.character === 'wizard' && b.answered === answeredA && answeredA > 0) steps.push('second device continues with the code');
else problems.push(`second device mismatch: ${JSON.stringify(b)} vs answered ${answeredA}`);

const images = await page.$$eval('img', (els) => els.filter((i) => i.complete && i.naturalWidth > 0).length);
const fallbacks = (await page.$$('.pic-fallback')).length;
await browser.close();

console.log('steps passed: ' + steps.join(' > '));
console.log(`pictures loaded: ${images}, missing pictures replaced by emoji: ${fallbacks}`);
console.log(problems.length ? 'problems:\n  ' + [...new Set(problems)].join('\n  ') : 'no page errors, no failed requests');
process.exit(problems.length ? 1 : 0);
