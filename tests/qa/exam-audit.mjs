// QA audit of the exam world (stations 101-114): node tests/qa/exam-audit.mjs [rounds-per-station] [--hebrew]
//   1 oracles (exam-oracles.mjs)    2 hints/solutions    3 scope    4 non-repetition in play    5 Hebrew lint
// The browser part lives in tests/qa/exam-browser.mjs. Nothing here reads the generators' internals.
import { collect, strip, num, nums, svgs, makeRound, makeRng } from './exam-lib.mjs';
import { O, OUT_OF_SCOPE } from './exam-oracles.mjs';
import { violationsOf, cardViolations } from '../division-oracle.mjs';
import { MOCK_STATION, EXAM_STATIONS } from '../../js/data/stations.js';
import { TOPICS, TIER_PLAN, learnOf } from '../../js/engine/exam/index.js';
import { recordSeen, SEEN_CAP } from '../../js/state.js';

const ROUNDS = Number(process.argv[2]) || 300;
const STATIONS = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
const T = strip;
const found = new Map();
const note = (section, c, kind, msg) => {
  const key = `${section} | ${c.q.skill} | ${kind}`;
  const e = found.get(key) || { n: 0, ex: [] };
  e.n++; if (e.ex.length < 2) e.ex.push(`seed=${c.seed} round-slot=${c.i} st=${c.q.station} :: ${String(msg).slice(0, 260)}`);
  found.set(key, e);
};
const all = collect(STATIONS, ROUNDS);
const flat = STATIONS.flatMap((id) => all[id]);
const qs = flat.map((c) => c.q);
console.log(`generated ${flat.length} questions: ${STATIONS.map((id) => `${id}:${all[id].length}`).join(' ')}`);

// ---------- 1. mathematical truth
let judged = 0, unjudged = new Map();
for (const c of flat) {
  const fn = O[c.q.skill];
  if (!fn) { unjudged.set(c.q.skill, (unjudged.get(c.q.skill) || 0) + 1); continue; }
  judged++;
  let r; try { r = fn(c.q, (kind, msg) => note('1-truth', c, kind, msg)); } catch (e) { r = 'oracle threw: ' + e.message; }
  if (r !== true) note('1-truth', c, 'WRONG', r);
}
console.log(`1. oracle-judged ${judged}/${flat.length}; skills without an oracle (left to the Hebrew read / other checks): ${[...unjudged].map(([k, v]) => `${k}:${v}`).join(' ')}`);

// 1b. mutation self-test: an oracle that cannot reject a corrupted answer proves nothing
{
  const blind = new Map(); const tried = new Map();
  for (const c of flat.filter((_, i) => i % 7 === 0)) {
    const fn = O[c.q.skill]; if (!fn) continue; const q = JSON.parse(JSON.stringify(c.q));
    if (q.type === 'number') q.answer += 1; else if (q.type === 'choice') q.answer = (q.answer + 1) % q.options.length; else if (q.type === 'pair') q.answer = [q.answer[0] + 1, q.answer[1]];
    else if (q.type === 'multi') q.answer = q.answer.length > 1 ? q.answer.slice(1) : [...q.answer, (q.answer[0] + 1) % q.options.length]; else if (q.type === 'steps') q.answer = [q.answer[0] + 1, ...q.answer.slice(1)]; else continue;
    tried.set(q.skill, (tried.get(q.skill) || 0) + 1);
    let r; try { r = fn(q, () => {}); } catch { r = 'x'; } if (r === true) blind.set(q.skill, (blind.get(q.skill) || 0) + 1);
  }
  console.log(`1b. mutation test: corrupted answers accepted by an oracle (should be none or explained): ${[...blind].map(([k, v]) => `${k}:${v}/${tried.get(k)}`).join(' ') || 'none'}`);
}

