// The "a number in the middle" lesson (LESSONS-001 section 9): between 0.2 and 0.5 live 0.3 and 0.4; the ends do not count.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { N, EX } from '../engine/text.js';
import { createLine } from './numberLine.js';
import { chips, reduced } from './lessonKit.js';

const magnifier = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.5"/><line x1="15" y1="15" x2="21" y2="21" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

/** the enlarged part of the line: 4 equal columns (end, hidden, hidden, end). Tapping a "?" reveals the number (green). */
function zoomView({ lo, mids, hi, shown, interactive, onShow, animate }) {
  const el = h('div', { class: 'zoom' + (animate && !reduced() ? ' in' : ''), dir: 'ltr', 'data-role': 'zoom' });
  el.addEventListener('animationend', () => el.classList.remove('in'), { once: true });
  const num = (t) => h('div', { class: 'zoom-col' }, h('span', { class: 'num zq-num', dir: 'ltr' }, fmt(t)));
  const paint = () => {
    const cols = mids.map((t, i) => {
      if (shown[i]) return h('div', { class: 'zoom-col' }, h('span', { class: 'num zq-num shown', dir: 'ltr', 'data-role': 'mid', 'data-i': i }, fmt(t)));
      const q = h(interactive ? 'button' : 'span', { class: 'zq num', dir: 'ltr', type: interactive ? 'button' : null, 'aria-label': interactive ? 'מספר נסתר' : null, 'data-role': 'hidden', 'data-i': i, onclick: interactive ? () => { shown[i] = true; paint(); onShow(i); } : null }, '?');
      return h('div', { class: 'zoom-col' }, q);
    });
    el.replaceChildren(num(lo), ...cols, num(hi));
  };
  paint();
  return { el, paint };
}

export function betweenSteps() {
  let zoomed = false;
  const shown2 = [false, false];
  const shown3 = [false, false];

  const closer = {
    say: `מה מסתתר בין ${N('0.2')} ל-${N('0.5')}?`,
    action: true,
    mount(ctx) {
      const stage = ctx.stage;
      const showZoom = (animate) => {
        const z = zoomView({ lo: 2, mids: [3, 4], hi: 5, shown: [false, false], interactive: false, animate });
        stage.replaceChildren(z.el);
        ctx.unlock();
      };
      if (zoomed) { showZoom(false); return; }
      const line = createLine({ mode: 'view', segment: [2, 5] });
      const btn = h('button', { class: 'btn', id: 'lesson-zoom', type: 'button', onclick: () => { zoomed = true; showZoom(true); ctx.focusNext(); } },
        h('span', { 'aria-hidden': 'true', html: magnifier }), 'להתקרב');
      stage.append(line.el, h('div', { class: 'mag' }, btn));
    },
  };

  const reveal = {
    say: 'נגעי בסימני השאלה.',
    action: true,
    mount(ctx) {
      const lines = h('div', { class: 'ex-lines', 'aria-live': 'polite' });
      const sync = () => {
        const all = shown2.every(Boolean);
        lines.replaceChildren(...(all ? [3, 4].map((m) => h('div', { html: EX(fmt(2), '<', fmt(m), '<', fmt(5)) })) : []));
        if (all) { ctx.fb('good', 'שניהם באמצע!'); ctx.unlock(); } else ctx.fb(null);
      };
      const z = zoomView({ lo: 2, mids: [3, 4], hi: 5, shown: shown2, interactive: true, onShow: sync });
      ctx.stage.append(z.el, lines);
      sync();
    },
  };

  const nearOne = {
    say: `גם ליד ${N(1)}: מה בין ${N('0.8')} ל-${N('1.1')}?`,
    action: true,
    mount(ctx) {
      shown3.fill(false); // a new enlarged view on every entry
      const sync = () => {
        if (shown3.every(Boolean)) { ctx.fb('reveal', `את ${N(1)} אפשר לכתוב גם ${N('1.0')}.`); ctx.unlock(); } else ctx.fb(null);
      };
      const z = zoomView({ lo: 8, mids: [9, 10], hi: 11, shown: shown3, interactive: true, onShow: sync });
      ctx.stage.append(z.el);
      sync();
    },
  };

  const tryIt = {
    say: 'בחרי מספר למשבצת.',
    tryIt: true,
    mount(ctx) {
      const slot = h('span', { class: 'slot num', dir: 'ltr', 'data-role': 'slot' }, '□');
      const values = [6, 8, 9];
      const sign = () => h('span', { class: 'num', dir: 'ltr' }, '<');
      const eq = h('div', { class: 'eq num', dir: 'ltr' }, h('span', { class: 'num', dir: 'ltr' }, fmt(6)), sign(), slot, sign(), h('span', { class: 'num', dir: 'ltr' }, fmt(9)));
      const c = chips(values.map((v) => fmt(v)), {
        onPick(i) {
          const v = values[i];
          slot.textContent = fmt(v);
          slot.classList.add('filled');
          slot.classList.toggle('good', v === 8);
          ctx.celebrate(v === 8);
          if (v === 8) ctx.fb('good', `נכון! ${N('0.8')} באמצע.`);
          else if (v === 6) ctx.fb('hint', `${N('0.6')} שווה ל-${N('0.6')}. צריך מספר גדול מ-${N('0.6')}.`);
          else ctx.fb('hint', `${N('0.9')} שווה ל-${N('0.9')}. צריך מספר קטן מ-${N('0.9')}.`);
        },
      });
      ctx.stage.append(eq, c.el);
    },
  };

  return [closer, reveal, nearOne, tryIt];
}
