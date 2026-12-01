// The "bigger, smaller or equal" lesson (LESSONS-001 section 8): the crocodile mouth opens toward the bigger number.
// The whole row is a left-to-right island; the mouth is mirrored only by an explicit scaleX(-1) (class "flip").
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { WH } from '../engine/words.js';
import { N, F, wc, tc, vtc } from '../engine/text.js';
import { chocolate } from './lessonKit.js';
import { createCompare } from './compare.js';

/** the crocodile mouth, open toward the RIGHT; role=img with its name. `left` flips it with scaleX(-1). */
export function croc(left) {
  const jaw = (sign) => `<line x1="14" y1="36" x2="62" y2="${36 + sign * 24}" stroke="#1f9d62" stroke-width="6" stroke-linecap="round"/>`;
  const tooth = (sign, s) => {
    const x = 14 + 48 * s;
    const y = 36 + sign * 24 * s;
    return `<polygon points="${x - 4},${y - sign * 2} ${x + 4},${y + sign * 2} ${x + 1},${y - sign * 10}" fill="#1f9d62"/>`;
  };
  const teeth = [0.4, 0.65, 0.9].map((s) => tooth(-1, s) + tooth(1, s)).join('');
  const el = h('span', {
    html: `<svg class="croc${left ? ' flip' : ''}" viewBox="0 0 72 72" role="img" aria-label="${left ? 'גדול מ' : 'קטן מ'}">${jaw(-1)}${jaw(1)}${teeth}<circle cx="26" cy="23" r="3.5" fill="#1f2a52"/></svg>`,
  });
  return el.firstChild;
}
/** turn an existing mouth to the given side (CSS transition does the 250ms turn) */
export const turn = (svg, left) => { svg.classList.toggle('flip', left); svg.setAttribute('aria-label', left ? 'גדול מ' : 'קטן מ'); };

const slotOf = (role = 'slot') => h('span', { class: 'cr-slot', 'data-role': role });

/** a chocolate that is one button: its yellow cells = v tenths */
function chocoButton(v, onTap) {
  const c = chocolate({ cells: Array.from({ length: 10 }, (_, i) => i < v), interactive: false, hidden: true });
  c.box.classList.add('small');
  return h('button', { class: 'choco-btn', type: 'button', 'aria-label': `שוקולד של ${fmt(v)}`, 'data-v': v, onclick: onTap }, c.wrap);
}
/** one side of the "fraction = decimal" step: a button with the number on top and its own empty chocolate under it */
function fdSide(kind, numHtml, label) {
  const c = chocolate({ cells: Array.from({ length: 10 }, (_, i) => i < 6), interactive: false, hidden: true });
  c.box.classList.add('small');
  const btn = h('div', { class: 'fd-side', role: 'img', 'data-role': kind, 'aria-label': label }, h('span', { class: 'fd-num', html: numHtml }), c.wrap);
  return { btn, pic: c.pic };
}
const numEl = (v, role) => h('span', { class: 'num cr-num', dir: 'ltr', 'data-role': role }, fmt(v));
const side = (...kids) => h('div', { class: 'cr-side' }, ...kids);
const row = (...kids) => h('div', { class: 'cr-row', dir: 'ltr', 'data-role': 'cr-row' }, ...kids);

/** whole digits on a soft blue, tenths digit in grey (a colour, not transparency, so the contrast stays) */
const numButton = (text, role, onTap) => {
  const [w, t] = text.split('.');
  return h('button', { class: 'cr-numbtn num', dir: 'ltr', type: 'button', 'data-role': role, onclick: onTap, html: `<span class="nw">${w}</span>.<span class="nt">${t}</span>` });
};

const SIGN_NAME = { '<': 'קטן מ', '=': 'שווה ל', '>': 'גדול מ' };

