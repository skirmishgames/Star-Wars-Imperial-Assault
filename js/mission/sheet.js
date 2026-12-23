// Lays out a mission the way the campaign guides do, on screen and on paper.
import { h } from '../ui.js?v=a5c4e425af';
import { SYMBOLS } from '../markup.js?v=a5c4e425af';
import { GROUPS } from '../data/editor.js?v=a5c4e425af';
import { mapCanvas } from './render-map.js?v=a5c4e425af';
import { MISSION_TYPES, tileList, productsNeeded, eventSummary, groupName, bounds } from './model.js?v=a5c4e425af';

export const typeName = (t) => (MISSION_TYPES.find((x) => x[0] === t) || [, 'Mission'])[1];
const DICE = { red: '#c62f36', blue: '#2f6fc4', green: '#2f9150', yellow: '#e2b020', black: '#141414', white: '#f4f4f4' };

/** **bold**, *italic*, !!elite name!!, <surge> and <red> dice. */
export function inline(str) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\n]+\*|!![^!\n]+!!|<[a-z-]+>)/g;
  let last = 0;
  for (const m of String(str).matchAll(re)) {
    if (m.index > last) out.push(str.slice(last, m.index));
    const s = m[0];
    if (s.startsWith('**')) out.push(h('strong', {}, inline(s.slice(2, -2))));
    else if (s.startsWith('!!')) out.push(h('strong', { class: 'elite' }, s.slice(2, -2)));
    else if (s.startsWith('*')) out.push(h('em', {}, inline(s.slice(1, -1))));
    else {
      const name = s.slice(1, -1);
      if (DICE[name]) out.push(h('span', { class: 'die', style: `background:${DICE[name]}`, title: name + ' die', role: 'img', 'aria-label': name + ' die' }));
      else if (SYMBOLS[name]) out.push(h('span', { class: 'ia', title: name, role: 'img', 'aria-label': name }, SYMBOLS[name]));
      else out.push(s);
    }
    last = m.index + s.length;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}

/** Rule text: "- " is an ongoing rule, "> " is something that happens once, blank lines split paragraphs. */
export function rules(text) {
  const out = [];
  let ul = null;
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    const m = line.match(/^([->])\s+(.*)$/);
    if (m) {
      if (!ul) { ul = h('ul', { class: 'rule-list' }); out.push(ul); }
      ul.append(h('li', { class: m[1] === '>' ? 'instant' : 'ongoing' }, inline(m[2])));
    } else {
      ul = null;
      if (line) out.push(h('p', {}, inline(line)));
    }
  }
  return out;
}

const story = (text) => (String(text || '').trim()
  ? h('div', { class: 'read-aloud' }, String(text).trim().split(/\n\s*\n/).map((p) => h('p', {}, inline(p.replace(/\n/g, ' '))))) : null);

function groupList(list) {
  if (!list.length) return ['None.'];
  const out = [];
  list.forEach((g, i) => {
    const c = GROUPS[g.g];
    const label = groupName(g.g) + (g.n > 1 ? ` (${g.n})` : '');
    if (i) out.push(', ');
    out.push(c && c.elite ? h('strong', { class: 'elite' }, label) : label);
  });
  out.push('.');
  return out;
}

const line = (label, kids) => h('p', {}, h('strong', {}, label + ': '), kids);

