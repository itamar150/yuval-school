// One answer widget per item type. Common shape: { el, get(), ready(), lock(bool), showSolution(), nextPhase?(), markResult?(result), destroy() }.
// markResult(result) is called by round.js after a first wrong answer (result.marks = which parts were right); only the multi-part widget (lf) has it.
import { h } from './dom.js';
import { createPad } from './pad.js';
import { createPicture } from './strips.js';
import { createLine } from './numberLine.js';
import { createLineFill } from './lineFill.js';
import { createTiles } from './tiles.js';
import { createCompare } from './compare.js';
import { createBetween } from './between.js';
import { createProblem } from './wordProblem.js';
import { fmt } from '../engine/tenths.js';
import { phrase } from '../engine/words.js';
import { solution, xOf } from '../engine/stations.js';
import { N, F } from '../engine/text.js';
import { speakButton } from './speak.js';

function padWidget(item, { changed }, before, { dot = true, numerator = false } = {}) {
  const pad = createPad({ dot, onChange: changed, inline: numerator });
  let top = null;
  if (numerator) {
    top = h('div', { class: 'eq num', dir: 'ltr' },
      h('span', { class: 'num', dir: 'ltr', html: `${xOf(item)} =` }),
      h('span', { class: 'frac-wrap' }, h('span', { class: 'frac' }, h('span', { class: 'frac-n' }, pad.input), h('span', { class: 'frac-d' }, '10'))));
  }
  const el = numerator ? h('div', null, before, top, h('div', { class: 'pad-wrap' }, pad.keys)) : h('div', null, before, pad.wrap);
  return {
    el,
    get: () => pad.value,
    ready: () => pad.value !== '',
    lock: (b) => pad.lock(b),
    showSolution: () => { pad.set(solution(item)); pad.input.classList.add('good'); },
    destroy: () => pad.destroy(),
    pad,
  };
}

export function createWidget(item, ctx) {
  const { changed } = ctx;
  switch (item.type) {
    case 'w2n': {
      const prompt = h('div', { class: 'prompt-words', 'data-role': 'prompt' }, phrase(item.t));
      // ctx.speak: practice only (not in the mock test); hearing the words does not give away the number
      return padWidget(item, ctx, ctx.speak ? h('div', { class: 'prompt-row' }, prompt, speakButton(item.t, 'הקשיבי למילים')) : prompt);
    }
    case 'f2d':
      return padWidget(item, ctx, h('div', { class: 'prompt-num', 'data-role': 'prompt', html: F(item.d) }), { dot: true });
    case 'd2f': {
      const w = padWidget(item, ctx, null, { dot: false, numerator: true });
      return w;
    }
    case 'lr': {
      const line = createLine({ mode: 'read', t: item.t, onChange: changed });
      const w = padWidget(item, ctx, line.el);
      const showSolution = w.showSolution;
      w.showSolution = () => { showSolution(); line.showSolution(); };
      return w;
    }
    case 'lf': {
      const lf = createLineFill({ item, onChange: changed });
      return {
        el: lf.el, get: () => lf.get(), ready: () => lf.ready(), lock: (b) => lf.lock(b),
        showSolution: () => lf.showSolution(), markResult: (r) => lf.markResult(r), destroy: () => lf.destroy(),
      };
    }
    case 'pic-id': {
      const pic = createPicture({ shape: item.shape, cells: item.cells, interactive: false });
      return padWidget(item, ctx, pic.el);
    }
    case 'n2w': {
      const tiles = createTiles({ tiles: item.tiles, correct: item.correct, onChange: changed });
      return {
        el: h('div', null, h('div', { class: 'prompt-num', 'data-role': 'prompt', html: N(fmt(item.t)) }), tiles.el),
        get: () => tiles.get(),
        ready: () => tiles.get().length > 0,
        lock: (b) => tiles.lock(b),
        showSolution: () => tiles.showSolution(),
        destroy() {},
      };
    }
    case 'pic-color': {
      const pic = createPicture({ shape: item.strips === 2 ? 'two' : 'one', cells: [], interactive: true, onChange: changed });
      const clear = h('button', { class: 'btn small', type: 'button', id: 'clear-cells', onclick: () => pic.clear() }, 'ניקוי');
      return {
        el: h('div', null, h('div', { class: 'prompt-num', 'data-role': 'prompt', html: xOf(item) }), pic.el, h('div', { class: 'pic-tools' }, clear)),
        get: () => pic.get(),
        ready: () => pic.count() > 0,
        lock: (b) => { pic.lock(b); clear.disabled = b; },
        showSolution: () => pic.markSolution(item.t),
        destroy() {},
      };
    }
    case 'lp': {
      const line = createLine({ mode: 'place', t: item.t, onChange: changed });
      return {
        el: h('div', null, h('div', { class: 'lp-ask', html: `הזיזי את הצפרדע למקום של ${N(fmt(item.t))} על הישר.` }), line.el),
        get: () => line.selected,
        ready: () => line.moved,
        // a right answer: the lock turns the tick and the frog frame green; a wrong one is locked as is, then showSolution hops the frog to the right tick
        lock: (b) => { line.lock(b); if (b && line.selected === item.t) line.showFrogAt(item.t); },
        showSolution: () => line.showSolution(),
        destroy: () => line.destroy(),
      };
    }
    case 'cmp': {
      const c = createCompare({ a: item.a, b: item.b, onChange: changed });
      return {
        el: c.el, get: () => c.get(), ready: () => c.get() !== null, lock: (b) => c.lock(b),
        showSolution: () => c.showSolution(solution(item)), destroy() {},
      };
    }
    case 'between': {
      const b = createBetween({ a: item.a, b: item.b, onChange: changed });
      return {
        el: b.el, get: () => b.get(), ready: () => b.get() !== '', lock: (x) => b.lock(x),
        showSolution: () => b.showSolution(solution(item)), destroy: () => b.destroy(),
      };
    }
    case 'problem': {
      const p = createProblem({ item, onChange: changed });
      return {
        el: p.el, get: () => p.get(), ready: () => p.ready(), lock: (b) => p.lock(b), showSolution: () => p.showSolution(),
        markResult: (r) => p.markResult(r), markCorrect: () => p.markCorrect(), nextPhase: () => p.nextPhase(), destroy: () => p.destroy(),
      };
    }
    default:
      throw new Error(`no widget for ${item.type}`);
  }
}