/** three sign buttons under a row (LESSONS-001 8, QUIZ-003 follow-up): every tap puts THAT sign in the middle slot at once.
 *  A wrong one turns the slot soft red with a hint; the right one turns it green (with okContent, e.g. the crocodile) and calls onRight.
 *  show() reveals the buttons; the right sign cannot be changed afterwards. */
function signPicker(ctx, { slot, right, hint, okContent, onRight }) {
  let done = false;
  const btns = ['<', '=', '>'].map((sg) => h('button', { class: 'sign-btn num', dir: 'ltr', type: 'button', 'data-sign': sg, 'aria-label': SIGN_NAME[sg], onclick: () => choose(sg) }, sg));
  const el = h('div', { class: 'signs', dir: 'ltr', 'data-role': 'signs', hidden: true }, btns);
  function choose(sg) {
    if (done) return;
    btns.forEach((b) => b.classList.toggle('sel', b.dataset.sign === sg));
    if (sg === right) {
      done = true;
      slot.classList.remove('bad');
      slot.classList.add('good');
      slot.replaceChildren(okContent ? okContent() : h('span', { class: 'num', dir: 'ltr' }, sg));
      onRight();
    } else {
      slot.classList.remove('good');
      slot.classList.add('bad');
      slot.replaceChildren(h('span', { class: 'num', dir: 'ltr' }, sg));
      ctx.fb('hint', hint);
    }
  }
  return { el, choose, show() { el.hidden = false; } };
}

