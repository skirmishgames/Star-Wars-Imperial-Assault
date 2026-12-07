// Tips and tactics pages for the Campaign and Skirmish sections.
import { h } from './ui.js?v=8d5bd117ef';
import { crumbs } from './maps-view.js?v=8d5bd117ef';
import { GUIDES } from './data/guides.js?v=8d5bd117ef';

const SIDES = {
  rebel: ['Rebels', 'rebel'],
  imperial: ['Empire', 'imperial'],
  rules: ['Rules', null],
  house: ['House rules', null],
  tactics: ['Tactics', null],
};

const SECTIONS = {
  campaign: { label: 'Campaign', href: '#campaign', intro: 'Advice for both sides of a campaign, rules that groups often misplay, and optional house rules. Rules points link to the rules reference.' },
  skirmish: { label: 'Skirmish', href: '#skirmish', intro: 'Advice for competitive skirmish and the rules that catch new players out. Rules points link to the rules reference.' },
};

export const guidesFor = (section) => GUIDES.filter((g) => g.section === section);
export const tipCount = (section) => guidesFor(section).reduce((n, g) => n + g.groups.reduce((m, x) => m + x.tips.length, 0), 0);

const state = { q: '' };

function strip(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.textContent;
}

function guideBlock(g, q) {
  const groups = g.groups.map((grp) => {
    const tips = grp.tips.filter((t) => !q || strip(t).toLowerCase().includes(q) || grp.heading.toLowerCase().includes(q));
    if (!tips.length) return null;
    return h('div', { class: 'tip-group' },
      h('h3', {}, grp.heading),
      h('ul', { class: 'tips' }, tips.map((t) => h('li', { html: t }))));
  }).filter(Boolean);
  if (!groups.length) return null;
  const [label, faction] = SIDES[g.side] || [g.side, null];
  return h('section', { class: 'panel guide', id: 'guide-' + g.id },
    h('div', { class: 'guide-head' },
      faction ? h('img', { src: `assets/factions/${faction}.png`, alt: '', class: 'guide-icon' }) : null,
      h('div', {},
        h('div', { class: 'eyebrow' }, label),
        h('h2', {}, g.title))),
    h('p', { class: 'muted' }, g.intro),
    groups,
    h('details', { class: 'guide-sources' },
      h('summary', {}, 'Sources and further reading'),
      h('ul', {}, g.sources.map(([t, u]) => h('li', {},
        u.startsWith('#') ? h('a', { href: u }, t) : h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))));
}

export function guidesView(app, section, focus) {
  const cfg = SECTIONS[section];
  const guides = guidesFor(section);
  const list = h('div', { class: 'guides' });
  const count = h('p', { class: 'muted small' });
  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const blocks = guides.map((g) => guideBlock(g, q)).filter(Boolean);
    const n = blocks.reduce((m, b) => m + b.querySelectorAll('.tips li').length, 0);
    count.textContent = q ? `${n} tip${n === 1 ? '' : 's'} match "${state.q.trim()}"` : '';
    list.replaceChildren(...(blocks.length ? blocks : [h('p', { class: 'panel muted' }, 'No tips match that search.')]));
  };
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Search tips (e.g. strain, Nexu, doors)', 'aria-label': 'Search tips', value: state.q,
    oninput: (e) => { state.q = e.target.value; draw(); } });

  app.replaceChildren(
    crumbs([cfg.label, cfg.href], ['Tips and tactics']),
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, cfg.label),
      h('h1', {}, 'Tips and tactics'),
      h('p', { class: 'muted' }, cfg.intro),
      h('nav', { class: 'guide-jump no-print', 'aria-label': 'Guides on this page' },
        guides.map((g) => h('a', { class: 'chip', href: `${cfg.href}/tips/${g.id}` }, g.title))),
      search, count,
      h('p', { class: 'muted small' }, 'Community advice, rewritten and checked against the rules reference. Sources are listed under each guide.')),
    list);
  draw();
  if (focus) {
    const el = document.getElementById('guide-' + focus);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }
}

// Tool card art: two faction icons side by side, drawn once per pair.
const artCache = {};
export function factionArt(a, b) {
  const key = a + b;
  if (artCache[key]) return Promise.resolve(artCache[key]);
  const load = (n) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `assets/factions/${n}.png`; });
  return Promise.all([load(a), load(b)]).then(([x, y]) => {
    const c = document.createElement('canvas');
    c.width = 420; c.height = 200;
    const g = c.getContext('2d');
    const fit = (img, cx) => { const s = 150 / Math.max(img.width, img.height); g.drawImage(img, cx - img.width * s / 2, 100 - img.height * s / 2, img.width * s, img.height * s); };
    fit(x, 110); fit(y, 310);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#e8ecf4';
    g.fillRect(0, 0, c.width, c.height);
    return (artCache[key] = c.toDataURL());
  });
}
