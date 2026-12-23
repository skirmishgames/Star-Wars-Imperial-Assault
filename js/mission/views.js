// Campaign > Create, the campaign editor, the fan library and submissions.
import { h, toast } from '../ui.js?v=60dd763d39';
import { crumbs } from '../maps-view.js?v=60dd763d39';
import { newMission, newCampaign, newId, normaliseMission, normaliseCampaign, parseFile, productsNeeded, slug } from './model.js?v=60dd763d39';
import { validate, validateCampaign } from './validate.js?v=60dd763d39';
import { items, download } from './storage.js?v=60dd763d39';
import { missionEditor, field, textInput, textArea, markupHelp } from './editor.js?v=60dd763d39';
import { missionSheet, campaignSheet, printSheets, typeName } from './sheet.js?v=60dd763d39';
import { mapCanvas } from './render-map.js?v=60dd763d39';

export const EMAIL = 'skirmishgames.app@gmail.com';
const fileName = (item) => `${slug(item.title)}.${item.kind === 'campaign' ? 'iacampaign' : 'iamission'}.json`;
const save = (item) => items.put(item);
const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn small ' + cls, onclick }, label);

const head = (eyebrow, title, text, ...more) => h('section', { class: 'panel' },
  h('div', { class: 'eyebrow' }, eyebrow), h('h1', {}, title), h('p', { class: 'muted' }, text), ...more);

function thumb(mission) {
  const box = h('div', { class: 'mission-map' });
  if (mission && mission.map.tiles.length) {
    mapCanvas(mission.map, 24).then((c) => { const img = h('img', { alt: '' }); img.src = c.toDataURL('image/png'); box.append(img); });
  } else box.append(h('span', { class: 'muted small' }, 'No map yet'));
  return box;
}

function filePicker(onItems) {
  const input = h('input', { type: 'file', accept: '.json,application/json', multiple: true, hidden: true, onchange: async (e) => {
    let n = 0;
    for (const f of e.target.files) {
      try {
        for (const item of parseFile(await f.text())) {
          if (await items.get(item.id)) item.id = newId(item.kind === 'campaign' ? 'c' : 'm');
          await save(item);
          n++;
        }
      } catch (err) { toast(err.message); }
    }
    e.target.value = '';
    if (n) { toast(`Imported ${n}`); onItems(); }
  } });
  return [btn('Import a file', () => input.click()), input];
}

/* ---------- My missions and campaigns ---------- */
export async function createView(app) {
  let mine = [];
  try { mine = await items.all(); } catch { toast('This browser is blocking storage, so work will not be saved.'); }
  const start = async (item, path) => { await save(item); location.hash = `#campaign/${path}/${item.id}`; };
  const card = (item) => {
    const first = item.kind === 'campaign' ? item.missions[0] : item;
    const path = item.kind === 'campaign' ? 'camp' : 'mission';
    return h('div', { class: 'mission mine g-' + (item.kind === 'campaign' ? 'forced' : 'story') },
      h('a', { href: `#campaign/${path}/${item.id}`, class: 'mine-link' }, thumb(first),
        h('div', { class: 'mission-body' },
          h('div', { class: 'mission-type' }, item.kind === 'campaign' ? `Campaign, ${item.missions.length} mission${item.missions.length === 1 ? '' : 's'}` : typeName(item.type)),
          h('h3', {}, item.title || 'Untitled'))),
      h('div', { class: 'row mine-actions' },
        btn('Download', () => download(fileName(item), JSON.stringify(item, null, 1))),
        h('a', { class: 'btn small', href: '#campaign/submit/' + item.id }, 'Submit'),
        btn('Delete', async () => {
          if (!window.confirm(`Delete "${item.title || 'Untitled'}"? Download it first if you want a copy.`)) return;
          await items.remove(item.id);
          createView(app);
        })));
  };
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Create']),
    head('Campaign', 'Create missions and campaigns', 'Build a mission on the official map tiles, or chain missions into a campaign. Everything saves in this browser. Download a file to back it up or share it.',
      h('div', { class: 'row' },
        btn('+ New mission', () => start(newMission(), 'mission'), 'primary'),
        btn('+ New campaign', () => start(newCampaign(), 'camp'), 'primary'),
        ...filePicker(() => createView(app)),
        h('a', { class: 'btn small', href: '#campaign/library' }, 'Fan library'))),
    mine.length ? h('div', { class: 'mission-grid' }, mine.map(card))
      : h('p', { class: 'empty' }, 'Nothing here yet. Start a mission, or copy one from the fan library to see how it is put together.'));
}

