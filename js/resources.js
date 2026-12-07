// Resources page: community projects worth knowing about, and the sources this toolkit uses.
import { h } from './ui.js?v=8d5bd117ef';
import { RESOURCES, USED_HERE, CATEGORIES } from './data/resources.js?v=8d5bd117ef';

function card(r) {
  return h('article', { class: 'res-card' },
    h('div', { class: 'res-head' },
      r.used ? h('div', { class: 'eyebrow' }, 'Used in this toolkit') : null,
      h('h2', {}, r.title),
      h('div', { class: 'muted small' }, 'By ', r.by)),
    h('p', {}, r.text),
    h('div', { class: 'row' }, r.links.map(([label, href], i) =>
      h('a', { class: 'btn small' + (i === 0 ? ' primary' : ''), href, target: '_blank', rel: 'noopener' }, label + ' ↗'))));
}

export function resourcesView(app) {
  const all = [...RESOURCES, ...USED_HERE];
  // Within a category, other projects first, then the ones this toolkit is built from.
  const cats = CATEGORIES.map(([id, label]) => [id, label, all.filter((r) => r.cat === id).sort((a, b) => !!a.used - !!b.used)])
    .filter(([, , list]) => list.length);
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Resources'),
      h('h1', {}, 'Community resources'),
      h('p', { class: 'muted' }, 'Projects by other Imperial Assault fans, including the ones this toolkit is built from. Each one opens on its own site.'),
      h('nav', { class: 'guide-jump no-print', 'aria-label': 'Categories' },
        cats.map(([id, label, list]) => h('a', { class: 'chip', href: '#res-' + id,
          onclick: (e) => { e.preventDefault(); document.getElementById('res-' + id).scrollIntoView({ behavior: 'smooth' }); } },
          `${label} (${list.length})`)))),
    ...cats.flatMap(([id, label, list]) => [
      h('h2', { class: 'res-sub', id: 'res-' + id }, label),
      h('div', { class: 'res-grid' }, list.map(card))]));
}