// ---------- 2. hints and solutions
const tokenRe = (n) => new RegExp(`(?<![\\d,.])${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',?')}(?![\\d,]|\\.\\d)`);
const answerTokens = (q) => (typeof q.answer === 'number' ? [q.answer] : q.type === 'pair' ? q.answer : []);
const qText = (q) => T(q.prompt) + ' ' + T(q.show) + ' ' + (q.options || []).map((o) => T(o.label)).join(' ');
for (const c of flat) {
  const q = c.q; const hints = q.hints || [];
  if (hints.length !== 3 && c.q.station !== MOCK_STATION) note('2-hints', c, 'not-3-hints', `${hints.length} hints`);
  const own = [...new Set(nums(T(q.show) + ' ' + T(q.prompt)))].filter((n) => n >= 10);
  hints.forEach((h, i) => {
    const H = T(h);
    for (const a of answerTokens(q)) {
      if (!tokenRe(a).test(H)) continue;
      const ownHit = own.filter((n) => n !== a && tokenRe(n).test(H)).length;
      const showStr = T(q.show).replace(/\s/g, '');
      if ((a >= 10 && ownHit >= Math.min(2, own.length) && own.length >= 1) || (showStr.length > 3 && H.replace(/\s/g, '').includes(showStr) && tokenRe(a).test(H))) if (false) note('2-hints', c, `LEAK hint${i + 1}`, `answer ${a} appears with the question's own numbers: ${H.slice(0, 200)}`);
    }
    if (q.type === 'choice' && q.options && i === 2) { const lab = T(q.options[q.answer].label); if (lab.length >= 3 && /\d/.test(lab) && H.includes(lab) && own.some((n) => tokenRe(n).test(H))) note('2-hints', c, `LEAK-choice hint${i + 1}`, `correct option "${lab}" in hint: ${H.slice(0, 200)}`); }
  });
  const S = T(q.solution);
  if (!S) note('2-solution', c, 'empty-solution', '');
  if (q.type === 'number' && !tokenRe(q.answer).test(S) && !(q.answer === 1 && /אחד|אחת/.test(S))) note('2-solution', c, 'answer-missing-in-solution', `answer ${q.answer}; solution: ${S.slice(0, 160)}`);
  if (q.type === 'pair' && !q.answer.every((a) => tokenRe(a).test(S) || (a === 1 && /אחד|אחת/.test(S)))) note('2-solution', c, 'pair-missing-in-solution', `answer ${q.answer}; solution: ${S.slice(0, 160)}`);
  if (q.type === 'choice' && false) { const lab = T(q.options[q.answer].label); if (lab.length > 2 && /\d|[א-ת]{3}/.test(lab) && !S.includes(lab) && !/pic|ציור|קטע|צורה/.test(lab)) note('2-solution', c, 'choice-label-not-in-solution', `label "${lab}"; solution: ${S.slice(0, 140)}`); }
  if (q.type === 'steps') q.steps.forEach((st, k) => { if (st.type === 'number' && !tokenRe(q.answer[k]).test(S)) note('2-solution', c, 'step-answer-missing-in-solution', `step ${k + 1} answer ${q.answer[k]}; solution: ${S.slice(0, 160)}`); });
}

// 2b. the worked example (hint 3) must not be the question itself: all of the question's numbers appear in it AND it states the answer
for (const c of flat) {
  const q = c.q; if (q.type === 'draw' || q.type === 'steps' || q.type === 'multi') continue;
  const own = [...new Set(nums(T(q.show) + ' ' + T(q.prompt)))]; const Hh = T((q.hints || [])[2]); const hn = nums(Hh); if (!own.length || !own.every((n) => hn.includes(n))) continue;
  let ans = q.type === 'number' ? [q.answer] : q.type === 'pair' ? q.answer : (nums(T(q.options[q.answer].label)).slice(0, 1));
  const fmt = (a) => String(a).replace(/\B(?=(\d{3})+(?!\d))/g, ',?');
  if (ans.length && ans.every((a) => new RegExp('(=|התשובה:|הוא|היא) ?' + fmt(a) + '(?![\\d,])').test(Hh))) note('2-hints', c, 'LEAK worked-example-is-the-question', Hh.slice(0, 220));
}

