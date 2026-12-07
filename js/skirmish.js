// Skirmish section: a hub page plus skirmish tools. First tool: map puzzle guides.
import { h } from './ui.js?v=668c158c4f';
import { mapDataUrl } from './maprender.js?v=668c158c4f';
import { mapListView, mapDetailView, toolCard } from './maps-view.js?v=668c158c4f';
import { guidesView, guidesFor, tipCount, factionArt } from './guides-view.js?v=668c158c4f';

let MAPS = null;
async function load() {
  if (!MAPS) MAPS = (await import('./data/skirmish-maps.js?v=668c158c4f')).SKIRMISH_MAPS;
  return MAPS;
}

const CFG = {
  key: 'skirmish',
  section: ['Skirmish', '#skirmish'],
  base: '#skirmish/maps',
  title: 'Map puzzle guides',
  intro: 'Which tiles go where on every skirmish map. Bag the tiles for each map before a game or event and build it in minutes.',
  searchHint: 'Search maps, packs or tile numbers (e.g. 36B)',
  noun: 'map',
  nouns: 'maps',
  load,
  groups: null,
  players: true,
  meta: (m) => ({ kind: m.players === 4 ? 'Four-player map' : '', group: m.players === 4 ? 'agenda' : 'red', sub: '' }),
  source: () => h('p', { class: 'muted small source-note' }, 'Map layouts from the Skirmish Map Puzzle Guides by Trevor Payton (',
    h('a', { href: 'https://ffg-forum-archive.entropicdreams.com/topic/187822-skirmish-map-puzzle-guides', target: '_blank', rel: 'noopener' }, 'thereisnotry'),
    ' on the FFG forums), redrawn for this site. Mission rules are on your skirmish mission cards.'),
};

export async function skirmishView(app, sub, arg) {
  if (sub === 'maps' && arg) return mapDetailView(app, CFG, arg);
  if (sub === 'maps') return mapListView(app, CFG);
  if (sub === 'tips') return guidesView(app, 'skirmish', arg);
  const n = (await load()).length;
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Skirmish'),
      h('h1', {}, 'Skirmish tools'),
      h('p', { class: 'muted' }, 'Tools for Imperial Assault skirmish games and events.')),
    h('div', { class: 'tool-grid' },
      toolCard({ href: '#skirmish/maps', eyebrow: `${n} maps`, title: 'Map puzzle guides',
        text: 'Tile-by-tile layouts and tile lists for every skirmish map. Filter by box and player count, or search by name or tile number.',
        art: async () => mapDataUrl((await load()).find((x) => x.id === 'mos-eisley-outskirts'), { theme: 'dark' }) }),
      toolCard({ href: '#skirmish/tips', eyebrow: `${guidesFor('skirmish').length} guides, ${tipCount('skirmish')} tips`, title: 'Tips and tactics',
        text: 'Skirmish tactics for maps, list building and play, plus the rules that catch new players out.',
        art: () => factionArt('imperial', 'mercenary') })));
}
