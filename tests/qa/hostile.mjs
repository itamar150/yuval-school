import { makeRng, makeRound } from '../../js/engine/generators.js';
import { check } from '../../js/engine/diagnose.js';

const hostile = [NaN, -1, -0, 0, Infinity, 1e300, 2 ** 53, '12', '', null, undefined, [], {}, [NaN], [NaN, NaN, NaN], [1], [1, 2], [null, null, null], ['a', 'b', 'c'], '9'.repeat(5000), '0'.repeat(50), 12345678901234567890, [Infinity, -Infinity, 0], [[]], true];
let thrown = 0, wrongOk = 0;
const wrongAccepted = [];
for (let seed = 1; seed <= 40; seed++) for (let st = 1; st <= 7; st++) for (const q of makeRound(st, makeRng(seed))) for (const h of hostile) {
  try {
    const r = check(q, h);
    if (r.correct) { wrongOk++; wrongAccepted.push([q.skill, JSON.stringify(h)]); }
    if (r.correct === false && r.tag == null) wrongAccepted.push(['null tag', q.skill, JSON.stringify(h)]);
  } catch (e) { thrown++; if (true) wrongAccepted.push(['THROW', q.skill, q.type, String(h).slice(0, 20), e.message]); }
}
const uniq = new Map(); for (const w of wrongAccepted) { const k = w.slice(0, 4).join('|'); uniq.set(k, (uniq.get(k) || 0) + 1); }
console.log('thrown', thrown, 'wrongly accepted', wrongOk);
for (const [k, v] of uniq) console.log(k, v);