export async function missionView(app, id) {
  const m = id && await items.get(id);
  if (!m || m.kind !== 'mission') { location.hash = '#campaign/create'; return; }
  missionEditor(app, normaliseMission(m), { save, back: ['Create', '#campaign/create'] });
}

/* ---------- Campaign editor ---------- */
const campTab = { id: '', tab: 'log' };

export async function campaignEditorView(app, arg) {
  const [id, missionId] = String(arg || '').split('~');
  const stored = id && await items.get(id);
  if (!stored || stored.kind !== 'campaign') { location.hash = '#campaign/create'; return; }
  const c = normaliseCampaign(stored);
  if (missionId) {
    const m = c.missions.find((x) => x.id === missionId);
    if (!m) { location.hash = '#campaign/camp/' + id; return; }
    missionEditor(app, m, { save: () => save(c), back: [c.title || 'Campaign', '#campaign/camp/' + id], extra: c.missions });
    return;
  }
  if (campTab.id !== id) Object.assign(campTab, { id, tab: 'log' });
  const status = h('span', { class: 'muted small save-state', role: 'status' });
  let timer = 0;
  const flush = async () => { clearTimeout(timer); timer = 0; await save(c); status.textContent = 'Saved in this browser'; };
  const changed = () => { status.textContent = 'Saving'; clearTimeout(timer); timer = setTimeout(flush, 400); };
  window.addEventListener('hashchange', () => { if (timer) flush(); }, { once: true });
  const body = h('div', { class: 'editor-body' });
  const tabs = h('div', { class: 'seg editor-tabs', role: 'tablist' });
  const TABS = [['log', 'Log'], ['missions', 'Missions'], ['story', 'Story and rules'], ['preview', 'Preview']];
  const show = (tab) => {
    campTab.tab = tab;
    tabs.replaceChildren(...TABS.map(([t, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': t === tab ? 'true' : 'false',
      class: 'seg-btn' + (t === tab ? ' on' : ''), onclick: () => show(t) }, label)));
    body.replaceChildren(tab === 'log' ? logTab() : tab === 'missions' ? missionsTab() : tab === 'story' ? storyTab() : previewTab());
  };

  function logTab() {
    const box = h('div', { class: 'form' });
    const TYPES = [['introduction', 'Introduction'], ['story', 'Story'], ['side', 'Side'], ['forced', 'Forced'], ['finale', 'Finale']];
    const redraw = () => {
      box.replaceChildren(
        h('p', { class: 'muted small' }, 'The order of play. It starts as the core game log: change, add or remove stages to fit your story.'),
        ...c.log.map((s, i) => h('fieldset', { class: 'block log-slot' },
          h('div', { class: 'cols' },
            field('Stage name', textInput(s, 'label', changed)),
            field('Type', h('select', { onchange: (e) => { s.type = e.target.value; changed(); } }, TYPES.map(([v, l]) => h('option', { value: v, selected: v === s.type }, l)))),
            field('Threat', h('input', { type: 'number', min: 0, max: 12, value: s.threat, oninput: (e) => { s.threat = +e.target.value || 0; changed(); } })),
            field('Mission', h('select', { onchange: (e) => { s.mission = e.target.value; changed(); } },
              h('option', { value: '' }, 'None'), c.missions.map((m) => h('option', { value: m.id, selected: m.id === s.mission }, m.title || 'Untitled mission'))))),
          h('div', { class: 'cols wide' },
            field('Rebel upgrade', textInput(s, 'rebel', changed)),
            field('Imperial upgrade', textInput(s, 'imperial', changed)),
            field('Note', textInput(s, 'note', changed))),
          h('div', { class: 'row' },
            i > 0 ? btn('Move up', () => { c.log.splice(i - 1, 0, ...c.log.splice(i, 1)); changed(); redraw(); }) : null,
            btn('Remove stage', () => { c.log.splice(i, 1); changed(); redraw(); })))),
        h('div', {}, btn('+ Add stage', () => { c.log.push({ id: newId('s'), type: 'story', label: 'Story mission', threat: 3, rebel: '', imperial: '', mission: '', note: '' }); changed(); redraw(); })));
    };
    redraw();
    return box;
  }

  function missionsTab() {
    const add = async (m) => { c.missions.push(m); await save(c); location.hash = `#campaign/camp/${c.id}~${m.id}`; };
    const existing = h('select', { 'aria-label': 'Copy one of your missions', onchange: async (e) => {
      const m = e.target.value && await items.get(e.target.value);
      if (!m) return;
      c.missions.push({ ...normaliseMission(m), id: newId('m') });
      await save(c);
      show('missions');
    } }, h('option', { value: '' }, 'Copy one of your missions'));
    items.all().then((all) => existing.append(...all.filter((x) => x.kind === 'mission').map((x) => h('option', { value: x.id }, x.title || 'Untitled'))));
    return h('div', {},
      h('div', { class: 'row' }, btn('+ New mission', () => add(newMission({ type: c.missions.length ? 'story' : 'introduction', author: c.author })), 'primary'), existing),
      h('p', { class: 'muted small' }, 'Link story missions to each other from each mission’s endings, so a win and a loss can lead to different places.'),
      c.missions.length ? h('div', { class: 'mission-grid' }, c.missions.map((m, i) => h('div', { class: 'mission mine g-story' },
        h('a', { href: `#campaign/camp/${c.id}~${m.id}`, class: 'mine-link' }, thumb(m),
          h('div', { class: 'mission-body' }, h('div', { class: 'mission-type' }, typeName(m.type)), h('h3', {}, m.title || 'Untitled'),
            h('div', { class: 'muted small' }, m.endings.filter((e) => e.next).map((e) => `${e.result === 'rebel' ? 'Win' : 'Loss'}: ${(c.missions.find((x) => x.id === e.next) || {}).title || 'Untitled'}`).join(', ')))),
        h('div', { class: 'row mine-actions' }, btn('Delete', async () => {
          if (!window.confirm(`Delete "${m.title || 'Untitled'}" from this campaign?`)) return;
          c.missions.splice(i, 1);
          for (const s of c.log) if (s.mission === m.id) s.mission = '';
          for (const o of c.missions) for (const e of o.endings) if (e.next === m.id) e.next = '';
          await save(c);
          show('missions');
        }))))) : h('p', { class: 'empty' }, 'No missions yet. The introduction comes first.'));
  }

  function storyTab() {
    return h('div', { class: 'form' },
      field('One-line summary', textInput(c, 'summary', changed, { maxlength: 200 })),
      field('Author', textInput(c, 'author', changed, { maxlength: 60 })),
      field('Opening text (read aloud before the first mission)', textArea(c, 'intro', changed, { rows: 7 })),
      field('Campaign rules (new tokens, currency, restrictions)', textArea(c, 'rules', changed, { rows: 7 })),
      markupHelp());
  }

  function previewTab() {
    const r = validateCampaign(c);
    return h('div', {}, report(r),
      h('div', { class: 'row no-print' },
        h('button', { type: 'button', class: 'btn primary', onclick: () => printSheets(campaignSheet(c)) }, 'Print or save PDF'),
        h('button', { type: 'button', class: 'btn', onclick: () => download(fileName(c), JSON.stringify(c, null, 1)) }, 'Download file'),
        h('a', { class: 'btn', href: '#campaign/submit/' + c.id }, 'Submit to the library')),
      h('div', { class: 'sheet-wrap' }, campaignSheet(c)));
  }

  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Create', '#campaign/create'], [c.title || 'New campaign']),
    h('section', { class: 'panel editor' },
      h('div', { class: 'editor-head' }, h('input', { type: 'text', class: 'title-input', value: c.title, placeholder: 'Campaign title', maxlength: 60, 'aria-label': 'Campaign title',
        oninput: (e) => { c.title = e.target.value; changed(); } })),
      h('div', { class: 'row' }, tabs, status),
      body));
  show(campTab.tab);
}

