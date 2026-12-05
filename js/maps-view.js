// Shared list and detail views for map tools (campaign missions, skirmish maps).
import { h, toast } from './ui.js?v=4413118e42';
import { settings } from './store.js?v=4413118e42';
import { mapSvg, mapDataUrl, LEGEND, legendSwatch } from './maprender.js?v=4413118e42';

export const BOXES = [
  ['core', 'Core Game'], ['twin-shadows', 'Twin Shadows'], ['return-to-hoth', 'Return to Hoth'],
  ['bespin-gambit', 'The Bespin Gambit'], ['jabbas-realm', "Jabba's Realm"], ['heart-of-the-empire', 'Heart of the Empire'],
  ['tyrants-of-lothal', 'Tyrants of Lothal'], ['packs', 'Ally and villain packs'],
];
export const boxName = (b) => (BOXES.find((x) => x[0] === b) || [, b])[1];
export const theme = () => document.documentElement.dataset.theme || 'light';

function chip(label, on, onclick) {
  return h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick }, label);
}

export function crumbs(...parts) {
  return h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, parts.map((p, i) =>
    (i < parts.length - 1 ? [h('a', { href: p[1] }, p[0]), h('span', { 'aria-hidden': 'true' }, '/')] : h('span', {}, p[0]))));
}

export function toolCard({ href, eyebrow, title, text, art }) {
  const card = h('a', { class: 'tool-card', href },
    h('div', { class: 'tool-art', 'aria-hidden': 'true' }),
    h('div', { class: 'tool-body' }, h('div', { class: 'eyebrow' }, eyebrow), h('h2', {}, title), h('p', { class: 'muted small' }, text),
      h('span', { class: 'btn small primary' }, 'Open')));
  if (art) art().then((url) => { card.querySelector('.tool-art').style.backgroundImage = `url("${url}")`; });
  return card;
}

/**
 * cfg: {
 *   key, section: [label, href], base, title, intro, load(), boxes (subset of BOXES ids),
 *   groups: [[id, label]] | null, players: bool, meta(m) -> { kind, group, sub }, source() -> node
 * }
 */
const states = {};
function stateFor(cfg) {
  return states[cfg.key] || (states[cfg.key] = { q: '', groups: new Set(), pack: '', players: 0 });
}
const boxesFor = (cfg) => new Set(settings.get()[cfg.key + 'Boxes'] || []);

function matches(m, q) {
  if (!q) return true;
  const hay = [m.title, m.type || '', m.detail || '', m.pack || '', boxName(m.box), ...m.tiles.flatMap((t) => t.tiles)].join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export async function mapListView(app, cfg) {
  const list = await cfg.load();
  const st = stateFor(cfg);
  const grid = h('div', { class: 'mission-grid' });
  const count = h('span', { class: 'muted small' });
  const filterBox = h('div', { class: 'filters' });
  const packs = [...new Set(list.filter((m) => m.pack).map((m) => m.pack))].sort();
  const boxes = BOXES.filter(([v]) => list.some((m) => m.box === v));

  const filtered = () => {
    const b = boxesFor(cfg);
    const q = st.q.trim().toLowerCase();
    return list.filter((m) => (!b.size || b.has(m.box))
      && (!st.groups.size || st.groups.has(m.group))
      && (!st.pack || m.pack === st.pack)
      && (!st.players || m.players === st.players)
      && matches(m, q));
  };

  function drawFilters() {
    const b = boxesFor(cfg);
    const toggleBox = (v) => {
      const s = boxesFor(cfg);
      if (s.has(v)) s.delete(v); else s.add(v);
      if (v === 'packs' && !s.has('packs')) st.pack = '';
      settings.set({ [cfg.key + 'Boxes']: [...s] });
      draw();
    };
    const groupChip = (v, l) => h('button', { type: 'button', class: 'chip' + (st.groups.has(v) ? ' on' : ''), 'aria-pressed': st.groups.has(v) ? 'true' : 'false',
      onclick: () => { if (st.groups.has(v)) st.groups.delete(v); else st.groups.add(v); draw(); } },
    h('span', { class: `dot g-${v}`, 'aria-hidden': 'true' }), l);
    const any = b.size || st.groups.size || st.q || st.pack || st.players;
    filterBox.replaceChildren(...[
      h('input', { class: 'search', type: 'search', placeholder: cfg.searchHint, value: st.q,
        'aria-label': 'Search', oninput: (e) => { st.q = e.target.value; drawGrid(); } }),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Box'), boxes.map(([v, l]) => chip(l, b.has(v), () => toggleBox(v)))),
      b.has('packs') ? h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Pack'),
        h('select', { class: 'pack-select', 'aria-label': 'Ally or villain pack', onchange: (e) => { st.pack = e.target.value; drawGrid(); } },
          h('option', { value: '' }, 'All packs'), packs.map((p) => h('option', { value: p, selected: st.pack === p }, p)))) : null,
      cfg.groups ? h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Type'), cfg.groups.map(([v, l]) => groupChip(v, l))) : null,
      cfg.players ? h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Players'),
        [[2, '2 players'], [4, '4 players']].map(([n, l]) => chip(l, st.players === n, () => { st.players = st.players === n ? 0 : n; draw(); }))) : null,
      any ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => {
        st.groups.clear(); st.q = ''; st.pack = ''; st.players = 0; settings.set({ [cfg.key + 'Boxes']: [] }); draw();
      } }, 'Clear filters'), b.size ? h('span', { class: 'muted small' }, 'Your box choice is remembered on this device.') : null) : null,
    ].filter(Boolean));
  }

  function card(m) {
    const meta = cfg.meta(m);
    const tileCount = m.tiles.reduce((a, t) => a + t.tiles.length, 0);
    return h('a', { class: `mission g-${meta.group}`, href: `${cfg.base}/${m.id}` },
      h('div', { class: 'mission-map' }, h('img', { src: mapDataUrl(m, { theme: theme() }), alt: '', loading: 'lazy' })),
      h('div', { class: 'mission-body' },
        meta.kind ? h('div', { class: 'mission-type' }, h('span', { class: `dot g-${meta.group}`, 'aria-hidden': 'true' }), meta.kind) : null,
        h('h3', {}, m.title),
        meta.sub ? h('div', { class: 'muted small' }, meta.sub) : null,
        h('div', { class: 'tile-meta' }, h('span', { class: 'tag' }, m.pack || boxName(m.box)), h('span', { class: 'tag' }, `${tileCount} tiles`),
          m.players === 4 ? h('span', { class: 'tag' }, '4 players') : null)));
  }

  function drawGrid() {
    const l = filtered();
    count.textContent = `${l.length} ${l.length === 1 ? cfg.noun : cfg.nouns}`;
    grid.replaceChildren(...(l.length ? l.map(card) : [h('p', { class: 'empty' }, 'Nothing matches these filters.')]));
  }
  function draw() { drawFilters(); drawGrid(); }

  draw();
  app.replaceChildren(
    crumbs(cfg.section, [cfg.title]),
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, cfg.section[0]),
      h('h1', {}, cfg.title),
      h('p', { class: 'muted' }, cfg.intro),
      filterBox),
    h('div', { class: 'result-bar' }, count),
    grid,
    cfg.source());
}

