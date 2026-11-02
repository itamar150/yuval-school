// QA browser journeys for the exam world: node tests/qa/exam-browser.mjs
// 360x740 phone with touch. New player, old first-world save, growth, resume per input type, reload during a drawing,
// the mock exam, offline, hostile input. Screenshots go to shots/qa-*.png. Read-only on the game code.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';
import { ITEMS } from '../../js/assets.js';

const PORT = 5207;
const BASE = `http://localhost:${PORT}/`;
const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
const SHOTS = new URL('../../shots/', import.meta.url);
mkdirSync(SHOTS, { recursive: true });
const results = []; let passed = 0;
const ok = (c, m) => { if (c) passed++; else { results.push('FAIL ' + m); console.log('  FAIL ' + m); } };
const info = (m) => { results.push('INFO ' + m); console.log('  info ' + m); };
const WANT = (process.argv[2] || 'ABCDE').toUpperCase();
const want = (k) => WANT.includes(k);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: BROWSERS.find(existsSync), headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const cloud = new Map();
async function newPage(seedState = null) {
  const ctxB = await browser.createBrowserContext();
  const page = await ctxB.newPage();
  page.ctxB = ctxB;
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/firestore|island-|net::ERR/.test(m.text() + (m.location()?.url || ''))) page.problems.push('console: ' + m.text()); });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== 'firestore.googleapis.com') { req.continue().catch(() => {}); return; }
    const reply = (status, body) => req.respond({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }).catch(() => {});
    if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH', 'access-control-allow-headers': 'content-type' } }).catch(() => {}); return; }
    const parts = url.pathname.split('/');
    if (req.method() === 'POST') { const code = url.searchParams.get('documentId'); if (cloud.has(code)) { reply(409, { error: { status: 'ALREADY_EXISTS' } }); return; } cloud.set(code, JSON.parse(req.postData())); reply(200, cloud.get(code)); return; }
    const code = parts[parts.length - 1];
    if (req.method() === 'GET') { if (cloud.has(code)) reply(200, cloud.get(code)); else reply(404, { error: { status: 'NOT_FOUND' } }); return; }
    if (req.method() === 'PATCH') { if (!cloud.has(code)) { reply(404, {}); return; } cloud.set(code, JSON.parse(req.postData())); reply(200, cloud.get(code)); return; }
    reply(400, {});
  });
  if (seedState) await page.evaluateOnNewDocument((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('mathquest.save', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seedState));
  return page;
}
const shot = (page, name) => page.screenshot({ path: new URL(`qa-${name}.png`, SHOTS).pathname.slice(1) });
const text = (page, sel) => page.$eval(sel, (el) => el.textContent.trim());
const exists = async (page, sel) => Boolean(await page.$(sel));
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__mq.ctx.state)));
const curQ = (page) => page.evaluate(() => { const q = window.__mq.question; return q ? { type: q.type, key: q.key, skill: q.skill, answer: q.answer, steps: q.steps?.map((s) => ({ type: s.type, n: s.options?.length })), data: q.data, n: q.options?.length, station: q.station } : null; });
// clientWidth, not innerWidth: on a phone innerWidth grows along with the overflow, so it would never show one.
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

// ----- drawing with a finger (real touch events) -----
async function gridGeometry(page) {
  return page.evaluate(async () => {
    const svg = document.querySelector('.draw-svg'); svg.scrollIntoView({ block: 'center' });
    const { dotGrid } = await import('/js/engine/figures.js'); const g = dotGrid({ cols: 1, rows: 1 });
    const r = svg.getBoundingClientRect(); const vb = svg.viewBox.baseVal;
    return { left: r.left, top: r.top, sx: r.width / vb.width, sy: r.height / vb.height, pad: g.pad, unit: g.unit };
  });
}
const dotXY = (G, [x, y]) => [G.left + (G.pad + x * G.unit) * G.sx, G.top + (G.pad + y * G.unit) * G.sy];
async function dragLine(page, G, seg, steps = 4) {
  const [x1, y1] = dotXY(G, [seg[0], seg[1]]); const [x2, y2] = dotXY(G, [seg[2], seg[3]]);
  await page.touchscreen.touchStart(x1, y1);
  for (let i = 1; i <= steps; i++) await page.touchscreen.touchMove(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps);
  await page.touchscreen.touchEnd();
  await pause(40);
}

