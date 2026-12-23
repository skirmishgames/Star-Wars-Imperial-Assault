// Mission editor: map, deployment, story and a checked preview.
import { h, toast } from '../ui.js?v=a5c4e425af';
import { crumbs } from '../maps-view.js?v=a5c4e425af';
import { GROUPS } from '../data/editor.js?v=a5c4e425af';
import { MISSION_TYPES, newId, slug, groupName } from './model.js?v=a5c4e425af';
import { validateMission } from './validate.js?v=a5c4e425af';
import { missionSheet, printSheets } from './sheet.js?v=a5c4e425af';
import { mapEditor } from './map-editor.js?v=a5c4e425af';
import { download } from './storage.js?v=a5c4e425af';

const TABS = [['map', 'Map'], ['setup', 'Deployment'], ['story', 'Story'], ['preview', 'Preview']];
let lastTab = { id: '', tab: 'map' };

export const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
export const textInput = (obj, key, changed, attrs = {}) => h('input', { type: 'text', value: obj[key], ...attrs, oninput: (e) => { obj[key] = e.target.value; changed(); } });
export const textArea = (obj, key, changed, attrs = {}) => {
  const t = h('textarea', { ...attrs, oninput: (e) => { obj[key] = e.target.value; changed(); } });
  t.value = obj[key];
  return t;
};

export const markupHelp = () => h('details', { class: 'help' }, h('summary', {}, 'How to format rules'),
  h('p', { class: 'small' }, 'Start a line with ', h('code', {}, '- '), ' for an ongoing rule or ', h('code', {}, '> '), ' for something that happens once. ',
    h('code', {}, '**bold**'), ', ', h('code', {}, '*italic*'), ' and ', h('code', {}, '!!Darth Vader!!'), ' for an elite name. Icons: ',
    h('code', {}, '<damage> <surge> <block> <evade> <strain> <threat> <action>'), '. Dice: ', h('code', {}, '<red> <blue> <green> <yellow> <black> <white>'), '.'));

/**
 * opts: { save(mission), back: [label, href], extra: campaign missions for "next mission" links }
 */
