// Rules reference: Pasi's consolidated rules with source tags, the original RRG wording on request,
// search, source filters and an index.
import { h } from './ui.js?v=c825ec9277';
import { settings } from './store.js?v=c825ec9277';

export const SOURCES = [
  ['rrg', 'RRG', 'Rules Reference Guide', 'Matches the wording of the Rules Reference Guide.'],
  ['faq', 'FAQ', 'FAQ 4.0', 'Comes from the official FAQ 4.0 (errata, clarifications and answers).'],
  ['other', 'Expansions', 'Expansions and rulings', 'From expansion rulebooks and rulesheets, the Skirmish Tournament Rules or known rulings, merged in by Pasi.'],
  ['pasi', 'Pasi', "Pasi's notes", "Pasi's own explanation where there is no official ruling yet. Treat it as a sensible table ruling."],
];
const SRC = Object.fromEntries(SOURCES.map((s) => [s[0], s]));

let DATA = null;
let index = null; // [{ entry, section, text, blocksText[] }]
const state = { q: '', only: new Set(), plain: !!settings.get().rulesPlain };

async function load() {
  if (!DATA) {
    DATA = (await import('./data/rules.js?v=c825ec9277')).RULES;
    const strip = (s) => (s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').toLowerCase();
    index = [];
    for (const sec of DATA.sections) {
      for (const e of sec.entries) {
        index.push({ entry: e, section: sec.title, title: e.title.toLowerCase(),
          blocks: e.blocks.map((b) => strip(b.html || (b.links || []).map((l) => l[0]).join(' '))) });
      }
    }
  }
  return DATA;
}

function srcPill(src) {
  const s = SRC[src];
  return h('span', { class: `src-pill s-${src}`, title: s[3] }, s[1]);
}

function blockEl(b, only) {
  if (b.kind === 'img') {
    return h('figure', { class: 'rule-fig' }, h('img', { src: b.src, alt: '', loading: 'lazy', width: b.w, height: b.h }));
  }
  if (b.kind === 'icon') return h('img', { class: 'rule-icon', src: b.src, alt: '', loading: 'lazy', width: 56, height: 56 });
  if (b.kind === 'related') {
    return h('p', { class: 'rule-related' }, h('span', {}, 'Related: '),
      b.links.map(([name, id], i) => [i ? ', ' : '', id ? h('a', { href: `#rules/${id}` }, name) : name]));
  }
  if (b.kind === 'h3' || b.kind === 'h4') return h(b.kind, { id: b.id, class: 'rule-sub', html: b.html });
  if (!b.src) return h('p', { class: 'rule-block', html: b.html });
  const dim = only && only.size && !(only.has(b.src) || (only.has('pasi') && b.note));
  const el = h(b.kind === 'p' ? 'p' : 'div', { class: `rule-block k-${b.kind} s-${b.src}${dim ? ' dim' : ''}`, 'data-src': b.src, html: b.html });
  el.append(' ', srcPill(b.src));
  if (b.note) el.append(' ', srcPill('pasi'));
  return el;
}

function entryEl(e, only) {
  const art = h('article', { class: 'rule', id: e.id });
  const rrgBox = h('div', { class: 'rrg-box', hidden: true });
  const head = h('header', { class: 'rule-head' },
    h('h2', {}, h('a', { href: `#rules/${e.id}`, class: 'anchor', 'aria-label': 'Link to ' + e.title }, '#'), e.title),
    h('div', { class: 'rule-tools' },
      SOURCES.filter(([k]) => e.sources.includes(k)).map(([k]) => srcPill(k)),
      e.rrg ? h('button', { type: 'button', class: 'btn small rrg-btn', 'aria-expanded': 'false', onclick: (ev) => {
        const open = rrgBox.hidden;
        rrgBox.hidden = !open;
        ev.currentTarget.setAttribute('aria-expanded', String(open));
        ev.currentTarget.textContent = open ? 'Hide RRG wording' : 'RRG wording';
        if (open && !rrgBox.childElementCount) {
          rrgBox.append(h('div', { class: 'eyebrow' }, `Rules Reference Guide, page ${e.rrg.page}`),
            ...e.rrg.blocks.map(([k, t]) => h(k === 'li' ? 'div' : 'p', { class: k === 'li' ? 'rule-block k-li' : '', html: t })));
        }
      } }, 'RRG wording') : null));
  art.append(head, rrgBox, ...e.blocks.map((b) => blockEl(b, only)));
  return art;
}

function highlight(root, terms) {
  if (!terms.length) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest('.src-pill, .sym, mark, .anchor') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const re = new RegExp('(' + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  const nodes = [];
  while (walker.nextNode()) if (re.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(re).forEach((part, i) => frag.append(i % 2 ? h('mark', {}, part) : part));
    n.replaceWith(frag);
  }
}

// The data file is large, so say that it is loading, and say so if it fails.
export async function rulesView(app, target) {
  const existing = document.getElementById('rules-root');
  if (existing && DATA) { jump(target); return; }
  const stillHere = () => /^#rules(\/|$)/.test(location.hash);
  if (!DATA) app.replaceChildren(h('p', { class: 'empty', role: 'status' }, 'Loading the rules.'));
  try {
    const data = await load();
    if (stillHere()) build(app, target, data);
  } catch (err) {
    console.error(err);
    if (stillHere()) app.replaceChildren(loadError(err));
  }
}

function loadError(err) {
  return h('section', { class: 'panel' },
    h('h1', {}, 'The rules did not load'),
    h('p', {}, 'Check your connection, then reload the page. If it still fails, send the line below to skirmishgames.app@gmail.com.'),
    h('p', { class: 'muted small' }, String((err && err.message) || err)),
    h('button', { type: 'button', class: 'btn', onclick: () => location.reload() }, 'Reload'));
}

function build(app, target, data) {
  const body = h('div', { class: 'rules-body' });
  const toc = h('nav', { class: 'rules-toc', 'aria-label': 'Rules contents' });
  const count = h('span', { class: 'muted small' });
  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search the rules (e.g. line of sight, pierce, reinforce)', value: state.q, 'aria-label': 'Search the rules' });
  const filters = h('div', { class: 'chip-group' });

  function drawFilters() {
    filters.replaceChildren(h('span', { class: 'chip-label' }, 'Source'),
      ...SOURCES.map(([k, short, long, desc]) => h('button', { type: 'button', title: desc, class: `chip src-chip s-${k}` + (state.only.has(k) ? ' on' : ''), 'aria-pressed': state.only.has(k) ? 'true' : 'false',
        onclick: () => { if (state.only.has(k)) state.only.delete(k); else state.only.add(k); drawFilters(); draw(); } }, h('span', { class: 'src-dot', 'aria-hidden': 'true' }), long)));
  }

  function draw() {
    const terms = state.q.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 2);
    const only = state.only;
    let shown = 0;
    const secs = new Map();
    for (const it of index) {
      const e = it.entry;
      const blockOk = (b) => !only.size || only.has(b.src) || (only.has('pasi') && b.note);
      const textBlocks = e.blocks.filter((b) => b.src);
      if (only.size && !textBlocks.some(blockOk)) continue;
      if (terms.length) {
        const hay = it.title + ' ' + it.blocks.join(' ');
        if (!terms.every((t) => hay.includes(t))) continue;
      }
      if (!secs.has(it.section)) secs.set(it.section, []);
      secs.get(it.section).push(e);
      shown++;
    }
    count.textContent = `${shown} rule${shown === 1 ? '' : 's'}`;
    body.replaceChildren();
    toc.replaceChildren();
    if (!shown) { body.append(h('p', { class: 'empty' }, 'No rules match. Try fewer words.')); return; }
    for (const [title, entries] of secs) {
      const secEl = h('section', { class: 'rules-section' }, h('h2', { class: 'rules-section-title' }, title));
      for (const e of entries) {
        secEl.append(entryEl(e, only));
      }
      body.append(secEl);
      toc.append(h('div', { class: 'toc-sec' }, title),
        h('ul', {}, entries.map((e) => h('li', {}, h('a', { href: `#rules/${e.id}` }, e.title)))));
    }
    if (terms.length) highlight(body, terms);
  }

  let t = null;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state.q = search.value; draw(); }, 180); });

  const c = data.counts;
  const viewBtn = (plain, label) => h('button', { type: 'button', class: 'seg-btn' + (state.plain === plain ? ' on' : ''), 'aria-pressed': String(state.plain === plain),
    onclick: () => setPlain(plain) }, label);
  const viewSwitch = h('div', { class: 'seg', role: 'group', 'aria-label': 'Reading view' });
  const drawSwitch = () => viewSwitch.replaceChildren(h('span', { class: 'chip-label' }, 'View'), viewBtn(false, 'With sources'), viewBtn(true, 'Text only'));
  function setPlain(plain) {
    state.plain = plain;
    settings.set({ rulesPlain: plain });
    root.classList.toggle('plain', plain);
    // Source filters are hidden in text-only view, so clear them rather than filter silently.
    if (plain && state.only.size) { state.only.clear(); drawFilters(); draw(); }
    drawSwitch();
  }
  drawSwitch();
  const root = h('div', { id: 'rules-root', class: state.plain ? 'plain' : '' },
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Rules reference'),
      h('h1', {}, 'Imperial Assault rules'),
      h('p', { class: 'muted' }, 'Every Imperial Assault rule in one place, combined from the Rules Reference Guide, FAQ 4.0 and the expansion rulebooks. See ', h('a', { href: '#rules/about' }, 'About this rules reference'), ' for where the text comes from.'),
      search,
      viewSwitch,
      filters,
      h('details', { class: 'help small' }, h('summary', {}, 'What the source tags mean'),
        h('ul', { class: 'src-legend' }, SOURCES.map(([k, short, long, desc]) => h('li', {}, srcPill(k), ' ', h('b', {}, long), ': ', desc))),
        h('p', {}, h('span', { class: 'pasi' }, 'Purple text'), ' inside a paragraph is a note from Pasi.'),
        h('p', { class: 'muted' }, `Tags are matched automatically by comparing wording with the Rules Reference Guide and FAQ 4.0 (${c.rrg} RRG, ${c.faq} FAQ, ${c.other} expansions and rulings, ${c.pasi} Pasi). Pasi reworded the rules to be gender neutral, so a reworded rule can show as Expansions. Where it matters, check the original documents.`))),
    h('div', { class: 'result-bar' }, count, h('a', { class: 'btn small', href: '#rules/top', onclick: (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Top')),
    h('div', { class: 'rules-layout' },
      h('aside', { class: 'rules-aside' }, h('details', { class: 'toc-wrap', open: window.innerWidth >= 900 }, h('summary', {}, 'Contents'), toc)),
      body),
    h('p', { class: 'muted small source-note' },
      'Rules text: ', h('a', { href: 'https://boardgamegeek.com/filepage/168240/the-consolidated-star-wars-imperial-assaulttm-rule', target: '_blank', rel: 'noopener' }, 'The Consolidated Star Wars: Imperial Assault Rules'), ' (v1.4) by Pasi ‘a1bert’ Ojala (',
      h('a', { href: 'https://boardgamegeek.com/profile/a1bert', target: '_blank', rel: 'noopener' }, 'a1bert on BoardGameGeek'),
      '). Original wording: Rules Reference Guide and FAQ 4.0, © Fantasy Flight Games. Star Wars © & ™ Lucasfilm Ltd. For tournaments, the official documents and the current IACP rules apply.'));
  drawFilters();
  draw();
  app.replaceChildren(root);
  jump(target);
}

function jump(target) {
  if (!target || target === 'top') return;
  const el = document.getElementById(target);
  if (!el) return;
  requestAnimationFrame(() => {
    el.scrollIntoView({ block: 'start' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  });
}
