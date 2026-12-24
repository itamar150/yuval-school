// The three lessons. A step: { say, tryIt?, action?, mount(ctx) }; an action step opens "next" only when it is done.
import { h } from './dom.js';
import { N, F, M, EX, f, m } from '../engine/text.js';

const NS = 'http://www.w3.org/2000/svg';
/** a pizza of d slices, the first k are filled; d = 1 is an uncut pizza */
function pizza(d, k) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'pz'); svg.setAttribute('aria-hidden', 'true');
  const at = (i) => { const t = (i / d) * 2 * Math.PI - Math.PI / 2; return `${50 + 46 * Math.cos(t)} ${50 + 46 * Math.sin(t)}`; };
  for (let i = 0; i < d; i += 1) {
    const s = document.createElementNS(NS, d === 1 ? 'circle' : 'path');
    if (d === 1) { s.setAttribute('cx', 50); s.setAttribute('cy', 50); s.setAttribute('r', 46); } else s.setAttribute('d', `M50 50 L${at(i)} A46 46 0 0 1 ${at(i + 1)} Z`);
    if (i < k) s.setAttribute('class', 'on');
    svg.append(s);
  }
  return svg;
}
const pizzas = (...list) => h('div', { class: 'pizzas' }, list);

/** answer buttons; opts: [{ html, ok, fb }] */
function ask(ctx, opts) {
  const btns = opts.map((o, i) => h('button', { class: 'opt', type: 'button', 'data-opt': i, 'data-ok': o.ok ? 1 : 0, html: o.html, onclick: () => {
    btns.forEach((b, k) => { b.classList.toggle('good', k === i && Boolean(o.ok)); b.classList.toggle('wrong', k === i && !o.ok); });
    ctx.fb(o.ok ? 'good' : 'hint', o.fb);
    if (o.ok) ctx.unlock();
  } }));
  return h('div', { class: 'num-opts' }, btns);
}
/** the way without a picture: every tap shows one more line */
function recipe(ctx, lines) {
  const list = h('ul', { class: 'recipe', 'aria-live': 'polite' });
  let i = 0;
  const btn = h('button', { class: 'btn primary lesson-go', id: 'lesson-go', type: 'button', onclick: () => {
    list.append(h('li', { html: lines[i] })); i += 1;
    if (i === lines.length) { btn.remove(); ctx.unlock(); } else btn.textContent = 'מה עכשיו?';
  } }, 'הראי לי');
  return [list, btn];
}
const big = (html) => h('div', { class: 'prompt-num', html });

