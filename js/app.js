import { IACP_CARDS } from './data/iacp.js?v=a5c4e425af';
import { queue, settings, cards as customCards } from './store.js?v=a5c4e425af';
import { makePdf, perPage } from './print.js?v=a5c4e425af';
import { loadImage, renderTrimmed, customBack, TEMPLATES } from './render.js?v=a5c4e425af';
import { rulesView } from './rules.js?v=a5c4e425af';
import { resourcesView } from './resources.js?v=a5c4e425af';
import { skirmishView } from './skirmish.js?v=a5c4e425af';
import { campaignView } from './campaign.js?v=a5c4e425af';
import { creatorView } from './creator.js?v=a5c4e425af';
import { h, toast, stepper, FACTIONS } from './ui.js?v=a5c4e425af';

const app = document.getElementById('app');
const BY_ID = new Map(IACP_CARDS.map((c) => [c.id, c]));

const TYPES = [
  ['deployment', 'Deployment'], ['command', 'Command'], ['upgrade', 'Skirmish upgrade'], ['companion', 'Companion'],
  ['form', 'Form'], ['loadout', 'Loadout'],
];
const SEASONS = ['1', '2', '3', '4', '1-4', '5', '5-6', '7', '8', '9', '10', '11', '12'];
const seasonLabel = (s) => (s === '1-4' ? 'S1-4 other' : 'S' + s);
const typeLabel = (t) => (TYPES.find((x) => x[0] === t) || [, t])[1];

function updateBadge() {
  const n = queue.count();
  const b = document.getElementById('queue-badge');
  b.textContent = String(n);
  b.hidden = n === 0;
  const bar = document.querySelector('.queue-bar');
  if (bar) {
    bar.hidden = n === 0;
    const s = bar.querySelector('strong');
    if (s) s.textContent = `${n} card${n === 1 ? '' : 's'} to print`;
  }
}
queue.onChange(updateBadge);

/* Library */
const lib = { q: '', factions: new Set(), types: new Set(), seasons: new Set() };

function chip(label, on, onclick, sym) {
  return h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick },
    sym ? h('span', { class: 'sym', 'aria-hidden': 'true' }, sym) : null, label);
}

function filtered() {
  const q = lib.q.trim().toLowerCase();
  return IACP_CARDS.filter((c) => (!lib.factions.size || lib.factions.has(c.faction))
    && (!lib.types.size || lib.types.has(c.type))
    && (!lib.seasons.size || lib.seasons.has(c.season))
    && (!q || c.name.toLowerCase().includes(q)));
}

function libraryView() {
  const grid = h('div', { class: 'grid' });
  const count = h('span', { class: 'muted small' });
  const filterBox = h('div', { class: 'filters' });

  const toggleSet = (set, v) => { if (set.has(v)) set.delete(v); else set.add(v); draw(); };
  function drawFilters() {
    filterBox.replaceChildren(
      h('input', { class: 'search', type: 'search', placeholder: 'Search card names', value: lib.q, 'aria-label': 'Search card names',
        oninput: (e) => { lib.q = e.target.value; drawGrid(); } }),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Faction'),
        FACTIONS.map(([v, l, s]) => chip(l, lib.factions.has(v), () => toggleSet(lib.factions, v), s))),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Type'),
        TYPES.map(([v, l]) => chip(l, lib.types.has(v), () => toggleSet(lib.types, v)))),
      h('div', { class: 'chip-group' }, h('span', { class: 'chip-label' }, 'Season'),
        SEASONS.map((s) => chip(seasonLabel(s), lib.seasons.has(s), () => toggleSet(lib.seasons, s)))),
      h('div', { class: 'row' },
        (lib.factions.size || lib.types.size || lib.seasons.size || lib.q)
          ? h('button', { type: 'button', class: 'btn small', onclick: () => { lib.factions.clear(); lib.types.clear(); lib.seasons.clear(); lib.q = ''; draw(); } }, 'Clear filters')
          : null),
    );
  }

  function tile(c) {
    const inQ = queue.qty('iacp', c.id);
    const t = h('article', { class: 'tile' + (inQ ? ' in-queue' : '') });
    const control = h('div');
    const refresh = () => {
      const n = queue.qty('iacp', c.id);
      t.classList.toggle('in-queue', n > 0);
      control.replaceChildren(n
        ? stepper(() => queue.qty('iacp', c.id), (v) => { queue.set('iacp', c.id, v); refresh(); })
        : h('button', { type: 'button', class: 'add-btn', style: 'width:100%', onclick: () => { queue.add('iacp', c.id); refresh(); } }, '+ Add'));
    };
    refresh();
    t.append(
      h('button', { type: 'button', class: 'tile-img', 'aria-label': 'View ' + c.name, onclick: () => viewIacp(c, refresh) },
        h('img', { src: `assets/iacp/thumb/${c.id}.webp`, alt: c.name, loading: 'lazy', width: 300, height: 466 })),
      h('div', { class: 'tile-body' },
        h('div', {}, h('div', { class: 'tile-name' }, c.name),
          h('div', { class: 'tile-meta' }, h('span', { class: 'tag' }, seasonLabel(c.season)), h('span', { class: 'tag' }, typeLabel(c.type)),
            c.note ? h('span', { class: 'tag' }, c.note) : null,
)),
        control));
    return t;
  }

  function drawGrid() {
    const list = filtered();
    count.textContent = `${list.length} card${list.length === 1 ? '' : 's'}`;
    grid.replaceChildren(...(list.length ? list.map(tile) : [h('p', { class: 'empty' }, 'No cards match these filters.')]));
  }
  function draw() { drawFilters(); drawGrid(); }

  const addAll = () => {
    const list = filtered();
    list.forEach((c) => { if (!queue.qty('iacp', c.id)) queue.add('iacp', c.id); });
    toast(`Added ${list.length} cards to the print queue`);
    drawGrid();
  };

  draw();
  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'IA Continuity Project'),
      h('h1', {}, 'Print IACP cards'),
      h('p', { class: 'muted' }, 'Community cards from the IA Continuity Project. Filter the list, add the cards you want, then print them from the Print tab.'),
      filterBox),
    h('div', { class: 'result-bar' }, count,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: addAll }, 'Add all shown'))),
    grid,
    queueBar());
}