function report(r) {
  return h('div', { class: 'check ' + (r.errors.length ? 'bad' : r.warnings.length ? 'warn' : 'good') },
    h('strong', {}, r.errors.length ? `${r.errors.length} thing${r.errors.length === 1 ? '' : 's'} to fix` : r.warnings.length ? 'Playable. Worth a look:' : 'All checks pass.'),
    r.errors.length + r.warnings.length ? h('ul', {}, r.errors.map((e) => h('li', { class: 'error' }, e)), r.warnings.map((w) => h('li', {}, w))) : null);
}

/* ---------- Fan library ---------- */
let index = null;
async function loadIndex() {
  if (!index) {
    const res = await fetch('library/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('The library list could not be loaded.');
    index = await res.json();
  }
  return index;
}
const libFilter = { q: '', kind: '', tested: '' };

export async function libraryView(app, id) {
  let list;
  try { list = await loadIndex(); } catch (e) { app.replaceChildren(head('Campaign', 'Fan library', e.message)); return; }
  if (id) return libraryItem(app, list.find((x) => x.slug === id));
  const grid = h('div', { class: 'mission-grid' });
  const bar = h('div', { class: 'filters' });
  const chip = (key, value, label) => h('button', { type: 'button', class: 'chip' + (libFilter[key] === value ? ' on' : ''), onclick: () => { libFilter[key] = libFilter[key] === value ? '' : value; drawBar(); drawGrid(); } }, label);
  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search titles, authors or boxes', value: libFilter.q, 'aria-label': 'Search the library', oninput: (e) => { libFilter.q = e.target.value; drawGrid(); } });
  function drawBar() {
    bar.replaceChildren(search,
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Show'), chip('kind', 'mission', 'Missions'), chip('kind', 'campaign', 'Campaigns')),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Testing'), chip('tested', 'yes', 'Playtested'), chip('tested', 'no', 'Needs playtest')));
  }
  function drawGrid() {
    const q = libFilter.q.trim().toLowerCase();
    const shown = list.filter((x) => (!libFilter.kind || x.kind === libFilter.kind)
      && (!libFilter.tested || (libFilter.tested === 'yes') === !!x.playtested)
      && (!q || [x.title, x.author, x.summary, ...(x.needs || [])].join(' ').toLowerCase().includes(q)));
    grid.replaceChildren(...shown.map((x) => h('a', { class: 'mission g-' + (x.kind === 'campaign' ? 'forced' : 'story'), href: '#campaign/library/' + x.slug },
      h('div', { class: 'mission-map' }, x.thumb ? h('img', { src: x.thumb, alt: '', loading: 'lazy' }) : null),
      h('div', { class: 'mission-body' },
        h('div', { class: 'mission-type' }, x.kind === 'campaign' ? `Campaign, ${x.missions} missions` : typeName(x.type)),
        h('h3', {}, x.title),
        h('div', { class: 'muted small' }, x.summary),
        h('div', { class: 'tile-meta' }, h('span', { class: 'tag' + (x.playtested ? ' tested' : ' old') }, x.playtested ? 'Playtested' : 'Needs playtest'), x.author ? h('span', { class: 'tag' }, x.author) : null)))));
    if (!shown.length) grid.replaceChildren(h('p', { class: 'empty' }, list.length ? 'Nothing matches those filters.' : 'No fan missions yet. Yours could be the first.'));
  }
  drawBar();
  drawGrid();
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Fan library']),
    head('Campaign', 'Fan library', 'Missions and campaigns made by players. Read them, print them, or copy one and change it.',
      h('div', { class: 'row' }, h('a', { class: 'btn small primary', href: '#campaign/create' }, 'Create your own'), h('a', { class: 'btn small', href: '#campaign/submit' }, 'Submit')),
      bar),
    grid);
}

