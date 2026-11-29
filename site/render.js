// Renders the hub (root index.html) and the subject pages from site/catalog.js.
import { SUBJECTS } from './catalog.js';

/** '2026-12-03' -> '3.12.2026' (string split, never new Date(): no time-zone surprises) */
export function formatDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return '';
  return `${Number(m[3])}.${Number(m[2])}.${Number(m[1])}`;
}

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const kid of kids) if (kid) e.append(kid);
  return e;
};

export function renderHub(root = document.body, subjects = SUBJECTS) {
  const nav = el('nav', { id: 'subjects' });
  for (const s of subjects) {
    nav.append(el('a', { class: `card subject-${s.id}`, href: `subjects/${s.id}/`, 'data-subject': s.id, style: `background:${s.color}` }, s.title));
  }
  root.replaceChildren(el('h1', { id: 'title' }, 'בית הספר של יובל'), nav);
}

export function renderSubject(id, root = document.body, subjects = SUBJECTS) {
  const subject = subjects.find((s) => s.id === id);
  const back = el('a', { class: 'back', id: 'all-subjects', href: '../../' }, '→ כל המקצועות');
  if (!subject) {
    root.replaceChildren(back, el('h1', { id: 'title' }, 'המקצוע לא נמצא'), el('p', { class: 'empty', id: 'not-found' }, 'לא מצאנו את המקצוע הזה. חזרי לרשימת המקצועות.'));
    return;
  }
  const list = el('nav', { id: 'units' });
  for (const u of subject.units) {
    list.append(el('a', { class: 'card unit', href: u.path, 'data-unit': u.id, style: `background:${subject.color}` },
      el('span', { class: 'unit-title' }, u.title),
      u.date ? el('span', { class: 'unit-date' }, formatDate(u.date)) : null));
  }
  root.replaceChildren(back, el('h1', { id: 'title' }, subject.title),
    subject.units.length ? list : el('p', { class: 'empty', id: 'no-units' }, 'עוד אין כאן משחקים'));
}

if (typeof document !== 'undefined' && document.body) {
  const subject = document.body.dataset.subject;
  if (subject) renderSubject(subject); else if (document.body.dataset.hub !== undefined) renderHub();
}
