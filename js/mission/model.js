// Mission and campaign file format, plus map geometry. No DOM here: the validator and tools use it from Node.
import { TILES, GROUPS } from '../data/editor.js?v=dd6e7167b9';

export const FORMAT = 'swia-toolkit';
export const VERSION = 1;

export const MISSION_TYPES = [
  ['introduction', 'Introduction'], ['story', 'Story mission'], ['side', 'Side mission'], ['agenda', 'Agenda mission'],
  ['forced', 'Forced mission'], ['finale', 'Finale'], ['standalone', 'One-off mission'],
];
export const COLOURS = [['red', 'Red'], ['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue']];
export const FACTIONS = [['rebel', 'Rebel'], ['imperial', 'Imperial'], ['neutral', 'Neutral']];
export const BOX_NAMES = {
  core: 'Core Set', 'twin-shadows': 'Twin Shadows', 'return-to-hoth': 'Return to Hoth', 'bespin-gambit': 'The Bespin Gambit',
  'jabbas-realm': "Jabba's Realm", 'heart-of-the-empire': 'Heart of the Empire', 'tyrants-of-lothal': 'Tyrants of Lothal',
};

/** Marker kinds. edge: sits on a line between spaces. */
export const MARKS = {
  entrance: { label: 'Rebel entrance' },
  deploy: { label: 'Deployment point', colours: true },
  door: { label: 'Door', edge: true, length: 2 },
  wall: { label: 'Mission wall', edge: true, length: 1 },
  terminal: { label: 'Terminal', colours: true, optionalColour: true },
  crate: { label: 'Crate' },
  token: { label: 'Mission token', faction: true, colours: true, optionalColour: true },
  figure: { label: 'Figure' },
  zone: { label: 'Shaded space', colours: true },
  label: { label: 'Room name' },
};

export const newId = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function newMission(patch = {}) {
  const now = new Date().toISOString();
  return {
    format: FORMAT, version: VERSION, kind: 'mission', id: newId('m'),
    title: '', author: '', type: 'side', summary: '', period: '', notes: '', playtested: false,
    map: { tiles: [], marks: [] },
    setup: { initial: [], reserved: [], open: 0, special: '' },
    briefing: { story: '', rules: '' },
    events: [],
    endings: [
      { id: newId('e'), result: 'rebel', when: '', story: '', rules: '', next: '' },
      { id: newId('e'), result: 'imperial', when: 'At the end of Round 6 or when all heroes are wounded', story: '', rules: '- The Imperial player receives 2 influence.', next: '' },
    ],
    rewards: '- Each player receives 1 XP. Heroes receive 100 credits per hero. The Imperial player receives 1 influence.',
    created: now, updated: now,
    ...patch,
  };
}

// The slots of the official core campaign log.
const CORE_LOG = [
  ['introduction', 'Introduction', 2, '1'], ['side', 'Side mission', 2, '1'], ['story', 'Story mission 1', 3, '1'],
  ['side', 'Side mission', 3, '1 and 2'], ['story', 'Story mission 2', 4, '2'], ['side', 'Side mission', 4, '2'],
  ['side', 'Side mission', 4, '2 and 3'], ['story', 'Story mission 3', 5, '3'], ['side', 'Side mission', 5, '3'],
  ['story', 'Story mission 4', 6, '3'], ['finale', 'Finale', 6, ''],
];
export const defaultLog = () => CORE_LOG.map(([type, label, threat, tier]) => ({
  id: newId('s'), type, label, threat,
  rebel: tier ? `Tier ${tier} items, spend XP` : '', imperial: tier ? 'Agenda, spend XP' : '',
  mission: '', note: type === 'side' ? 'Draw any official side mission' : '',
}));

export function newCampaign(patch = {}) {
  const now = new Date().toISOString();
  return {
    format: FORMAT, version: VERSION, kind: 'campaign', id: newId('c'),
    title: '', author: '', summary: '', intro: '', period: '', rules: '', playtested: false,
    log: defaultLog(), missions: [],
    created: now, updated: now,
    ...patch,
  };
}

const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const num = (v, d = 0) => (Number.isFinite(+v) ? Math.round(+v) : d);
const list = (v) => (Array.isArray(v) ? v : []);