// ----- answering any question type through the UI -----
async function fillAnswer(page, q, correct = true) {
  const wrong = !correct;
  if (q.type === 'number') { await page.$eval('#ans', (el) => { el.value = ''; }); await page.type('#ans', String(wrong ? q.answer + 7 : q.answer)); }
  else if (q.type === 'pair') { for (let i = 0; i < 2; i++) { const el = await page.$(`input[data-pair="${i}"]`); await el.evaluate((e) => { e.value = ''; }); await el.type(String(q.answer[i] + (wrong && i === 0 ? 3 : 0))); } }
  else if (q.type === 'choice') await page.click(`.opt[data-opt="${wrong ? (q.answer + 1) % q.n : q.answer}"]`);
  else if (q.type === 'multi') { const set = wrong ? [q.answer.length ? (q.answer[0] + 1) % q.n : 0] : q.answer; for (const j of set) await page.click(`.opt[data-opt="${j}"]`); }
  else if (q.type === 'steps') {
    for (let i = 0; i < q.steps.length; i++) {
      if (q.steps[i].type === 'choice') await page.click(`.opt[data-step="${i}"][data-opt="${wrong ? (q.answer[i] + 1) % q.steps[i].n : q.answer[i]}"]`);
      else { const el = await page.$(`input[data-step="${i}"]`); await el.evaluate((e) => { e.value = ''; }); await el.type(String(q.answer[i] + (wrong ? 5 : 0))); }
    }
  } else if (q.type === 'draw') {
    const G = await gridGeometry(page);
    if (wrong) await dragLine(page, G, [0, 0, 1, 0]); else for (const s of q.answer) await dragLine(page, G, s);
  } else throw new Error('unknown type ' + q.type);
}
async function checkBtn(page) { await page.click('#main-btn'); await pause(520); }
async function answerCurrent(page, correct = true) {
  const q = await curQ(page); await fillAnswer(page, q, correct); await checkBtn(page);
  return q;
}
async function openStation(page, id) {
  await page.waitForSelector(`.marker[data-id="${id}"]`); await page.click(`.marker[data-id="${id}"]`); await page.waitForSelector('.sheet');
}
async function startStation(page, id) {
  await openStation(page, id);
  const resume = await exists(page, '[data-resume]');
  await page.click(resume ? '[data-resume]' : '[data-play]');
  await page.waitForSelector('.mission');
  if (await page.$('#learn:not([hidden]) #learn-go')) await page.click('#learn-go');
  await pause(120);
}
// Plays a whole round of a station; returns the questions seen. perfect=true answers all correctly.
async function playRound(page, id, { perfect = true, onQuestion = null } = {}) {
  await startStation(page, id); const seen = [];
  for (let i = 0; i < 40; i++) {
    if (await exists(page, '.summary')) break;
    const q = await curQ(page); if (!q) { await pause(100); continue; }
    seen.push(q);
    if (onQuestion) await onQuestion(q, i);
    await fillAnswer(page, q, perfect); await checkBtn(page);
    if (await exists(page, '.summary')) break;
    // after a correct answer the button moves on; after a wrong one keep it simple and move on twice
    if (perfect) await checkBtn(page);
    if (await exists(page, '.summary')) break;
  }
  await page.waitForSelector('.summary', { timeout: 8000 }).catch(() => {});
  return seen;
}
const exitToMap = async (page) => { await page.click('#exit'); await page.waitForSelector('.modal'); await page.click('.modal [data-v="0"]'); await page.waitForSelector('.map-screen'); };
const toMap = async (page) => { if (await exists(page, '#to-map')) await page.click('#to-map'); await page.waitForSelector('.map-screen'); };

