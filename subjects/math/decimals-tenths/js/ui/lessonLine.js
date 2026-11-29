// The "number line" lesson (LESSONS-001 section 6): every tick is a tenth, 10 hops from 0 = 1, after 1 we keep going.
import { h } from './dom.js';
import { createLine } from './numberLine.js';
import { fmt } from '../engine/tenths.js';
import { phrase, TE } from '../engine/words.js';
import { N } from '../engine/text.js';

const hops = (n) => (n === 0 ? 'עוד לא קפצה' : n === 1 ? 'קפיצה אחת' : `${N(n)} קפיצות`);

export function lineSteps() {
  let at = 0; // the frog position (in tenths), kept between steps 1-3
  let moved = false;
  let reached10 = false;
  let past10 = false;

  /** a line with the frog starting at `start`; keeps `at` in sync; onMove(i) is called after every hop */
  const makeLine = (start, onMove) => {
    const line = createLine({ mode: 'walk', onChange: () => { at = line.selected; onMove(at); } });
    line.select(start);
    return line;
  };
  const reading = (ctx, i) => (i === 0 ? ctx.live({ number: '0', wordsHtml: 'הצפרדע בהתחלה', dim: true }) : ctx.live({ number: fmt(i), wordsHtml: phrase(i) }));

  const hopStep = {
    say: `כל קפיצה קטנה היא ${TE[1]}.`,
    live: true,
    action: true,
    mount(ctx) {
      // the first select() of makeLine fires onMove once: only count real hops
      let ready = false;
      const line = makeLine(at, (i) => { reading(ctx, i); if (ready) { moved = true; ctx.unlock(); } });
      ready = true;
      ctx.stage.append(line.el);
      reading(ctx, at);
      if (moved) ctx.unlock();
    },
  };

  const toOne = {
    say: `קפצי עד ${N(1)} וספרי את הקפיצות.`,
    live: true,
    action: true,
    mount(ctx) {
      const count = h('div', { class: 'fb reveal ls-count', 'data-role': 'count', 'aria-live': 'polite' });
      let line;
      const sync = (i) => {
        reading(ctx, i);
        count.innerHTML = hops(i);
        line?.markTick(10, i === 10);
        if (i === 10) { reached10 = true; ctx.fb('good', `${N(10)} קפיצות קטנות, והגענו ל-${N(1)}!`); ctx.unlock(); } else ctx.fb(null);
      };
      line = makeLine(at, sync);
      ctx.stage.append(line.el, count);
      sync(at);
      if (reached10) ctx.unlock();
    },
  };

  const pastOne = {
    say: `אחרי ${N(1)} ממשיכים לקפוץ עד ${N(2)}.`,
    live: true,
    action: true,
    mount(ctx) {
      const sync = (i) => {
        reading(ctx, i);
        if (i >= 11) { past10 = true; ctx.unlock(); }
        if (i === 20) ctx.fb('good', `הגעת ל-${N(2)}!`); else ctx.fb(null);
      };
      const line = makeLine(at, sync);
      ctx.stage.append(line.el);
      sync(at);
      if (past10) ctx.unlock();
    },
  };

  const tryIt = {
    say: `הקפיצי את הצפרדע ל-${N('1.3')}.`,
    tryIt: true,
    mount(ctx) {
      let line;
      line = createLine({
        mode: 'walk',
        onChange: () => { line.frogOk(false); ctx.celebrate(false); ctx.fb(null); },
      });
      const check = h('button', { class: 'btn primary lesson-go', id: 'lesson-check', type: 'button' }, 'כאן!');
      check.addEventListener('click', () => {
        const i = line.selected;
        if (i === 13) { line.frogOk(true); ctx.fb('good', `יופי! מ-${N(1)} עוד ${N(3)} קפיצות: ${N('1.3')}.`); ctx.celebrate(true); } else ctx.fb('hint', `הצפרדע על ${N(fmt(i))}. התחילי מ-${N(1)} וספרי ${N(3)} קפיצות.`);
      });
      ctx.stage.append(line.el, check);
    },
  };

  return [hopStep, toOne, pastOne, tryIt];
}
