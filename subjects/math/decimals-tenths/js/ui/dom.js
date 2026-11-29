// Tiny DOM helper: h('div', { class: 'x', onclick }, child, ...). Strings become text; use html: for our own markup.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (kid) => {
    if (kid === undefined || kid === null || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  return el;
}

export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/** Calls fn on the first click only until reset() - protects "check" and "next" from double taps. */
export function once(fn) {
  let used = false;
  const wrapped = (...a) => { if (used) return undefined; used = true; return fn(...a); };
  wrapped.reset = () => { used = false; };
  return wrapped;
}
