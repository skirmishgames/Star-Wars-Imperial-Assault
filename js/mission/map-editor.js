// The map tab of the mission editor: place tiles and tokens on a grid.
import { h, toast } from '../ui.js?v=c825ec9277';
import { TILES, GROUPS, LAYOUTS } from '../data/editor.js?v=c825ec9277';
import { MARKS, COLOURS, FACTIONS, BOX_NAMES, tileShape, tileCells, floorCells, markSize, bounds, groupName, badJoins } from './model.js?v=c825ec9277';
import { drawMap, loadMapArt, markIcon } from './render-map.js?v=c825ec9277';

const PALETTE = ['entrance', 'deploy', 'door', 'figure', 'token', 'terminal', 'crate', 'wall', 'zone', 'label'];
let lastBox = 'core';

export function mapEditor(mission, changed) {
  const map = mission.map;
  const view = { cell: 28, ox: 40, oy: 40 };
  const opts = { deploy: 'red', token: { f: 'neutral', c: '' }, terminal: '', zone: 'red', figure: '', label: 'Atrium' };
  let tool = 'move';
  let sel = null; // { type: 'tile' | 'mark', item }
  const undo = [];
  const snapshot = () => { undo.push(JSON.stringify(map)); if (undo.length > 60) undo.shift(); };

  const canvas = h('canvas', { class: 'map-canvas', tabindex: '0', role: 'application', 'aria-label': 'Mission map. Drag tiles to move them.' });
  const optionBar = h('div', { class: 'tool-options row' });
  const selBar = h('div', { class: 'sel-bar row' });
  const toolBar = h('div', { class: 'mark-palette' });
  const hint = h('p', { class: 'muted small' });

  const commit = () => { changed(); draw(); drawSel(); if (tool === 'figure') drawOptions(); };

  /* ---------- Drawing ---------- */
  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(async () => {
      queued = false;
      await loadMapArt(map);
      paint();
    });
  }
  function paint() {
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr);
    if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const c = view.cell;
    ctx.strokeStyle = 'rgba(140, 150, 180, .2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ((view.ox % c) + c) % c; x < W; x += c) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = ((view.oy % c) + c) % c; y < H; y += c) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.save();
    ctx.translate(view.ox, view.oy);
    drawMap(ctx, map, c);
    // Overlapping spaces show in red.
    ctx.fillStyle = 'rgba(230, 40, 50, .55)';
    for (const [k, v] of floorCells(map)) {
      if (v.length > 1) { const [x, y] = k.split(',').map(Number); ctx.fillRect(x * c, y * c, c, c); }
    }
    // Edges that would not fit together on a table.
    ctx.strokeStyle = '#ff5964';
    ctx.lineWidth = 4;
    for (const j of badJoins(map)) {
      ctx.beginPath();
      if (j.d === 'e') { ctx.moveTo((j.x + 1) * c, j.y * c); ctx.lineTo((j.x + 1) * c, (j.y + 1) * c); }
      else { ctx.moveTo(j.x * c, (j.y + 1) * c); ctx.lineTo((j.x + 1) * c, (j.y + 1) * c); }
      ctx.stroke();
    }
    if (sel) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      const [w, hh] = sel.type === 'tile' ? [tileShape(sel.item).w, tileShape(sel.item).h] : markSize(sel.item);
      ctx.strokeRect(sel.item.x * c - (w ? 0 : 5), sel.item.y * c - (hh ? 0 : 5), w * c || 10, hh * c || 10);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function fit() {
    const b = bounds(map);
    const W = canvas.clientWidth || 600;
    const H = canvas.clientHeight || 400;
    view.cell = Math.max(10, Math.min(56, Math.floor(Math.min((W - 30) / b.w, (H - 30) / b.h))));
    view.ox = (W - b.w * view.cell) / 2 - b.x * view.cell;
    view.oy = (H - b.h * view.cell) / 2 - b.y * view.cell;
    draw();
  }
  function zoom(factor, cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2) {
    const next = Math.max(8, Math.min(96, view.cell * factor));
    const k = next / view.cell;
    view.ox = cx - (cx - view.ox) * k;
    view.oy = cy - (cy - view.oy) * k;
    view.cell = next;
    draw();
  }

  /* ---------- Hit testing and placing ---------- */
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const world = ([x, y]) => [(x - view.ox) / view.cell, (y - view.oy) / view.cell];

  function hit([wx, wy]) {
    for (let i = map.marks.length - 1; i >= 0; i--) {
      const k = map.marks[i];
      const [w, hh] = markSize(k);
      const pad = 0.22;
      const inX = w ? wx >= k.x && wx < k.x + w : Math.abs(wx - k.x) <= pad;
      const inY = hh ? wy >= k.y && wy < k.y + hh : Math.abs(wy - k.y) <= pad;
      if (inX && inY) return { type: 'mark', item: k };
    }
    const cx = Math.floor(wx);
    const cy = Math.floor(wy);
    for (let i = map.tiles.length - 1; i >= 0; i--) {
      if (tileCells(map.tiles[i]).some(([x, y]) => x === cx && y === cy)) return { type: 'tile', item: map.tiles[i] };
    }
    return null;
  }

  function place([wx, wy]) {
    const x = Math.floor(wx);
    const y = Math.floor(wy);
    const def = MARKS[tool];
    const mark = { k: tool, x, y };
    if (def.edge) {
      const fx = wx - x;
      const fy = wy - y;
      const d = [[fy, 'h', 0], [1 - fy, 'h', 1], [fx, 'v', 0], [1 - fx, 'v', 1]].sort((a, b) => a[0] - b[0])[0];
      mark.dir = d[1];
      if (d[1] === 'h') { mark.y = y + d[2]; if (def.length === 2 && fx < 0.5) mark.x = x - 1; }
      else { mark.x = x + d[2]; if (def.length === 2 && fy < 0.5) mark.y = y - 1; }
    }
    if (tool === 'deploy') mark.c = opts.deploy;
    if (tool === 'zone') mark.c = opts.zone;
    if (tool === 'terminal' && opts.terminal) mark.c = opts.terminal;
    if (tool === 'token') { mark.f = opts.token.f; if (opts.token.c) mark.c = opts.token.c; }
    if (tool === 'label') mark.text = opts.label.trim() || 'Room';
    if (tool === 'figure') {
      if (!opts.figure) { toast('Pick which figure to place first.'); return; }
      mark.g = opts.figure;
    }
    snapshot();
    map.marks.push(mark);
    sel = null;
    commit();
  }

  /* ---------- Pointer handling ---------- */
  const pointers = new Map();
  let drag = null;
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      drag = null;
      return;
    }
    const p = local(e);
    const found = tool === 'move' ? hit(world(p)) : null;
    drag = { start: p, last: p, moved: false, found };
    if (tool === 'move') {
      sel = found;
      if (found) Object.assign(drag, { ix: found.item.x, iy: found.item.y });
      drawSel();
      draw();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = d;
      return;
    }
    if (!drag) return;
    if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 6) return;
    drag.moved = true;
    if (drag.found) {
      const nx = drag.ix + Math.round((p[0] - drag.start[0]) / view.cell);
      const ny = drag.iy + Math.round((p[1] - drag.start[1]) / view.cell);
      if (nx !== drag.found.item.x || ny !== drag.found.item.y) {
        if (!drag.saved) { snapshot(); drag.saved = true; }
        drag.found.item.x = nx;
        drag.found.item.y = ny;
        draw();
      }
    } else {
      view.ox += p[0] - drag.last[0];
      view.oy += p[1] - drag.last[1];
      draw();
    }
    drag.last = p;
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    pinch = 0;
    if (!drag) return;
    if (e.type === 'pointerup' && tool !== 'move' && !drag.moved) place(world(drag.start));
    else if (drag.saved) commit();
    drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = local(e); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step && sel) { e.preventDefault(); snapshot(); sel.item.x += step[0]; sel.item.y += step[1]; commit(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); remove(); }
    else if (e.key.toLowerCase() === 'r' && sel) rotate();
    else if (e.key.toLowerCase() === 'f' && sel) flip();
    else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undoLast(); }
    else if (e.key === 'Escape') setTool('move');
  });

  /* ---------- Selection actions ---------- */
  function rotate() {
    if (!sel) return;
    snapshot();
    const it = sel.item;
    if (sel.type === 'tile') {
      const before = tileShape(it);
      it.r = (it.r + 90) % 360;
      const after = tileShape(it);
      it.x += Math.trunc((before.w - after.w) / 2);
      it.y += Math.trunc((before.h - after.h) / 2);
    } else if (MARKS[it.k].edge) it.dir = it.dir === 'h' ? 'v' : 'h';
    else if (it.k === 'figure') it.turn = !it.turn;
    commit();
  }
  function flip() {
    if (!sel || sel.type !== 'tile') return;
    snapshot();
    sel.item.s = sel.item.s === 'a' ? 'b' : 'a';
    commit();
  }
  function remove() {
    if (!sel) return;
    snapshot();
    const list = sel.type === 'tile' ? map.tiles : map.marks;
    list.splice(list.indexOf(sel.item), 1);
    sel = null;
    commit();
  }
  function copy() {
    if (!sel) return;
    if (sel.type === 'tile') { addTile(sel.item.t, sel.item.s, sel.item.r); return; }
    snapshot();
    const item = { ...sel.item, x: sel.item.x + 1 };
    map.marks.push(item);
    sel = { type: 'mark', item };
    commit();
  }
  function undoLast() {
    const prev = undo.pop();
    if (!prev) return;
    const old = JSON.parse(prev);
    map.tiles = old.tiles;
    map.marks = old.marks;
    sel = null;
    commit();
  }

  function drawSel() {
    selBar.replaceChildren(...(sel ? [
      h('strong', {}, sel.type === 'tile' ? `${TILES[sel.item.t].name}${sel.item.s.toUpperCase()}`
        : sel.item.k === 'figure' ? groupName(sel.item.g) : MARKS[sel.item.k].label),
      btn('Rotate', rotate),
      sel.type === 'tile' ? btn('Flip side', flip) : null,
      btn('Copy', copy),
      btn('Delete', remove),
    ].filter(Boolean) : [h('span', { class: 'muted small' }, map.tiles.length ? 'Tap a tile or token to select it. Drag empty space to move the view. Red lines mark edges that will not fit together.' : 'Start with "Add tile".')]));
  }
  const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn small ' + cls, onclick }, label);

  /* ---------- Palette ---------- */
  function setTool(t) {
    tool = t;
    sel = null;
    drawTools();
    drawOptions();
    drawSel();
    draw();
  }
  function drawTools() {
    const item = (id, label, icon) => h('button', { type: 'button', class: 'mark-btn' + (tool === id ? ' on' : ''), 'aria-pressed': tool === id ? 'true' : 'false',
      onclick: () => setTool(tool === id && id !== 'move' ? 'move' : id) }, icon, h('span', {}, label));
    toolBar.replaceChildren(
      item('move', 'Move', h('span', { class: 'move-ico', 'aria-hidden': 'true' }, '✥')),
      ...PALETTE.map((k) => item(k, MARKS[k].label, markIcon({ k, c: 'red', f: 'neutral', g: 'stormtrooper' }))));
  }

  const select = (value, list, onchange, label) => h('label', { class: 'inline-field' }, label,
    h('select', { onchange: (e) => onchange(e.target.value) }, list.map(([v, l]) => h('option', { value: v, selected: v === value }, l))));

  function figureChoices() {
    const wanted = {};
    for (const g of [...mission.setup.initial, ...mission.setup.reserved]) {
      if (GROUPS[g.g]) wanted[g.g] = (wanted[g.g] || 0) + g.n * GROUPS[g.g].size;
    }
    const placed = {};
    for (const k of map.marks) if (k.k === 'figure') placed[k.g] = (placed[k.g] || 0) + 1;
    return { wanted, placed };
  }

  function drawOptions() {
    const colours = COLOURS;
    const none = [['', 'None']];
    const kids = [];
    hint.textContent = tool === 'move' ? '' : `Tap the map to place: ${MARKS[tool].label.toLowerCase()}. Tap Move when you are done.`;
    if (tool === 'deploy') kids.push(select(opts.deploy, colours, (v) => { opts.deploy = v; }, 'Colour'));
    if (tool === 'zone') kids.push(select(opts.zone, colours, (v) => { opts.zone = v; }, 'Colour'));
    if (tool === 'terminal') kids.push(select(opts.terminal, none.concat(colours), (v) => { opts.terminal = v; }, 'Colour'));
    if (tool === 'token') {
      kids.push(select(opts.token.f, FACTIONS, (v) => { opts.token.f = v; }, 'Token'),
        select(opts.token.c, none.concat(colours), (v) => { opts.token.c = v; }, 'Ring'));
    }
    if (tool === 'label') {
      kids.push(h('label', { class: 'inline-field' }, 'Name', h('input', { type: 'text', value: opts.label, maxlength: 30, oninput: (e) => { opts.label = e.target.value; } })));
    }
    if (tool === 'figure') {
      const { wanted, placed } = figureChoices();
      const mine = Object.keys(wanted);
      if (!opts.figure) opts.figure = mine.find((g) => (placed[g] || 0) < wanted[g]) || mine[0] || 'stormtrooper';
      const label = (g) => `${groupName(g)}${GROUPS[g].elite && !GROUPS[g].unique ? ' (elite)' : ''}${wanted[g] ? ` ${placed[g] || 0}/${wanted[g]}` : ''}`;
      kids.push(h('label', { class: 'inline-field' }, 'Figure', h('select', { onchange: (e) => { opts.figure = e.target.value; } },
        mine.length ? h('optgroup', { label: 'In this mission' }, mine.map((g) => h('option', { value: g, selected: g === opts.figure }, label(g)))) : null,
        h('optgroup', { label: 'All cards' }, Object.keys(GROUPS).filter((g) => !wanted[g]).map((g) => h('option', { value: g, selected: g === opts.figure }, label(g)))))));
    }
    optionBar.replaceChildren(...kids);
  }

  /* ---------- Tiles ---------- */
  function freeSpot(t, s, r) {
    const W = canvas.clientWidth || 600;
    const H = canvas.clientHeight || 400;
    const shape = tileShape({ t, s, r, x: 0, y: 0 });
    const cx = Math.round((W / 2 - view.ox) / view.cell - shape.w / 2);
    const cy = Math.round((H / 2 - view.oy) / view.cell - shape.h / 2);
    const taken = floorCells(map);
    if (!taken.size) return [cx, cy];
    for (let d = 0; d < 40; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
          if (tileCells({ t, s, r, x: cx + dx, y: cy + dy }).every(([x, y]) => !taken.has(`${x},${y}`))) return [cx + dx, cy + dy];
        }
      }
    }
    return [cx, cy];
  }
  function addTile(t, s, r = 0) {
    snapshot();
    const [x, y] = freeSpot(t, s, r);
    const item = { t, s, x, y, r };
    map.tiles.push(item);
    sel = { type: 'tile', item };
    if (tool !== 'move') { tool = 'move'; drawTools(); drawOptions(); }
    commit();
    const max = TILES[t].copies;
    if (map.tiles.filter((p) => p.t === t).length > max) toast(`${BOX_NAMES[TILES[t].box]} only has ${max} of tile ${TILES[t].name}.`);
  }

  const dialog = h('dialog', { class: 'picker' });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  function openPicker() {
    let side = 'a';
    const grid = h('div', { class: 'tile-grid' });
    const chips = h('div', { class: 'chip-group' });
    const render = () => {
      chips.replaceChildren(...Object.entries(BOX_NAMES).map(([id, name]) => h('button', { type: 'button', class: 'chip' + (lastBox === id ? ' on' : ''),
        onclick: () => { lastBox = id; render(); } }, name)),
      h('button', { type: 'button', class: 'chip side-chip', onclick: () => { side = side === 'a' ? 'b' : 'a'; render(); } }, `Showing side ${side.toUpperCase()}. Flip`));
      grid.replaceChildren(...Object.entries(TILES).filter(([, t]) => t.box === lastBox).sort((a, b) => a[1].n - b[1].n).map(([id, t]) => {
        const used = map.tiles.filter((p) => p.t === id).length;
        return h('button', { type: 'button', class: 'tile-pick' + (used >= t.copies ? ' used' : ''), onclick: () => { dialog.close(); addTile(id, side); } },
          h('img', { src: `assets/tiles/${id}${side}.webp`, alt: '', loading: 'lazy' }),
          h('span', {}, `${String(t.n).padStart(2, '0')}${side.toUpperCase()}${used ? ` (${used}/${t.copies})` : ''}`));
      }));
    };
    render();
    dialog.replaceChildren(h('div', { class: 'picker-head' }, h('h2', {}, 'Add a tile'), btn('Close', () => dialog.close())), chips, grid);
    dialog.showModal();
  }

  function loadLayout(name) {
    const layout = LAYOUTS[name];
    if (!layout) return;
    if (map.tiles.length && !window.confirm(`Replace your map with the tiles from "${name}"? Undo brings it back.`)) return;
    snapshot();
    // Hidden sections are left out: they are revealed on top of the main map.
    map.tiles = layout.tiles.filter((p) => !p[5]).map(([t, s, x, y, r]) => ({ t, s, x, y, r }));
    map.marks = [];
    sel = null;
    commit();
    fit();
  }
  const layoutSelect = h('select', { class: 'layout-select', 'aria-label': 'Start from an official map layout', onchange: (e) => { loadLayout(e.target.value); e.target.value = ''; } },
    h('option', { value: '' }, 'Start from an official layout'),
    [['campaign', 'Campaign missions'], ['skirmish', 'Skirmish maps'], ['raid', 'Raids']].map(([g, label]) => h('optgroup', { label },
      Object.keys(LAYOUTS).filter((n) => LAYOUTS[n].group === g).map((n) => h('option', { value: n }, n)))));

  const el = h('div', { class: 'map-editor' },
    h('div', { class: 'row map-actions' },
      btn('+ Add tile', openPicker, 'primary'), layoutSelect,
      h('span', { class: 'spacer' }),
      btn('Undo', undoLast),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Zoom out', onclick: () => zoom(1 / 1.25) }, '−'),
      h('button', { type: 'button', class: 'btn small', 'aria-label': 'Zoom in', onclick: () => zoom(1.25) }, '+'),
      btn('Fit', fit)),
    toolBar, optionBar, hint,
    h('div', { class: 'canvas-wrap' }, canvas),
    selBar, dialog);

  drawTools();
  drawOptions();
  drawSel();
  new ResizeObserver(() => draw()).observe(canvas);
  // Fit once the canvas has a size.
  requestAnimationFrame(() => fit());
  return el;
}