// =============================================================== A. new player
console.log('A. new player');
if (want('A')) {
  const page = await newPage();
  await page.goto(BASE + '?flat'); await page.waitForSelector('.start');
  await page.click('.char-card[data-char="wizard"]'); await page.click('#go'); await page.waitForSelector('.modal');
  await page.click('.modal .btn.primary'); await page.waitForSelector('.map-screen');
  ok(await exists(page, '.world-btn.on[data-world="exam"]'), 'opens in the exam world');
  let st = await state(page);
  ok(st.exam.stage === 1 && st.stage === 1, 'character starts small (stage 1) in the exam world');
  ok((await page.$$('.marker')).length === 14, `14 stations on the exam map (${(await page.$$('.marker')).length})`);
  ok((await page.$$('.marker.locked')).length === 0, 'no station is locked in the exam world');
  ok(await noSideScroll(page), 'no side scroll on the exam map at 360px');
  await shot(page, 'A1-exam-map');
  const heroSize = await page.$eval('.marker-char', (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), el.getAttribute('src') || el.className]; }).catch(() => null);
  info('hero on exam map: ' + JSON.stringify(heroSize));
  // growth: stage 2 after 4 passed stations, stage 3 after 8; prizes per pass
  const typesSeen = new Set(); const skillsSeen = new Set();
  const order = [101, 102, 103, 104, 105, 106, 107, 108];
  for (let k = 0; k < order.length; k++) {
    const id = order[k];
    const seen = await playRound(page, id, { perfect: true, onQuestion: async (q, i) => { typesSeen.add(q.type); skillsSeen.add(q.skill); if (i === 0 && k < 3) await shot(page, `A2-q-${id}`); } });
    ok(await exists(page, '.summary'), `station ${id}: a full round of ${seen.length} questions reached the summary`);
    if (k === 0) { ok(seen.length === 8, 'round has 8 questions'); await shot(page, 'A3-summary-first'); }
    st = await state(page);
    ok(st.exam.stations[id]?.best === 1, `station ${id}: 8/8 recorded in state.exam`);
    if (k === 3) { ok(st.exam.stage === 2, `after 4 passed stations the exam character grows (stage ${st.exam.stage})`); await shot(page, 'A4-after-4'); }
    if (k === 2) ok(st.exam.stage === 1, `still small after 3 stations (stage ${st.exam.stage})`);
    if (k === 7) { ok(st.exam.stage === 3, `after 8 passed stations stage 3 (stage ${st.exam.stage})`); await shot(page, 'A5-after-8'); }
    ok(st.stage === 1 && st.items.length === 0 && Object.keys(st.stations).length === 0, `station ${id}: first-world progress untouched (main stage ${st.stage}, items ${st.items.length})`);
    await toMap(page);
  }
  st = await state(page);
  info(`exam items after 8 stations: ${st.exam.items.length} (${st.exam.items.join(',')}); seen keys ${st.exam.seen.length}; input types met: ${[...typesSeen].join(',')}`);
  ok(st.exam.items.length >= 4, `prizes were given in the exam world (${st.exam.items.length})`);
  ok(st.exam.seen.length === 64, `seen holds 64 keys after 8 rounds (${st.exam.seen.length})`);
  ok(page.problems.length === 0, 'no page errors during the new-player journey: ' + page.problems.join(' | ').slice(0, 300));
  // switch to the first world: nothing from the exam world leaks in
  await page.click('.world-btn[data-world="main"]'); await page.waitForSelector('.world-btn.on[data-world="main"]');
  st = await state(page); ok(st.stage === 1 && st.items.length === 0, 'first world still empty for a new player after exam progress');
  await page.close();
}

