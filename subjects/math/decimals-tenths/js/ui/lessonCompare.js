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
function fdSide(kind, numHtml, label, onTap) {
  const c = chocolate({ cells: Array(10).fill(false), interactive: false, hidden: true });
  c.box.classList.add('small');
  const btn = h('button', { class: 'fd-side', type: 'button', 'data-role': kind, 'aria-label': label, onclick: onTap }, h('span', { class: 'fd-num', html: numHtml }), c.wrap);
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
  let done1 = false; // pick: touched the bigger chocolate
  let ok1 = false; // pick: chose the right sign
  let swapped = false;
  let swappedOnce = false;
  let done3 = false; // wholes: touched the number with more wholes
  let ok3 = false;
  let ok4 = false; // same: chose =
  const fdDone = { frac: false, dec: false };
  let ok5 = false;
  const WHICH_BIGGER = 'הסימן פתוח אל המספר הגדול. מי גדול יותר?';
  const SAME_CHECK = 'בדקי שוב: יש ביניהם הבדל?';

  const pick = {
    say: 'נגעי בשוקולד שיש בו יותר.',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const small = chocoButton(2, () => {
        ctx.fb('hint', 'ספרי את הקוביות הצהובות בכל שוקולד.');
      });
      const big = chocoButton(7, () => win());
      const signs = signPicker(ctx, {
        slot, right: '<', hint: WHICH_BIGGER, okContent: () => croc(false),
        onRight: () => { ok1 = true; ctx.fb('good', `נכון! הפה פתוח אל ${N('0.7')}.`); ctx.unlock(); },
      });
      const win = () => {
        if (ok1) return;
        done1 = true;
        big.classList.add('good');
        signs.show();
        ctx.fb('good', `נכון! ב-${N('0.7')} יש יותר קוביות. עכשיו בחרי סימן.`);
      };
      ctx.stage.append(row(side(small, numEl(2, 'left')), slot, side(big, numEl(7, 'right'))), signs.el);
      if (done1) { big.classList.add('good'); signs.show(); }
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
    say: 'קודם בודקים: למי יש יותר שוקולדים שלמים?',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const a = numButton(fmt(19), 'left', () => { if (!ok3) ctx.fb('hint', `ל-${N('1.9')} יש רק ${N(1)} שוקולד שלם, ול-${N('2.4')} יש ${N(2)}.`); });
      const b = numButton(fmt(24), 'right', () => win());
      const signs = signPicker(ctx, {
        slot, right: '<', hint: WHICH_BIGGER, okContent: () => croc(false),
        onRight: () => { ok3 = true; ctx.fb('good', `נכון! הפה פתוח אל ${N('2.4')}.`); ctx.unlock(); },
      });
      const win = () => {
        if (ok3) return;
        done3 = true;
        b.classList.add('good');
        signs.show();
        ctx.fb('good', `${wc(2)} זה יותר מ${WH[1]}. עכשיו בחרי סימן.`);
      };
      ctx.stage.append(row(side(a), slot, side(b)), signs.el);
      if (done3) { b.classList.add('good'); signs.show(); }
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

  // a fraction and a decimal can be the same number: touching each one colours its own chocolate (QUIZ-003 part B), then the sign
  const fracDec = {
    say: 'שבר ומספר עשרוני יכולים להיות אותו מספר.',
    action: true,
    mount(ctx) {
      const slot = slotOf();
      const paint = (sd, kind) => { sd.pic.set(Array.from({ length: 10 }, (_, i) => i < 6)); sd.btn.classList.add('good'); fdDone[kind] = true; };
      const signs = signPicker(ctx, {
        slot, right: '=', hint: SAME_CHECK,
        onRight: () => {
          ok5 = true;
          ctx.fb('good', `לכן <span class="eq-inline" dir="ltr">${F(6)} ${N('=')} ${N(fmt(6))}</span>.`);
          ctx.unlock();
        },
      });
      const settle = (text) => {
        if (ok5) return;
        if (fdDone.frac && fdDone.dec) { signs.show(); ctx.fb('good', 'אותה כמות! עכשיו בחרי סימן.'); } else ctx.fb('reveal', text);
      };
      const frac = fdSide('frac', F(6), 'שבר: 6 מתוך 10', () => { paint(frac, 'frac'); settle(`${F(6)}: ${tc(6)}.`); });
      const dec = fdSide('dec', N(fmt(6)), 'מספר עשרוני 0.6', () => { paint(dec, 'dec'); settle(`${N(fmt(6))}: ${tc(6)}.`); });
      ctx.stage.append(row(side(frac.btn), slot, side(dec.btn)), signs.el);
      if (fdDone.frac) paint(frac, 'frac');
      if (fdDone.dec) paint(dec, 'dec');
      if (fdDone.frac && fdDone.dec) signs.show();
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
