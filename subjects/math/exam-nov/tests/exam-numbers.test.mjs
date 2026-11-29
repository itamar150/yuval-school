// Tests for exam stations 102 (number line), 104 (primes) and 109 (estimation).
// Every answer is recomputed here independently of the generators: primes by a sieve, rounding on the
// digit string, arithmetic parsed from the prompt or the options, number-line values from the drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const G = await import('../js/engine/generators.js');
const { seenHash } = await import('../js/seenHash.js');
const { TOPICS, TIER_PLAN } = await import('../js/engine/exam/index.js');
const { check, TAG_TIPS } = await import('../js/engine/diagnose.js');
const { SKILL_NAMES } = await import('../js/data/stations.js');
const { makeRound, makeSimilar, makeRng } = G;

const SEEDS = 1000;
const STATIONS = [102, 104, 109];
const toNum = (s) => Number(String(s).replace(/,/g, ''));
const text = (html) => String(html).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

// An independent sieve of Eratosthenes.
const SIEVE = (() => {
  const a = new Array(400).fill(true);
  a[0] = a[1] = false;
  for (let i = 2; i * i < a.length; i++) if (a[i]) for (let j = i * i; j < a.length; j += i) a[j] = false;
  return a;
})();
const isPrime = (n) => SIEVE[n] === true;

// Rounding half up, done on the digit string.
function roundStr(n, p) {
  const s = String(n);
  const cut = String(p).length - 1;
  const head = Number(s.slice(0, s.length - cut) || '0');
  const digit = Number(s[s.length - cut]);
  return (head + (digit >= 5 ? 1 : 0)) * p;
}
// Leading-digit rounding on the digit string.
function leadStr(x) {
  const s = String(x);
  if (s.length === 1) return x;
  return (Number(s[0]) + (Number(s[1]) >= 5 ? 1 : 0)) * 10 ** (s.length - 1);
}
const calc = (a, op, b) => (op === '×' ? a * b : a + b);
const EXPR = /([\d,]+) ([×+]) ([\d,]+)/;
const parseExpr = (s) => { const m = text(s).match(EXPR); return [toNum(m[1]), m[2], toNum(m[3])]; };

// ---------- the drawing: labels and marks parsed back out of the SVG ----------
function parseLine(svg) {
  const labels = [...svg.matchAll(/<text x="([\d.]+)" y="72"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ x: Number(m[1]), t: m[2] }));
  const marks = [...svg.matchAll(/<circle cx="([\d.]+)" cy="44" r="6"/g)].map((m) => Number(m[1]));
  const letters = [...svg.matchAll(/<text x="([\d.]+)" y="28"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ x: Number(m[1]), t: m[2] }));
  return { labels, marks, letters };
}
// The index of the tick (from the figure's own coordinates) that is nearest to x.
const tickAt = (ticks, x) => ticks.reduce((best, t, i) => (Math.abs(t.x - x) < Math.abs(ticks[best].x - x) ? i : best), 0);
// Value of tick `i`, worked out from the written numbers only.
function valueFromLabels(q, parsed, i) {
  const { ticks } = q.data.points;
  const known = parsed.labels.filter((l) => l.t !== '?').map((l) => ({ i: tickAt(ticks, l.x), v: toNum(l.t) }));
  assert.ok(known.length >= 2, 'two written numbers to work from');
  const step = (known[known.length - 1].v - known[0].v) / (known[known.length - 1].i - known[0].i);
  assert.ok(Number.isInteger(step) && step > 0);
  known.forEach((k) => assert.equal(k.v, known[0].v + (k.i - known[0].i) * step, 'the written numbers lie on one scale'));
  return { value: known[0].v + (i - known[0].i) * step, step };
}

