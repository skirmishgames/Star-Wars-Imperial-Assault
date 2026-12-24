// Draws a mission map on a canvas: tile art first, then tokens and figures.
import { TILES, GROUPS } from '../data/editor.js?v=c825ec9277';
import { tileShape, markSize, bounds, MARKS } from './model.js?v=c825ec9277';

export const SQ = 64; // pixels per space in the tile art
const INK = { red: '#c62f36', yellow: '#e2b020', green: '#2f9150', blue: '#2f6fc4' };

const images = new Map();
const ready = new Map();
function loadImage(src) {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => { ready.set(src, im); resolve(im); };
      im.onerror = () => { images.delete(src); reject(new Error('Could not load ' + src)); };
      im.src = src;
    }));
  }
  return images.get(src);
}
const tileSrc = (id, side) => `assets/tiles/${id}${side}.webp`;
export const tileImage = (id, side) => loadImage(tileSrc(id, side));

/** The picture for a mark: a scan of the official token, or the figure's card art. */
function markSrc(k) {
  const file = (name) => `assets/markers/${name}.webp`;
  if (k.k === 'entrance' || k.k === 'terminal' || k.k === 'crate' || k.k === 'door') return file(k.k);
  if (k.k === 'deploy') return file(`deploy-${k.c || 'red'}`);
  if (k.k === 'token') return file(k.c ? `${k.f || 'neutral'}-${k.c}` : k.f || 'neutral');
  if (k.k === 'figure' && GROUPS[k.g]?.art) return `assets/figures/${GROUPS[k.g].art[0]}.webp`;
  return null;
}
const loadMark = (k) => { const src = markSrc(k); return src ? loadImage(src).catch(() => null) : null; };

export async function loadMapArt(map) {
  await Promise.all([...map.tiles.map((p) => tileImage(p.t, p.s).catch(() => null)), ...map.marks.map(loadMark)]);
  if (document.fonts) await Promise.all([document.fonts.load('700 30px "Saira Condensed"'), document.fonts.load('30px IASymbols')]).catch(() => null);
}

export function drawTile(ctx, p, cell) {
  const im = ready.get(tileSrc(p.t, p.s));
  const side = TILES[p.t].sides[p.s];
  const shape = tileShape(p);
  const k = cell / SQ;
  if (!im) {
    ctx.fillStyle = '#39415a';
    ctx.fillRect(p.x * cell, p.y * cell, shape.w * cell, shape.h * cell);
    return;
  }
  ctx.save();
  // The art is symmetric about the grid's centre, connector tabs included.
  ctx.translate((p.x + shape.w / 2) * cell, (p.y + shape.h / 2) * cell);
  ctx.rotate((p.r * Math.PI) / 180);
  ctx.drawImage(im, (-(side.w * SQ) / 2 - side.mx) * k, (-(side.h * SQ) / 2 - side.my) * k, im.width * k, im.height * k);
  ctx.restore();
}

export function initials(name) {
  const clean = name.replace(/\(.*?\)/g, '').replace(/[^A-Za-z0-9 -]/g, '').trim();
  const words = clean.split(/[\s-]+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour = '#fff', family = '"Saira Condensed", "Arial Narrow", sans-serif', weight = 700) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}
