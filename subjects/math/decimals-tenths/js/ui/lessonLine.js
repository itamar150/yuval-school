// The "number line" lesson (LESSONS-001 section 6): every tick is a tenth, 10 hops from 0 = 1, after 1 we keep going.
import { h } from './dom.js';
import { createLine, tickX } from './numberLine.js';
import { fmt } from '../engine/tenths.js';
import { phrase, TE } from '../engine/words.js';
import { N } from '../engine/text.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs, text) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};
const pct = (i) => `${((tickX(i) / 400) * 100).toFixed(3)}%`;
const hops = (n) => (n === 0 ? 'עוד לא קפצה' : n === 1 ? 'קפיצה אחת' : `${N(n)} קפיצות`);

export function lineSteps() {
  let at = 0; // the frog position (in tenths), kept between steps 1-3
  let moved = false;
  let reached10 = false;
  let past10 = false;
  const filled = [false, false]; // part C: which of the two empty boxes the frog has filled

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

  // part C (QUIZ-003): every tick has a number. The frog hops to the empty box and the box fills (same box style as the lf question)
  const FILL = [{ from: 3, to: 4, say: () => `${hops(1)} אחרי ${N('0.3')} היא ${N('0.4')}.`, hint: () => `איזו שנתה באה מיד אחרי ${N('0.3')}?` },
    { from: 10, to: 12, say: () => `${hops(2)} אחרי ${N(1)} הן ${N('1.2')}.`, hint: (i) => `הצפרדע על ${N(fmt(i))}. ספרי ${N(2)} קפיצות אחרי ${N(1)}.` }];
  const fillStep = {
    say: 'לכל שנתה יש מספר. איזה מספר חסר?',
    action: true,
    mount(ctx) {
      let phase = filled[0] ? 1 : 0;
      let ready = false;
      let busy = false;
      let line;
      let onHop = () => {}; // set below, once the boxes exist
      line = createLine({ mode: 'walk', drag: true, onChange: () => onHop(line.selected) });
      line.select(filled[1] ? FILL[1].to : FILL[phase].from); // only places the frog: onHop ignores it until ready
      const root = () => line.svg;
      const tick = (i) => root().querySelector(`.tick[data-i="${i}"]`);
      // ticks: the given one lightly marked, the two empty ones tall and coloured, a short connector down to the boxes
      tick(3).classList.add('lf-tick-hint'); tick(3).setAttribute('y1', 50);
      const rowEl = h('div', { class: 'lf-row fl-row', dir: 'ltr' });
      const boxes = FILL.map(({ to }, k) => {
        const b = h('div', { class: 'lf-box fl-box num', dir: 'ltr', 'data-role': 'box', 'data-k': k, 'data-i': to, 'aria-label': `משבצת ${k + 1}` });
        const stem = h('span', { class: 'lf-stem', 'data-i': to });
        for (const n of [stem, b]) n.style.left = pct(to);
        rowEl.append(stem, b);
        return b;
      });
      const paint = () => {
        FILL.forEach(({ to }, k) => {
          const on = k === phase && !filled[k];
          boxes[k].textContent = filled[k] ? fmt(to) : '';
          boxes[k].classList.toggle('filled', filled[k]);
          boxes[k].classList.toggle('good', filled[k]);
          boxes[k].classList.toggle('active', on);
          tick(to).classList.toggle('lf-tick-active', on);
          rowEl.querySelector(`.lf-stem[data-i="${to}"]`).classList.toggle('active', on);
          root().querySelector(`.lf-conn[data-i="${to}"]`).classList.toggle('active', on);
        });
      };
      // the given number under its tick, and the connectors
      root().append(svgEl('text', { class: 'seg-lab', x: tickX(3), y: 96, 'text-anchor': 'middle', 'data-role': 'hint' }, fmt(3)));
      for (const { to } of FILL) {
        tick(to).classList.add('lf-tick-blank'); tick(to).setAttribute('y1', 44);
        root().insertBefore(svgEl('line', { class: 'lf-conn blank', 'data-i': to, x1: tickX(to), x2: tickX(to), y1: 70, y2: 110 }), root().querySelector('.frog'));
      }
      onHop = (i) => {
        if (!ready || busy) return;
        const f = FILL[phase];
        line.frogOk(false);
        if (i === f.to) {
          filled[phase] = true;
          line.frogOk(true);
          paint();
          ctx.fb('good', f.say());
          if (phase === 0) {
            busy = true;
            setTimeout(() => {
              if (!root().isConnected) return;
              phase = 1; busy = false;
              ctx.fb(null);
              line.frogOk(false);
              line.select(FILL[1].from);
              paint();
            }, 1300);
          } else ctx.unlock();
        } else if (i === f.from) ctx.fb(null);
        else ctx.fb('hint', f.hint(i));
      };
      root().insertAdjacentElement('afterend', rowEl);
      ctx.stage.append(line.el);
      // the hop above only positioned the frog: from here on every hop counts
      ready = true;
      paint();
      if (filled[1]) { line.frogOk(true); ctx.unlock(); }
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

  return [hopStep, toOne, pastOne, fillStep, tryIt];
}