function verify(q) {
  const t = q.tier;
  switch (q.skill) {
    // ----- number line -----
    case 'nl-value': {
      const p = parseLine(q.show);
      assert.equal(p.marks.length, 1);
      const i = tickAt(q.data.points.ticks, p.marks[0]);
      assert.equal(q.answer, valueFromLabels(q, p, i).value);
      break;
    }
    case 'nl-jump': {
      assert.equal(q.answer, valueFromLabels(q, parseLine(q.show), 0).step);
      break;
    }
    case 'nl-segment': {
      const p = parseLine(q.show);
      const labels = p.labels.map((l) => toNum(l.t));
      assert.equal(labels.length, 5);
      const mm = text(q.prompt).match(/המספר ([\d,]+)\?/);
      assert.ok(mm, text(q.prompt));
      const n = toNum(mm[1]);
      const seg = labels.findIndex((v, i) => i < 4 && v < n && n < labels[i + 1]);
      assert.ok(seg >= 0, 'the number is strictly inside one segment');
      const letter = 'אבגד'[seg];
      assert.equal(q.options[q.answer].label, `קטע ${letter}`);
      const dot = p.letters.find((l) => l.t === letter);
      assert.ok(dot.x > p.labels[seg].x && dot.x < p.labels[seg + 1].x, 'the letter sits in its segment');
      assert.equal(new Set(q.options.map((o) => o.label)).size, 4);
      break;
    }
    case 'nl-fill': {
      const p = parseLine(q.show);
      const holes = p.labels.filter((l) => l.t === '?').sort((a, b) => a.x - b.x);
      assert.equal(holes.length, t === 3 ? 2 : 1);
      const values = holes.map((h) => valueFromLabels(q, p, tickAt(q.data.points.ticks, h.x)).value);
      if (q.type === 'number') assert.equal(q.answer, values[0]);
      else assert.deepEqual(q.answer, values);
      break;
    }
    // ----- primes -----
    case 'pr-one': {
      const n = toNum(q.key.split('|')[1]);
      assert.deepEqual(q.options.map((o) => o.label), ['ראשוני', 'פריק', 'לא ראשוני ולא פריק']);
      assert.equal(q.answer, n === 1 ? 2 : isPrime(n) ? 0 : 1);
      assert.ok(n >= 1 && n <= (t === 1 ? 40 : t === 2 ? 100 : 150));
      if (t === 3) assert.ok(n >= 50);
      break;
    }
    case 'pr-multi': {
      const nums = q.options.map((o) => toNum(o.label));
      assert.ok(nums.length >= 6 && nums.length <= 8);
      assert.deepEqual(nums, nums.slice().sort((a, b) => a - b));
      assert.equal(new Set(nums).size, nums.length);
      assert.deepEqual(q.answer, nums.map((n, i) => (isPrime(n) ? i : -1)).filter((i) => i >= 0));
      assert.ok(nums.every((n) => n >= 1 && n <= (t === 1 ? 30 : t === 2 ? 100 : 150)));
      break;
    }
    case 'pr-why': {
      const [, ns, ds] = q.key.split('|');
      const n = Number(ns);
      assert.ok(n > 3 && !isPrime(n));
      const labels = q.options.map((o) => toNum(o.label));
      assert.equal(labels.filter((d) => n % d === 0).length, 1, 'exactly one option divides the number');
      assert.equal(labels[q.answer], Number(ds));
      assert.equal(n % Number(ds), 0);
      assert.ok(labels.every((d) => d > 1 && d < n));
      assert.ok(n <= (t === 1 ? 40 : t === 2 ? 100 : 150));
      break;
    }
    case 'pr-least': {
      const n = Number(q.key.split('|')[1]);
      assert.ok(n > 3 && !isPrime(n));
      let d = 2;
      while (n % d !== 0) d++;
      assert.equal(q.answer, d);
      assert.ok(isPrime(q.answer) && n <= (t === 2 ? 100 : 150));
      break;
    }
    case 'pr-next': {
      const n = Number(q.key.split('|')[1]);
      let k = n + 1;
      while (!isPrime(k)) k++;
      assert.equal(q.answer, k);
      assert.ok(n >= 2 && q.answer <= (t === 1 ? 31 : t === 2 ? 101 : 151));
      break;
    }
    case 'pr-claim': {
      const FIXED = {
        'המספר 2 הוא מספר ראשוני, אפילו שהוא זוגי.': true, 'המספר 1 אינו ראשוני וגם אינו פריק.': true, 'לכל מספר פריק יש יותר משני מחלקים.': true,
        'כל מספר ראשוני שגדול מ-2 הוא מספר אי-זוגי.': true, 'למספר ראשוני יש בדיוק שני מחלקים.': true,
        'המספר 1 הוא מספר ראשוני.': false, 'המספר 2 הוא מספר פריק, כי הוא זוגי.': false, 'כל המספרים הזוגיים הם מספרים פריקים.': false,
        'כל המספרים האי-זוגיים הם מספרים ראשוניים.': false, 'למספר ראשוני יש שלושה מחלקים.': false, 'המספר 1 הוא מספר פריק.': false,
        'אין אף מספר ראשוני שהוא זוגי.': false,
      };
      const truth = (label) => {
        const s = label.replace(/\u00A0/g, ' '); // a number and its word are joined by a non-breaking space
        if (s in FIXED) return FIXED[s];
        const m = s.match(/^המספר ([\d,]+) הוא מספר (ראשוני|פריק)\.$/);
        assert.ok(m, `known sentence: ${s}`);
        const n = toNum(m[1]);
        assert.ok(n <= (t === 1 ? 40 : t === 2 ? 100 : 150));
        return m[2] === 'ראשוני' ? isPrime(n) : n > 1 && !isPrime(n);
      };
      const truths = q.options.map((o) => truth(o.label));
      assert.equal(truths.filter(Boolean).length, 1, 'exactly one true sentence');
      assert.equal(truths.indexOf(true), q.answer);
      break;
    }
    // ----- estimation -----
    case 'es-round': {
      const pr = text(q.prompt);
      const n = toNum(pr.match(/את ([\d,]+) /)[1]);
      const p = pr.includes('לעשרות') ? 10 : pr.includes('למאות') ? 100 : 1000;
      assert.equal(q.answer, roundStr(n, p));
      assert.ok(n % p !== 0);
      assert.ok(n >= (t === 1 ? 100 : 1000) && n <= (t === 1 ? 9999 : t === 2 ? 99999 : 999999));
      break;
    }
    case 'es-digit': {
      const pr = text(q.prompt);
      const [, shown, tgt] = pr.match(/המספר ([\d,□]+) מעוגל \S+ ל-([\d,]+)\./);
      const p = pr.includes('לעשרות') ? 10 : pr.includes('למאות') ? 100 : 1000;
      const fits = [];
      for (let d = 0; d <= 9; d++) {
        const s = shown.replace('□', String(d)).replace(/,/g, '');
        if (s[0] !== '0' && roundStr(Number(s), p) === toNum(tgt)) fits.push(d);
      }
      assert.deepEqual(fits, [q.answer], 'exactly one digit fits');
      break;
    }
    case 'es-digits': {
      const pr = text(q.prompt);
      const [, shown, tgt] = pr.match(/המספר ([\d,□]+) מעוגל \S+ ל-([\d,]+)\./);
      const p = pr.includes('לעשרות') ? 10 : pr.includes('למאות') ? 100 : 1000;
      const fits = [];
      for (let d = 0; d <= 9; d++) if (roundStr(Number(shown.replace('□', String(d)).replace(/,/g, '')), p) === toNum(tgt)) fits.push(d);
      assert.deepEqual(q.answer, fits);
      assert.deepEqual(q.options.map((o) => o.label), ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
      break;
    }
    case 'es-calc': {
      const [a, op, b] = parseExpr(q.prompt);
      const exact = calc(a, op, b);
      const est = calc(leadStr(a), op, leadStr(b));
      const asResult = !text(q.options[0].label).includes(op);
      const values = q.options.map((o) => {
        const s = text(o.label);
        if (asResult) return toNum(s);
        const [x, , y] = parseExpr(s);
        return calc(x, op, y);
      });
      assert.equal(values[q.answer], est);
      assert.equal(new Set(values).size, 4, 'four different values');
      values.forEach((v, i) => { if (i !== q.answer) assert.ok(Math.abs(v - exact) > Math.abs(est - exact), 'the right one is the closest'); });
      assert.ok(t === 1 ? a < 100 : t === 2 ? a < 10000 : true);
      assert.ok(exact < 1_000_000);
      break;
    }
    case 'es-gt': {
      const pr = text(q.prompt);
      const [a, op, b] = parseExpr(pr);
      const T = toNum(pr.match(/גדול מ-([\d,]+)\?/)[1]);
      const exact = calc(a, op, b);
      assert.equal(q.answer, exact > T ? 0 : 1);
      const est = calc(leadStr(a), op, leadStr(b));
      assert.equal(est > T, exact > T, 'the estimate settles it');
      assert.ok(Math.abs(exact - T) / T >= 0.25 && Math.abs(est - T) / T >= 0.2);
      break;
    }
    case 'es-plaus': {
      const pr = text(q.prompt);
      const [a, op, b] = parseExpr(pr);
      const claim = toNum(pr.match(/(?:וקיבלה|וקיבל) ([\d,]+)\./)[1]);
      const ratio = claim / calc(a, op, b);
      assert.equal(q.answer, ratio > 0.5 && ratio < 2 ? 0 : ratio > 5 ? 1 : 2);
      assert.ok(ratio > 0.5 && ratio < 2 || ratio > 5 || ratio < 0.2, 'clearly reasonable or clearly not');
      assert.deepEqual(q.options.map((o) => o.label), ['כן, התוצאה סבירה', 'לא, התוצאה גדולה מדי', 'לא, התוצאה קטנה מדי']);
      assert.match(pr, /^(דנה|מיכל|תמר|נועה|רוני) חישבה .* וקיבלה |^(יואב|איתי|נועם|אורי|עידו) חישב .* וקיבל /);
      break;
    }
    case 'es-larger': {
      const [a, op, b] = parseExpr(q.options[0].label);
      const [c, , d] = parseExpr(q.options[1].label);
      const x = calc(a, op, b);
      const y = calc(c, op, d);
      assert.equal(q.answer, x > y ? 0 : 1);
      assert.ok(Math.max(x, y) / Math.min(x, y) >= 1.25);
      const ex = calc(leadStr(a), op, leadStr(b));
      const ey = calc(leadStr(c), op, leadStr(d));
      assert.equal(ex > ey, x > y, 'the estimates give the same order');
      break;
    }
    default:
      assert.fail(`no check for skill ${q.skill}`);
  }
}

// ---------- the contract, over thousands of seeds ----------
test('questions of 102, 104 and 109 follow the contract and their answers are right', () => {
  const counts = {};
  for (const st of STATIONS) {
    const skills = TOPICS[st].generators.map((g) => g.skill);
    for (let seed = 1; seed <= SEEDS; seed++) {
      const round = makeRound(st, makeRng(seed * 31 + st), []);
      assert.deepEqual(round.map((q) => q.tier), TIER_PLAN);
      assert.equal(new Set(round.map((q) => q.key)).size, 8, 'no repeated key inside a round');
      for (const q of round.concat(round.map((x) => makeSimilar(x, makeRng(seed + 99))))) {
        counts[q.skill] = (counts[q.skill] || 0) + 1;
        assert.equal(q.station, st);
        assert.ok(skills.includes(q.skill) && SKILL_NAMES[q.skill]);
        assert.ok(q.key.startsWith(q.skill + '|') && q.key.length <= 60, q.key);
        assert.equal(q.hints.length, 3);
        assert.ok(q.hints.every((h) => text(h).length > 15) && q.solution && q.prompt);
        assert.equal(new Set(q.hints).size, 3, 'three different hints');
        assert.equal(check(q, q.answer).correct, true, `${q.key} accepts its own answer`);
        assert.doesNotMatch(JSON.stringify([q.prompt, q.show, q.hints, q.solution, q.options || '', q.steps || '']), /undefined|NaN|\[object|null|Infinity/);
        assert.doesNotMatch(text(q.prompt + q.hints.join(' ') + q.solution), /\b1 (רווחים|מחלקים|ספרות)/);
        if (q.type === 'choice') {
          assert.ok(q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
          q.options.forEach((o, i) => {
            if (i === q.answer) return;
            const r = check(q, i);
            assert.equal(r.correct, false, 'a distractor is wrong');
            assert.equal(r.tag, o.tag || 'other');
          });
        }
        if (q.type === 'multi') {
          assert.ok(q.answer.length >= 1 && q.answer.length < q.options.length && q.answer.every((i, k, a) => (k === 0 || a[k - 1] < i) && i < q.options.length));
        }
        if (q.type === 'choice' || q.type === 'multi') {
          assert.equal(new Set(q.options.map((o) => o.label + (o.pic || ''))).size, q.options.length, 'options differ');
          q.options.forEach((o) => { if (o.tag) assert.ok(TAG_TIPS[o.tag], `tip for ${o.tag}`); });
        }
        for (const m of q.misses || []) {
          assert.ok(TAG_TIPS[m.tag], `tip for ${m.tag}`);
          const r = check(q, m.value);
          assert.equal(r.correct, false, `${q.key}: a named miss is wrong`);
          assert.equal(r.tag, m.tag);
        }
        if (q.type === 'number') {
          assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 1_000_000, `${q.key} answer in range`);
          assert.ok((q.misses || []).every((m) => m.value !== q.answer));
        }
        verify(q);
      }
    }
  }
  for (const st of STATIONS) for (const g of TOPICS[st].generators) assert.ok(counts[g.skill] > 0, `${g.skill} was made`);
});

test('number-line numbers stay within one million and ticks never crowd the labels', () => {
  for (const g of TOPICS[102].generators) {
    for (const tier of g.tiers) {
      const rng = makeRng(7 + tier);
      for (let i = 0; i < 1500; i++) {
        const q = g.make(rng, tier);
        const p = parseLine(q.show);
        const nums = p.labels.filter((l) => l.t !== '?').map((l) => toNum(l.t));
        assert.ok(nums.every((v) => v >= 0 && v <= 1_000_000));
        const gap = p.labels.length > 1 ? Math.min(...p.labels.slice(1).map((l, k) => l.x - p.labels[k].x)) : 999;
        const longest = Math.max(...p.labels.map((l) => l.t.length));
        assert.ok(gap >= longest * 7.2, `${q.key}: labels of ${longest} characters need room, gap ${gap}`);
      }
    }
  }
});

// ---------- enough distinct questions per tier ----------
test('every tier of every station has at least 40 distinct keys', () => {
  const report = [];
  for (const st of STATIONS) {
    for (const tier of [1, 2, 3]) {
      const keys = new Set();
      for (const g of TOPICS[st].generators.filter((x) => x.tiers.includes(tier))) {
        const rng = makeRng(st * 100 + tier);
        for (let i = 0; i < 1500; i++) keys.add(g.make(rng, tier).key);
      }
      report.push(`${st}/tier${tier}=${keys.size}`);
      assert.ok(keys.size >= 40, `station ${st} tier ${tier}: only ${keys.size}`);
    }
  }
  console.log('distinct keys per tier:', report.join('  '));
});

test('rounds avoid keys she has seen while the pool lasts', () => {
  for (const st of STATIONS) {
    const seen = [];
    for (let r = 0; r < 12; r++) {
      const round = makeRound(st, makeRng(r + 1), seen);
      for (const q of round) { assert.ok(!seen.includes(seenHash(q.key)), `${q.key} repeated`); seen.push(seenHash(q.key)); }
    }
  }
});
