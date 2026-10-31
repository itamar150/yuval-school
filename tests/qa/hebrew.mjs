import { toWords } from '../../js/engine/hebrewNumbers.js';

const F = { אחת: 1, שתיים: 2, שלוש: 3, ארבע: 4, חמש: 5, שש: 6, שבע: 7, שמונה: 8, תשע: 9 };
const M = { אחד: 1, שניים: 2, שלושה: 3, ארבעה: 4, חמישה: 5, שישה: 6, שבעה: 7, שמונה: 8, תשעה: 9 };
const TENS = { עשרים: 20, שלושים: 30, ארבעים: 40, חמישים: 50, שישים: 60, שבעים: 70, שמונים: 80, תשעים: 90 };
const TEEN_F = { עשר: 10, 'אחת עשרה': 11, 'שתים עשרה': 12, 'שלוש עשרה': 13, 'ארבע עשרה': 14, 'חמש עשרה': 15, 'שש עשרה': 16, 'שבע עשרה': 17, 'שמונה עשרה': 18, 'תשע עשרה': 19 };
const TEEN_M = { עשרה: 10, 'אחד עשר': 11, 'שנים עשר': 12, 'שלושה עשר': 13, 'ארבעה עשר': 14, 'חמישה עשר': 15, 'שישה עשר': 16, 'שבעה עשר': 17, 'שמונה עשר': 18, 'תשעה עשר': 19 };
const HUND = { מאה: 100, מאתיים: 200, 'שלוש מאות': 300, 'ארבע מאות': 400, 'חמש מאות': 500, 'שש מאות': 600, 'שבע מאות': 700, 'שמונה מאות': 800, 'תשע מאות': 900 };
const THO = { אלף: 1, אלפיים: 2, 'שלושת אלפים': 3, 'ארבעת אלפים': 4, 'חמשת אלפים': 5, 'ששת אלפים': 6, 'שבעת אלפים': 7, 'שמונת אלפים': 8, 'תשעת אלפים': 9, 'עשרת אלפים': 10 };

// parse a small group (<1000) from a string, greedy on known phrases; returns null if fails
function parseGroup(s, masc) {
  s = s.trim(); if (!s) return 0;
  let total = 0;
  // normalise: strip leading ו before each remaining word group by trying both
  const U = masc ? M : F, T = masc ? TEEN_M : TEEN_F;
  const toks = s.split(' ');
  let i = 0;
  while (i < toks.length) {
    let matched = false;
    for (const len of [2, 1]) {
      let ph = toks.slice(i, i + len).join(' ');
      for (const cand of [ph, ph.startsWith('ו') ? ph.slice(1) : null]) {
        if (!cand) continue;
        let v = HUND[cand] ?? T[cand] ?? TENS[cand] ?? U[cand];
        if (v !== undefined) { total += v; i += len; matched = true; break; }
      }
      if (matched) break;
    }
    if (!matched) return null;
  }
  return total;
}

export function parse(w) {
  if (w === 'אפס') return 0;
  let total = 0, rest = w;
  const mi = rest.indexOf('מיליון');
  if (mi >= 0) {
    const pre = rest.slice(0, mi).trim();
    let m;
    if (pre === '') m = 1; else if (pre === 'שני') m = 2; else m = parseGroup(pre, true);
    if (m === null) return NaN;
    total += m * 1e6; rest = rest.slice(mi + 'מיליון'.length).trim();
  }
  // thousands
  let tv=null, pre='';
  const stripV=(x)=>x.trim().replace(/^ו/,'');
  let found=false;
  for (const [ph,v] of Object.entries(THO)) {
    const re=new RegExp('(^| )'+ph+'( |$)');
    const m=re.exec(rest);
    if (m && (ph!=='אלף' || m.index===0 || true)) {
      // prefer exact multiword phrases; 'אלף' must be preceded by a group or be at start
      const idx=m.index+(m[1]?1:0);
      if (ph==='אלף' && idx>0) { const g=parseGroup(rest.slice(0,idx),true); if(g===null) return NaN; total+=g*1000; rest=rest.slice(idx+3).trim(); found=true; break; }
      if (idx===0 || rest.slice(0,idx).trim()==='') { total+=v*1000; rest=rest.slice(idx+ph.length).trim(); found=true; break; }
    }
  }
  if(!found){ const i=rest.indexOf('אלפים'); if(i>=0){ const g=parseGroup(rest.slice(0,i),true); if(g===null) return NaN; total+=g*1000; rest=rest.slice(i+5).trim(); } }
  const u = parseGroup(rest, false); if (u === null) return NaN;
  return total + u;
}

const bad = [];
const seen = new Map(); const done = new Set();
const check = (n) => { if (done.has(n)) return; done.add(n);
  const w = toWords(n); const p = parse(w);
  if (p !== n) bad.push(['roundtrip', n, w, p]);
  if (seen.has(w)) bad.push(['dup', n, seen.get(w), w]); else seen.set(w, n);
};
const bounds = [0, 1, 9, 10, 11, 12, 19, 20, 21, 99, 100, 101, 110, 111, 200, 999, 1000, 1001, 1010, 1100, 2000, 2001, 3000, 10000, 10001, 11000, 12000, 19000, 20000, 21000, 100000, 100001, 110000, 111000, 200000, 999999, 1000000, 1000001, 1001000, 2000000, 2000001, 3000000, 10000000, 10000001, 11000000, 12000000, 20000000, 100000000, 200000000, 999999999];
for (const b of bounds) check(b);
for (let n = 0; n <= 20000; n++) check(n);
let r = 12345;
const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 2 ** 32;
for (let i = 0; i < 20000; i++) check(Math.floor(rnd() * 1e9));
for (let i = 0; i < 5000; i++) check(Math.floor(rnd() * 1e6) * 1000);
for (let i = 0; i < 5000; i++) check(Math.floor(rnd() * 1e3) * 1000000 + Math.floor(rnd() * 3));
console.log('checked; problems:', bad.length);
for (const b of bad.slice(0, 40)) console.log(JSON.stringify(b));
for (const b of [10, 11, 100, 110, 1000, 2000, 10000, 11000, 100000, 1000000, 2000000, 10000000, 1001, 21, 101, 3000820, 600700000]) console.log(b, toWords(b));