/** Fill in anything missing so an imported file is safe to draw. */
export function normaliseMission(m = {}) {
  const base = newMission();
  const sec = (s = {}) => ({ story: str(s.story), rules: str(s.rules) });
  return {
    ...base,
    id: str(m.id) || base.id,
    title: str(m.title), author: str(m.author), type: str(m.type) || 'side', summary: str(m.summary),
    period: str(m.period), notes: str(m.notes), playtested: !!m.playtested,
    map: {
      tiles: list(m.map && m.map.tiles).filter((t) => t && TILES[t.t]).map((t) => ({
        t: t.t, s: t.s === 'b' ? 'b' : 'a', x: num(t.x), y: num(t.y), r: ((num(t.r) % 360) + 360) % 360 - (((num(t.r) % 360) + 360) % 90),
      })),
      marks: list(m.map && m.map.marks).filter((k) => k && MARKS[k.k]).map((k) => {
        const out = { k: k.k, x: num(k.x), y: num(k.y) };
        for (const f of ['c', 'f', 'g', 'dir', 'text']) if (k[f]) out[f] = str(k[f]);
        if (k.turn) out.turn = true;
        if (MARKS[k.k].edge) out.dir = k.dir === 'v' ? 'v' : 'h';
        return out;
      }),
    },
    setup: {
      initial: list(m.setup && m.setup.initial).map((g) => ({ g: str(g.g), n: Math.max(1, num(g.n, 1)) })),
      reserved: list(m.setup && m.setup.reserved).map((g) => ({ g: str(g.g), n: Math.max(1, num(g.n, 1)) })),
      open: Math.max(0, num(m.setup && m.setup.open)),
      special: str(m.setup && m.setup.special),
    },
    briefing: sec(m.briefing),
    events: list(m.events).map((e) => ({ name: str(e.name), when: str(e.when), ...sec(e) })),
    endings: (m.endings ? list(m.endings) : base.endings).map((e) => ({
      id: str(e.id) || newId('e'), result: e.result === 'imperial' ? 'imperial' : 'rebel', when: str(e.when), ...sec(e), next: str(e.next),
    })),
    rewards: m.rewards == null ? base.rewards : str(m.rewards),
    created: str(m.created) || base.created,
    updated: str(m.updated) || base.updated,
  };
}

export function normaliseCampaign(c = {}) {
  const base = newCampaign();
  return {
    ...base,
    id: str(c.id) || base.id,
    title: str(c.title), author: str(c.author), summary: str(c.summary), intro: str(c.intro), period: str(c.period),
    rules: str(c.rules), playtested: !!c.playtested,
    log: (c.log ? list(c.log) : base.log).map((s) => ({
      id: str(s.id) || newId('s'), type: str(s.type) || 'story', label: str(s.label), threat: num(s.threat, 2),
      rebel: str(s.rebel), imperial: str(s.imperial), mission: str(s.mission), note: str(s.note),
    })),
    missions: list(c.missions).map(normaliseMission),
    created: str(c.created) || base.created,
    updated: str(c.updated) || base.updated,
  };
}

/** Accepts a single item or a { items: [...] } bundle. Throws with a readable message. */
export function parseFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a JSON file.'); }
  const items = Array.isArray(data.items) ? data.items : [data];
  return items.map((d) => {
    if (!d || d.format !== FORMAT) throw new Error('This file was not made with the Imperial Assault Toolkit.');
    if (d.kind === 'campaign') return normaliseCampaign(d);
    if (d.kind === 'mission') return normaliseMission(d);
    throw new Error('Unknown file type: ' + d.kind);
  });
}

export const slug = (s) => str(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled';

/* ---------- Map geometry ---------- */

function turnMask(mask) {
  const hgt = mask.length;
  const wid = mask[0].length;
  const out = [];
  for (let y = 0; y < wid; y++) {
    let row = '';
    for (let x = 0; x < hgt; x++) row += mask[hgt - 1 - x][y];
    out.push(row);
  }
  return out;
}

/** The spaces a placed tile covers, after turning: { w, h, mask }. */
export function tileShape(p) {
  const side = TILES[p.t].sides[p.s];
  let mask = side.mask;
  for (let i = 0; i < (p.r / 90) % 4; i++) mask = turnMask(mask);
  return { w: mask[0].length, h: mask.length, mask };
}

export function tileCells(p) {
  const { mask } = tileShape(p);
  const out = [];
  mask.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') out.push([p.x + x, p.y + y]); });
  return out;
}

export function floorCells(map) {
  const cells = new Map();
  map.tiles.forEach((p, i) => {
    for (const [x, y] of tileCells(p)) {
      const k = x + ',' + y;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(i);
    }
  });
  return cells;
}

const TURN = { n: 'e', e: 's', s: 'w', w: 'n' };

/** Outside edges of a placed tile: "x,y,side" -> 'T' (tab), 'N' (notch) or '-' (flat). */
export function tileEdges(p) {
  const side = TILES[p.t].sides[p.s];
  let mask = side.mask;
  let edges = [];
  mask.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue;
      for (const [d, dx, dy] of [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]]) {
        if ((mask[y + dy] || '')[x + dx] !== '#') edges.push([x, y, d, side.join[`${x},${y},${d}`] || '-']);
      }
    }
  });
  for (let i = 0; i < (p.r / 90) % 4; i++) {
    const hgt = mask.length;
    edges = edges.map(([x, y, d, j]) => [hgt - 1 - y, x, TURN[d], j]);
    mask = turnMask(mask);
  }
  return new Map(edges.map(([x, y, d, j]) => [`${p.x + x},${p.y + y},${d}`, j]));
}

