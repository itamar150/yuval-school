import puppeteer from 'puppeteer-core';
import { serve } from '../../tools/serve.mjs';

const PORT = 5311;
const BASE = `http://localhost:${PORT}/`;
const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const log = console.log;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 400, height: 800 });
  const question = () => page.evaluate(() => { const q = window.__mq.question; return { type: q.type, answer: q.answer, tiles: q.tiles }; });
  const save = JSON.stringify({ v: 1, character: 'warrior', stations: {}, items: [], stage: 1, skills: {}, roundCount: 0, settings: {}, updatedAt: 0 });
  const fresh = async (st) => {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.evaluate((s) => localStorage.setItem('mathquest.save', s), save);
    await page.goto(BASE, { waitUntil: 'load' });
    await page.evaluate((i) => window.__mq.ctx.go('mission', { stationId: i }), st);
  };
  const info = () => page.evaluate(() => ({ count: document.querySelector('.task-count')?.innerText, btn: document.getElementById('main-btn')?.innerText, hint: document.getElementById('hint')?.hidden === false ? document.getElementById('hint').innerText.slice(0, 20) : null, screen: document.getElementById('app').dataset.screen }));
  // real two quick clicks (two click events) via DOM
  const twoClicks = () => page.evaluate(() => { const b = document.getElementById('main-btn'); b.click(); b.click(); });

  // wrong answer on station 7 (number input) then two clicks
  await fresh(7);
  let q = await question();
  await page.type('#ans', String(q.answer + 1));
  await twoClicks();
  log('2 quick clicks on check, ONE wrong answer typed ->', JSON.stringify(await info()), '(expected: still answering, 1 try left)');
  // trigger via real mouse: two sequential mouse clicks
  await fresh(7);
  q = await question();
  await page.type('#ans', String(q.answer + 1));
  await page.click('#main-btn'); await page.click('#main-btn');
  log('2 real mouse clicks (sequential) ->', JSON.stringify(await info()));
  // Enter pressed twice
  await fresh(7);
  q = await question();
  await page.type('#ans', String(q.answer + 1));
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  log('Enter x2 with one wrong answer ->', JSON.stringify(await info()));
  // does the input get cleared / selected after a wrong answer?
  await fresh(7);
  q = await question();
  await page.type('#ans', String(q.answer + 1));
  await page.keyboard.press('Enter');
  log('after 1 wrong, input value:', await page.$eval('#ans', (e) => e.value), 'focused:', await page.evaluate(() => document.activeElement.id));

  // correct answer + Enter twice: skip praise?
  await fresh(7);
  q = await question();
  await page.type('#ans', String(q.answer));
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  log('Enter x2 with correct answer ->', JSON.stringify(await info()));

  // last question, two quick clicks on "to summary": which element receives the second click?
  await fresh(7);
  for (let i = 0; i < 7; i++) { await page.type('#ans', String((await question()).answer)); await page.click('#main-btn'); await page.click('#main-btn'); }
  await page.type('#ans', String((await question()).answer));
  await page.click('#main-btn');
  const before = await page.$eval('#main-btn', (e) => e.innerText);
  await page.click('#main-btn');
  await new Promise((r) => setTimeout(r, 200));
  const rect = await page.evaluate(() => [...document.querySelectorAll('#app button')].map((b) => b.innerText + '@' + Math.round(b.getBoundingClientRect().top)));
  log('button before:', before, '| summary buttons:', JSON.stringify(rect));
  // physical: summary button at same spot as old main-btn?
  const summaryBtns = await page.evaluate(() => [...document.querySelectorAll('#app button, #app a')].map((b) => ({ t: b.innerText, y: Math.round(b.getBoundingClientRect().top), h: Math.round(b.getBoundingClientRect().height) })));
  log(JSON.stringify(summaryBtns));
} catch (e) { log('ERR', e.stack); } finally { await browser.close(); server.close?.(); }
