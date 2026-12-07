// Resources page: community projects worth knowing about, and the sources this toolkit uses.
import { h } from './ui.js?v=8199f2ffb7';
import { RESOURCES, USED_HERE } from './data/resources.js?v=8199f2ffb7';

function card(r) {
  return h('article', { class: 'res-card' },
    h('div', { class: 'res-head' },
      r.kind ? h('div', { class: 'eyebrow' }, r.kind) : null,
      h('h2', {}, r.title),
      h('div', { class: 'muted small' }, 'By ', r.by)),
    h('p', {}, r.text),
    h('div', { class: 'row' }, r.links.map(([label, href], i) =>
      h('a', { class: 'btn small' + (i === 0 ? ' primary' : ''), href, target: '_blank', rel: 'noopener' }, label + ' ↗'))));
}

export function resourcesView(app) {
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Resources'),
      h('h1', {}, 'Community resources'),
      h('p', { class: 'muted' }, 'Projects by other Imperial Assault fans. Each one opens on its own site.')),
    h('div', { class: 'res-grid' }, RESOURCES.map(card)),
    h('h2', { class: 'res-sub' }, 'Used in this toolkit'),
    h('div', { class: 'res-grid compact' }, USED_HERE.map(card)));
}