export function compareSteps() {
  let ok1 = false; // pick: chose the right sign
  let swapped = false;
  let swappedOnce = false;
  let ok3 = false; // wholes
  let ok4 = false; // same
  let ok5 = false; // fraction against decimal
  const SAME_CHECK = 'בדקי שוב: יש ביניהם הבדל?';

  // the sign is the task: the buttons are there from the start; the chocolates and numbers are only something to look at (a tap on them is a hint)
  const pick = {
    say: 'איזה סימן מתאים? הסתכלי על השוקולדים.',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const hint = () => { if (!ok1) ctx.fb('hint', 'ספרי את הקוביות הצהובות: איפה יש יותר? הסימן פתוח אל הגדול.'); };
      const small = chocoButton(2, hint);
      const big = chocoButton(7, hint);
      const signs = signPicker(ctx, {
        slot, right: '<', hint: 'ספרי את הקוביות הצהובות: איפה יש יותר? הסימן פתוח אל הגדול.', okContent: () => croc(false),
        onRight: () => { ok1 = true; big.classList.add('good'); ctx.fb('good', `נכון! ב-${N('0.7')} יש יותר קוביות, והפה פתוח אליו.`); ctx.unlock(); },
      });
      ctx.stage.append(row(side(small, numEl(2, 'left')), slot, side(big, numEl(7, 'right'))), signs.el);
      signs.show();
      if (ok1) signs.choose('<');
    },
  };

  const mouth = {
    say: 'הפה של התנין פתוח אל הגדול.',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const mouthEl = croc(false);
      slot.classList.add('good');
      slot.append(mouthEl);
      const left = numEl(2, 'left');
      const right = numEl(7, 'right');
      const read = h('div', { class: 'cr-read', 'aria-live': 'polite', 'data-role': 'read' });
      const paint = () => {
        const [l, r] = swapped ? [7, 2] : [2, 7];
        left.textContent = fmt(l);
        right.textContent = fmt(r);
        turn(mouthEl, l > r);
        read.innerHTML = l > r ? `${N(fmt(l))} גדול מ-${N(fmt(r))}` : `${N(fmt(l))} קטן מ-${N(fmt(r))}`;
      };
      const sw = h('button', { class: 'btn cr-sw', id: 'lesson-swap', type: 'button', onclick: () => { swapped = !swapped; swappedOnce = true; paint(); ctx.unlock(); } }, 'להחליף צדדים');
      ctx.stage.append(row(side(left), slot, side(right)), read, sw);
      paint();
      if (swappedOnce) ctx.unlock();
    },
  };

  const wholes = {
    say: 'איזה סימן מתאים? קודם בודקים את השלמים.',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const hintText = `ל-${N('1.9')} יש רק ${N(1)} שוקולד שלם, ול-${N('2.4')} יש ${N(2)}. הסימן פתוח אל הגדול.`;
      const hint = () => { if (!ok3) ctx.fb('hint', hintText); };
      const a = numButton(fmt(19), 'left', hint);
      const b = numButton(fmt(24), 'right', hint);
      const signs = signPicker(ctx, {
        slot, right: '<', hint: hintText, okContent: () => croc(false),
        onRight: () => { ok3 = true; b.classList.add('good'); ctx.fb('good', `נכון! ${wc(2)} זה יותר מ${WH[1]}, והפה פתוח אל ${N('2.4')}.`); ctx.unlock(); },
      });
      ctx.stage.append(row(side(a), slot, side(b)), signs.el);
      signs.show();
      if (ok3) signs.choose('<');
    },
  };

  const same = {
    say: `${N(1)} ו-${N('1.0')} הם אותו מספר.`,
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const tap = () => { if (!ok4) ctx.fb('reveal', `${N('1.0')} זה ${WH[1]} ${vtc(0)}.`); };
      const signs = signPicker(ctx, {
        slot, right: '=', hint: SAME_CHECK,
        onRight: () => { ok4 = true; ctx.fb('good', `נכון! ${N('1.0')} זה ${WH[1]} ${vtc(0)}, אותו מספר.`); ctx.unlock(); },
      });
      ctx.stage.append(row(side(chocoButton(10, tap), numEl(10, 'left')), slot, side(chocoButton(10, tap), h('span', { class: 'num cr-num', dir: 'ltr', 'data-role': 'right' }, fmt(10, true)))), signs.el);
      signs.show();
      if (ok4) signs.choose('=');
      else ctx.fb('reveal', 'בחרי סימן.');
    },
  };

  // a fraction and a decimal can be the same number: both chocolates already show 6 cubes, the child only chooses the sign (QUIZ-003 part B)
  const fracDec = {
    say: 'שבר ומספר עשרוני: איזה סימן מתאים?',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const frac = fdSide('frac', F(6), 'שבר: 6 מתוך 10');
      const dec = fdSide('dec', N(fmt(6)), 'מספר עשרוני 0.6');
      const signs = signPicker(ctx, {
        slot, right: '=', hint: 'הסתכלי על השוקולדים: יש ביניהם הבדל?',
        onRight: () => {
          ok5 = true;
          frac.btn.classList.add('good'); dec.btn.classList.add('good');
          ctx.fb('good', `אותה כמות! לכן <span class="eq-inline" dir="ltr">${F(6)} ${N('=')} ${N(fmt(6))}</span>.`);
          ctx.unlock();
        },
      });
      ctx.stage.append(row(side(frac.btn), slot, side(dec.btn)), signs.el);
      signs.show();
      if (ok5) signs.choose('=');
    },
  };

  const tryIt = {
    say: 'בחרי סימן.',
    tryIt: true,
    mount(ctx) {
      const c = createCompare({
        a: { text: fmt(4) },
        b: { text: fmt(9) },
        onChange: () => {
          const v = c.get();
          const circle = c.el.querySelector('.cmp-circle');
          circle.classList.toggle('good', v === '<');
          ctx.celebrate(v === '<');
          if (v === '<') ctx.fb('good', `נכון! הפה פתוח אל ${N('0.9')}.`);
          else if (v === '>') ctx.fb('hint', `הפה פונה אל הגדול. מי גדול, ${N('0.4')} או ${N('0.9')}?`);
          else ctx.fb('hint', 'אלה מספרים שונים. מי גדול?');
        },
      });
      ctx.stage.append(c.el);
    },
  };

  return [pick, mouth, wholes, same, fracDec, tryIt];
}