export function drawMark(ctx, k, cell) {
  const x = k.x * cell;
  const y = k.y * cell;
  const c = cell;
  const [wu, hu] = markSize(k);
  const w = wu * c;
  const h = hu * c;
  ctx.save();
  ctx.lineJoin = 'round';
  const art = ready.get(markSrc(k));
  // A token drawn at `size` spaces across, centred on its space.
  const token = (size) => {
    if (!art) return;
    const s = (size * c) / Math.max(art.width, art.height);
    ctx.drawImage(art, x + (c - art.width * s) / 2, y + (c - art.height * s) / 2, art.width * s, art.height * s);
  };
  if (k.k === 'door') {
    // The door art stands upright and covers two spaces.
    const len = MARKS.door.length * c;
    if (art) {
      const t = (len * art.width) / art.height;
      ctx.translate(x, y);
      if (k.dir !== 'v') ctx.rotate(-Math.PI / 2);
      ctx.drawImage(art, -t / 2, 0, t, len);
    }
  } else if (k.k === 'wall') {
    const len = MARKS.wall.length * c;
    const t = c * 0.14;
    const [rx, ry, rw, rh] = k.dir === 'v' ? [x - t / 2, y, t, len] : [x, y - t / 2, len, t];
    ctx.fillStyle = '#3d9be9';
    ctx.fillRect(rx, ry, rw, rh);
  } else if (k.k === 'zone') {
    ctx.fillStyle = INK[k.c || 'red'];
    ctx.globalAlpha = 0.38;
    ctx.fillRect(x, y, c, c);
    ctx.globalAlpha = 1;
  } else if (k.k === 'label') {
    ctx.font = `700 ${c * 0.42}px "Saira Condensed", "Arial Narrow", sans-serif`;
    const str = (k.text || 'Room').toUpperCase();
    const tw = ctx.measureText(str).width + c * 0.24;
    ctx.fillStyle = 'rgba(12, 16, 28, .82)';
    roundRect(ctx, x + c / 2 - tw / 2, y + c * 0.2, tw, c * 0.6, c * 0.08);
    ctx.fill();
    text(ctx, str, x + c / 2, y + c * 0.52, c * 0.42);
  } else if (k.k === 'deploy' || k.k === 'entrance') {
    token(0.96);
  } else if (k.k === 'terminal') {
    token(0.92);
    if (k.c) {
      // The game's terminals are grey. A coloured dot tells two apart.
      ctx.beginPath();
      ctx.arc(x + c * 0.8, y + c * 0.8, c * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = INK[k.c];
      ctx.fill();
      ctx.lineWidth = c * 0.04;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  } else if (k.k === 'crate') {
    token(0.84);
  } else if (k.k === 'token') {
    token(0.82);
  } else if (k.k === 'figure') {
    const g = GROUPS[k.g];
    const pad = c * 0.07;
    const bw = w - pad * 2;
    const bh = h - pad * 2;
    // Small figures are round, large ones are rounded rectangles.
    const radius = wu === 1 && hu === 1 ? bw / 2 : c * 0.3;
    roundRect(ctx, x + pad, y + pad, bw, bh, radius);
    ctx.fillStyle = !g ? '#555' : g.side === 'Rebel' ? '#1d3f73' : g.side === 'Mercenary' ? '#27442f' : '#1b1f29';
    ctx.fill();
    if (art && g?.art) {
      const [, fx, fy, size] = g.art;
      // A square of `size` around the head, widened to the shape of the base and kept inside the art.
      // The card's banner covers the bottom of the art window, so the crop stops above it.
      const top = art.height * 0.04;
      const usable = art.height * 0.8;
      let sh = size * art.height * Math.max(1, Math.max(wu, hu) * 0.6);
      let sw = (sh * bw) / bh;
      const shrink = Math.min(1, art.width / sw, usable / sh);
      sw *= shrink;
      sh *= shrink;
      const sx = Math.min(Math.max(fx * art.width - sw / 2, 0), art.width - sw);
      const sy = Math.min(Math.max(fy * art.height - sh / 2, top), top + usable - sh);
      ctx.save();
      ctx.clip();
      ctx.drawImage(art, sx, sy, sw, sh, x + pad, y + pad, bw, bh);
      ctx.restore();
    } else {
      text(ctx, initials(g ? g.name : '?'), x + w / 2, y + h / 2 + c * 0.02, c * 0.38);
    }
    roundRect(ctx, x + pad, y + pad, bw, bh, radius);
    ctx.lineWidth = c * 0.1;
    ctx.strokeStyle = g && g.elite ? '#d8232f' : '#c3c9d4';
    ctx.stroke();
    ctx.lineWidth = c * 0.025;
    ctx.strokeStyle = '#161b27';
    roundRect(ctx, x + pad - c * 0.05, y + pad - c * 0.05, bw + c * 0.1, bh + c * 0.1, radius + c * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMap(ctx, map, cell) {
  for (const p of map.tiles) drawTile(ctx, p, cell);
  const order = ['zone', 'wall', 'door', 'deploy', 'entrance', 'terminal', 'crate', 'token', 'figure', 'label'];
  for (const kind of order) for (const k of map.marks) if (k.k === kind) drawMark(ctx, k, cell);
}

/** The finished map cropped to its contents, as a canvas. */
export async function mapCanvas(map, cell = SQ) {
  await loadMapArt(map);
  const b = bounds(map);
  const margin = cell / 4;
  const canvas = document.createElement('canvas');
  canvas.width = b.w * cell + margin * 2;
  canvas.height = b.h * cell + margin * 2;
  const ctx = canvas.getContext('2d');
  ctx.translate(margin - b.x * cell, margin - b.y * cell);
  drawMap(ctx, map, cell);
  return canvas;
}

/** A small picture of one mark kind, for buttons and legends. */
export function markIcon(mark, size = 34) {
  const canvas = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = size * dpr;
  canvas.style.width = canvas.style.height = size + 'px';
  const draw = () => {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const def = MARKS[mark.k];
    if (def.edge) {
      const c = size / (def.length + 0.3);
      drawMark(ctx, { ...mark, x: 0.15, y: size / c / 2, dir: 'h' }, c);
    } else if (mark.k === 'figure') {
      const [w, h] = markSize({ ...mark, x: 0, y: 0 });
      const c = size / Math.max(w, h);
      drawMark(ctx, { ...mark, x: (Math.max(w, h) - w) / 2, y: (Math.max(w, h) - h) / 2 }, c);
    } else if (mark.k === 'label') {
      ctx.fillStyle = '#1b2133';
      ctx.fillRect(0, size * 0.2, size, size * 0.6);
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${size * 0.36}px "Saira Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ROOM', size / 2, size * 0.52);
    } else {
      drawMark(ctx, { ...mark, x: 0, y: 0 }, size);
    }
  };
  draw();
  loadMark(mark)?.then(draw);
  return canvas;
}