async function libraryItem(app, entry) {
  if (!entry) { location.hash = '#campaign/library'; return; }
  let item;
  try {
    const res = await fetch('library/' + entry.file, { cache: 'no-cache' });
    [item] = parseFile(await res.text());
  } catch (e) { app.replaceChildren(head('Fan library', entry.title, 'This file could not be loaded. ' + e.message)); return; }
  const sheet = () => (item.kind === 'campaign' ? campaignSheet(item) : missionSheet(item));
  const needs = item.kind === 'campaign' ? [...new Set(item.missions.flatMap(productsNeeded))] : productsNeeded(item);
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Fan library', '#campaign/library'], [item.title]),
    head(item.kind === 'campaign' ? 'Fan campaign' : 'Fan mission', item.title, item.summary,
      h('p', { class: 'small' }, h('span', { class: 'tag' + (entry.playtested ? ' tested' : ' old') }, entry.playtested ? 'Playtested' : 'Needs playtest'),
        item.author ? ` By ${item.author}.` : '', needs.length ? ` You need: ${needs.join(', ')}.` : ''),
      h('p', { class: 'small muted' }, 'This page is for the Imperial player. It gives away the whole story.'),
      h('div', { class: 'row' },
        btn('Print or save PDF', () => printSheets(sheet()), 'primary'),
        btn('Copy and edit', async () => {
          const copy = { ...item, id: newId(item.kind === 'campaign' ? 'c' : 'm') };
          await save(copy);
          location.hash = `#campaign/${item.kind === 'campaign' ? 'camp' : 'mission'}/${copy.id}`;
        }),
        btn('Download file', () => download(fileName(item), JSON.stringify(item, null, 1))),
        h('a', { class: 'btn small', href: `mailto:${EMAIL}?subject=${encodeURIComponent('Playtest feedback: ' + item.title)}` }, 'Send feedback'))),
    h('div', { class: 'sheet-wrap' }, sheet()));
}