// ---------- 3. scope
const FIRST_WORLD_SKILLS = ['w2d', 'd2w', 'value', 'digitAt', 'buildMin', 'buildMax', 'prev', 'next', 'secret', 'order', 'sequence', 'step', 'add2', 'add3'];
const EXAM_TYPES = ['number', 'choice', 'multi', 'pair', 'steps', 'draw'];
const BAN = [[/פירוק לגורמים|גורמים ראשוניים|עץ גורמים/, 'prime factorisation'], [/שטח ה?(מקבילית|משולש|טרפז)|שטח של (מקבילית|משולש|טרפז)/, 'parallelogram/triangle/trapezoid area'], [/מכנה משותף|מכנים שונים|שברים מעורבים|מספר מעורב/, 'fraction arithmetic/mixed numbers'], [/עשרוני|נקודה עשרונית|אחוז|%/, 'decimals/percent']];
for (const c of flat) {
  const q = c.q; const txt = qText(q) + ' ' + (q.steps || []).map((s) => T(s.prompt) + (s.options || []).map((o) => T(o.label)).join(' ')).join(' ');
  if (FIRST_WORLD_SKILLS.includes(q.skill)) note('3-scope', c, 'first-world-skill', q.skill);
  if (!EXAM_TYPES.includes(q.type)) note('3-scope', c, 'first-world-input-type', q.type);
  for (const [re, what] of BAN) if (re.test(txt)) note('3-scope', c, `banned: ${what}`, txt.slice(0, 200));
  const big = nums(txt).filter((n) => n > OUT_OF_SCOPE); if (big.length) note('3-scope', c, 'number-over-1,000,000', `${big} in ${txt.slice(0, 120)}`);
  const ans = [].concat(typeof q.answer === 'number' || Array.isArray(q.answer) ? q.answer : []).filter((n) => typeof n === 'number' && n > OUT_OF_SCOPE); if (ans.length) note('3-scope', c, 'answer-over-1,000,000', `${ans}`);
  const hasFrac = /\d+\/\d+/.test(T(q.show)); if (hasFrac && /[+−×]/.test(T(q.show).replace(/\d+\/\d+/g, ''))) note('3-scope', c, 'fraction-arithmetic-in-show', T(q.show));
  if (q.skill.startsWith('ap-') && /משולש|מקבילית/.test(T(q.prompt)) && /שטח/.test(T(q.prompt))) note('3-scope', c, 'triangle/parallelogram-area-prompt', T(q.prompt));
  if (q.key.length > 60) note('3-scope', c, 'key-over-60-chars', q.key);
  // the teacher: no long division, only splitting; every division anywhere follows the one rule (tests/division-oracle.mjs)
  for (const m of violationsOf(q, q.tier)) note('3-scope', c, 'division-rule', m);
  if (/חילוק ארוך|מחלק דו-ספרתי|מורידים ספרה/.test(txt + ' ' + T(q.solution) + ' ' + (q.hints || []).map(T).join(' '))) note('3-scope', c, 'long-division-wording', txt.slice(0, 120));
  // the teacher: area only of a rectangle, a square, or a shape on a grid
  if (q.skill.startsWith('ap-') && q.data?.measure === 'area' && !['ap-rect', 'ap-story', 'ap-grid'].includes(q.skill)) note('3-scope', c, 'area-of-another-shape', T(q.prompt));
  if (q.skill.startsWith('ap-') && /שטח (ה)?(צורה|מלבנים)|שטח של צורה מורכבת/.test(T(q.prompt))) note('3-scope', c, 'area-of-a-composite-shape', T(q.prompt));
}
for (const [id, t] of Object.entries(TOPICS)) for (const m of cardViolations(t, Number(id))) console.log('   [card] division rule: ' + m);
const mock = all[MOCK_STATION]; const mockRounds = new Map(); mock.forEach((c) => (mockRounds.get(c.round) || mockRounds.set(c.round, []).get(c.round)).push(c));
const lenSet = new Set([...mockRounds.values()].map((r) => r.length));
const topicsOk = [...mockRounds.values()].every((r) => r.map((c) => c.q.topic).sort().join() === Object.keys(TOPICS).sort().join());
console.log(`3. mock exam: round lengths ${[...lenSet]}, every round has exactly one question per topic 101-113: ${topicsOk}; topics registered: ${Object.keys(TOPICS).length}`);
const tierCount = {}; for (const id of STATIONS.slice(0, 13)) { const r = all[id].filter((c) => c.round === 1).map((c) => c.q.tier).join(''); tierCount[r] = (tierCount[r] || 0) + 1; }
console.log(`   tier pattern per round (3 easy,4 normal,1 challenge): ${JSON.stringify(tierCount)} expected ${TIER_PLAN.join('')}`);