function tomixed() {
  let k = 4;
  const three = () => pizzas(pizza(4, 4), pizza(4, 4), pizza(4, 3));
  return [
    { say: `בכל פיצה ${N(4)} חלקים. נגעי בפיצות והוסיפי עד ${N(11)} חלקים.`, action: true, mount(ctx) {
      const num = big('');
      const btn = h('button', { class: 'pz-btn invite', id: 'add-slice', type: 'button', 'aria-label': 'הוספת חלק', onclick: () => { if (k < 11) k += 1; paint(); } });
      const paint = () => {
        num.innerHTML = F(k, 4);
        btn.replaceChildren(pizzas(...[0, 1, 2].map((i) => pizza(4, Math.max(0, Math.min(4, k - 4 * i))))));
        btn.classList.toggle('invite', k < 11);
        if (k === 11) { ctx.fb('good', `יש ${N(11)} חלקים, וכל חלק הוא רבע: ${F(11, 4)}.`); ctx.unlock(); }
      };
      paint(); ctx.stage.append(num, btn);
    } },
    { say: 'כמה פיצות שלמות יש?', action: true, mount(ctx) {
      ctx.stage.append(three(), ask(ctx, [
        { html: N(3), fb: 'בפיצה השלישית חסר חלק, אז היא לא שלמה.' },
        { html: N(2), ok: true, fb: `נכון! ${EX(4, '×', 2, '=', 8)} חלקים בשתי פיצות שלמות.` },
        { html: N(8), fb: `${N(8)} זה מספר החלקים. כמה פיצות שלמות?` }]));
    } },
    { say: 'כמה חלקים נשארו בפיצה האחרונה?', action: true, mount(ctx) {
      ctx.stage.append(three(), ask(ctx, [
        { html: N(1), fb: `${N(1)} זה החלק שחסר. כמה חלקים צהובים יש שם?` },
        { html: N(3), ok: true, fb: `נכון! ${EX(11, '−', 8, '=', 3)}. זה המונה: ${EX(f(11, 4), '=', m(2, 3, 4))}.` },
        { html: N(4), fb: 'ספרי רק את החלקים הצהובים בפיצה האחרונה.' }]));
    } },
    { say: 'ועכשיו בלי ציור.', action: true, mount(ctx) {
      ctx.stage.append(big(F(19, 5)), ...recipe(ctx, [
        `<b>שלמים:</b> כמה פעמים ${N(5)} נכנס ב-${N(19)}? ${EX(5, '×', 3, '=', 15)}, אז יש ${N(3)} שלמים.`,
        `<b>מונה:</b> כמה נשאר? ${EX(19, '−', 15, '=', 4)}.`,
        `<b>מכנה:</b> לא משתנה, ${N(5)}. ביחד: ${EX(f(19, 5), '=', m(3, 4, 5))}.`]));
    } },
    { say: `איזה מספר מעורב שווה ל-${F(14, 3)}?`, tryIt: true, mount(ctx) {
      ctx.stage.append(ask(ctx, [
        { html: M(4, 1, 3), fb: `${EX(3, '×', 4, '=', 12)}. כמה נשאר מ-${N(12)} עד ${N(14)}?` },
        { html: M(3, 2, 3), fb: `${EX(3, '×', 3, '=', 9)}. נשארו ${N(5)}, וזה מספיק לעוד שלם.` },
        { html: M(4, 2, 3), ok: true, fb: `יופי! ${EX(3, '×', 4, '=', 12)}, ונשארו ${N(2)}.` }]));
    } },
  ];
}

function tofrac() {
  const cut = [false, false];
  return [
    { say: `יש כאן ${M(2, 3, 4)} פיצות. נגעי בפיצות השלמות כדי לחתוך אותן ל-${N(4)}.`, action: true, mount(ctx) {
      const btns = cut.map((_, i) => h('button', { class: 'pz-btn', type: 'button', 'data-cut': i, 'aria-label': `חיתוך פיצה ${i + 1}`, onclick: () => { cut[i] = true; paint(); } }));
      const paint = () => {
        btns.forEach((b, i) => { b.replaceChildren(cut[i] ? pizza(4, 4) : pizza(1, 1)); b.classList.toggle('invite', !cut[i]); });
        if (cut.every(Boolean)) { ctx.fb('good', 'עכשיו כל הפיצות מחולקות לרבעים.'); ctx.unlock(); }
      };
      paint(); ctx.stage.append(pizzas(...btns, h('span', { class: 'pz-btn' }, pizza(4, 3))));
    } },
    { say: `כמה חלקים יש ב-${N(2)} הפיצות השלמות?`, action: true, mount(ctx) {
      ctx.stage.append(pizzas(pizza(4, 4), pizza(4, 4)), ask(ctx, [
        { html: N(6), fb: `לא מחברים. ${N(2)} פיצות, ובכל אחת ${N(4)} חלקים.` },
        { html: N(8), ok: true, fb: `נכון! ${EX(2, '×', 4, '=', 8)}.` },
        { html: N(4), fb: 'אלה החלקים בפיצה אחת. ויש שתיים.' }]));
    } },
    { say: 'וכמה חלקים יש בסך הכול?', action: true, mount(ctx) {
      ctx.stage.append(pizzas(pizza(4, 4), pizza(4, 4), pizza(4, 3)), ask(ctx, [
        { html: N(8), fb: `לא לשכוח את ${N(3)} החלקים מהפיצה האחרונה.` },
        { html: N(12), fb: 'בפיצה האחרונה חסר חלק אחד.' },
        { html: N(11), ok: true, fb: `נכון! ${EX(8, '+', 3, '=', 11)}. לכן ${EX(m(2, 3, 4), '=', f(11, 4))}.` }]));
    } },
    { say: 'ועכשיו בלי ציור.', action: true, mount(ctx) {
      ctx.stage.append(big(M(3, 4, 7)), ...recipe(ctx, [
        `<b>כופלים</b> שלמים במכנה: ${EX(3, '×', 7, '=', 21)}.`,
        `<b>מוסיפים</b> את המונה: ${EX(21, '+', 4, '=', 25)}.`,
        `<b>מכנה:</b> לא משתנה, ${N(7)}. ביחד: ${EX(m(3, 4, 7), '=', f(25, 7))}.`]));
    } },
    { say: `איזה שבר שווה ל-${M(5, 1, 3)}?`, tryIt: true, mount(ctx) {
      ctx.stage.append(ask(ctx, [
        { html: F(6, 3), fb: `לא מחברים שלמים עם חלקים. בכל שלם יש ${N(3)} חלקים.` },
        { html: F(16, 3), ok: true, fb: `יופי! ${EX(5, '×', 3, '=', 15)}, ועוד ${N(1)}.` },
        { html: F(15, 3), fb: `אלה רק ${N(5)} השלמים. צריך להוסיף עוד ${N(1)}.` }]));
    } },
  ];
}

