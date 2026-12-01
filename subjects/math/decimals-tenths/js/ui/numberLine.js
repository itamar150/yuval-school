// Number line 0..2 with 21 ticks (every tenth). Left to right, 0 on the left, 2 on the right.
import { h } from './dom.js';
import { fmt } from '../engine/tenths.js';

const NS = 'http://www.w3.org/2000/svg';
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
const MOVE_PX = 5; // a press that moves less than this is a tap
const HOLD_MS = 400; // long press on an arrow: the first repeat comes after this long
const REPEAT_MS = 180; // ... then one hop every this long
const FROG_PX = 46; // mode 'place': the frog is at least this many screen px wide
const KMAX = 1.8; // ... by scaling it up to this much
const TOUCH_LIFT_PX = 45; // a frog dragged by a finger rides this many screen px above the contact point
const MOUSE_LIFT = 4; // ... with the mouse a little above the line

/** What a press that has moved (dx, dy in screen px) is: a tap, a drag along the line, or (touch only) a vertical swipe
 *  that belongs to page scrolling. Exported so the decision can be unit-tested. */
export function gestureKind(dx, dy, pointerType = 'mouse') {
  if (Math.hypot(dx, dy) < MOVE_PX) return 'tap';
  if (pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) return 'scroll';
  return 'drag';
}

/** mode 'place' (QUIZ-003): a number chip on top; the frog starts on 0 and wiggles with a "drag me" cue until the first real move; the child drags it (pointer events: mouse, touch, pen), taps the line,
 *  uses the arrows (long press repeats) or the keyboard (left/right) to put it on a tick. The frog is scaled up to be at least FROG_PX wide on screen.
 *  mode 'read': an arrow marks t, the child types it.
 *  Lesson modes: 'walk' = the frog stands on the chosen tick and hops with the arrows or a tap (drag: true adds dragging);
 *  'view' = display only, segment = [from, to] ticks drawn thick. */
