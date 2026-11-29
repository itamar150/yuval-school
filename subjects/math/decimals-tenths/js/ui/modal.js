import { h } from './dom.js';

/** Yes/no question over the page. Focus goes to "no" (the safe answer). */
export function openConfirm({ text, yes, no, onYes }) {
  const root = document.getElementById('modal-root');
  const close = () => root.replaceChildren();
  const noBtn = h('button', { class: 'btn', id: 'confirm-no', type: 'button', onclick: close }, no);
  const yesBtn = h('button', { class: 'btn primary', id: 'confirm-yes', type: 'button', onclick: () => { close(); onYes(); } }, yes);
  root.replaceChildren(h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'modal' }, h('p', null, text), h('div', { class: 'btns' }, yesBtn, noBtn))));
  noBtn.focus();
}
export const closeModal = () => document.getElementById('modal-root')?.replaceChildren();