export function missionSheet(m, opts = {}) {
  const img = h('img', { class: 'sheet-map', alt: 'Map for ' + (m.title || 'this mission') });
  const art = m.map.tiles.length
    ? mapCanvas(m.map).then((c) => { img.src = c.toDataURL('image/png'); return img.decode().catch(() => null); })
    : Promise.resolve();
  const sum = eventSummary(m);
  const tiles = tileList(m.map);
  const needs = productsNeeded(m);
  // A long, thin map gets the full width, with the two boxes under it.
  const size = m.map.tiles.length ? bounds(m.map) : null;
  const wide = size && size.w / size.h > 2.2;

  const el = h('article', { class: 'sheet' },
    h('header', { class: 'sheet-title' },
      h('h2', {}, m.title || 'Untitled mission'),
      h('span', {}, opts.eyebrow || typeName(m.type))),
    h('div', { class: wide ? 'sheet-top wide' : 'sheet-top' },
      h('figure', {}, img),
      h('div', { class: 'sheet-boxes' },
        h('section', { class: 'box setup' },
          h('h3', {}, 'Deployment and setup'),
          line('Initial groups', groupList(m.setup.initial)),
          line('Reserved groups', groupList(m.setup.reserved)),
          line('Open groups', [m.setup.open ? String(m.setup.open) + '.' : 'None.']),
          m.setup.special.trim() ? line('Special setup', inline(m.setup.special.trim())) : null),
        h('section', { class: 'box summary' },
          h('h3', {}, 'Event summary'),
          sum.events.length ? h('ul', {}, sum.events.map(([w, n]) => h('li', {}, h('strong', {}, w + ': '), n))) : null,
          h('ul', {}, sum.endings.map(([w, n]) => h('li', {}, h('strong', {}, w + ': '), n)))))),
    h('div', { class: 'sheet-cols' },
      h('h3', {}, 'Mission briefing'),
      story(m.briefing.story), rules(m.briefing.rules),
      m.events.map((e) => [
        h('h3', {}, e.name || 'Event'),
        e.when ? h('h4', {}, e.when + ':') : null,
        story(e.story), rules(e.rules),
      ]),
      h('h3', {}, 'End of mission'),
      m.endings.map((e) => [
        e.when ? h('h4', {}, e.when + ':') : null,
        story(e.story), rules(e.rules),
      ]),
      m.rewards.trim() ? [h('h3', {}, 'Additional rewards'), rules(m.rewards)] : null,
      opts.notes !== false && m.notes.trim() ? [h('h3', {}, 'Imperial player notes'), rules(m.notes)] : null),
    h('footer', {},
      tiles.length ? h('p', {}, h('strong', {}, 'Map tiles. '), tiles.map(([b, t]) => `${b}: ${t}`).join('. ') + '.') : null,
      needs.length ? h('p', {}, h('strong', {}, 'You need: '), needs.join(', ') + '.') : null,
      h('p', {}, 'Fan-made mission' + (m.author ? ` by ${m.author}` : '') + '. Not official. swia.skirmishgames.app')));
  el.ready = art;
  return el;
}

export function campaignSheet(c) {
  const byId = new Map(c.missions.map((m) => [m.id, m]));
  const cover = h('article', { class: 'sheet cover' },
    h('header', { class: 'sheet-title' }, h('h2', {}, c.title || 'Untitled campaign'), h('span', {}, 'Fan-made campaign')),
    c.author ? h('p', { class: 'muted' }, 'By ' + c.author) : null,
    c.summary ? h('p', {}, inline(c.summary)) : null,
    c.intro.trim() ? h('div', { class: 'crawl' }, c.intro.trim().split(/\n\s*\n/).map((p) => h('p', {}, inline(p)))) : null,
    c.rules.trim() ? [h('h3', {}, 'Campaign rules'), rules(c.rules)] : null);
  const log = h('article', { class: 'sheet log' },
    h('header', { class: 'sheet-title' }, h('h2', {}, 'Campaign log'), h('span', {}, c.title || '')),
    h('table', {},
      h('thead', {}, h('tr', {}, ['Stage', 'Mission', 'Threat', 'Rebel upgrade', 'Imperial upgrade', 'Done'].map((t) => h('th', {}, t)))),
      h('tbody', {}, c.log.map((s) => h('tr', {},
        h('td', {}, s.label),
        // Story missions stay hidden on the log until they are played.
        h('td', {}, s.type === 'introduction' && byId.get(s.mission) ? byId.get(s.mission).title : ''),
        h('td', { class: 'num' }, String(s.threat)), h('td', {}, s.rebel), h('td', {}, s.imperial), h('td', { class: 'box-cell' }, '☐'))))),
    h('div', { class: 'log-boxes' },
      h('section', {}, h('h3', {}, 'Empire'), h('p', {}, 'Experience:'), h('p', {}, 'Influence:'), h('p', {}, 'Ongoing agendas:')),
      h('section', {}, h('h3', {}, 'Rebels'), h('p', {}, 'Heroes and experience:'), h('p', {}, 'Credits:'), h('p', {}, 'Rewards:'))));
  const sheets = c.missions.map((m) => {
    const slot = c.log.find((s) => s.mission === m.id);
    return missionSheet(m, { eyebrow: slot ? slot.label : typeName(m.type) });
  });
  const el = h('div', { class: 'campaign-sheets' }, cover, log, sheets);
  el.ready = Promise.all(sheets.map((s) => s.ready));
  return el;
}

/** Print only these sheets. The browser's own dialog can save a PDF. */
export async function printSheets(node) {
  let root = document.getElementById('print-root');
  if (!root) { root = h('div', { id: 'print-root' }); document.body.append(root); }
  root.replaceChildren(node);
  await node.ready;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.replaceChildren(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}
