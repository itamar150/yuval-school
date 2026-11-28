import { STAGES } from '../data/stations.js';
import { CHARACTERS, ITEMS, WEAR, WEAR_ORDER, pic, characterImage } from '../assets.js';
import { sparkles, progressOf, currentWorld } from '../state.js';

// The character with everything it has earned: worn items, an aura and one sparkle
// per perfect station. `fresh` items get a "putting it on" animation.
export function characterView(charId, stage, items = [], sparkleColors = [], cls = '', fresh = []) {
  const c = CHARACTERS[charId];
  const anchors = c.anchors[stage - 1];
  const worn = WEAR_ORDER.filter((id) => items.includes(id) && !(anchors.has || []).includes(id));
  const piece = (id) => {
    const w = WEAR[id];
    const [x, y] = anchors[w.at];
    const style = `left:${x}%;top:${y - (w.lift || 0)}%;width:${w.size}%;--rot:${w.rot}deg`;
    const classes = `cv-item${w.behind ? ' behind' : ''}${w.floats ? ' floats' : ''}${fresh.includes(id) ? ' fresh' : ''}`;
    return `<img class="${classes}" src="${ITEMS[id].image}" data-fallback="${ITEMS[id].emoji}" alt="" draggable="false" style="${style}">`;
  };
  const aura = Math.min(1, (sparkleColors.length + worn.length / 2) / 7);
  return `
    <div class="cv ${cls}" style="--aura:${aura.toFixed(2)}" role="img" aria-label="${c.name}">
      <div class="cv-aura"></div>
      ${worn.filter((id) => WEAR[id].behind).map(piece).join('')}
      ${pic(characterImage(charId, stage), c.emoji, 'cv-base', c.name)}
      ${worn.filter((id) => !WEAR[id].behind).map(piece).join('')}
      <div class="cv-sparkles">${sparkleColors.map((col, i) => `<i style="--c:${col};--i:${i};--n:${sparkleColors.length}"></i>`).join('')}</div>
    </div>`;
}

// The character as she is in the current world: the exam world has its own growth stage and worn items.
export function heroView(state, cls = '', fresh = [], world = currentWorld(state)) {
  const prog = progressOf(state, world);
  return characterView(state.character, prog.stage, prog.items, sparkles(state, world), cls, fresh);
}

export function starsHtml(count, max = 3) {
  let out = '';
  for (let i = 0; i < max; i++) out += `<span class="star${i < count ? ' on' : ''}">★</span>`;
  return `<span class="stars" aria-label="${count} כוכבים מתוך ${max}">${out}</span>`;
}

// The third stage is "שומרת" for the wizard and "שומר" for the warrior.
export function stageName(charId, stage) {
  if (stage === 3 && charId === 'warrior') return 'שומר המספרים';
  return STAGES[stage - 1].name;
}

// Small modal with one or two buttons. Resolves to true for the primary button.
export function modal({ title, html = '', yes = 'אישור', no = null }) {
  return new Promise((resolve) => {
    const rootEl = document.getElementById('modal-root');
    rootEl.innerHTML = `
      <div class="modal-back">
        <div class="modal card" role="dialog" aria-modal="true" aria-label="${title}">
          <h2>${title}</h2>
          <div class="modal-body">${html}</div>
          <div class="btn-row">
            <button class="btn primary" data-v="1">${yes}</button>
            ${no ? `<button class="btn ghost" data-v="0">${no}</button>` : ''}
          </div>
        </div>
      </div>`;
    rootEl.querySelector('.btn.primary').focus();
    rootEl.onclick = (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      rootEl.innerHTML = '';
      rootEl.onclick = null;
      resolve(b.dataset.v === '1');
    };
  });
}

export function celebrate() {
  if (typeof window.confetti !== 'function') return;
  window.confetti({ particleCount: 110, spread: 80, origin: { y: 0.65 }, disableForReducedMotion: true });
}