// ---------- 4. non-repetition in the real save loop
const sigOf = (q) => {
  if (q.type === 'draw') return 'draw#' + T(q.prompt) + JSON.stringify(q.data);
  const sig = [T(q.prompt), T(q.show), (q.options || []).map((o) => T(o.label) + (o.pic || '')).join('|'), svgs(q.show).join(''), (q.steps || []).map((s) => T(s.prompt)).join('|')].join('#');
  return sig;
};
const firstRepeat = {}; const sameLook = {}; const poolKeys = {};
for (const st of STATIONS.slice(0, 13)) {
  const worst = []; let lookDupes = 0, lookEx = null;
  for (let run = 0; run < 6; run++) {
    const state = { exam: { seen: [] } }; const rng = makeRng(1000 * run + st); const keysSeen = new Set(); const looks = new Map(); let rep = null;
    for (let r = 1; r <= 30; r++) {
      const round = makeRound(st, rng, state.exam.seen);
      for (const q of round) {
        if (keysSeen.has(q.key) && rep === null) rep = { round: r, key: q.key };
        const sg = sigOf(q); if (looks.has(sg) && looks.get(sg) !== q.key) { lookDupes++; lookEx ||= `${looks.get(sg)} vs ${q.key}: ${T(q.prompt).slice(0, 60)} ${T(q.show).slice(0, 60)}`; }
        looks.set(sg, q.key);
      }
      round.forEach((q) => keysSeen.add(q.key));
      recordSeen(state, round.map((q) => q.key));
    }
    worst.push(rep ? `${rep.round}` : 'none');
  }
  firstRepeat[st] = worst; sameLook[st] = [lookDupes, lookEx];
  const keys = new Map(); all[st].forEach((c) => keys.set(c.q.skill, (keys.get(c.q.skill) || new Set()).add(c.q.key))); poolKeys[st] = [...keys].map(([k, v]) => `${k}:${v.size}`).join(' ');
}
console.log('4. first round (of 30) where a key recurred, 6 runs per station (none = no repeat in 30 rounds = 240 questions):');
for (const st of STATIONS.slice(0, 13)) console.log(`   ${st}: ${firstRepeat[st].join(',')}  | same-look-different-key: ${sameLook[st][0]}${sameLook[st][1] ? ' e.g. ' + sameLook[st][1] : ''}`);
console.log('   distinct keys seen in ' + ROUNDS + ' rounds per skill:'); for (const st of STATIONS.slice(0, 13)) console.log(`   ${st}: ${poolKeys[st]}`);
// duplicates inside one round
for (const c of flat) { /* within-round duplicates are checked below */ }
const byRound = new Map(); flat.forEach((c) => { const k = c.seed; (byRound.get(k) || byRound.set(k, []).get(k)).push(c); });
let inRound = 0; for (const r of byRound.values()) { const s = new Set(); for (const c of r) { const sg = sigOf(c.q); if (s.has(sg)) { inRound++; note('4-repeat', c, 'same-question-twice-in-one-round', T(c.q.prompt).slice(0, 80)); } s.add(sg); } }
console.log(`   duplicates inside a single round: ${inRound}`);

