// The "pictures of tenths" lesson (LESSONS-001 section 4): divide a chocolate, one tenth, a whole, more than 1, try it yourself.
// Number words come only from the engine (phrase, TE, parts); every number sits in a left-to-right island (N).
import { h } from './dom.js';
import { createPicture } from './strips.js';
import { fmt } from '../engine/tenths.js';
import { phrase, TE } from '../engine/words.js';
import { N, parts } from '../engine/text.js';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** a chocolate: 2x5 cells, grooves, selected cell = gold with a white ring. Interactive cells are buttons "קובייה N" with aria-pressed. */
function chocolate({ cells, interactive, onChange, label = 'שוקולד עם 10 קוביות', hidden = false }) {
  const pic = createPicture({ shape: 'rect', cells, interactive, onChange, label: 'קובייה', pressed: true });
  pic.cells.forEach((c, k) => { c.dataset.n = k + 1; });
  if (interactive && !reduced()) {
    pic.cells.forEach((c) => c.addEventListener('click', () => {
      if (!c.classList.contains('on')) return;
      c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
      c.addEventListener('animationend', () => c.classList.remove('pop'), { once: true });
    }));
  }
  const box = h('div', { class: 'choco' }, pic.el);
  const wrap = h('div', { class: 'choco-wrap', role: hidden ? null : 'group', 'aria-label': hidden ? null : label, 'aria-hidden': hidden ? 'true' : null }, box);
  return { pic, box, wrap };
}

export function picturesSteps() {
  let split = false; // step 1: the chocolate has been divided
  const shared = Array(10).fill(false); // steps 2 and 3 share the same chocolate

  const touchLive = (ctx, k, base = 0) => {
    const t = base + k;
    if (t === 0) ctx.live({ number: '0', wordsHtml: 'עוד לא נגעת בקובייה', dim: true });
    else ctx.live({ number: fmt(t), wordsHtml: phrase(t) });
  };

  const divide = {
    say: 'נגעי בשוקולד כדי לחלק אותו.',
    action: true,
    mount(ctx) {
      const { box, wrap } = chocolate({ cells: [], interactive: false });
      box.classList.add(split ? 'numbered' : 'whole');
      const announce = () => { ctx.fb('reveal', `${N(10)} קוביות שוות`); ctx.unlock(); };
      if (split) announce();
      else {
        wrap.classList.add('invite');
        const hit = h('button', { class: 'choco-hit', type: 'button', 'aria-label': 'חלקי את השוקולד' });
        hit.addEventListener('click', () => {
          split = true;
          hit.remove();
          wrap.classList.remove('invite');
          box.classList.replace('whole', 'numbered');
          announce();
          ctx.focusNext();
        });
        wrap.append(hit);
      }
      ctx.stage.append(wrap);
    },
  };

  const one = {
    say: 'נגעי בקובייה: כל קובייה היא עשירית.',
    live: true,
    action: true,
    mount(ctx) {
      const { pic, wrap } = chocolate({ cells: shared, interactive: true, onChange: () => sync() });
      const sync = () => {
        pic.get().forEach((v, k) => { shared[k] = v; });
        const k = pic.count();
        touchLive(ctx, k);
        if (k >= 1) ctx.unlock();
      };
      ctx.stage.append(wrap);
      sync();
    },
  };

  const whole = {
    say: `נגעי בכל ${N(10)} הקוביות.`,
    live: true,
    action: true,
    mount(ctx) {
      const { pic, wrap } = chocolate({ cells: shared, interactive: true, onChange: () => sync() });
      const sync = () => {
        pic.get().forEach((v, k) => { shared[k] = v; });
        const k = pic.count();
        touchLive(ctx, k);
        if (k === 10) { ctx.fb('good', `כל השוקולד! ${N(10)} עשיריות הן ${N(1)}.`); ctx.unlock(); } else ctx.fb(null);
      };
      ctx.stage.append(wrap);
      sync();
    },
  };

  const more = {
    say: 'נגעי בקוביות של השוקולד השני.',
    live: true,
    action: true,
    mount(ctx) {
      const first = chocolate({ cells: Array(10).fill(true), interactive: false, hidden: true });
      const second = chocolate({ cells: [], interactive: true, label: 'השוקולד השני, 10 קוביות', onChange: () => sync() });
      const sync = () => {
        const k = second.pic.count();
        touchLive(ctx, k, 10);
        if (k === 10) ctx.fb('good', `שני שוקולדים שלמים: ${N(2)}.`); else ctx.fb(null);
        if (k >= 1) ctx.unlock();
      };
      ctx.stage.append(h('div', { class: 'ls-two' },
        h('div', { class: 'ls-choco' }, h('div', { class: 'ls-tag', html: `שוקולד שלם = ${N(1)}` }), first.wrap),
        h('div', { class: 'ls-choco' }, h('div', { class: 'ls-tag' }, 'השוקולד השני'), second.wrap)));
      touchLive(ctx, 0, 10);
    },
  };

  const tryIt = {
    say: `צבעי ${N('0.3')} בציור.`,
    tryIt: true,
    mount(ctx) {
      const pic = createPicture({ shape: 'rect', interactive: true, onChange: () => check() });
      const check = () => {
        const k = pic.count();
        ctx.celebrate(k === 3);
        if (k === 0) ctx.fb(null);
        else if (k <= 2) ctx.fb('reveal', `צבעת ${parts(k)}.`);
        else if (k === 3) ctx.fb('good', `יופי! ${TE[3]} הן ${N('0.3')}.`);
        else ctx.fb('hint', 'יותר מדי! נגעי בחלק צבוע כדי למחוק.');
      };
      ctx.stage.append(h('div', { class: 'try-pic' }, pic.el));
    },
  };

  return [divide, one, whole, more, tryIt];
}
