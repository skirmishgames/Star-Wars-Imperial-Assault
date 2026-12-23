// Checks a mission or campaign. Errors stop it going into the library; warnings are worth a look.
import { TILES, GROUPS } from '../data/editor.js?v=60dd763d39';
import { floorCells, markSize, MARKS, BOX_NAMES, groupName, tileShape, badJoins } from './model.js?v=60dd763d39';

export function validateMission(m) {
  const errors = [];
  const warnings = [];
  const err = (s) => errors.push(s);
  const warn = (s) => warnings.push(s);

  if (!m.title.trim()) err('Give the mission a title.');
  if (!m.briefing.story.trim()) err('Write the mission briefing.');
  if (!m.summary.trim()) warn('Add a one-line summary for the library.');

  const cells = floorCells(m.map);
  if (!m.map.tiles.length) err('The map has no tiles.');
  const overlap = [...cells.values()].filter((v) => v.length > 1).length;
  if (overlap) err(`Tiles overlap on ${overlap} space${overlap === 1 ? '' : 's'}.`);

  if (!overlap) {
    const pairs = new Set(badJoins(m.map).map(({ a, b }) => [a, b].map((i) => TILES[m.map.tiles[i].t].name + m.map.tiles[i].s.toUpperCase()).join(' and ')));
    for (const p of pairs) err(`Tiles ${p} cannot join: their edges do not fit together.`);
  }

  // Connected map: flood fill over floor spaces.
  if (cells.size) {
    const seen = new Set();
    const stack = [cells.keys().next().value];
    while (stack.length) {
      const k = stack.pop();
      if (seen.has(k) || !cells.has(k)) continue;
      seen.add(k);
      const [x, y] = k.split(',').map(Number);
      stack.push(`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`);
    }
    if (seen.size < cells.size) warn('The map is in separate pieces. That is only right if your rules say how figures move between them.');
  }

  // Physical tile copies (both sides of a tile share the cardboard).
  const used = {};
  for (const p of m.map.tiles) used[p.t] = (used[p.t] || 0) + 1;
  for (const [t, n] of Object.entries(used)) {
    if (n > TILES[t].copies) err(`Tile ${TILES[t].name} is used ${n} times, but ${BOX_NAMES[TILES[t].box]} has ${TILES[t].copies}.`);
  }

  // Marks must sit on the map.
  const off = [];
  for (const k of m.map.marks) {
    const [w, h] = markSize(k);
    let on;
    if (MARKS[k.k].edge) {
      on = Array.from({ length: MARKS[k.k].length }).some((_, i) => (k.dir === 'v'
        ? cells.has(`${k.x},${k.y + i}`) || cells.has(`${k.x - 1},${k.y + i}`)
        : cells.has(`${k.x + i},${k.y}`) || cells.has(`${k.x + i},${k.y - 1}`)));
    } else if (k.k === 'label') on = true;
    else {
      on = true;
      for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (!cells.has(`${k.x + x},${k.y + y}`)) on = false;
    }
    if (!on) off.push(MARKS[k.k].label.toLowerCase());
  }
  if (off.length) err(`Off the map: ${off.join(', ')}.`);

  const has = (kind) => m.map.marks.some((k) => k.k === kind);
  if (!has('entrance')) err('Mark the Rebel entrance.');
  if (m.setup.open > 0 && !has('deploy')) err('Open groups need at least one deployment point.');
  else if (!has('deploy')) warn('There is no deployment point, so the Imperial player cannot reinforce or deploy.');

  const all = [...m.setup.initial, ...m.setup.reserved];
  for (const g of all) if (!GROUPS[g.g]) err(`Unknown deployment card: ${g.g}.`);
  if (!all.length && !m.setup.open) warn('No Imperial groups are listed.');

  // Initial groups should appear on the map.
  const placed = {};
  for (const k of m.map.marks) if (k.k === 'figure') placed[k.g] = (placed[k.g] || 0) + 1;
  const wanted = {};
  for (const g of m.setup.initial) if (GROUPS[g.g]) wanted[g.g] = (wanted[g.g] || 0) + g.n * GROUPS[g.g].size;
  for (const [g, n] of Object.entries(wanted)) {
    if ((placed[g] || 0) !== n) warn(`${groupName(g)}${GROUPS[g].elite && !GROUPS[g].unique ? ' (elite)' : ''}: ${n} figure${n === 1 ? '' : 's'} listed as initial, ${placed[g] || 0} on the map.`);
  }

  // Are there enough miniatures? Regular and elite cards share sculpts.
  const need = {};
  for (const g of all) {
    const c = GROUPS[g.g];
    if (c) { need[c.name] = need[c.name] || { n: 0, have: 0 }; need[c.name].n += g.n * c.size; need[c.name].have = Math.max(need[c.name].have, c.figures); }
  }
  for (const [name, v] of Object.entries(need)) if (v.have && v.n > v.have) warn(`${name}: ${v.n} figures needed, the published sets hold ${v.have}.`);

  for (const g of m.setup.reserved) {
    const c = GROUPS[g.g];
    const text = [m.setup.special, m.briefing.rules, ...m.events.map((e) => e.rules + e.story), ...m.endings.map((e) => e.rules)].join(' ').toLowerCase();
    if (c && !text.includes(c.name.toLowerCase())) warn(`${c.name} is reserved but no rule ever deploys it.`);
  }

  m.events.forEach((e, i) => {
    if (!e.name.trim() || !e.when.trim()) err(`Event ${i + 1} needs a name and a trigger.`);
    if (!e.rules.trim() && !e.story.trim()) err(`Event "${e.name || i + 1}" is empty.`);
  });

  for (const r of ['rebel', 'imperial']) {
    const side = r === 'rebel' ? 'Rebels' : 'Imperial player';
    const found = m.endings.filter((e) => e.result === r);
    if (!found.length || found.some((e) => !e.when.trim())) err(`Say how the ${side} win${r === 'rebel' ? '' : 's'}.`);
  }
  const triggers = m.endings.map((e) => e.when).concat(m.events.map((e) => e.when), m.briefing.rules).join(' ').toLowerCase();
  if (!/round/.test(triggers)) warn('There is no round limit. Most missions end after a set round.');
  const colours = new Set(m.map.marks.filter((k) => k.k === 'deploy').map((k) => k.c || 'red'));
  const rules = [m.setup.special, m.briefing.rules, ...m.events.map((e) => e.rules)].join(' ').toLowerCase();
  for (const [, c] of rules.matchAll(/\b(red|yellow|green|blue) (?:deployment )?point/g)) {
    if (!colours.has(c)) warn(`The rules name a ${c} point that is not on the map.`);
  }
  // Keep tileShape honest for imported files.
  m.map.tiles.forEach((p) => tileShape(p));
  return { errors, warnings: [...new Set(warnings)] };
}