/* ---------- Submit ---------- */
export async function submitView(app, id) {
  let mine = [];
  try { mine = await items.all(); } catch { /* storage blocked: the person can still email a file */ }
  let chosen = mine.find((x) => x.id === id) || null;
  const box = h('div');
  const draw = () => {
    if (!chosen) { box.replaceChildren(h('p', { class: 'muted' }, 'Pick a mission or campaign above.')); return; }
    const item = chosen.kind === 'campaign' ? normaliseCampaign(chosen) : normaliseMission(chosen);
    const r = validate(item);
    const agree = h('input', { type: 'checkbox', onchange: () => { go.disabled = !agree.checked || r.errors.length > 0; } });
    const go = h('button', { type: 'button', class: 'btn primary', disabled: true, onclick: () => {
      download(fileName(item), JSON.stringify(item, null, 1));
      next.hidden = false;
    } }, '1. Download the submission file');
    const subject = `Imperial Assault ${item.kind}: ${item.title}`;
    const next = h('div', { class: 'submit-next', hidden: true },
      h('p', {}, 'Now email it: attach ', h('strong', {}, fileName(item)), ' to a message to ', h('strong', {}, EMAIL), '.'),
      h('a', { class: 'btn primary', href: `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent('I have attached my submission file.\n\nName to credit:\nHow many times it has been played:\nAnything else:\n')}` }, '2. Open the email'),
      h('p', { class: 'muted small' }, 'It appears in the fan library once it has been checked and added.'));
    box.replaceChildren(report(r),
      h('label', { class: 'toggle' }, agree, 'I wrote this, it copies no published mission text, and it can be shared on this site.'),
      h('div', { class: 'row' }, go,
        h('a', { class: 'btn', href: `#campaign/${item.kind === 'campaign' ? 'camp' : 'mission'}/${item.id}` }, 'Keep editing')),
      next);
  };
  app.replaceChildren(
    crumbs(['Campaign', '#campaign'], ['Fan library', '#campaign/library'], ['Submit']),
    head('Fan library', 'Submit a mission or campaign', 'The site has no accounts and no upload. You download one file and email it, and it is added to the library by hand.',
      mine.length ? field('What are you sending?', h('select', { onchange: (e) => { chosen = mine.find((x) => x.id === e.target.value) || null; draw(); } },
        h('option', { value: '' }, 'Choose one'), mine.map((x) => h('option', { value: x.id, selected: chosen && x.id === chosen.id }, `${x.title || 'Untitled'} (${x.kind})`))))
        : h('p', {}, 'You have nothing saved yet. ', h('a', { href: '#campaign/create' }, 'Create a mission first'), '.')),
    h('section', { class: 'panel' }, box));
  draw();
}