// =============================================================== B. player with an old first-world save
console.log('B. old first-world save');
if (want('B')) {
  const items = Object.keys(ITEMS).slice(0, 9);
  const old = { v: 1, code: null, character: 'wizard', stations: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [i, { best: 1, plays: 2, last: 1 }])), items, stage: 3, skills: { w2d: { answered: 16, solved: 16, independent: 16, hints: 0, recent: [1, 1, 1, 1, 1, 1, 1, 1], rounds: 2, lastRound: 1 } }, roundCount: 14, settings: {}, updatedAt: Date.now() - 86400000 };
  const page = await newPage(old);
  await page.goto(BASE + '?flat'); await page.waitForSelector('.map-screen', { timeout: 8000 }).catch(() => {});
  ok(await exists(page, '.map-screen'), 'old save goes straight to the map');
  let st = await state(page);
  ok(await exists(page, '.world-btn.on[data-world="exam"]'), 'old-save player opens in the exam world');
  ok(st.exam && st.exam.stage === 1 && Object.keys(st.exam.stations).length === 0, 'exam world is fresh: small character, no stations done');
  ok(st.stage === 3 && items.every((i) => st.items.includes(i)) && Object.keys(st.stations).length === 7, `old data intact (stage ${st.stage}, items ${st.items.length} incl. earned, stations ${Object.keys(st.stations).length})`);
  await shot(page, 'B1-old-save-exam-map');
  await page.click('.world-btn[data-world="main"]'); await page.waitForSelector('.world-btn.on[data-world="main"]');
  await pause(300);
  const done = await page.$$eval('.marker', (ms) => ms.map((m) => m.className));
  ok(done.length === 7 && done.every((c) => !c.includes('locked')), 'first world map: 7 stations all open/done');
  ok(await exists(page, '.marker-char'), 'big character stands on the first-world map');
  await shot(page, 'B2-old-save-main-map');
  st = await state(page); ok(st.stage === 3 && items.every((i) => st.items.includes(i)), 'after switching worlds the old stage and prizes are still there');
  // the saved copy in localStorage after a reload
  await page.reload(); await page.waitForSelector('.map-screen');
  const raw = await page.evaluate(() => JSON.parse(localStorage.getItem('mathquest.save')));
  ok(raw.stage === 3 && items.every((i) => raw.items.includes(i)) && raw.exam, 'reload keeps old data and the new exam field');
  info(`world after reload: ${await exists(page, '.world-btn.on[data-world="main"]') ? 'main (choice remembered)' : 'exam'}`);
  ok(page.problems.length === 0, 'no page errors (old save): ' + page.problems.join(' | ').slice(0, 300));
  await page.close();
}

