// The "read and write in words" lesson (LESSONS-001 section 5): the digit left of the dot = wholes, right of it = tenths.
// Every number word comes from the engine (phrase, WH, TE, distractors); every number sits in a left-to-right island.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { phrase, WH, TE, wordsOf, distractors } from '../engine/words.js';
import { N, wc, vtc } from '../engine/text.js';
import { miniChoco, chips, options } from './lessonKit.js';

const split = (t) => ({ W: Math.floor(t / 10), d: t % 10 });

/** the phrase of t with the wholes part and the tenths part (with its "ו") in two colours */
export function readingHtml(t) {
  const { W, d } = split(t);
  const w = W > 0 ? `<span class="wd-w">${WH[W]}</span>` : '';
  const te = d > 0 ? `<span class="wd-t">${W > 0 ? '<u class="vav">ו</u>' : ''}${TE[d]}</span>` : '';
  return w + (w && te ? ' ' : '') + te;
}

/** the number as two digits around a dot, a label under each digit and a small chocolate under each label */
function numberRow(st, { buttons, onW, onT, ring }) {
  const digit = (role, fn) => h(buttons ? 'button' : 'div', { class: 'wd-digit num', dir: 'ltr', type: buttons ? 'button' : null, 'data-role': role, onclick: buttons ? fn : null });
  const wDigit = digit('w', onW);
  const tDigit = digit('t', onT);
  const wLab = h('div', { class: 'wd-lab w', dir: 'rtl', 'data-role': 'wlab' });
  const tLab = h('div', { class: 'wd-lab t', dir: 'rtl', 'data-role': 'tlab' });
  const wMini = h('div', { class: 'mini-set', 'aria-hidden': 'true' });
  const tMini = h('div', { class: 'mini-set', 'aria-hidden': 'true' });
  const reading = h('div', { class: 'wd-read', 'aria-live': 'polite', 'data-role': 'reading' });
  const el = h('div', { class: 'wd' },
    h('div', { class: 'wd-row', dir: 'ltr' },
      h('div', { class: 'wd-col' }, wDigit, wLab, wMini),
      h('div', { class: 'wd-dot', 'aria-hidden': 'true' }),
      h('div', { class: 'wd-col' }, tDigit, tLab, tMini)),
    reading);
  const paint = () => {
    const { W, d } = split(st.t);
    wDigit.textContent = String(W);
    tDigit.textContent = String(d);
    wDigit.classList.toggle('on-w', st.wOn);
    tDigit.classList.toggle('on-t', st.tOn);
    wDigit.classList.toggle('invite', ring === 'w' && !st.wOn);
    tDigit.classList.toggle('invite', ring === 't' && !st.tOn);
    wLab.textContent = st.wOn ? (W >= 1 ? WH[W] : 'אין שוקולד שלם') : '';
    tLab.textContent = st.tOn ? TE[d] : '';
    wMini.classList.toggle('many', W > 1);
    const cap = (html) => h('div', { class: 'mini-cap', dir: 'rtl', 'data-role': 'mini-cap', html });
    wMini.replaceChildren(...(st.wOn ? (W >= 1 ? [...Array.from({ length: Math.min(W, 3) }, () => miniChoco(10)), cap(`שוקולד שלם: ${N(10)} קוביות`)] : [miniChoco(0)]) : []));
    tMini.replaceChildren(...(st.tOn ? [miniChoco(d), cap(d === 1 ? `קובייה ${N(1)} מתוך ${N(10)}` : `${N(d)} קוביות מתוך ${N(10)}`)] : []));
    reading.innerHTML = st.wOn && st.tOn ? readingHtml(st.t) : '';
  };
  paint();
  return { el, paint };
}

export function wordsSteps() {
  const st = { t: 14, wOn: false, tOn: false }; // steps 1 and 2
  const st3 = { t: 14, wOn: true, tOn: true }; // step 3 (its own number: going back to step 1 still shows 1.4)
  let picked3 = false;

  const touchW = {
    say: 'נגעי בספרה משמאל לנקודה.',
    action: true,
    mount(ctx) {
      const row = numberRow(st, {
        buttons: true,
        ring: 'w',
        onW() { st.wOn = true; row.paint(); ctx.fb(null); ctx.unlock(); },
        onT() {
          if (!st.wOn) ctx.fb('hint', 'זו הספרה מימין. נגעי בספרה השנייה.');
          else { st.tOn = true; row.paint(); }
        },
      });
      ctx.stage.append(row.el);
      if (st.wOn) ctx.unlock();
    },
  };

  const touchT = {
    say: 'עכשיו נגעי בספרה מימין לנקודה.',
    action: true,
    mount(ctx) {
      const row = numberRow(st, {
        buttons: true,
        ring: 't',
        onW() { st.wOn = true; row.paint(); },
        onT() { st.tOn = true; row.paint(); ctx.unlock(); },
      });
      ctx.stage.append(row.el);
      if (st.tOn) ctx.unlock();
    },
  };

  const choose = {
    say: 'בחרי מספר וראי איך קוראים אותו.',
    action: true,
    mount(ctx) {
      const values = [14, 7, 23, 36];
      const row = numberRow(st3, { buttons: false });
      const sync = () => {
        row.paint();
        const { W } = split(st3.t);
        ctx.fb(W === 0 ? 'reveal' : null, 'אין שוקולד שלם? אז מתחילים ישר מהעשיריות.');
      };
      const c = chips(values.map((v) => fmt(v)), {
        selected: values.indexOf(st3.t),
        onPick(i) { st3.t = values[i]; if (i !== 0) { picked3 = true; ctx.unlock(); } sync(); },
      });
      ctx.stage.append(row.el, c.el);
      sync();
      if (picked3) ctx.unlock();
    },
  };

  const tryIt = {
    say: `איך קוראים את ${N('2.5')}?`,
    tryIt: true,
    mount(ctx) {
      const { b } = distractors(25); // the engine's wrong whole word
      const wrongWhole = phrase(25).replace(wordsOf(25)[0], b);
      const list = [
        { html: phrase(52) },
        { html: phrase(25), good: true },
        { html: wrongWhole },
      ];
      const hints = [
        'כמעט! הספרה משמאל לנקודה סופרת שוקולדים שלמים.',
        null,
        `כמעט! אומרים '${WH[2]}', לא '${b}'.`,
      ];
      const o = options(list, (i, btn) => {
        o.btns.forEach((x) => x.classList.remove('good', 'wrong'));
        if (list[i].good) {
          btn.classList.add('good');
          ctx.fb('good', `נכון! ${wc(2)} ${vtc(5)}.`);
          ctx.celebrate(true);
        } else {
          btn.classList.add('wrong');
          ctx.fb('hint', hints[i]);
          ctx.celebrate(false);
        }
      });
      ctx.stage.append(o.el);
    },
  };

  return [touchW, touchT, choose, tryIt];
}