export function validateCampaign(c) {
  const errors = [];
  const warnings = [];
  if (!c.title.trim()) errors.push('Give the campaign a title.');
  if (!c.summary.trim()) warnings.push('Add a one-line summary for the library.');
  if (!c.intro.trim()) warnings.push('Write the opening text players hear before the first mission.');
  if (!c.missions.length) errors.push('The campaign has no missions.');
  const ids = new Set(c.missions.map((m) => m.id));
  if (ids.size !== c.missions.length) errors.push('Two missions share the same id.');
  const linked = new Set();
  for (const s of c.log) {
    if (s.mission && !ids.has(s.mission)) errors.push(`${s.label}: the mission in this slot is missing.`);
    if (s.mission) linked.add(s.mission);
    if (!s.mission && ['introduction', 'story', 'finale'].includes(s.type) && !s.note.trim()) {
      warnings.push(`${s.label} has no mission or note.`);
    }
  }
  for (const m of c.missions) {
    for (const e of m.endings) {
      if (!e.next) continue;
      if (!ids.has(e.next)) errors.push(`${m.title || 'Untitled'}: an ending points to a missing mission.`);
      linked.add(e.next);
    }
  }
  for (const m of c.missions) {
    if (!linked.has(m.id) && m.type !== 'side' && m.type !== 'agenda') warnings.push(`Nothing leads to "${m.title || 'Untitled'}". Put it in a log slot or link an ending to it.`);
    const r = validateMission(m);
    for (const e of r.errors) errors.push(`${m.title || 'Untitled'}: ${e}`);
    for (const w of r.warnings) warnings.push(`${m.title || 'Untitled'}: ${w}`);
  }
  return { errors, warnings };
}

export const validate = (item) => (item.kind === 'campaign' ? validateCampaign(item) : validateMission(item));
