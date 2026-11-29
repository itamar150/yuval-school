// The "fraction and decimal" lesson (LESSONS-001 section 7): the same chocolate has two names, 3/10 and 0.3.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';
import { TE } from '../engine/words.js';
import { N, F } from '../engine/text.js';
import { chocolate, miniChoco, chips, pop } from './lessonKit.js';

/** the decimal as markup: whole digit and tenths digit in their own spans (the text stays exactly fmt(k)) */
const decimalHtml = (k) => (k % 10 === 0 ? fmt(k) : `<span class="d-w">${Math.floor(k / 10)}</span>.<span class="d-t">${k % 10}</span>`);

export function fractionsSteps() {
  const cells = Array(10).fill(false); // the three steps share one chocolate
  let touched = false;

  /** the live row "fraction = decimal"; opts: labels (step 2), digits (step 3) */
  const build = (ctx, { labels = false, hl = false }) => {
    const frac = h('div', { class: 'fr-body', 'data-role': 'frac' });
    const dec = h('div', { class: 'fr-body num', dir: 'ltr', 'data-role': 'dec' });
    const fracSide = h('div', { class: 'fr-side' },
      h('div', { class: 'fr-grp' }, frac,
        labels ? h('div', { class: 'fr-labs', dir: 'rtl' }, h('span', { class: 'n' }, 'כמה בחרת'), h('span', { class: 'd', html: `מתוך ${N(10)} קוביות` })) : null),
      h('div', { class: 'fr-lab' }, 'שבר'));
    const noWhole = h('div', { class: 'fr-lab', 'data-role': 'nowhole' });
    const decSide = h('div', { class: 'fr-side' }, dec, h('div', { class: 'fr-lab' }, 'מספר עשרוני'), hl ? noWhole : null);
    const row = h('div', { class: 'fr-row', dir: 'ltr', 'data-role': 'fr-row' }, fracSide, h('div', { class: 'fr-eq num', dir: 'ltr' }, '='), decSide);
    const paint = (k, animate) => {
      frac.innerHTML = F(k);
      dec.innerHTML = decimalHtml(k);
      if (hl) row.classList.toggle('hl', k < 10);
      if (hl) noWhole.textContent = k > 0 && k < 10 ? 'אין שוקולד שלם' : '';
      if (animate) { pop(fracSide, 'fr-pop'); pop(decSide, 'fr-pop'); }
    };
    return { row, paint };
  };

  const stepOf = (say, opts, gate) => ({
    say,
    action: gate,
    mount(ctx) {
      const { row, paint } = build(ctx, opts);
      const choco = chocolate({ cells, interactive: true, onChange: () => sync(true) });
      const sync = (animate) => {
        choco.pic.get().forEach((v, i) => { cells[i] = v; });
        const k = choco.pic.count();
        paint(k, animate);
        if (k === 10) ctx.fb('good', `כל השוקולד: ${N(1)}.`); else ctx.fb(null);
        if (k >= 1) { touched = true; if (gate) ctx.unlock(); }
      };
      ctx.stage.append(row, choco.wrap);
      sync(false);
      if (gate && touched) ctx.unlock();
    },
  });

  const names = stepOf('נגעי בקוביות וראי את שני השמות.', {}, true);
  const top = stepOf('המספר למעלה: כמה קוביות בחרת.', { labels: true }, false);
  const right = stepOf('גם מימין לנקודה: כמה קוביות בחרת.', { hl: true }, false);

  const tryIt = {
    say: `איך כותבים ${F(7)} במספר עשרוני?`,
    tryIt: true,
    mount(ctx) {
      const values = [7, 70, 1];
      const c = chips(values.map((v) => fmt(v)), {
        onPick(i) {
          const hints = [
            null,
            `${N(7)} זה ${N(7)} שוקולדים שלמים! כאן יש רק ${N(7)} קוביות.`,
            `${N('0.1')} זו ${TE[1]}. כמה קוביות צהובות יש?`,
          ];
          if (i === 0) { ctx.fb('good', `נכון! ${N(7)} קוביות מתוך ${N(10)} הן ${N('0.7')}.`); ctx.celebrate(true); } else { ctx.fb('hint', hints[i]); ctx.celebrate(false); }
        },
      });
      ctx.stage.append(h('div', { class: 'fr-support' }, miniChoco(7)), c.el);
    },
  };

  return [names, top, right, tryIt];
}