// =============================================================== C. resume per input type, reload during a drawing
console.log('C. resume mid-round per input type');
if (want('C')) {
  const page = await newPage();
  await page.goto(BASE + '?flat'); await page.waitForSelector('.start');
  await page.click('.char-card[data-char="warrior"]'); await page.click('#go'); await page.waitForSelector('.modal'); await page.click('.modal .btn.primary'); await page.waitForSelector('.map-screen');
  const need = new Set(['number', 'pair', 'choice', 'multi', 'steps', 'draw']); const done = new Set();
  const stationsToTry = [105, 101, 111, 113, 103, 104, 110, 112, 108, 105, 101, 105];
  for (const id of stationsToTry) {
    if (!need.size) break;
    await startStation(page, id);
    for (let i = 0; i < 9 && need.size; i++) {
      if (await exists(page, '.summary')) break;
      const q = await curQ(page); if (!q) { await pause(100); continue; }
      if (need.has(q.type) && i >= 1) {
        // half-fill, leave mid-round, come back
        const countBefore = await text(page, '#count');
        if (q.type === 'draw') { const G = await gridGeometry(page); await dragLine(page, G, q.answer[0]); }
        else if (q.type === 'number') await page.type('#ans', '12');
        await exitToMap(page);
        const label = await openStation(page, id).then(() => text(page, '[data-resume]')).catch(() => '(no resume button)');
        ok(label.includes('משאלה'), `${q.type} @${id}: map offers to continue (${label})`);
        await page.click('[data-resume]'); await page.waitForSelector('.mission');
        const q2 = await curQ(page);
        ok(q2 && q2.key === q.key, `${q.type} @${id}: resumed on the same question (${q.key} vs ${q2 && q2.key})`);
        ok((await text(page, '#count')) === countBefore, `${q.type} @${id}: same question counter after resume ("${countBefore}" vs "${await text(page, '#count')}")`);
        const inp = await page.$('#ans'); if (inp) info(`number input after resume contains "${await inp.evaluate((e) => e.value)}" (typed 12 before leaving)`);
        if (q.type === 'draw') {
          // reload during a drawing (after drawing one line)
          const G = await gridGeometry(page); await dragLine(page, G, q.answer[0]);
          await page.reload(); await page.waitForSelector('.map-screen');
          await openStation(page, id); const lbl = await text(page, '[data-resume]').catch(() => 'none');
          ok(lbl.includes('משאלה'), `draw @${id}: after a reload during a drawing the station offers to continue (${lbl})`);
          await page.click('[data-resume]'); await page.waitForSelector('.mission');
          const q3 = await curQ(page); ok(q3 && q3.key === q.key, 'draw: reload resumes the same drawing question');
          const nLines = await page.$$eval('.draw-layer line', (l) => l.length); info(`lines still on the grid after reload: ${nLines} (lines are not saved)`);
          await shot(page, 'C1-draw-after-reload');
          // the child can still solve it after the reload
          await fillAnswer(page, q3, true); await checkBtn(page);
          ok(await exists(page, '.bubble.good'), 'draw: solvable after the reload');
          await checkBtn(page);
        } else {
          await fillAnswer(page, q2, true); await checkBtn(page); await checkBtn(page);
        }
        need.delete(q.type); done.add(q.type);
      } else { await fillAnswer(page, q, true); await checkBtn(page); await checkBtn(page); }
    }
    if (await exists(page, '.summary')) await toMap(page); else { await exitToMap(page); }
  }
  ok(need.size === 0, `resume tested for every input type (missing: ${[...need].join(',') || 'none'}; done: ${[...done].join(',')})`);
  ok(page.problems.length === 0, 'no page errors (resume): ' + page.problems.join(' | ').slice(0, 300));
  await page.close();
}

