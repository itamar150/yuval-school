// Number line 0..2 with 21 ticks (every tenth). Left to right, 0 on the left, 2 on the right.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';

const NS = 'http://www.w3.org/2000/svg';
const VB_W = 400;
const X0 = 20;
const STEP = 18;
export const tickX = (i) => X0 + i * STEP;
const svg = (tag, attrs = {}, text) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
};

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const FROG_Y = 46;
const PARK = { x: tickX(0), y: 32 }; // mode 'place': the frog waits above and left of the 0, off the line
const LIFT = 4; // while dragging the frog is a little above its place on the line
const MOVE_PX = 5; // a press that moves less than this is a tap
const HOLD_MS = 400; // long press on an arrow: the first repeat comes after this long
const REPEAT_MS = 180; // ... then one hop every this long

/** mode 'place' (QUIZ-003): a number chip on top; the frog waits off the line; the child drags it (pointer events: mouse, touch, pen), taps the line,
 *  uses the arrows (long press repeats) or the keyboard (left/right) to put it on a tick.
 *  mode 'read': an arrow marks t, the child types it.
 *  Lesson modes: 'walk' = the frog stands on the chosen tick and hops with the arrows or a tap (drag: true adds dragging);
 *  'view' = display only, segment = [from, to] ticks drawn thick. */
