// Writes shots/questions.html: sample questions of every exam station, with answers, for a person to read.
// Usage: node tools/question-report.mjs [questions per skill, default 2]
import { mkdirSync, writeFileSync } from 'node:fs';
import { EXAM_STATIONS, MOCK_STATION, SKILL_NAMES } from '../js/data/stations.js';
import { makeRng } from '../js/engine/generators.js';
import { TOPICS } from '../js/engine/exam/index.js';

const perSkill = Number(process.argv[2]) || 2;
const TIERS = { 1: 'קלה', 2: 'רגילה', 3: 'אתגר' };
const rng = makeRng(20261104);

function answerText(q) {
  if (q.type === 'choice') return q.options[q.answer].label || `ציור מספר ${q.answer + 1}`;
  if (q.type === 'multi') return q.answer.map((i) => q.options[i].label || `ציור מספר ${i + 1}`).join(' · ');
  if (q.type === 'pair') return q.labels.map((l, i) => `${l}: ${q.answer[i]}`).join(' · ');
  if (q.type === 'steps') return q.steps.map((s, i) => (s.type === 'choice' ? s.options[q.answer[i]].label : q.answer[i])).join(' ← ');
  if (q.type === 'draw') return 'ציור, ראו פתרון';
  return String(q.answer);
}

function options(q) {
  const list = q.options || q.steps?.flatMap((s) => s.options || []) || [];
  return list.length ? `<div class="opts">${list.map((o) => `<span>${o.pic || ''}${o.label || ''}</span>`).join('')}</div>` : '';
}

function card(q) {
  const steps = q.type === 'steps' ? `<ol>${q.steps.map((s) => `<li>${s.prompt}</li>`).join('')}</ol>` : '';
  return `<article>
    <small>${SKILL_NAMES[q.skill]} · ${TIERS[q.tier]}</small>
    <p class="q">${q.prompt}</p><div>${q.show}</div>${steps}${options(q)}
    <p class="a"><b>תשובה:</b> ${answerText(q)}</p>
    <details><summary>רמזים ופתרון</summary>${q.hints.map((h, i) => `<div><b>רמז ${i + 1}:</b> ${h}</div>`).join('')}<div><b>פתרון:</b> ${q.solution}</div></details>
  </article>`;
}

function section(s) {
  const topic = TOPICS[s.id];
  const cards = topic.generators.flatMap((g) => Array.from({ length: perSkill }, (_, i) => {
    const tier = g.tiers[i % g.tiers.length];
    return { ...g.make(rng, tier), skill: g.skill, tier };
  }));
  return `<section><h2>${s.name}: ${s.topic}</h2><p>${topic.learn?.text || ''}</p>${cards.map(card).join('')}</section>`;
}

const css = `body{font:16px/1.5 system-ui,sans-serif;max-width:860px;margin:auto;padding:16px}
h2{margin-top:32px;border-bottom:2px solid #6a5ae0}article{border:1px solid #ccc;border-radius:8px;padding:12px;margin:12px 0}
small{color:#666}.q{font-weight:600}.a{color:#176b3a}.opts{display:flex;flex-wrap:wrap;gap:8px}.opts span{border:1px solid #ddd;border-radius:6px;padding:4px 8px}
svg{max-width:280px;height:auto}.num{unicode-bidi:isolate}`;
const body = EXAM_STATIONS.filter((s) => s.id !== MOCK_STATION && TOPICS[s.id]).map(section).join('');
mkdirSync('shots', { recursive: true });
writeFileSync('shots/questions.html', `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>דוח שאלות, מסע המבחן</title><link rel="stylesheet" href="../css/style.css"><style>${css}</style><body><h1>דוח שאלות: מסע המבחן</h1>${body}</body></html>`);
console.log('wrote shots/questions.html');
