// Campaign section: a hub page plus campaign tools. First tool: mission maps.
import { h } from './ui.js?v=dd6e7167b9';
import { mapDataUrl } from './maprender.js?v=dd6e7167b9';
import { mapListView, mapDetailView, toolCard } from './maps-view.js?v=dd6e7167b9';
import { createView, missionView, campaignEditorView, libraryView, submitView } from './mission/views.js?v=dd6e7167b9';
import { mapCanvas } from './mission/render-map.js?v=dd6e7167b9';
import { LAYOUTS } from './data/editor.js?v=dd6e7167b9';
import { guidesView, guidesFor, tipCount, factionArt } from './guides-view.js?v=dd6e7167b9';

const GROUPS = [
  ['story', 'Story'], ['forced', 'Forced'], ['red', 'Red side'], ['green', 'Green side'], ['grey', 'Grey side'],
  ['agenda', 'Agenda'], ['threat', 'Threat'],
];

let MAPS = null;
async function load() {
  if (!MAPS) MAPS = (await import('./data/campaign-maps.js?v=dd6e7167b9')).MAPS;
  return MAPS;
}

const CFG = {
  key: 'map',
  section: ['Campaign', '#campaign'],
  base: '#campaign/maps',
  title: 'Mission maps',
  intro: 'Map layouts and tile lists for every campaign mission. Pick your boxes to see only the missions you can play.',
  searchHint: 'Search missions, heroes or tile numbers (e.g. 36B)',
  noun: 'mission',
  nouns: 'missions',
  load,
  groups: GROUPS,
  meta: (m) => ({ kind: m.type, group: m.group, sub: m.detail, line: 'Briefing: ' + m.source }),
  source: () => h('p', { class: 'muted small source-note' }, 'Map data from ',
    h('a', { href: 'https://github.com/zackgomez/iamapbuilder', target: '_blank', rel: 'noopener' }, 'IA Map Builder'),
    ' by Zack Gomez (MIT licence). Mission text and setup are in your campaign guide.'),
};

export async function campaignView(app, sub, arg) {
  if (sub === 'maps' && arg) return mapDetailView(app, CFG, arg);
  if (sub === 'maps') return mapListView(app, CFG);
  if (sub === 'tips') return guidesView(app, 'campaign', arg);
  if (sub === 'create') return createView(app);
  if (sub === 'mission') return missionView(app, arg);
  if (sub === 'camp') return campaignEditorView(app, arg);
  if (sub === 'library') return libraryView(app, arg);
  if (sub === 'submit') return submitView(app, arg);
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Campaign'),
      h('h1', {}, 'Campaign tools'),
      h('p', { class: 'muted' }, 'Tools for running Imperial Assault campaigns at the table.')),
    h('div', { class: 'tool-grid' },
      toolCard({ href: '#campaign/create', eyebrow: 'Mission and campaign builder', title: 'Create your own',
        text: 'Lay out official map tiles, set the groups, write the briefing and events, and print it like a campaign guide page.',
        art: async () => (await mapCanvas({ tiles: LAYOUTS.Aftermath.tiles.map(([t, side, x, y, r]) => ({ t, s: side, x, y, r })), marks: [] }, 24)).toDataURL('image/png') }),
      toolCard({ href: '#campaign/library', eyebrow: 'Made by players', title: 'Fan library',
        text: 'Read, print and copy fan missions and campaigns, or send in your own.',
        art: () => factionArt('mercenary', 'rebel') }),
      toolCard({ href: '#campaign/maps', eyebrow: '138 missions', title: 'Mission maps',
        text: 'Every campaign mission map with its tile list. Filter by box and mission type, or search by name or tile number.',
        art: async () => mapDataUrl((await load()).find((x) => x.id === 'aftermath'), { theme: 'dark' }) }),
      toolCard({ href: '#campaign/tips', eyebrow: `${guidesFor('campaign').length} guides, ${tipCount('campaign')} tips`, title: 'Tips and tactics',
        text: 'Rebel and Imperial tactics, rules groups often get wrong, and optional house rules to keep a campaign close.',
        art: () => factionArt('rebel', 'imperial') })));
}