function queueBar() {
  const bar = h('div', { class: 'queue-bar' }, h('strong'), h('a', { class: 'btn primary small', href: '#print' }, 'Print'));
  setTimeout(updateBadge);
  return bar;
}

function viewIacp(c, after) {
  const dlg = document.getElementById('viewer');
  const img = h('img', { src: `assets/iacp/full/${c.id}.jpg`, alt: c.name });
  const backImg = c.back.endsWith('-back') ? h('img', { src: `assets/iacp/full/${c.back}.jpg`, alt: c.name + ' other side', hidden: true }) : null;
  dlg.replaceChildren(h('div', { class: 'viewer-inner' },
    img, backImg,
    h('div', { class: 'viewer-title' }, c.name),
    h('div', { class: 'viewer-sub' }, [FACTIONS.find((f) => f[0] === c.faction)[1], typeLabel(c.type), seasonLabel(c.season), c.note].filter(Boolean).join(' · ')),
    h('div', { class: 'row' },
      backImg ? h('button', { type: 'button', class: 'btn', onclick: () => { img.hidden = !img.hidden; backImg.hidden = !backImg.hidden; } }, 'Flip') : null,
      stepper(() => queue.qty('iacp', c.id), (v) => { queue.set('iacp', c.id, v); after && after(); }),
      h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Close'))));
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  if (!dlg.open) dlg.showModal();
}

/* Print */
function trimmed(src, trim, tw, th) {
  return async () => {
    const im = await loadImage(src);
    const cv = document.createElement('canvas');
    cv.width = trim.w;
    cv.height = trim.h;
    cv.getContext('2d').drawImage(im, -trim.x * (im.width / tw), -trim.y * (im.height / th), im.width, im.height);
    return cv;
  };
}
const DEP_TRIM = TEMPLATES.deployment.trim;
const CMD_TRIM = TEMPLATES.command.trim;

function iacpBack(c, style) {
  if (c.back.endsWith('-back')) return { key: c.back, get: () => loadImage(`assets/iacp/full/${c.back}.jpg`) };
  if (style === 'classic') {
    if (c.size === 'standard') {
      const src = `assets/backs/deployment-${c.faction}.jpg`;
      return { key: src, get: trimmed(src, DEP_TRIM, 731, 1108) };
    }
    return { key: 'assets/backs/command.jpg', get: trimmed('assets/backs/command.jpg', CMD_TRIM, 544, 804) };
  }
  return { key: c.back, get: () => loadImage(`assets/iacp/full/${c.back}.jpg`) };
}

async function resolveEntries(style) {
  const out = [];
  const customs = new Map((await customCards.all()).map((c) => [c.id, c]));
  for (const q of queue.items()) {
    if (q.src === 'iacp') {
      const c = BY_ID.get(q.id);
      if (!c) continue;
      const b = iacpBack(c, style);
      out.push({ key: c.id, size: c.size, landscape: c.orient === 'landscape', qty: q.qty,
        front: () => loadImage(`assets/iacp/full/${c.id}.jpg`), backKey: b.key, back: b.get, name: c.name, thumb: `assets/iacp/thumb/${c.id}.webp` });
    } else {
      const c = customs.get(q.id);
      if (!c) continue;
      const src = customBack(c);
      const t = TEMPLATES[c.kind];
      // A loadout card carries its own second side. The others get a printed back.
      const two = c.kind === 'loadout';
      out.push({ key: `custom-${c.id}-${c.updated}`, size: t.size, landscape: !!t.landscape, qty: q.qty, custom: c,
        front: () => renderTrimmed(c), backKey: two ? `custom-${c.id}-${c.updated}-side2` : src,
        back: two ? () => renderTrimmed(c, 1, 1) : trimmed(src, t.trim, t.w, t.h), name: c.name || 'Untitled card' });
    }
  }
  return out;
}

async function printView() {
  const s = settings.get();
  const list = h('div', { class: 'q-list' });
  const info = h('p', { class: 'muted small' });
  const prog = h('div', { class: 'progress', hidden: true }, h('div'));
  const makeBtn = h('button', { type: 'button', class: 'btn primary' }, 'Make PDF');

  async function drawList() {
    const entries = await resolveEntries(settings.get().backStyle);
    if (!entries.length) {
      list.replaceChildren(h('p', { class: 'empty' }, 'Nothing to print yet. Add cards from the ', h('a', { href: '#library' }, 'IACP cards'), ' tab or ', h('a', { href: '#create' }, 'create your own'), '.'));
      makeBtn.disabled = true;
      info.textContent = '';
      return;
    }
    makeBtn.disabled = false;
    list.replaceChildren(...entries.map((e) => {
      const src = e.custom ? 'custom' : 'iacp';
      const id = e.custom ? e.custom.id : e.key;
      const thumb = e.thumb ? h('img', { src: e.thumb, alt: '' }) : h('canvas', { width: 48, height: 74 });
      if (!e.thumb) renderTrimmed(e.custom, 0.2).then((cv) => { thumb.replaceWith(Object.assign(cv, { style: 'width:48px' })); }).catch(() => {});
      return h('div', { class: 'q-item' }, thumb,
        h('div', {}, h('b', {}, e.name), h('div', { class: 'muted small' }, (e.size === 'standard' ? 'Standard American' : 'Mini American') + (e.custom ? ', custom card' : ''))),
        stepper(() => queue.qty(src, id), (v) => { queue.set(src, id, v); if (!v) drawList(); else drawInfo(); }));
    }));
    drawInfo(entries);
  }
  let lastEntries = [];
  function drawInfo(entries = lastEntries) {
    lastEntries = entries;
    const st = settings.get();
    let std = 0, mini = 0;
    for (const e of entries) {
      const n = e.custom ? queue.qty('custom', e.custom.id) : queue.qty('iacp', e.key);
      if (e.size === 'standard') std += n; else mini += n;
    }
    const parts = [];
    const pp = (size, n) => { const per = perPage(st.paper, st.backs, size); return `${n} ${size === 'standard' ? 'standard' : 'mini'} card${n === 1 ? '' : 's'} at ${per} per page`; };
    if (std) parts.push(pp('standard', std));
    if (mini) parts.push(pp('mini', mini));
    info.textContent = parts.join(', ') + (st.backs === 'separate' ? ', plus a back page for each front page.' : '.');
  }

  const radio = (name, value, title, desc, extra) => h('label', { class: 'radio-card' },
    h('input', { type: 'radio', name, value, checked: settings.get()[name] === value, onchange: () => { settings.set({ [name]: value }); drawInfo(); } }),
    h('b', {}, title), h('span', {}, desc), extra || null);

  makeBtn.onclick = async () => {
    makeBtn.disabled = true;
    prog.hidden = false;
    const bar = prog.firstChild;
    try {
      const st = settings.get();
      const entries = await resolveEntries(st.backStyle);
      const doc = await makePdf(entries, { ...st, onProgress: (d, t) => { bar.style.width = `${Math.round((d / t) * 100)}%`; } });
      const name = `imperial-assault-cards-${new Date().toISOString().slice(0, 10)}.pdf`;
      doc.save(name);
      toast('PDF ready. Print it at 100% (actual size).');
    } catch (err) {
      console.error(err);
      toast(err.message || 'Could not make the PDF.');
    } finally {
      makeBtn.disabled = false;
      setTimeout(() => { prog.hidden = true; bar.style.width = '0'; }, 800);
    }
  };

  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('div', {}, h('div', { class: 'eyebrow' }, 'Print queue'), h('h1', {}, 'Print cards')),
        h('button', { type: 'button', class: 'btn small', onclick: () => { if (confirm('Remove every card from the print queue?')) { queue.clear(); drawList(); } } }, 'Clear queue')),
      list),
    h('section', { class: 'panel options' },
      h('div', {}, h('div', { class: 'opt-title' }, 'Card backs'),
        h('div', { class: 'radio-cards' },
          radio('backs', 'none', 'Fronts only', 'No backs. Good for sleeving in front of an old card.',
            h('div', { class: 'diagram' }, h('i'), h('i'), h('i'))),
          radio('backs', 'fold', 'Fold-over', 'Back printed above each front. Cut out the pair, fold on the dashed line and glue.',
            h('div', { class: 'diagram' }, h('div', { class: 'pair' }, h('i', { class: 'b' }), h('i')), h('div', { class: 'pair' }, h('i', { class: 'b' }), h('i')))),
          radio('backs', 'separate', 'Backs on their own page', 'A back page follows each front page, mirrored for double-sided printing.',
            h('div', { class: 'diagram' }, h('i'), h('i'), h('span', { style: 'width:6px' }), h('i', { class: 'b' }), h('i', { class: 'b' }))))),
      h('div', {}, h('div', { class: 'opt-title' }, 'Back design'),
        h('div', { class: 'radio-cards' },
          radio('backStyle', 'iacp', 'IACP back', 'The IA Continuity Project card back.'),
          radio('backStyle', 'classic', 'Classic back', 'Faction deployment backs and the classic command back.'))),
      h('div', {}, h('div', { class: 'opt-title' }, 'Paper'),
        h('div', { class: 'radio-cards' },
          radio('paper', 'letter', 'Letter', '8.5 x 11 in'),
          radio('paper', 'a4', 'A4', '210 x 297 mm'))),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: settings.get().marks, onchange: (e) => settings.set({ marks: e.target.checked }) }), 'Crop marks'),
      info,
      h('div', { class: 'row' }, makeBtn),
      prog,
      h('p', { class: 'muted small' }, 'Cards print at Standard American (56 x 87 mm) and Mini American (41 x 63 mm). Set your printer to 100% or "actual size", not "fit to page". Cards sit edge to edge, so one cut separates two cards.')),
  );
  drawList();
}