function part() {
  const on = [false, false, false];
  const candies = (n) => Array.from({ length: n }, () => h('span', { class: 'candy' }));
  return [
    { say: `יש ${N(12)} סוכריות. חלקי אותן ל-${N(3)} קבוצות שוות.`, action: true, mount(ctx) {
      const all = h('div', { class: 'candies' }, candies(12));
      const btn = h('button', { class: 'btn primary lesson-go', id: 'lesson-go', type: 'button', onclick: () => {
        btn.remove();
        all.replaceWith(h('div', { class: 'grps' }, [0, 1, 2].map(() => h('div', { class: 'grp' }, candies(4)))));
        ctx.fb('good', `${EX(12, ':', 3, '=', 4)}. כל קבוצה היא שליש.`); ctx.unlock();
      } }, 'לחלק');
      ctx.stage.append(all, btn);
    } },
    { say: `נגעי ב-${N(2)} קבוצות כדי לבחור ${F(2, 3)}.`, action: true, mount(ctx) {
      const num = big('');
      const btns = on.map((_, i) => h('button', { class: 'grp', type: 'button', 'data-grp': i, 'aria-label': `קבוצה ${i + 1}`, onclick: () => { on[i] = !on[i]; paint(); } }, candies(4)));
      const paint = () => {
        const c = on.filter(Boolean).length;
        btns.forEach((b, i) => { b.classList.toggle('on', on[i]); b.setAttribute('aria-pressed', String(on[i])); });
        num.innerHTML = N(c * 4);
        if (c === 2) { ctx.fb('good', `${EX(4, '×', 2, '=', 8)}. לכן ${F(2, 3)} מתוך ${N(12)} הם ${N(8)}.`); ctx.unlock(); } else if (c === 3) ctx.fb('hint', `בחרת את כל הקבוצות. צריך רק ${N(2)}.`); else ctx.fb(null);
      };
      paint(); ctx.stage.append(h('div', { class: 'grps' }, btns), num);
    } },
    { say: `ועכשיו בלי ציור: כמה זה ${F(3, 5)} מתוך ${N(30)}?`, action: true, mount(ctx) {
      ctx.stage.append(...recipe(ctx, [
        `<b>מחלקים</b> במכנה, ומוצאים חמישית: ${EX(30, ':', 5, '=', 6)}.`,
        `<b>כופלים</b> במונה, כי צריך ${N(3)} חלקים כאלה: ${EX(6, '×', 3, '=', 18)}.`]));
    } },
    { say: `כמה זה ${F(3, 4)} מתוך ${N(16)}?`, tryIt: true, mount(ctx) {
      ctx.stage.append(ask(ctx, [
        { html: N(4), fb: `${N(4)} זה רק רבע. צריך ${N(3)} רבעים.` },
        { html: N(12), ok: true, fb: `יופי! ${EX(16, ':', 4, '=', 4)}, ואז ${EX(4, '×', 3, '=', 12)}.` },
        { html: N(48), fb: `כפלת ב-${N(3)}, אבל לא חילקת ל-${N(4)}. התשובה חייבת להיות קטנה מ-${N(16)}.` }]));
    } },
  ];
}
export const LESSONS = { tomixed, tofrac, part };
