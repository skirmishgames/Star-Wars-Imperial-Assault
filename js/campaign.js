// Campaign section: a hub page plus campaign tools. First tool: mission maps.
import { h, toast } from './ui.js?v=b8f714feab';
import { settings } from './store.js?v=b8f714feab';
import { mapSvg, mapDataUrl, LEGEND, legendSwatch } from './maprender.js?v=b8f714feab';

export const BOXES = [
  ['core', 'Core Game'], ['twin-shadows', 'Twin Shadows'], ['return-to-hoth', 'Return to Hoth'],
  ['bespin-gambit', 'The Bespin Gambit'], ['jabbas-realm', "Jabba's Realm"], ['heart-of-the-empire', 'Heart of the Empire'],
  ['tyrants-of-lothal', 'Tyrants of Lothal'], ['packs', 'Ally and villain packs'],
];
const GROUPS = [
  ['story', 'Story'], ['forced', 'Forced'], ['red', 'Red side'], ['green', 'Green side'], ['grey', 'Grey side'],
  ['agenda', 'Agenda'], ['threat', 'Threat'],
];
const boxName = (b) => (BOXES.find((x) => x[0] === b) || [, b])[1];
const theme = () => document.documentElement.dataset.theme || 'light';

let MAPS = null;
async function maps() {
  if (!MAPS) MAPS = (await import('./data/campaign-maps.js?v=b8f714feab')).MAPS;
  return MAPS;
}

const state = { q: '', groups: new Set(), pack: '' };
function boxes() { return new Set(settings.get().mapBoxes || []); }

function chip(label, on, onclick) {
  return h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick }, label);
}

function crumbs(...parts) {
  return h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, parts.map((p, i) =>
    (i < parts.length - 1 ? [h('a', { href: p[1] }, p[0]), h('span', { 'aria-hidden': 'true' }, '/')] : h('span', {}, p[0]))));
}

export async function campaignView(app, sub, arg) {
  if (sub === 'maps' && arg) return mapDetail(app, arg);
  if (sub === 'maps') return mapList(app);
  return hub(app);
}

function hub(app) {
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Campaign'),
      h('h1', {}, 'Campaign tools'),
      h('p', { class: 'muted' }, 'Tools for running Imperial Assault campaigns at the table.')),
    h('div', { class: 'tool-grid' },
      h('a', { class: 'tool-card', href: '#campaign/maps' },
        h('div', { class: 'tool-art', 'aria-hidden': 'true' }),
        h('div', { class: 'tool-body' },
          h('div', { class: 'eyebrow' }, '138 missions'),
          h('h2', {}, 'Mission maps'),
          h('p', { class: 'muted small' }, 'Every campaign mission map with its tile list. Filter by box and mission type, or search by name or tile number.'),
          h('span', { class: 'btn small primary' }, 'Open')))));
  // Thumbnail for the tool card: a real map.
  maps().then((list) => {
    const m = list.find((x) => x.id === 'aftermath') || list[0];
    const art = app.querySelector('.tool-art');
    if (art) art.style.backgroundImage = `url("${mapDataUrl(m, { theme: "dark" })}")`;
  });
}