// =============================================================== D. mock exam, readiness, offline
console.log('D. mock exam + offline');
if (want('D')) {
  const page = await newPage();
  await page.goto(BASE + '?flat'); await page.waitForSelector('.start');
  await page.click('.char-card[data-char="wizard"]'); await page.click('#go'); await page.waitForSelector('.modal'); await page.click('.modal .btn.primary'); await page.waitForSelector('.map-screen');
  await openStation(page, 114);
  info('mock exam sheet: ' + (await text(page, '.sheet')).slice(0, 160));
  await page.click('[data-play]'); await page.waitForSelector('.mission');
  ok(await noSideScroll(page), 'mock exam: its longer row of dots fits a 360px phone');
  ok(!(await exists(page, '#learn:not([hidden])')), 'mock exam shows no reminder card');
  ok((await page.$eval('#hint-btn', (b) => b.hidden || b.disabled || getComputedStyle(b).display === 'none')), 'mock exam: no hint button available');
  const topicsWrong = []; const asked = [];
  for (let i = 0; i < 20; i++) {
    if (await exists(page, '.summary')) break;
    const q = await curQ(page); if (!q) { await pause(100); continue; }
    const wrong = i === 2 || i === 9; // two topics missed on purpose
    if (wrong && ['number', 'choice'].includes(q.type)) topicsWrong.push(q.station);
    await fillAnswer(page, q, !(wrong && ['number', 'choice'].includes(q.type)));
    await checkBtn(page); asked.push({ type: q.type, wrong: wrong && ['number', 'choice'].includes(q.type) });
    if (await exists(page, '.summary')) break;
    if (!(await exists(page, '.bubble.good')) && (await text(page, '#main-btn')).includes('בדיקה')) { /* still on the same question: exam allows one try */ }
    await checkBtn(page);
  }
  await page.waitForSelector('.summary', { timeout: 8000 });
  await shot(page, 'D1-mock-summary');
  const weak = await page.$$eval('.readiness li.weak', (l) => l.length); const lis = await page.$$eval('.readiness li', (l) => l.length);
  ok(lis === 13, `readiness lists 13 topics (${lis})`);
  info(`mock: asked ${asked.length}, deliberately wrong ${asked.filter((a) => a.wrong).length}, weak topics marked ${weak}`);
  ok(weak === asked.filter((a) => a.wrong).length, 'weak topics in readiness equal the questions missed');
  const links = await page.$$eval('.readiness [data-practice]', (b) => b.map((x) => Number(x.dataset.practice)));
  ok(JSON.stringify(links) === JSON.stringify([101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113]), 'readiness links point at stations 101-113 in order: ' + links);
  if (weak) { const first = await page.$eval('.readiness li.weak [data-practice]', (b) => Number(b.dataset.practice)); await page.click('.readiness li.weak [data-practice]'); await page.waitForSelector('.mission'); const t = await text(page, '.mission-title'); const q = await curQ(page); const learn = await exists(page, '#learn:not([hidden])'); ok(true, `weak link opens station ${first}: "${t}" (reminder card shown: ${learn}, first question station ${q && q.station})`); await exitToMap(page); }
  else await toMap(page);

  // offline: already-loaded page stays playable; a fresh load without network does not
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  const before = (await state(page)).exam.roundCount;
  const seen = await playRound(page, 101, { perfect: true });
  ok(await exists(page, '.summary'), `offline: a full round (${seen.length} questions) plays to the summary`);
  const after = (await state(page)).exam.roundCount; ok(after === before + 1, 'offline: progress recorded locally');
  await shot(page, 'D2-offline-summary');
  await toMap(page);
  let reloadOk = true; try { await page.reload({ timeout: 6000 }); await page.waitForSelector('.map-screen', { timeout: 6000 }); } catch { reloadOk = false; }
  info(`offline RELOAD of the page: ${reloadOk ? 'works' : 'FAILS (no service worker: the app cannot be opened without network)'}`);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  ok(page.problems.filter((p) => !/ERR_INTERNET|Failed to fetch|firestore|ERR_/.test(p)).length === 0, 'no page errors (mock/offline): ' + page.problems.join(' | ').slice(0, 300));
  await page.close();
}

