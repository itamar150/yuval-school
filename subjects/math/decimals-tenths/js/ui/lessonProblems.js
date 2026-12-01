// The "word problems" lesson (LESSONS-001 section 10): "together / in total" = add, "left" = take away, answer in a full sentence.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { N, EX, nbsp } from '../engine/text.js';
import { chocolate, options } from './lessonKit.js';

const signs = (onPick) => {
  const btns = [['+', 'פלוס'], ['-', 'מינוס']].map(([op, label]) => h('button', { class: 'sign-btn num', dir: 'ltr', type: 'button', 'data-op': op, 'aria-label': label, onclick: () => { onPick(op); } }, op === '+' ? '+' : '−'));
  const mark = (op) => btns.forEach((b) => b.classList.toggle('sel', b.dataset.op === op));
  return { el: h('div', { class: 'signs', dir: 'ltr' }, btns), mark };
};
const story = (html) => h('div', { class: 'story pb-story fb reveal', html });

const STORY_ADD = `לנועם יש ${N('0.3')} שוקולד. הוא קיבל עוד ${N('0.4')}. כמה יש לו <b>בסך הכול</b>?`;
const STORY_TAKE = `למאיה היו ${N('0.7')} שוקולד. היא אכלה ${N('0.3')}. כמה <b>נשארו</b>?`;
// the game's word-problem template 5, word for word
const STORY_TRY = `לדנה היה חבל באורך ${N('0.5')}${nbsp}מטר. היא גזרה ממנו ${N('0.2')}${nbsp}מטר. כמה מטר <b>נשארו</b> מהחבל?`;

export function problemsSteps() {
  let done1 = false;
  let done2 = false;
  let done3 = false;

  /** the chocolate that shows the story: first `start` cells yellow */
  const pic = (start) => {
    const c = chocolate({ cells: Array.from({ length: 10 }, (_, i) => i < start), interactive: false, hidden: true });
    c.box.classList.add('fade');
    return c;
  };

  const together = {
    say: `שומעים 'בסך הכול'? שמים הכול ביחד: פלוס!`,
    action: true,
    mount(ctx) {
      const ex = h('div', { class: 'pb-ex', 'data-role': 'ex', 'aria-live': 'polite' });
      const c = pic(3);
      const s = signs((op) => {
        s.mark(op);
        if (op === '+') {
          done1 = true;
          c.pic.set(Array.from({ length: 10 }, (_, i) => i < 7));
          [3, 4, 5, 6].forEach((i) => c.pic.cells[i].classList.add('added'));
          ex.innerHTML = EX(fmt(3), '+', fmt(4), '=', fmt(7));
          ctx.fb('good', `ביחד: ${N('0.7')}.`);
          ctx.unlock();
        } else {
          c.pic.set(Array.from({ length: 10 }, (_, i) => i < 3));
          c.pic.cells.forEach((x) => x.classList.remove('added'));
          ex.textContent = '';
          ctx.fb('hint', `'בסך הכול' זה ביחד. נסי את ${N('+')}.`);
        }
      });
      ctx.stage.append(story(STORY_ADD), ex, c.wrap, s.el);
      if (done1) s.el.querySelector('[data-op="+"]').click();
    },
  };

  const left = {
    say: `'נשארו' אומר: מורידים.`,
    action: true,
    mount(ctx) {
      const ex = h('div', { class: 'pb-ex', 'data-role': 'ex', 'aria-live': 'polite' });
      const c = pic(7);
      const s = signs((op) => {
        s.mark(op);
        if (op === '-') {
          done2 = true;
          c.pic.set(Array.from({ length: 10 }, (_, i) => i < 4));
          ex.innerHTML = EX(fmt(7), '−', fmt(3), '=', fmt(4));
          ctx.fb('good', `נשארו ${N('0.4')}.`);
          ctx.unlock();
        } else {
          c.pic.set(Array.from({ length: 10 }, (_, i) => i < 7));
          ex.textContent = '';
          ctx.fb('hint', `'נשארו' זה מה שלא אכלו. נסי את ${N('−')}.`);
        }
      });
      ctx.stage.append(story(STORY_TAKE), ex, c.wrap, s.el);
      if (done2) s.el.querySelector('[data-op="-"]').click();
    },
  };

  const sentence = {
    say: 'בסוף עונים במשפט שלם.',
    action: true,
    mount(ctx) {
      // both answers are full sentences: the wrong one is a MATH mistake (added instead of subtracted), never the same number written differently
      const list = [{ html: `למאיה נשארו ${N('0.4')} שוקולד.`, good: true }, { html: `למאיה נשארו ${N('1')} שוקולד.` }];
      const o = options(list, (i, btn) => {
        o.btns.forEach((x) => x.classList.remove('good', 'wrong'));
        if (list[i].good) { done3 = true; btn.classList.add('good'); ctx.fb('good', 'נכון! משפט שלם.'); ctx.unlock(); } else { btn.classList.add('wrong'); ctx.fb('hint', "חיברת במקום לחסר. 'נשארו' אומר שמחסרים."); }
      });
      ctx.stage.append(story(STORY_TAKE), o.el);
      if (done3) { o.btns[0].classList.add('good'); ctx.fb('good', 'נכון! משפט שלם.'); ctx.unlock(); }
    },
  };

  const tryIt = {
    say: 'מחברים או מורידים?',
    tryIt: true,
    mount(ctx) {
      const s = signs((op) => {
        s.mark(op);
        ctx.celebrate(op === '-');
        if (op === '-') ctx.fb('good', `נכון! 'נשארו' ${N('=')} מורידים: ${EX(fmt(5), '−', fmt(2), '=', fmt(3))}.`);
        else ctx.fb('hint', `המילה 'נשארו' אומרת שמורידים. נסי שוב.`);
      });
      ctx.stage.append(story(STORY_TRY), s.el);
    },
  };

  return [together, left, sentence, tryIt];
}