export function missionEditor(app, mission, opts) {
  if (lastTab.id !== mission.id) lastTab = { id: mission.id, tab: 'map' };
  const status = h('span', { class: 'muted small save-state', role: 'status' });
  let timer = 0;
  const flush = async () => {
    clearTimeout(timer);
    timer = 0;
    try { await opts.save(mission); status.textContent = 'Saved in this browser'; }
    catch { status.textContent = 'Could not save. Download the file so you keep your work.'; }
  };
  const changed = () => { status.textContent = 'Saving'; clearTimeout(timer); timer = setTimeout(flush, 400); };
  window.addEventListener('hashchange', () => { if (timer) flush(); }, { once: true });

  const body = h('div', { class: 'editor-body' });
  const tabs = h('div', { class: 'seg editor-tabs', role: 'tablist' });
  const show = (tab) => {
    lastTab.tab = tab;
    tabs.replaceChildren(...TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': id === tab ? 'true' : 'false',
      class: 'seg-btn' + (id === tab ? ' on' : ''), onclick: () => show(id) }, label)));
    body.replaceChildren(tab === 'map' ? mapEditor(mission, changed) : tab === 'setup' ? setupTab() : tab === 'story' ? storyTab() : previewTab());
  };

  /* ---------- Deployment ---------- */
  function cardSelect(entry, redraw) {
    const sides = ['Imperial', 'Mercenary', 'Rebel'];
    return h('select', { 'aria-label': 'Deployment card', onchange: (e) => { entry.g = e.target.value; changed(); redraw(); } },
      sides.map((side) => h('optgroup', { label: side }, Object.entries(GROUPS).filter(([, c]) => c.side === side).map(([id, c]) =>
        h('option', { value: id, selected: id === entry.g }, `${groupName(id)}${c.elite && !c.unique ? ' (elite)' : ''}${c.product === 'Core Set' ? '' : ` [${c.product}]`}`)))));
  }
  function groupRows(key, title, help) {
    const list = mission.setup[key];
    const box = h('div', { class: 'group-rows' });
    const redraw = () => {
      box.replaceChildren(...list.map((entry, i) => {
        const c = GROUPS[entry.g];
        const count = h('input', { type: 'number', min: 1, max: 9, value: entry.n, 'aria-label': 'Number of groups', oninput: (e) => { entry.n = Math.max(1, +e.target.value || 1); changed(); } });
        return h('div', { class: 'group-row' }, cardSelect(entry, redraw), count,
          h('button', { type: 'button', class: 'btn small', 'aria-label': 'Remove group', onclick: () => { list.splice(i, 1); changed(); redraw(); } }, '×'),
          c ? h('span', { class: 'muted small group-info' }, `${c.size} figure${c.size === 1 ? '' : 's'} per group, cost ${c.cost}${c.reinforce ? `, reinforce ${c.reinforce}` : ''}`) : null);
      }), h('button', { type: 'button', class: 'btn small', onclick: () => { list.push({ g: 'stormtrooper', n: 1 }); changed(); redraw(); } }, '+ Add group'));
    };
    redraw();
    return h('fieldset', { class: 'block' }, h('legend', {}, title), h('p', { class: 'muted small' }, help), box);
  }
  function setupTab() {
    const open = h('input', { type: 'number', min: 0, max: 6, value: mission.setup.open, oninput: (e) => { mission.setup.open = Math.max(0, +e.target.value || 0); changed(); } });
    return h('div', { class: 'form' },
      groupRows('initial', 'Initial groups', 'On the map at the start. Place their figures on the Map tab.'),
      groupRows('reserved', 'Reserved groups', 'Set aside until a rule or event deploys them.'),
      field('Open groups (the Imperial player chooses)', open),
      field('Special setup', textArea(mission.setup, 'special', changed, { rows: 3, placeholder: 'Heroes cannot bring allies.' })),
      markupHelp());
  }

  /* ---------- Story ---------- */
  function listEditor(list, make, render, addLabel) {
    const box = h('div', { class: 'form' });
    const redraw = () => {
      box.replaceChildren(...list.map((item, i) => h('fieldset', { class: 'block' },
        ...render(item, i),
        h('div', { class: 'row' },
          i > 0 ? h('button', { type: 'button', class: 'btn small', onclick: () => { list.splice(i - 1, 0, ...list.splice(i, 1)); changed(); redraw(); } }, 'Move up') : null,
          h('button', { type: 'button', class: 'btn small', onclick: () => {
            if ((item.rules || item.story) && !window.confirm('Delete this part and its text?')) return;
            list.splice(i, 1); changed(); redraw();
          } }, 'Delete')))),
      h('button', { type: 'button', class: 'btn small', onclick: () => { list.push(make()); changed(); redraw(); } }, addLabel));
    };
    redraw();
    return box;
  }
  const storyFields = (obj, storyHint, ruleHint) => [
    field('Read aloud', textArea(obj, 'story', changed, { rows: 4, placeholder: storyHint })),
    field('Rules', textArea(obj, 'rules', changed, { rows: 4, placeholder: ruleHint })),
  ];

  function storyTab() {
    const nextSelect = (e) => (opts.extra ? field('Next story mission', h('select', { onchange: (ev) => { e.next = ev.target.value; changed(); } },
      h('option', { value: '' }, 'None'), opts.extra.filter((x) => x.id !== mission.id).map((x) => h('option', { value: x.id, selected: x.id === e.next }, x.title || 'Untitled mission')))) : null);
    return h('div', { class: 'form' },
      markupHelp(),
      h('h2', {}, 'Mission briefing'),
      ...storyFields(mission.briefing, 'What the players hear before setup is finished.', '- The door is locked.\n- The mission ends at the end of Round 6, or when all heroes are wounded.'),
      h('h2', {}, 'Events'),
      h('p', { class: 'muted small' }, 'Things that happen during the mission: a round ends, a door opens, a terminal is destroyed.'),
      listEditor(mission.events, () => ({ name: '', when: '', story: '', rules: '' }), (e) => [
        field('Name', textInput(e, 'name', changed, { placeholder: 'Lockdown' })),
        field('Trigger', textInput(e, 'when', changed, { placeholder: 'At the end of Round 3' })),
        ...storyFields(e, '', '> Deploy the reserved Stormtrooper group to the red point.'),
      ], '+ Add event'),
      h('h2', {}, 'End of mission'),
      listEditor(mission.endings, () => ({ id: newId('e'), result: 'rebel', when: '', story: '', rules: '', next: '' }), (e) => [
        field('Who wins', h('select', { onchange: (ev) => { e.result = ev.target.value; changed(); } },
          [['rebel', 'Rebels win'], ['imperial', 'Imperial player wins']].map(([v, l]) => h('option', { value: v, selected: v === e.result }, l)))),
        field('Trigger', textInput(e, 'when', changed, { placeholder: 'When all terminals are destroyed' })),
        ...storyFields(e, 'The outcome, read aloud.', '> Heroes receive 100 credits per hero.'),
        nextSelect(e),
      ].filter(Boolean), '+ Add ending'),
      field('Additional rewards', textArea(mission, 'rewards', changed, { rows: 3 })),
      h('h2', {}, 'About this mission'),
      field('One-line summary', textInput(mission, 'summary', changed, { maxlength: 200 })),
      field('Author', textInput(mission, 'author', changed, { maxlength: 60 })),
      field('Imperial player notes (optional)', textArea(mission, 'notes', changed, { rows: 3 })));
  }

  /* ---------- Preview ---------- */
  function previewTab() {
    const r = validateMission(mission);
    const report = h('div', { class: 'check ' + (r.errors.length ? 'bad' : r.warnings.length ? 'warn' : 'good') },
      h('strong', {}, r.errors.length ? `${r.errors.length} thing${r.errors.length === 1 ? '' : 's'} to fix` : r.warnings.length ? 'Playable. Worth a look:' : 'All checks pass.'),
      r.errors.length + r.warnings.length ? h('ul', {}, r.errors.map((e) => h('li', { class: 'error' }, e)), r.warnings.map((w) => h('li', {}, w))) : null);
    return h('div', {},
      report,
      h('div', { class: 'row no-print' },
        h('button', { type: 'button', class: 'btn primary', onclick: () => printSheets(missionSheet(mission)) }, 'Print or save PDF'),
        h('button', { type: 'button', class: 'btn', onclick: () => { download(slug(mission.title) + '.iamission.json', JSON.stringify(mission, null, 1)); toast('File downloaded'); } }, 'Download file'),
        opts.extra ? null : h('a', { class: 'btn', href: '#campaign/submit/' + mission.id }, 'Submit to the library')),
      h('div', { class: 'sheet-wrap' }, missionSheet(mission)));
  }

  const title = h('input', { type: 'text', class: 'title-input', value: mission.title, placeholder: 'Mission title', maxlength: 60, 'aria-label': 'Mission title',
    oninput: (e) => { mission.title = e.target.value; changed(); } });
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], opts.back, [mission.title || 'New mission']),
    h('section', { class: 'panel editor' },
      h('div', { class: 'editor-head' }, title,
        h('select', { 'aria-label': 'Mission type', onchange: (e) => { mission.type = e.target.value; changed(); } },
          MISSION_TYPES.map(([v, l]) => h('option', { value: v, selected: v === mission.type }, l)))),
      h('div', { class: 'row' }, tabs, status),
      body));
  show(lastTab.tab);
}