// =============================================================== E. hostile input
console.log('E. hostile input');
if (want('E')) {
  const page = await newPage();
  await page.goto(BASE + '?flat'); await page.waitForSelector('.start');
  await page.click('.char-card[data-char="wizard"]'); await page.click('#go'); await page.waitForSelector('.modal'); await page.click('.modal .btn.primary'); await page.waitForSelector('.map-screen');
  // find a number question, a pair question and a draw question and abuse them
  async function reach(typeWanted, stations) {
    for (const id of stations) {
      await startStation(page, id);
      for (let i = 0; i < 8; i++) {
        const q = await curQ(page); if (!q) break;
        if (q.type === typeWanted) return q;
        await fillAnswer(page, q, true); await checkBtn(page); await checkBtn(page);
        if (await exists(page, '.summary')) break;
      }
      if (await exists(page, '.summary')) await toMap(page); else { await exitToMap(page); }
    }
    return null;
  }
  const qn = await reach('number', [105, 106, 101]);
  if (qn) {
    const field = await page.$('#ans');
    for (const junk of ['abc', 'אבג', '١٢٣', '99999999999999999999999', '-5', '1e5', '1.5', '   ', '12abc34', '٫٫']) {
      await field.evaluate((e) => { e.value = ''; }); await field.type(junk); const v = await field.evaluate((e) => e.value);
      await page.click('#main-btn'); await pause(500);
      const fb = await text(page, '#feedback').catch(() => ''); const good = await exists(page, '.bubble.good');
      const st = await curQ(page);
      info(`number input "${junk}" -> field "${v}", feedback "${fb.slice(0, 40)}", counted correct: ${good}, same question: ${st && st.key === qn.key}`);
      if (good) results.push('FAIL junk accepted as correct: ' + junk);
      if (st && st.key !== qn.key) break;
    }
    // double tap on check with the right answer must advance exactly one step
    const cur = await curQ(page);
    await fillAnswer(page, cur, true); const c0 = await text(page, '#count');
    await Promise.all([page.click('#main-btn'), page.click('#main-btn')]); await pause(700);
    const c1 = await text(page, '#count').catch(() => ''); const st1 = await state(page);
    info(`double tap on check: counter "${c0}" -> "${c1}"; answered counters: ${JSON.stringify(Object.values(st1.exam.skills).map((s) => s.answered).reduce((a, b) => a + b, 0))}`);
    ok(await exists(page, '.bubble.good') || c1 !== c0, 'double tap on check did not break the question');
    await exitToMap(page).catch(() => {});
  } else info('could not reach a number question for junk input');
  const qd = await reach('draw', [103, 110, 107]);
  if (qd) {
    const G = await gridGeometry(page);
    // rapid drag over the grid: 40 random strokes in quick succession
    const t0 = Date.now(); const rnd = (n) => Math.floor(Math.random() * n);
    for (let i = 0; i < 40; i++) { const seg = [rnd(qd.data.grid.cols + 1), rnd(qd.data.grid.rows + 1), rnd(qd.data.grid.cols + 1), rnd(qd.data.grid.rows + 1)]; await dragLine(page, G, seg, 2); }
    const nl = await page.$$eval('.draw-layer line', (l) => l.length); info(`rapid drag: 40 strokes in ${Date.now() - t0}ms -> ${nl} lines on the grid`);
    ok(await noSideScroll(page), 'draw: no side scroll after rapid drags');
    await shot(page, 'E1-draw-rapid');
    // rotate the viewport while drawing
    await page.setViewport({ width: 740, height: 360, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await pause(300);
    const G2 = await gridGeometry(page); await shot(page, 'E2-draw-landscape');
    const lines2 = await page.$$eval('.draw-layer line', (l) => l.length);
    ok(lines2 === nl, `rotation keeps the drawn lines (${nl} -> ${lines2})`);
    ok(G2.sx > 0 && (await page.$eval('.draw-svg', (s) => { const r = s.getBoundingClientRect(); return r.width > 50 && r.height > 50; })), 'draw grid still sized after rotation');
    await dragLine(page, G2, [0, 0, 1, 0]);
    ok((await page.$$eval('.draw-layer line', (l) => l.length)) >= lines2, 'drawing still works after rotation');
    await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await pause(300);
    // multi-touch: two fingers at once on different dots
    const cdp = await page.createCDPSession(); const G3 = await gridGeometry(page);
    const [ax, ay] = dotXY(G3, [1, 1]), [bx, by] = dotXY(G3, [qd.data.grid.cols - 1, qd.data.grid.rows - 1]);
    const before = await page.$$eval('.draw-layer line', (l) => l.length);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay, id: 1 }, { x: bx, y: by, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ax + 30, y: ay, id: 1 }, { x: bx - 30, y: by, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pause(200);
    const afterN = await page.$$eval('.draw-layer line', (l) => l.length); info(`two fingers at once: lines ${before} -> ${afterN}; page errors: ${page.problems.length}`);
    // clear all, then verify checking an empty drawing is gentle
    await page.click('#draw-reset'); await checkBtn(page);
    ok(!(await exists(page, '.bubble.good')), 'empty drawing is not accepted');
    info('feedback for empty drawing: ' + (await text(page, '#feedback')).slice(0, 60));
  } else info('could not reach a draw question');
  ok(page.problems.length === 0, 'no page errors (hostile): ' + page.problems.join(' | ').slice(0, 400));
  await page.close();
}

await browser.close(); server.close();
console.log(`\nbrowser audit: ${passed} checks passed, ${results.filter((r) => r.startsWith('FAIL')).length} failed`);
results.filter((r) => r.startsWith('FAIL')).forEach((r) => console.log(r));
process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
