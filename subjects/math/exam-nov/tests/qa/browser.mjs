import puppeteer from 'puppeteer-core';
import { serve } from '../../tools/serve.mjs';

const PORT = 5311;
const BASE = `http://localhost:${PORT}/`;
const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const out = [];
const log = (...a) => { out.push(a.join(' ')); console.log(...a); };
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 400, height: 800 });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) errs.push('console: ' + m.text()); });

  const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__mq.ctx.state)));
  const question = () => page.evaluate(() => { const q = window.__mq.question; return { type: q.type, skill: q.skill, tiles: q.tiles, answer: q.answer, data: q.data }; });
  const screen = () => page.evaluate(() => document.getElementById('app').dataset.screen);
  const setStore = async (val) => { await page.goto(BASE, { waitUntil: 'load' }); await page.evaluate((v) => { if (v === null) localStorage.removeItem('mathquest.save'); else localStorage.setItem('mathquest.save', v); }, val); };

  // ---------- 4b: corrupt saves ----------
  const charSave = (extra = {}) => JSON.stringify({ v: 1, character: 'warrior', stations: {}, items: [], stage: 1, skills: {}, roundCount: 0, settings: {}, updatedAt: 0, ...extra });
  const cases = {
    garbage: 'not json {{{', empty: '{}', v99: JSON.stringify({ v: 99, character: 'x' }), nullJson: 'null', num: '5', arr: '[]', str: '"abc"',
    badChar: charSave({ character: 'doesNotExist' }),
    itemsNull: charSave({ items: null }), stationsNull: charSave({ stations: null }), skillsNull: charSave({ skills: null }),
    stationsStr: charSave({ stations: 'x' }), stageHuge: charSave({ stage: 99 }), stageNull: charSave({ stage: null }),
    stationBestStr: charSave({ stations: { 1: { best: 'abc', plays: 0 } } }), stationNull1: charSave({ stations: { 1: null } }),
    itemsUnknown: charSave({ items: ['zzz', 5, null] }),
    skillBroken: charSave({ skills: { prev: { answered: 1 } } }),
  };
  for (const [name, val] of Object.entries(cases)) {
    errs.length = 0;
    await setStore(val);
    await page.goto(BASE, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 600));
    let scr = null, ok = true, detail = '';
    try { scr = await screen(); } catch (e) { ok = false; detail = 'no __mq: ' + e.message; }
    const html = await page.evaluate(() => document.getElementById('app').innerText.length);
    if (ok) {
      // try to reach a mission if on map
      try {
        if (scr === 'map') {
          const clicked = await page.evaluate(() => { const b = document.querySelector('[data-station="1"], .station-node.current, .station.current, button.node'); if (b) { b.click(); return true; } return false; });
          detail += ' mapclick=' + clicked;
        }
      } catch (e) { detail += ' click-err ' + e.message; }
    }
    log(`save[${name}] -> screen=${scr} textLen=${html} ${detail} errs=${JSON.stringify(errs.slice(0, 3))}`);
  }

  // ---------- helpers for playing ----------
  async function startFresh(character = 'warrior') {
    await setStore(charSave({ character }));
    await page.goto(BASE, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 400));
  }
  async function openStation(id) {
    await page.evaluate((i) => window.__mq.ctx.go('mission', { stationId: i }), id);
    await new Promise((r) => setTimeout(r, 200));
  }
  async function enter(value) {
    const q = await question();
    if (q.type === 'number' || q.type === 'vadd') {
      await page.$eval('#ans', (el) => { el.value = ''; });
      await page.type('#ans', String(value));
    } else if (q.type === 'sequence') {
      const inputs = await page.$$('.seq-in');
      for (let i = 0; i < 3; i++) { await inputs[i].evaluate((el) => { el.value = ''; }); await inputs[i].type(String(value[i])); }
    } else {
      if (await page.$('#clear:not([disabled])')) await page.click('#clear');
      const want = q.type === 'digits' ? value.split('').map(Number) : value;
      const used = new Set();
      for (const v of want) { const i = q.tiles.findIndex((t, k) => !used.has(k) && t === v); used.add(i); await page.click(`.bank [data-in="${i}"]`); }
    }
  }
  const wrongFor = (q) => {
    if (q.type === 'number' || q.type === 'vadd') return q.answer + 11;
    if (q.type === 'sequence') return q.answer.map((n) => n + 1);
    if (q.type === 'digits') return q.answer.split('').reverse().join('') === q.answer ? q.answer.slice(1) + q.answer[0] : q.answer.split('').reverse().join('');
    const r = q.answer.slice().reverse(); return r.join('|') === q.answer.join('|') ? q.answer.slice(1) : r;
  };
  const main = () => page.click('#main-btn');
  const fb = () => page.$eval('#feedback', (e) => e.innerText);

  // ---------- 4a: input fuzz on station 4 (number) ----------
  await startFresh();
  await openStation(4);
  // advance until a number question
  for (let k = 0; k < 8 && (await question()).type !== 'number'; k++) { await enter((await question()).answer); await main(); await main(); }
  const fz = {};
  for (const s of ['abc', ' ', '1,234', '007', '12345678901234567890', '٣٤', '1.5', '-5', '1e3', '🙂9']) {
    await page.$eval('#ans', (el) => { el.value = ''; });
    await page.type('#ans', s);
    fz[s] = await page.$eval('#ans', (el) => el.value);
  }
  // paste
  await page.$eval('#ans', (el) => { el.value = ''; el.focus(); });
  await page.evaluate(() => { const el = document.getElementById('ans'); el.value = '1,234'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  fz.pasted = await page.$eval('#ans', (el) => el.value);
  await page.evaluate(() => { const el = document.getElementById('ans'); el.value = '99999999999999999999999'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  fz.pasted23 = await page.$eval('#ans', (el) => el.value);
  log('field values after typing:', JSON.stringify(fz));
  // correct answer typed with leading zeros / commas
  const q0 = await question();
  await page.$eval('#ans', (el) => { el.value = ''; });
  await page.type('#ans', '000' + String(q0.answer).split('').join(','));
  await main();
  log('leading zeros + commas of correct answer ->', (await fb()).slice(0, 40), '| expect good');
  // max length: can a 9-digit answer be typed?
  await openStation(1);
  let found = null;
  for (let k = 0; k < 8; k++) { const q = await question(); if (q.type === 'number' && q.answer >= 100000000) { found = q; break; } await enter(q.type === 'words' ? q.answer : q.answer); await main(); await main(); }
  if (found) { await enter(found.answer); const v = await page.$eval('#ans', (e) => e.value); await main(); log('9-digit answer', found.answer, 'typed ->', v, 'feedback:', (await fb()).slice(0, 30)); } else log('no 9-digit w2d question in this round (skipped)');

  // ---------- 4c: Enter repeated / double-click ----------
  await startFresh();
  await openStation(5);
  let s0 = await state();
  let q = await question();
  // wrong answer + dblclick on check
  await enter(wrongFor(q));
  await page.click('#main-btn', { clickCount: 2, delay: 10 });
  let txt = await page.$eval('.task-count', (e) => e.innerText);
  let btn = await page.$eval('#main-btn', (e) => e.innerText);
  log(`dblclick on check with ONE wrong answer -> button now "${btn}", count "${txt}", feedback: ${(await fb()).slice(0, 50)}`);
  // correct answer + dblclick
  await startFresh();
  await openStation(5);
  q = await question();
  await enter(q.answer);
  await page.click('#main-btn', { clickCount: 2, delay: 10 });
  txt = await page.$eval('.task-count', (e) => e.innerText);
  const st = await state();
  log(`dblclick on check with correct answer -> now at "${txt}" (praise unseen if q2); skills=${JSON.stringify(st.skills)}`);
  // Enter spam on input: station 7 vadd
  await startFresh();
  await openStation(7);
  q = await question();
  await enter(q.answer + 1);
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
  txt = await page.$eval('.task-count', (e) => e.innerText);
  log(`Enter x5 after one wrong answer typed -> "${txt}", btn "${await page.$eval('#main-btn', (e) => e.innerText)}"`);
  await startFresh();
  await openStation(7);
  q = await question();
  await enter(q.answer);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  txt = await page.$eval('.task-count', (e) => e.innerText);
  log(`Enter x3 after correct answer typed -> "${txt}"`);

  // last-question dblclick -> summary
  await startFresh();
  await openStation(7);
  for (let i = 0; i < 7; i++) { await enter((await question()).answer); await main(); await main(); }
  await enter((await question()).answer);
  await main();
  await page.click('#main-btn', { clickCount: 2, delay: 5 });
  await new Promise((r) => setTimeout(r, 400));
  const st2 = await state();
  log(`last-question dblclick -> screen=${await screen()} plays=${st2.stations[7]?.plays} best=${st2.stations[7]?.best} errs=${JSON.stringify(errs.slice(0, 3))}`);

  // ---------- 5: score integrity: every question wrong once then right ----------
  for (const stationId of [5, 3, 1]) {
    await startFresh();
    await openStation(stationId);
    for (let i = 0; i < 8; i++) {
      const qq = await question();
      await enter(wrongFor(qq)); await main();
      await enter(qq.answer); await main();
      const good = await page.$('.bubble.good');
      if (!good) log(`  station ${stationId} q${i + 1}: no praise after correct 2nd try`);
      await main();
    }
    await new Promise((r) => setTimeout(r, 300));
    const sm = await page.evaluate(() => document.getElementById('app').innerText.replace(/\s+/g, ' ').slice(0, 300));
    const fin = await state();
    const ind = Object.fromEntries(Object.entries(fin.skills).map(([k, v]) => [k, `${v.answered}/${v.solved}/ind${v.independent}/h${v.hints}`]));
    log(`station ${stationId}: screen=${await screen()} rec=${JSON.stringify(fin.stations[stationId])} items=${JSON.stringify(fin.items)} stage=${fin.stage} skills=${JSON.stringify(ind)}`);
    log(`   summary text: ${sm}`);
  }

  // ---------- fail-completely round: 2 wrong + 2 wrong on follow-up per question ----------
  await startFresh();
  await openStation(2);
  for (let i = 0; i < 8; i++) {
    for (let r = 0; r < 2; r++) {
      let qq = await question(); await enter(wrongFor(qq)); await main();
      qq = await question(); await enter(wrongFor(qq)); await main();
      if (r === 0) await main(); // to follow-up
    }
    await main(); // next
  }
  await new Promise((r) => setTimeout(r, 300));
  const f = await state();
  log(`all-missed round: screen=${await screen()} rec=${JSON.stringify(f.stations[2])} items=${JSON.stringify(f.items)} skills=${JSON.stringify(Object.fromEntries(Object.entries(f.skills).map(([k, v]) => [k, `${v.answered}/${v.solved}`])))}`);

  log('page errors overall:', JSON.stringify(errs.slice(0, 5)));
} catch (e) {
  log('HARNESS ERROR', e.stack);
} finally {
  await browser.close();
  server.close?.();
}