export function createLine({ mode, t, segment = null, drag = false, onChange = () => {} }) {
  const place = mode === 'place';
  const walk = mode === 'walk';
  const hasFrog = walk || place;
  const draggable = place || (walk && drag);
  let selected = hasFrog ? 0 : null; // the frog starts on 0
  let moved = !place; // 'place': check stays off until the frog has really been moved once
  let locked = false;
  // 'place' has room above the line for the chip, the big frog and a lifted frog, and room left and right so the frog is never clipped at 0 and 2
  const oy = place ? 72 : 0;
  const vbx = place ? -16 : 0;
  const vbw = place ? 432 : 400;
  const vbh = 110 + oy;
  const root = svg('svg', { class: 'line-svg', viewBox: `${vbx} 0 ${vbw} ${vbh}`, role: 'img', 'aria-label': 'ישר מספרים מ-0 עד 2', 'data-mode': mode });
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
  let stem = null; // a thin line from a lifted frog down to the lit tick
  let frogPos = null; // { x, y }: where the frog is drawn now (y = its feet line; the box reaches 30k above and 6k below)
  let hop = null;
  let cue = null;
  let dragHl = null; // { i, y1 }: the tick lit while dragging, and the y1 it had before
  let fk = place ? 1.5 : 1; // frog scale
  if (hasFrog) {
    stem = svg('line', { class: 'drag-stem', visibility: 'hidden' });
    frogBox = svg('rect', { class: 'frog-box', x: -18, y: -30, width: 36, height: 36, rx: 10 });
    frog = svg('g', { class: 'frog', 'aria-hidden': 'true' });
    const inner = svg('g', { class: 'frog-in' }); // the wiggle that invites a first move runs on this group
    inner.append(frogBox, svg('text', { x: 0, y: -4, 'text-anchor': 'middle', 'font-size': 26 }, '🐸'));
    frog.append(inner);
    if (place) {
      frog.classList.add('invite');
      // "drag me" cue next to the frog, under the chip's row (never over the number chip); gone for good after the first move
      cue = svg('g', { class: 'lp-cue', 'data-role': 'cue' });
      cue.append(svg('rect', { x: 84, y: 52, width: 158, height: 32, rx: 16 }),
        svg('text', { x: 136, y: 74, 'text-anchor': 'middle', 'font-size': 20 }, 'גררי אותי'),
        svg('text', { x: 208, y: 74, 'text-anchor': 'middle', 'font-size': 20, direction: 'ltr' }, '◀ ▶'));
      root.append(cue);
    }
    root.append(stem, frog);
  }
  const css = (p) => `translate(${p.x}px, ${p.y}px) scale(${fk})`;
  const scale = () => (root.getBoundingClientRect().width || 300) / vbw; // screen px per view unit
  const lineY = () => 52 + oy - 6 * fk; // the frog's feet line when it stands on the line: the bottom of its box touches the top of the ticks
  const parkY = () => 2 + 30 * fk;
  /** put the frog at p, with a small hop from where it was (none with reduced motion) */
  const placeFrog = (p) => {
    hop?.cancel();
    if (frogPos && (frogPos.x !== p.x || frogPos.y !== p.y) && !reduced() && frog.animate) {
      const top = Math.max(parkY(), Math.min(frogPos.y, p.y) - 16); // the arc never leaves the picture
      hop = frog.animate([{ transform: css(frogPos) }, { transform: css({ x: (frogPos.x + p.x) / 2, y: top }) }, { transform: css(p) }], { duration: 250 });
    }
    frog.style.transform = css(p);
    frogPos = p;
  };
  const moveFrog = () => {
    placeFrog({ x: tickX(selected), y: lineY() });
    root.setAttribute('data-selected', selected);
  };
  const draw = () => {
    if (hasFrog) {
      moveFrog();
      if (place) {
        root.setAttribute('aria-valuetext', moved ? fmt(selected) : 'הצפרדע ב-0, עוד לא הוזזה');
        root.setAttribute('aria-valuenow', selected);
      }
      return;
    }
    while (dyn.firstChild) dyn.removeChild(dyn.firstChild);
    if (mode === 'read') arrowAt(t, '');
  };
  draw();
  if (walk) root.setAttribute('data-selected', 0);
  // the frog is scaled to its on-screen size: follow the width of the line
  let ro = null;
  if (place && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      const k = Math.max(1, Math.min(KMAX, FROG_PX / (36 * scale())));
      if (Math.abs(k - fk) < 0.01) return;
      fk = k;
      frogPos = null;
      hop?.cancel();
      draw();
    });
    ro.observe(root);
  }

  /** the wiggle and the cue go for good with the first move */
  const dismissCue = () => { frog?.classList.remove('invite'); cue?.remove(); cue = null; };
  const select = (i, dragged = false) => {
    if (locked) return;
    const to = Math.max(0, Math.min(20, i));
    if (place && !moved && (dragged || to !== selected)) { moved = true; dismissCue(); }
    selected = to;
    draw();
    onChange();
  };
  const nearest = (vx) => Math.max(0, Math.min(20, Math.round((vx - X0) / STEP)));
  const toView = (e) => { const r = root.getBoundingClientRect(); return vbx + ((e.clientX - r.left) / r.width) * vbw; };
  const toViewY = (e) => { const r = root.getBoundingClientRect(); return ((e.clientY - r.top) / r.height) * vbh; };
  /** the tick that is lit while dragging: coloured, taller (each tick gets back its own y1 afterwards) */
  const lightTick = (i) => {
    if (dragHl && dragHl.i === i) return;
    if (dragHl) {
      const o = root.querySelector(`.tick[data-i="${dragHl.i}"]`);
      o?.classList.remove('hl');
      o?.setAttribute('y1', dragHl.y1);
      dragHl = null;
    }
    const n = i === null ? null : root.querySelector(`.tick[data-i="${i}"]`);
    if (n) {
      dragHl = { i, y1: n.getAttribute('y1') };
      n.classList.add('hl');
      n.setAttribute('y1', 30 + oy);
    }
  };
  /** one hop of one tick (clamped to 0..2) */
  const hopBy = (d) => select(selected + d);

  let cancelPress = () => {};
  if (draggable) {
    // A press that barely moves is a tap (the frog hops to the nearest tick); a longer one is a drag (the frog follows,
    // the nearest tick is lit, release snaps). A touch that moves mostly up/down is page scrolling: the frog does not move.
    let press = null; // { id, x0, y0, type, kind }
    const endPress = () => { press = null; lightTick(null); frog.classList.remove('drag'); stem.setAttribute('visibility', 'hidden'); if (cue) { cue.removeAttribute('visibility'); frog.classList.add('invite'); } };
    cancelPress = () => { if (press) { endPress(); draw(); } };
    root.addEventListener('pointerdown', (e) => {
      if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
      press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, type: e.pointerType, kind: 'tap' };
      root.setPointerCapture?.(e.pointerId);
      root.dataset.pointer = '1';
      root.focus({ preventScroll: true });
      if (e.pointerType === 'mouse') e.preventDefault();
    });
    root.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      if (press.kind === 'tap') press.kind = gestureKind(e.clientX - press.x0, e.clientY - press.y0, press.type);
      if (press.kind !== 'drag') return;
      const vx = toView(e);
      const near = nearest(vx);
      const x = Math.max(tickX(0), Math.min(tickX(20), vx));
      let y = lineY() - MOUSE_LIFT;
      if (press.type === 'touch') {
        // above the finger, but never out of the picture
        const feet = Math.min(lineY() - MOUSE_LIFT, toViewY(e) - TOUCH_LIFT_PX / scale() - 6 * fk);
        y = Math.max(parkY(), feet);
      }
      cue?.setAttribute('visibility', 'hidden'); // out of the way while dragging; gone for good only on a real move
      if (!moved) frog.classList.remove('invite');
      frog.classList.add('drag');
      hop?.cancel();
      frogPos = { x, y };
      frog.style.transform = css(frogPos);
      lightTick(near);
      const lit = 30 + oy; // the top of the lit tick
      if (press.type === 'touch' && y < lineY() - 8) {
        for (const [k, v] of Object.entries({ x1: x, y1: y + 6 * fk, x2: tickX(near), y2: lit })) stem.setAttribute(k, v);
        stem.setAttribute('visibility', 'visible');
      } else stem.setAttribute('visibility', 'hidden');
    });
    root.addEventListener('pointerup', (e) => {
      if (!press || e.pointerId !== press.id) return;
      const { kind } = press;
      const vx = toView(e);
      endPress();
      if (kind === 'scroll') { draw(); return; } // a swipe for the page: nothing moves
      select(nearest(vx), kind === 'drag');
    });
    root.addEventListener('pointercancel', (e) => {
      if (!press || e.pointerId !== press.id) return;
      cancelPress();
    });
    root.classList.add('draggable');
    // keyboard: the line is a slider, the arrow keys move one tick
    root.setAttribute('role', 'slider');
    root.setAttribute('tabindex', '0');
    root.setAttribute('aria-valuemin', 0);
    root.setAttribute('aria-valuemax', 20);
    draw();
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
        if (!root.isConnected || locked) return;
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
    el: h('div', { class: 'line-wrap' + (place ? ' place' : '') }, root, controls),
    svg: root,
    get selected() { return selected; },
    /** 'place': the frog has been moved at least once */
    get moved() { return moved; },
    select,
    /** lesson helpers: a green tick, a green frame around the frog */
    markTick(i, on) { root.querySelector(`.tick[data-i="${i}"]`)?.classList.toggle('hl', on); },
    frogOk(on) { frogBox?.classList.toggle('ok', on); },
    /** locking in the middle of a drag drops the drag: the frog goes back to the tick it was on */
    lock(b) { locked = b; left.disabled = b; right.disabled = b; if (b) { stopRepeat(); cancelPress(); } },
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
    destroy() { stopRepeat(); hop?.cancel(); ro?.disconnect(); },
  };
}