/** Edges where two tiles touch but could not be put together on a table. */
export function badJoins(map) {
  const all = map.tiles.map(tileEdges);
  const out = [];
  for (let i = 0; i < all.length; i++) {
    for (const [key, kind] of all[i]) {
      const [x, y, d] = key.split(',');
      if (d !== 'e' && d !== 's') continue;
      const other = `${+x + (d === 'e')},${+y + (d === 's')},${d === 'e' ? 'w' : 'n'}`;
      for (let j = 0; j < all.length; j++) {
        if (j === i || !all[j].has(other)) continue;
        const pair = [kind, all[j].get(other)].sort().join('');
        if (pair !== '--' && pair !== 'NT') out.push({ x: +x, y: +y, d, a: i, b: j });
      }
    }
  }
  return out;
}

/** Footprint of a mark in spaces: [w, h]. */
export function markSize(k) {
  if (MARKS[k.k].edge) return k.dir === 'v' ? [0, MARKS[k.k].length] : [MARKS[k.k].length, 0];
  if (k.k === 'figure') {
    const sq = (GROUPS[k.g] && GROUPS[k.g].squares) || 1;
    const size = sq === 2 ? [1, 2] : sq === 4 ? [2, 2] : sq === 6 ? [2, 3] : [1, 1];
    return k.turn ? [size[1], size[0]] : size;
  }
  return [1, 1];
}

export function bounds(map) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
  for (const p of map.tiles) { const s = tileShape(p); add(p.x, p.y, s.w, s.h); }
  for (const k of map.marks) { const [w, h] = markSize(k); add(k.x, k.y, w, h); }
  if (x0 === Infinity) return { x: 0, y: 0, w: 8, h: 6 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/* ---------- Summaries ---------- */

export const groupName = (id) => {
  const g = GROUPS[id];
  if (!g) return id;
  return g.name + (g.desc && g.unique ? ` (${g.desc})` : '');
};

/** Tile list as the books print it: "01A, 36B(2)", grouped by box. */
export function tileList(map) {
  const by = {};
  for (const p of map.tiles) {
    const t = TILES[p.t];
    const key = String(t.n).padStart(2, '0') + p.s.toUpperCase();
    by[t.box] = by[t.box] || {};
    by[t.box][key] = (by[t.box][key] || 0) + 1;
  }
  return Object.keys(BOX_NAMES).filter((b) => by[b]).map((b) => [BOX_NAMES[b],
    Object.keys(by[b]).sort().map((k) => k + (by[b][k] > 1 ? `(${by[b][k]})` : '')).join(', ')]);
}

/** Every product needed to set a mission up. */
export function productsNeeded(m) {
  const out = new Set();
  for (const p of m.map.tiles) out.add(BOX_NAMES[TILES[p.t].box]);
  const groups = [...m.setup.initial, ...m.setup.reserved].map((g) => g.g).concat(m.map.marks.filter((k) => k.k === 'figure').map((k) => k.g));
  for (const id of groups) if (GROUPS[id] && GROUPS[id].product) out.add(GROUPS[id].product);
  const order = Object.values(BOX_NAMES);
  return [...out].sort((a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99) || a.localeCompare(b));
}

export function eventSummary(m) {
  return {
    events: m.events.filter((e) => e.when || e.name).map((e) => [e.when || 'When triggered', e.name || 'Event']),
    endings: m.endings.filter((e) => e.when).map((e) => [e.when, 'End of mission']),
  };
}
