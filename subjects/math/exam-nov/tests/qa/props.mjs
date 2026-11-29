import { makeRng, makeRound, makeSimilar } from '../../js/engine/generators.js';
import { toWords } from '../../js/engine/hebrewNumbers.js';
import { check } from '../../js/engine/diagnose.js';

const bugs = new Map();
const bug = (k, info) => { if (!bugs.has(k)) bugs.set(k, { n: 0, info }); bugs.get(k).n++; };

const digitsOf = (n) => String(n).split('').map(Number);
const minNum = (ds) => { // brute-force-ish min without leading zero
  const s = ds.slice().sort((a, b) => a - b); let best = null;
  const seen = new Set();
  const rec = (rest, acc) => { if (!rest.length) { if (acc[0] !== 0 || acc.length === 1) { const v = Number(acc.join('')); if (best === null || v < best) best = v; } return; }
    rest.forEach((d, i) => { if (seen.size > 2e5) return; rec(rest.filter((_, j) => j !== i), acc.concat(d)); }); };
  if (ds.length <= 7) rec(s, []); return best; };
const maxNum = (ds) => Number(ds.slice().sort((a, b) => b - a).join(''));

function verify(q, tag) {
  const k = (m) => `st${q.station}/${q.skill}: ${m}`;
  switch (q.skill) {
    case 'value': { const { n, pos } = q.data; const s = String(n); const d = Number(s[s.length - 1 - pos]);
      if (q.answer !== d * 10 ** pos) bug(k('value wrong'), { n, pos });
      if (s.split(String(d)).length !== 2) bug(k('digit not unique in number (ambiguous)'), { n, pos });
      if (d === 0) bug(k('zero digit asked'), { n, pos }); break; }
    case 'digitAt': { const { n, pos } = q.data; const s = String(n);
      if (pos >= s.length) bug(k('pos beyond number length'), { n, pos });
      if (q.answer !== Number(s[s.length - 1 - pos])) bug(k('wrong'), { n, pos });
      break; }
    case 'buildMin': case 'buildMax': { const ds = q.data.digits;
      const exp = q.skill === 'buildMin' ? String(minNum(ds)) : String(maxNum(ds));
      if (String(q.answer) !== exp && !(q.skill === 'buildMin' && exp.length !== q.answer.length)) bug(k('answer differs'), { ds, a: q.answer, exp });
      if (q.skill === 'buildMin' && q.answer[0] === '0') bug(k('leading zero answer'), { ds });
      const mn = String(minNum(ds)), mx = String(maxNum(ds)); if (mn === mx) bug(k('min==max'), { ds });
      if (q.tiles.length !== q.answer.length) bug(k('tiles/answer length'), { ds });
      break; }
    case 'prev': case 'next': case 'secret': { const { shown, delta } = q.data; if (q.answer !== shown + delta) bug(k('wrong'), { shown }); if (q.answer < 0) bug(k('negative'), { shown }); break; }
    case 'order': { const t = q.tiles; if (new Set(t).size !== t.length) bug(k('dup numbers'), { t });
      const exp = t.slice().sort((a, b) => a - b); if (JSON.stringify(exp) !== JSON.stringify(q.answer)) bug(k('wrong'), { t });
      if (JSON.stringify(t) === JSON.stringify(q.answer)) bug(k('tiles already sorted'), { t });
      if (t.length !== 5) bug(k('count'), { t }); break; }
    case 'sequence': { const { shown, step } = q.data; const exp = [3, 4, 5].map((i) => shown[0] + i * step);
      if (JSON.stringify(exp) !== JSON.stringify(q.answer)) bug(k('wrong'), { shown, step });
      if (q.answer.some((x) => x <= 0) || shown.some((x) => x <= 0)) bug(k('non-positive'), { shown, step }); break; }
    case 'step': { const { terms, step } = q.data; const d = terms[1] - terms[0];
      if (q.answer !== Math.abs(d)) bug(k('wrong'), { terms }); if (terms.some((x) => x <= 0)) bug(k('non-positive'), { terms }); break; }
    case 'add2': case 'add3': { const a = q.data.addends; if (q.answer !== a.reduce((x, y) => x + y, 0)) bug(k('sum wrong'), { a });
      if (a.length !== (q.skill === 'add2' ? 2 : 3)) bug(k('count'), { a }); break; }
    case 'w2d': if (toWords(q.answer) === undefined) bug(k('x'), {}); break;
    case 'd2w': { const n = Number(q.show.replace(/<[^>]+>/g, '').replace(/,/g, ''));
      if (q.answer.join(' ') !== toWords(n)) bug(k('tokens != words'), { n });
      // tiles must be a superset (multiset) of answer
      const cnt = (a) => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {}); const ct = cnt(q.tiles), ca = cnt(q.answer);
      for (const x in ca) if ((ct[x] || 0) < ca[x]) bug(k('tile missing'), { n, x });
      if (q.tiles.length === q.answer.length) bug(k('no extras'), { n });
      // an alternative tile order that yields same text but rejected?
      if (new Set(q.answer).size !== q.answer.length) { const r = check(q, q.answer.slice()); if (!r.correct) bug(k('self reject'), { n }); }
      break; }
  }
  // self-check: correct answer accepted; check never throws
  const input = q.type === 'sequence' || q.type === 'order' || q.type === 'words' ? q.answer.slice() : q.answer;
  try { if (!check(q, input).correct) bug(k('own answer rejected'), { a: q.answer }); } catch (e) { bug(k('check threw ' + e.message), {}); }
}

let nq = 0;
for (let seed = 1; seed <= Number(process.env.SEEDS || 300); seed++) {
  for (let st = 1; st <= 7; st++) {
    const rng = makeRng(seed * 7 + st);
    let round;
    try { round = makeRound(st, rng); } catch (e) { bug(`makeRound ${st} threw ${e.message}`, { seed }); continue; }
    for (const q of round) {
      verify(q); nq++;
      try { const s = makeSimilar(q, rng); verify(s); nq++; if (s.skill !== q.skill) bug('similar skill differs ' + q.skill, {}); } catch (e) { bug(`makeSimilar ${q.skill} threw ${e.message}`, { seed }); }
    }
  }
}
console.log('questions checked', nq);
for (const [k, v] of bugs) console.log('BUG', k, 'x' + v.n, JSON.stringify(v.info));
if (!bugs.size) console.log('generators clean');