export async function mapDetailView(app, cfg, id) {
  const list = await cfg.load();
  const i = list.findIndex((m) => m.id === id);
  if (i < 0) { location.hash = cfg.base; return; }
  const m = list[i];
  const meta = cfg.meta(m);
  const prev = list[i - 1];
  const next = list[i + 1];
  const th = theme();

  const holder = h('div', { class: 'map-holder' });
  holder.innerHTML = mapSvg(m, { theme: th, title: m.title + ' map' });
  holder.style.setProperty('--zw', String(m.cols * 44));
  let zoom = false;
  const zoomBtn = h('button', { type: 'button', class: 'btn small no-print', onclick: () => {
    zoom = !zoom;
    holder.classList.toggle('zoom', zoom);
    zoomBtn.textContent = zoom ? 'Fit to screen' : 'Zoom in';
  } }, 'Zoom in');

  const tileText = m.tiles.map((t) => `${t.title}: ${t.tiles.join(', ')}`).join('\n');
  const tileGroups = m.tiles.map((t) => {
    const counts = new Map();
    t.tiles.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
    return h('div', { class: 'tile-set' },
      h('div', { class: 'opt-title' }, t.title.replace(/ Map Tiles$/, ''), h('span', { class: 'muted small' }, ` ${t.tiles.length} tiles`)),
      h('div', { class: 'tile-chips' }, [...counts].map(([n, c]) => h('span', { class: 'tile-chip' }, n, c > 1 ? h('b', {}, ` ×${c}`) : null))));
  });

  app.replaceChildren(
    crumbs(cfg.section, [cfg.title, cfg.base], [m.title]),
    h('section', { class: `panel mission-detail g-${meta.group}` },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('div', { class: 'eyebrow' }, m.pack ? `${m.pack} · Wave ${m.wave}` : boxName(m.box)),
          h('h1', {}, m.title),
          meta.kind ? h('div', { class: 'mission-type big' }, h('span', { class: `dot g-${meta.group}`, 'aria-hidden': 'true' }), meta.kind, meta.sub ? h('span', { class: 'muted' }, ` · ${meta.sub}`) : null) : null,
          meta.line ? h('div', { class: 'muted small' }, meta.line) : null),
        h('div', { class: 'row no-print' }, zoomBtn, h('button', { type: 'button', class: 'btn small', onclick: () => window.print() }, 'Print'))),
      holder,
      h('div', { class: 'legend' },
        h('span', { class: 'legend-item', html: legendSwatch('dfill', th) + '<span>Difficult terrain</span>' }),
        LEGEND.map(([c, l]) => h('span', { class: 'legend-item', html: legendSwatch(c, th) + `<span>${l}</span>` })))),
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'Tiles needed'),
        h('button', { type: 'button', class: 'btn small no-print', onclick: async () => {
          try { await navigator.clipboard.writeText(`${m.title}\n${tileText}`); toast('Tile list copied'); } catch { toast('Could not copy'); }
        } }, 'Copy list')),
      tileGroups.length ? tileGroups : h('p', { class: 'muted' }, 'No tile list for this map.')),
    h('div', { class: 'row pager no-print' },
      prev ? h('a', { class: 'btn small', href: `${cfg.base}/${prev.id}` }, '← ' + prev.title) : h('span'),
      next ? h('a', { class: 'btn small', href: `${cfg.base}/${next.id}` }, next.title + ' →') : h('span')),
    cfg.source());
}
