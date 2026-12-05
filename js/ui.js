// Small DOM helpers shared by the views.
export const FACTIONS = [
  ['imperial', 'Imperial', 'U'], ['rebel', 'Rebel', 'V'], ['mercenary', 'Mercenary', 'W'], ['neutral', 'Neutral', 'X'],
];
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}

export function stepper(get, set) {
  const out = h('output', {}, String(get()));
  const update = (n) => { set(Math.max(0, n)); out.textContent = String(get()); };
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': 'One less', onclick: () => update(get() - 1) }, '−'),
    out,
    h('button', { type: 'button', 'aria-label': 'One more', onclick: () => update(get() + 1) }, '+'));
}