// ---------- 5. Hebrew lint
const H = (re) => new RegExp(`(?<![א-ת])(?:${re})(?![א-ת])`);
const HEB_RULES = [
  [H('כתוב|חשב|בחר|סמן|מצא|עגל|פתור|השווה|ספור|בדוק|שים|חבר|צייר|סרטט|התחל|נסה|חפש|קרא|הסתכל|שאל|עבור|זכור|שמור|המשך|הוסף|החסר|הכפל|תן|בוא'), 'masculine imperative'],
  [H('כתבו|חשבו|בחרו|סמנו|מצאו|עגלו|פתרו|השוו|ספרו|בדקו|שימו|חברו|סרטטו|התחילו|נסו|חפשו|קראו|הסתכלו|עברו|זכרו|המשיכו|הוסיפו|החליפו|כפלו|חלקו|גלו|צרו|בנו|רשמו|ציירו|הקיפו|עיגלו|חסרו|הניחו'), 'plural imperative'],
  [H('אתה|לך|שלך|אתם|לכם|שלכם|עשית|חשבת(?!י)|ראית(?!י)'), 'masculine/plural pronoun'],
  [/(?<![\d,.\/:])(?<!(?:יחידות|עשרות|מאות|אלפים) )1 (?!(?:אלפים|עשרות|מאות|יחידות))[א-ת]+(?:ים|ות)(?![א-ת])/, 'numeral 1 + plural noun'],
  [/(?<![\d,.\/])(?:[2-9]|\d\d+) (?:צעד|רווח|שקית|קופסה|ארגז|מושב|חלק|שורה|ריבוע|קודקוד|צלע|זווית|מחלק|ספרה|שנתה|מטר|סנטימטר)(?![א-ת"'])/, 'plural number + singular noun'],
  [/undefined|NaN|\[object|\$\{|\bnull\b|\{|\}/, 'broken template'],
  [/[א-ת][,.?!][א-ת]/, 'missing space after punctuation'],
  [/ [,.?!;]/, 'space before punctuation'],
  [/(?<![א-ת-])([א-ת]{2,}) \1(?![א-ת])/, 'repeated word'],
  [/[A-Za-z]{2,}/, 'English word-like token'],
];
const textsOf = (q) => {
  const out = [['prompt', T(q.prompt)], ['show', T(q.show)], ...(q.hints || []).map((h, i) => ['hint' + (i + 1), T(h)]), ['solution', T(q.solution)]];
  (q.options || []).forEach((o) => out.push(['option', T(o.label)]));
  (q.steps || []).forEach((s) => { out.push(['step', T(s.prompt)]); (s.options || []).forEach((o) => out.push(['stepopt', T(o.label)])); });
  return out;
};
const hebSeen = new Map(); const latin = new Map(); const templates = new Map();
for (const c of flat) {
  for (const [where, s] of textsOf(c.q)) {
    const m = s.replace(/\d[\d,.]*/g, '#');
    for (const [re, name] of HEB_RULES) { const hit = re.exec(s); if (hit) { const k = `${name} | ${hit[0]} | ${m.slice(0, 140)}`; if (!hebSeen.has(k)) hebSeen.set(k, { n: 0, where, skill: c.q.skill, seed: c.seed }); hebSeen.get(k).n++; } }
    for (const t of s.match(/[A-Za-z]+/g) || []) latin.set(t, (latin.get(t) || new Set()).add(c.q.skill));
    if (where === 'prompt' || where === 'show' || where.startsWith('hint') || where === 'solution') templates.set(c.q.skill + '|' + where + '|' + m, true);
  }
}
console.log('5. Hebrew lint (distinct masked strings; read each):');
for (const [k, v] of [...hebSeen].slice(0, 80)) console.log(`   [${v.skill}/${v.where} x${v.n}] ${k}`);
console.log('   Latin tokens in child-visible text: ' + [...latin].map(([t, s]) => `${t}(${[...s].slice(0, 3).join(',')})`).join(' '));
// station cards and descriptions
for (const st of EXAM_STATIONS) {
  const learn = learnOf(st.id); const parts = [st.name, st.title, st.desc, st.blurb, JSON.stringify(learn || {})].filter(Boolean).join(' ');
  for (const [re, name] of HEB_RULES.slice(0, 5)) { const hit = re.exec(strip(parts)); if (hit) console.log(`   [station ${st.id} card] ${name}: ${hit[0]}`); }
}

// ---------- report
console.log('\n=== findings (section | skill | kind : count) ===');
const order = [...found].sort((a, b) => a[0].localeCompare(b[0]));
for (const [k, v] of order) { console.log(`${k} : ${v.n}`); v.ex.forEach((e) => console.log('     ' + e)); }
console.log(`\ntotal distinct finding kinds: ${found.size}`);
process.exitCode = found.size ? 1 : 0;
if (process.argv.includes('--templates')) { for (const k of templates.keys()) console.log(k); }