function matches(m, q) {
  if (!q) return true;
  const hay = [m.title, m.type, m.detail, m.pack || '', boxName(m.box), ...m.tiles.flatMap((t) => t.tiles)].join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

async function mapList(app) {
  const list = await maps();
  const grid = h('div', { class: 'mission-grid' });
  const count = h('span', { class: 'muted small' });
  const filterBox = h('div', { class: 'filters' });
  const packs = [...new Set(list.filter((m) => m.pack).map((m) => m.pack))].sort();

  const filtered = () => {
    const b = boxes();
    const q = state.q.trim().toLowerCase();
    return list.filter((m) => (!b.size || b.has(m.box))
      && (!state.groups.size || state.groups.has(m.group))
      && (!state.pack || m.pack === state.pack)
      && matches(m, q));
  };

  function drawFilters() {
    const b = boxes();
    const toggleBox = (v) => {
      const s = boxes();
      if (s.has(v)) s.delete(v); else s.add(v);
      if (v === 'packs' && !s.has('packs')) state.pack = '';
      settings.set({ mapBoxes: [...s] });
      draw();
    };
    filterBox.replaceChildren(...[
      h('input', { class: 'search', type: 'search', placeholder: 'Search missions, heroes or tile numbers (e.g. 36B)', value: state.q,
        'aria-label': 'Search missions', oninput: (e) => { state.q = e.target.value; drawGrid(); } }),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Box'),
        BOXES.map(([v, l]) => chip(l, b.has(v), () => toggleBox(v)))),
      b.has('packs') ? h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Pack'),
        h('select', { class: 'pack-select', 'aria-label': 'Ally or villain pack', onchange: (e) => { state.pack = e.target.value; drawGrid(); } },
          h('option', { value: '' }, 'All packs'), packs.map((p) => h('option', { value: p, selected: state.pack === p }, p)))) : null,
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Type'),
        GROUPS.map(([v, l]) => chip2(v, l))),
      (b.size || state.groups.size || state.q)
        ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => {
          state.groups.clear(); state.q = ''; state.pack = ''; settings.set({ mapBoxes: [] }); draw();
        } }, 'Clear filters'), b.size ? h('span', { class: 'muted small' }, 'Your box choice is remembered on this device.') : null)
        : null,
    ].filter(Boolean));
  }
  function chip2(v, l) {
    const on = state.groups.has(v);
    return h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => {
      if (state.groups.has(v)) state.groups.delete(v); else state.groups.add(v);
      draw();
    } }, h('span', { class: `dot g-${v}`, 'aria-hidden': 'true' }), l);
  }

  function card(m) {
    const tileCount = m.tiles.reduce((a, t) => a + t.tiles.length, 0);
    return h('a', { class: `mission g-${m.group}`, href: `#campaign/maps/${m.id}` },
      h('div', { class: 'mission-map' }, h('img', { src: mapDataUrl(m, { theme: theme() }), alt: '', loading: 'lazy' })),
      h('div', { class: 'mission-body' },
        h('div', { class: 'mission-type' }, h('span', { class: `dot g-${m.group}`, 'aria-hidden': 'true' }), m.type),
        h('h3', {}, m.title),
        m.detail ? h('div', { class: 'muted small' }, m.detail) : null,
        h('div', { class: 'tile-meta' }, h('span', { class: 'tag' }, m.pack || boxName(m.box)), h('span', { class: 'tag' }, `${tileCount} tiles`))));
  }

  function drawGrid() {
    const l = filtered();
    count.textContent = `${l.length} mission${l.length === 1 ? '' : 's'}`;
    grid.replaceChildren(...(l.length ? l.map(card) : [h('p', { class: 'empty' }, 'No missions match these filters.')]));
  }
  function draw() { drawFilters(); drawGrid(); }

  draw();
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Mission maps']),
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Campaign'),
      h('h1', {}, 'Mission maps'),
      h('p', { class: 'muted' }, 'Map layouts and tile lists for every campaign mission. Pick your boxes to see only the missions you can play.'),
      filterBox),
    h('div', { class: 'result-bar' }, count),
    grid,
    sourceNote());
}

function sourceNote() {
  return h('p', { class: 'muted small source-note' }, 'Map data from ',
    h('a', { href: 'https://github.com/zackgomez/iamapbuilder', target: '_blank', rel: 'noopener' }, 'IA Map Builder'),
    ' by Zack Gomez (MIT licence). Mission text and setup are in your campaign guide.');
}

async function mapDetail(app, id) {
  const list = await maps();
  const i = list.findIndex((m) => m.id === id);
  if (i < 0) { location.hash = '#campaign/maps'; return; }
  const m = list[i];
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
    crumbs(['Campaign', '#campaign'], ['Mission maps', '#campaign/maps'], [m.title]),
    h('section', { class: `panel mission-detail g-${m.group}` },
      h('div', { class: 'panel-head' },
        h('div', {},
          h('div', { class: 'eyebrow' }, m.pack ? `${m.pack} · Wave ${m.wave}` : boxName(m.box)),
          h('h1', {}, m.title),
          h('div', { class: 'mission-type big' }, h('span', { class: `dot g-${m.group}`, 'aria-hidden': 'true' }), m.type, m.detail ? h('span', { class: 'muted' }, ` · ${m.detail}`) : null),
          h('div', { class: 'muted small' }, 'Briefing: ', m.source)),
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
      tileGroups),
    h('div', { class: 'row pager no-print' },
      prev ? h('a', { class: 'btn small', href: `#campaign/maps/${prev.id}` }, '← ' + prev.title) : h('span'),
      next ? h('a', { class: 'btn small', href: `#campaign/maps/${next.id}` }, next.title + ' →') : h('span')),
    sourceNote());
}