export function createLine({ mode, t, segment = null, drag = false, onChange = () => {} }) {
  const place = mode === 'place';
  const walk = mode === 'walk';
  const hasFrog = walk || place;
  const oy = place ? 24 : 0; // 'place': the line sits lower, so the frog never covers the number chip on top
  const draggable = place || (walk && drag);
  let selected = walk ? 0 : null;
  let locked = false;
  const root = svg('svg', { class: 'line-svg', viewBox: `0 0 ${VB_W} ${110 + oy}`, role: 'img', 'aria-label': 'ישר מספרים מ-0 עד 2', 'data-mode': mode });
  if (segment) {
    root.append(svg('line', { class: 'seg', x1: tickX(segment[0]), y1: 70, x2: tickX(segment[1]), y2: 70 }));
  }
  root.append(svg('line', { x1: tickX(0) - 6, y1: 70 + oy, x2: tickX(20) + 6, y2: 70 + oy, stroke: '#1f2a52', 'stroke-width': 2.5 }));
  for (let i = 0; i <= 20; i += 1) {
    const long = i % 10 === 0;
    root.append(svg('line', { class: 'tick', 'data-i': i, x1: tickX(i), x2: tickX(i), y1: (long ? 52 : 60) + oy, y2: 70 + oy }));
    if (long) root.append(svg('text', { class: 'tick-lab', x: tickX(i), y: 96 + oy, 'text-anchor': 'middle' }, String(i / 10)));
  }
  if (segment) for (const i of segment) root.append(svg('text', { class: 'seg-lab', x: tickX(i), y: 96, 'text-anchor': 'middle' }, fmt(i)));
  const layer = svg('g');
  root.append(layer);
  if (place) {
    layer.append(svg('rect', { class: 'chip-box', x: 160, y: 4, width: 80, height: 32, rx: 12 }));
    layer.append(svg('text', { class: 'chip-txt', x: 200, y: 27, 'text-anchor': 'middle', 'data-role': 'chip' }, fmt(t)));
  }
  const dyn = svg('g', { 'data-role': 'dyn' });
  root.append(dyn);

  const arrowAt = (i, cls) => {
    const x = tickX(i);
    dyn.append(svg('path', { class: `mk ${cls}`, d: `M${x} 49 L${x - 8} 30 L${x + 8} 30 Z`, 'data-role': 'arrow', 'data-i': i }));
  };
  let frog = null;
  let frogBox = null;
  let frogPos = null; // { x, y }: where the frog is drawn now
  let hop = null;
  let dragHl = null; // the tick that is lit while dragging
  if (hasFrog) {
    frogBox = svg('rect', { class: 'frog-box', x: -18, y: -30, width: 36, height: 36, rx: 10 });
    frog = svg('g', { class: 'frog', 'aria-hidden': 'true' });
    frog.append(frogBox, svg('text', { x: 0, y: -4, 'text-anchor': 'middle', 'font-size': 26 }, '🐸'));
    root.append(frog);
  }
  const css = (p) => `translate(${p.x}px, ${p.y}px)`;
  /** put the frog at p, with a small hop from where it was (none with reduced motion) */
  const placeFrog = (p) => {
    hop?.cancel();
    if (frogPos && (frogPos.x !== p.x || frogPos.y !== p.y) && !reduced() && frog.animate) {
      const top = Math.max(PARK.y, Math.min(frogPos.y, p.y) - 16); // the arc never leaves the picture (the frog box is 30 above its y)
      hop = frog.animate([{ transform: css(frogPos) }, { transform: css({ x: (frogPos.x + p.x) / 2, y: top }) }, { transform: css(p) }], { duration: 250 });
    }
    frog.style.transform = css(p);
    frogPos = p;
  };
  const moveFrog = () => {
    if (selected === null) {
      placeFrog(PARK);
      frog.classList.add('parked');
      root.removeAttribute('data-selected');
      return;
    }
    frog.classList.remove('parked');
    placeFrog({ x: tickX(selected), y: FROG_Y + oy });
    root.setAttribute('data-selected', selected);
  };
  const draw = () => {
    if (hasFrog) { moveFrog(); return; }
    while (dyn.firstChild) dyn.removeChild(dyn.firstChild);
    if (mode === 'read') arrowAt(t, '');
  };
  draw();
  if (walk) root.setAttribute('data-selected', 0);

  const select = (i) => {
    if (locked) return;
    selected = Math.max(0, Math.min(20, i));
    draw();
    onChange();
  };
  const nearest = (vx) => Math.max(0, Math.min(20, Math.round((vx - X0) / STEP)));
  const toView = (e) => { const r = root.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * VB_W; };
  /** the tick that is lit while dragging: green and taller */
  const lightTick = (i) => {
    if (dragHl === i) return;
    if (dragHl !== null) {
      const o = root.querySelector(`.tick[data-i="${dragHl}"]`);
      o?.classList.remove('hl');
      o?.setAttribute('y1', (dragHl % 10 === 0 ? 52 : 60) + oy);
    }
    dragHl = i;
    const n = i === null ? null : root.querySelector(`.tick[data-i="${i}"]`);
    n?.classList.add('hl');
    n?.setAttribute('y1', 46 + oy);
  };
  /** one hop; off the line the right arrow lands on 0.1 and the left one on 0 */
  const hopBy = (d) => select(selected === null ? (d > 0 ? 1 : 0) : selected + d);

  if (draggable) {
    // A press that barely moves is a tap (the frog hops to the nearest tick); a longer one is a drag (the frog follows,
    // the nearest tick is lit, release snaps). Both end in pointerup, so one code path serves mouse, touch and pen.
    let press = null; // { id, x0, y0 }
    const endPress = () => { press = null; lightTick(null); frog.classList.remove('drag'); };
    root.addEventListener('pointerdown', (e) => {
      if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
      press = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      root.setPointerCapture?.(e.pointerId);
      root.dataset.pointer = '1';
      root.focus({ preventScroll: true });
      e.preventDefault();
    });
    root.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      if (frogPos && !frog.classList.contains('drag') && Math.hypot(e.clientX - press.x0, e.clientY - press.y0) < MOVE_PX) return;
      const vx = toView(e);
      frog.classList.remove('parked');
      frog.classList.add('drag');
      hop?.cancel();
      frogPos = { x: Math.max(tickX(0), Math.min(tickX(20), vx)), y: FROG_Y + oy - LIFT };
      frog.style.transform = css(frogPos);
      lightTick(nearest(vx));
    });
    root.addEventListener('pointerup', (e) => {
      if (!press || e.pointerId !== press.id) return;
      const vx = toView(e);
      endPress();
      select(nearest(vx));
    });
    root.addEventListener('pointercancel', (e) => {
      if (!press || e.pointerId !== press.id) return;
      endPress();
      draw();
    });
    root.classList.add('draggable');
    // keyboard: the line is a slider, the arrow keys move one tick
    root.setAttribute('role', 'slider');
    root.setAttribute('tabindex', '0');
    root.setAttribute('aria-valuemin', 0);
    root.setAttribute('aria-valuemax', 20);
    root.addEventListener('keydown', (e) => {
      delete root.dataset.pointer;
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      hopBy(d);
    });
  } else if (walk) {
    root.addEventListener('click', (e) => select(nearest(toView(e))));
  }

  const timers = { hold: null, rep: null };
  const stopRepeat = () => { clearTimeout(timers.hold); clearInterval(timers.rep); timers.hold = null; timers.rep = null; };
  /** an arrow button: a tap hops once (on release); holding it repeats a hop every REPEAT_MS; the keyboard (a click with no pointer) hops once */
  const arrow = (dir, label, glyph) => {
    const d = dir === 'left' ? -1 : 1;
    let repeating = false;
    const b = h('button', { class: 'arrow-btn', type: 'button', 'aria-label': label, 'data-dir': dir }, glyph);
    b.addEventListener('pointerdown', () => {
      repeating = false;
      stopRepeat();
      timers.hold = setTimeout(() => {
        timers.hold = null;
        repeating = true;
        hopBy(d);
        timers.rep = setInterval(() => { if (!root.isConnected || locked) stopRepeat(); else hopBy(d); }, REPEAT_MS);
      }, HOLD_MS);
    });
    b.addEventListener('pointerup', () => {
      const tap = timers.hold !== null && !repeating;
      stopRepeat();
      if (tap) hopBy(d);
    });
    b.addEventListener('pointerleave', stopRepeat);
    b.addEventListener('pointercancel', stopRepeat);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { if (e.detail === 0) hopBy(d); });
    return b;
  };
  const left = arrow('left', walk ? 'קפיצה אחורה' : 'שנתה שמאלה', '◀');
  const right = arrow('right', walk ? 'קפיצה קדימה' : 'שנתה ימינה', '▶');
  const controls = hasFrog ? h('div', { class: 'line-ctl', dir: 'ltr' }, left, right) : null;

  return {
    el: h('div', { class: 'line-wrap' }, root, controls),
    svg: root,
    get selected() { return selected; },
    select,
    /** lesson helpers: a green tick, a green frame around the frog */
    markTick(i, on) { root.querySelector(`.tick[data-i="${i}"]`)?.classList.toggle('hl', on); },
    frogOk(on) { frogBox?.classList.toggle('ok', on); },
    lock(b) { locked = b; left.disabled = b; right.disabled = b; if (b) stopRepeat(); },
    /** the frog stands on tick i whatever the lock says, tick and frame green (a right answer, or the solution) */
    showFrogAt(i) {
      selected = i; draw();
      this.markTick(i, true); this.frogOk(true);
    },
    showSolution() {
      if (mode === 'read') { while (dyn.firstChild) dyn.removeChild(dyn.firstChild); arrowAt(t, 'sol'); return; }
      dyn.append(svg('circle', { class: 'mk sol', cx: tickX(t), cy: 70 + oy, r: 7, 'data-role': 'solution', 'data-i': t }));
      this.showFrogAt(t);
    },
    destroy() { stopRepeat(); hop?.cancel(); },
  };
}
