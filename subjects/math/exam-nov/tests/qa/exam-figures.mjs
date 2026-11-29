// Exam world pictures in a real browser at a phone width: node tests/qa/exam-figures.mjs [seeds-per-station=40] [width=390]
// Renders every question part (question, hints, solution, options, reminder cards) in the game's own CSS and fails when
// any text is under 12px on screen, two texts of a picture overlap, or a text is cut off by its picture. Exit code 1 on any finding.
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';
const SEEDS = Number(process.argv[2] || 12), W = Number(process.argv[3] || 390);
const PORT = 5398;
const server = await serve(PORT);
const browser = await puppeteer.launch({ executablePath: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: 844, deviceScaleFactor: 1 });
await page.goto(`http://localhost:${PORT}/?flat`); await page.waitForSelector('.start');
const out = await page.evaluate(async (SEEDS) => {
  const { makeRound } = await import('/js/engine/generators.js');
  const { makeRng } = await import('/js/engine/generators.js');
  await import('/js/engine/exam/index.js');
  const { TOPICS } = await import('/js/engine/exam/index.js');
  document.body.innerHTML = '<div id="stage" style="padding:0"></div>';
  const stage = document.getElementById('stage');
  const res = new Map(); const note = (k, v, ex) => { const e = res.get(k) || { min: 1e9, ex: '', n: 0, overlaps: 0, cut: 0, oex: '' }; e.n++; if (v.px < e.min) { e.min = v.px; e.ex = ex + ' ' + v.t; } if (v.ov) { e.overlaps++; e.oex = e.oex || ex + ' ' + v.ov; } if (v.cut) { e.cut++; e.oex = e.oex || ex + ' CUT ' + v.t; } res.set(k, e); };
  function inspect(box, key, ex) {
    for (const el of box.querySelectorAll('*')) { if (el.closest('svg')) continue; const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue; const px = parseFloat(getComputedStyle(el).fontSize); note(key + ' HTML', { px, t: el.className + ':' + el.textContent.trim().slice(0, 12), ov: '', cut: false }, ex); }
    for (const svg of box.querySelectorAll('svg')) {
      const vb = svg.viewBox.baseVal; const r = svg.getBoundingClientRect(); if (!vb || !vb.width || !r.width) continue;
      const scale = r.width / vb.width; const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim());
      const boxes = texts.map((t) => ({ t: t.textContent.trim(), px: parseFloat(getComputedStyle(t).fontSize) * scale, r: t.getBoundingClientRect() }));
      boxes.forEach((b, i) => { let ov = ''; const cut = b.r.left < r.left - 1 || b.r.right > r.right + 1 || b.r.top < r.top - 1 || b.r.bottom > r.bottom + 1;
        for (let j = 0; j < i; j++) { const c = boxes[j].r; const ix = Math.min(b.r.right, c.right) - Math.max(b.r.left, c.left), iy = Math.min(b.r.bottom, c.bottom) - Math.max(b.r.top, c.top); if (ix > 1 && iy > 2) ov = `"${boxes[j].t}"x"${b.t}"`; }
        note(key, { px: b.px, t: b.t, ov, cut }, ex); });
    }
  }
  for (const id of [101,102,103,104,105,106,107,108,109,110,111,112,113]) {
    const learn = TOPICS[id].learn; stage.innerHTML = `<main class="mission"><section class="card learn"><div class="learn-text">${learn.text}</div><div class="learn-fig">${learn.figure ? learn.figure() : ''}</div></section></main>`; inspect(stage, `${id} card`, `card`);
    for (let s = 1; s <= SEEDS; s++) {
      for (const q of makeRound(id, makeRng(s * 7919 + id), [])) {
        const parts = [['show', 'task-show', q.show], ...(q.hints || []).map((h, i) => ['H' + (i + 1), 'hint-box', h]), ['sol', 'hint-box', q.solution]];
        for (const [name, cls, html] of parts) { if (!html) continue; stage.innerHTML = `<main class="mission"><section class="card task"><div class="${cls}">${html}</div></section></main>`; inspect(stage, `${q.skill} ${name}`, `seed${s}`); }
        const pics = (q.options || []).filter((o) => o.pic); if (pics.length) { stage.innerHTML = `<main class="mission"><section class="card task"><div class="opts pics">${pics.map((o) => `<button class="opt"><span class="opt-pic">${o.pic}</span></button>`).join('')}</div></section></main>`; inspect(stage, `${q.skill} opts`, `seed${s}`); }
        for (const st of q.steps || []) for (const o of st.options || []) if (o.pic) { stage.innerHTML = `<main class="mission"><section class="card task"><div class="opts pics"><button class="opt"><span class="opt-pic">${o.pic}</span></button></div></section></main>`; inspect(stage, `${q.skill} stepopt`, `seed${s}`); }
      }
    }
  }
  return [...res].map(([k, v]) => ({ k, ...v }));
}, SEEDS);
const small = out.filter((r) => r.min < 12); const bad = out.filter((r) => r.overlaps || r.cut);
console.log(`TEXT UNDER 12px (${small.length}):`); small.forEach((r) => console.log(`  ${r.k}: min ${r.min.toFixed(1)}px  e.g. ${r.ex}`));
console.log(`OVERLAP/CUT (${bad.length}):`); bad.forEach((r) => console.log(`  ${r.k}: overlaps ${r.overlaps} cut ${r.cut} e.g. ${r.oex}`));
console.log(`${out.length} text groups checked, ${out.reduce((a, r) => a + r.n, 0)} texts`);
await browser.close();
process.exit(small.length || bad.length ? 1 : 0);
