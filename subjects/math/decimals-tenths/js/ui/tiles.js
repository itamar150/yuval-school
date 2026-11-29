// Word tiles: tap a tile in the pool to add it to the answer row, tap it in the row to send it back.
import { h } from './dom.js';

export function createTiles({ tiles, correct, onChange = () => {} }) {
  const byId = new Map(tiles.map((x) => [x.id, x]));
  let row = []; // tile ids, in order
  let locked = false;
  const rowEl = h('div', { class: 'tile-zone tile-row', 'data-role': 'row', 'aria-label': 'התשובה שלך' });
  const poolEl = h('div', { class: 'tile-zone tile-pool', 'data-role': 'pool', 'aria-label': 'מילים לבחירה' });
  const btn = new Map();
  for (const x of tiles) {
    btn.set(x.id, h('button', { class: 'tile', type: 'button', 'data-id': x.id, onclick: () => toggle(x.id) }, x.text));
  }
  function render() {
    rowEl.replaceChildren(...row.map((id) => btn.get(id)));
    poolEl.replaceChildren(...tiles.filter((x) => !row.includes(x.id)).map((x) => btn.get(x.id)));
  }
  function toggle(id) {
    if (locked) return;
    row = row.includes(id) ? row.filter((x) => x !== id) : [...row, id];
    render();
    onChange();
  }
  render();
  return {
    el: h('div', { class: 'tiles' }, rowEl, poolEl),
    get() { return row.map((id) => byId.get(id).text); },
    lock(b) { locked = b; btn.forEach((x) => { x.disabled = b; }); },
    showSolution() {
      const free = new Set(tiles.map((x) => x.id));
      row = [];
      for (const word of correct) {
        const id = [...free].find((i) => byId.get(i).text === word);
        row.push(id); free.delete(id);
      }
      render();
      rowEl.classList.add('good');
    },
  };
}