/* About */
function aboutView() {
  app.replaceChildren(h('section', { class: 'panel prose' },
    h('div', { class: 'eyebrow' }, 'About'),
    h('h1', {}, 'About the Imperial Assault Toolkit'),
    h('p', {}, 'A free fan toolkit for Star Wars: Imperial Assault. Print cards from the IA Continuity Project, make your own deployment, skirmish upgrade, command and loadout cards, look up the rules, find campaign mission maps and skirmish map layouts, and read tips and tactics for both modes. Everything you make stays in your browser. Use the backup buttons on the Create tab to move your cards to another device.'),
    h('p', {}, 'More player aids and campaign tools are planned.'),
    h('h2', {}, 'Credits'),
    h('ul', { class: 'credit-list' },
      h('li', {}, 'IACP card images by the ', h('a', { href: 'https://ia-continuityproject.com/about-the-project/', target: '_blank', rel: 'noopener' }, 'IA Continuity Project'), ', hosted with their permission. Visit their site for current rules, the map rotation and events.'),
      h('li', {}, 'Card frames and layout for the card creator come from the ', h('a', { href: 'https://boardgamegeek.com/thread/3435842/imperial-card-creator-suite-v213', target: '_blank', rel: 'noopener' }, 'Imperial Card Creator Suite'), ' by ', h('a', { href: 'https://boardgamegeek.com/profile/ToTaCe', target: '_blank', rel: 'noopener' }, 'ToTaCe'), '. ToTaCe credits resources from IACP, Bolt_Lightening\'s Republic Assault and template images by Jonathan, and thanks Juan Carlos Mateos and Eduardo Treto for the Spanish translation.'),
      h('li', {}, 'The loadout card layout follows the loadout cards from the IA Continuity Project.'),
      h('li', {}, 'Rules reference built from ', h('a', { href: 'https://boardgamegeek.com/filepage/168240/the-consolidated-star-wars-imperial-assaulttm-rule', target: '_blank', rel: 'noopener' }, h('i', {}, 'The Consolidated Star Wars: Imperial Assault Rules')), ' by Pasi \u2018a1bert\u2019 Ojala (', h('a', { href: 'https://boardgamegeek.com/profile/a1bert', target: '_blank', rel: 'noopener' }, 'a1bert on BoardGameGeek'), '), with the original wording of the Rules Reference Guide and FAQ 4.0 by Fantasy Flight Games.'),
      h('li', {}, 'Map tile art, tile shapes and deployment card data for the mission builder come from ', h('a', { href: 'https://github.com/lvisintini/imperial-assault-data', target: '_blank', rel: 'noopener' }, 'Imperial Assault Data'), ' by Luis Visintini, used under the MIT licence. The tile art belongs to Fantasy Flight Games and Lucasfilm.'),
      h('li', {}, 'Map tokens are scanned from the Core Campaign Guide, and figure portraits are cut from deployment card art. Both belong to Fantasy Flight Games and Lucasfilm.'),
      h('li', {}, 'Campaign mission map data from ', h('a', { href: 'https://github.com/zackgomez/iamapbuilder', target: '_blank', rel: 'noopener' }, 'IA Map Builder'), ' by Zack Gomez, used under the MIT licence.'),
      h('li', {}, 'Skirmish map layouts from the ', h('a', { href: 'https://ffg-forum-archive.entropicdreams.com/topic/187822-skirmish-map-puzzle-guides', target: '_blank', rel: 'noopener' }, 'Skirmish Map Puzzle Guides'), ' by Trevor Payton (thereisnotry), redrawn for this site.'),
      h('li', {}, 'Tips and tactics rewritten from community advice on BoardGameGeek, the FFG forums and r/ImperialAssaultTMG. Each guide lists its sources.'),
      h('li', {}, 'Imperial Assault card templates shared by TheCrazyEyes on Reddit were used as reference.'),
      h('li', {}, 'Fonts: Saira Condensed and Crimson Pro (SIL Open Font License). Game symbols from the font bundled with the Imperial Card Creator Suite.')),
    h('p', { class: 'muted small' }, 'Star Wars: Imperial Assault is published by Fantasy Flight Games. Star Wars is owned by Lucasfilm. This site is not affiliated with or endorsed by either. No cards are sold here.'),
    h('p', {}, 'More community projects are on the ', h('a', { href: '#resources' }, 'Resources'), ' page.'),
    h('h2', {}, 'Contact'),
    h('p', {}, 'Made by ', h('a', { href: 'https://boardgamegeek.com/profile/slyfoxbgg', target: '_blank', rel: 'noopener' }, 'Ivan'), '. Questions, corrections or ideas: ', h('a', { href: 'mailto:skirmishgames.app@gmail.com' }, 'skirmishgames.app@gmail.com'), '.'),
    h('p', {}, h('a', { href: 'https://skirmishgames.app' }, 'More skirmish game tools')),
    h('h2', {}, 'Support the toolkit'),
    h('p', {}, 'The toolkit is free, with no ads or accounts. I build and run it in my spare time. If it helps at your table, a coffee helps keep it going.'),
    h('p', {}, h('a', { class: 'btn coffee', href: 'https://buymeacoffee.com/skirmishgames', target: '_blank', rel: 'noopener' }, 'Buy me a coffee')),
  ));
}

/* Router */
function route() {
  const hash = location.hash.replace(/^#/, '') || 'library';
  const [tab, arg, arg2] = hash.split('/');
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  const dlg = document.getElementById('viewer');
  if (dlg.open) dlg.close();
  if (tab === 'print') printView();
  else if (tab === 'about') aboutView();
  else if (tab === 'create') creatorView(app, arg);
  else if (tab === 'campaign') campaignView(app, arg, arg2);
  else if (tab === 'skirmish') skirmishView(app, arg, arg2);
  else if (tab === 'resources') resourcesView(app);
  else if (tab === 'rules') rulesView(app, arg);
  else libraryView();
  updateBadge();
  if (!(tab === 'rules' && arg)) window.scrollTo(0, 0);
}

document.getElementById('theme-btn').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  settings.set({ theme: next });
  if (/^#(campaign|skirmish)/.test(location.hash)) route();
});
window.addEventListener('hashchange', route);
route();
