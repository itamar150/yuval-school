import { STAGES } from '../data/stations.js';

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
