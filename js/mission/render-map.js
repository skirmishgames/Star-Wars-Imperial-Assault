// Draws a mission map on a canvas: tile art first, then tokens and figures.
import { TILES, GROUPS } from '../data/editor.js?v=60dd763d39';
import { tileShape, markSize, bounds, MARKS } from './model.js?v=60dd763d39';

export const SQ = 64; // pixels per space in the tile art
const INK = { red: '#c62f36', yellow: '#e2b020', green: '#2f9150', blue: '#2f6fc4' };

const images = new Map();
export function tileImage(id, side) {
  const key = id + side;
  if (!images.has(key)) {
    images.set(key, new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => { images.delete(key); reject(new Error('Could not load tile ' + key)); };
      im.src = `assets/tiles/${key}.webp`;
    }).then((im) => { ready.set(key, im); return im; }));
  }
  return images.get(key);
}
const ready = new Map();

export async function loadMapArt(map) {
  await Promise.all(map.tiles.map((p) => tileImage(p.t, p.s).catch(() => null)));
  if (document.fonts) await Promise.all([document.fonts.load('700 30px "Saira Condensed"'), document.fonts.load('30px IASymbols')]).catch(() => null);
}

export function drawTile(ctx, p, cell) {
  const im = ready.get(p.t + p.s);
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
const symbol = (ctx, ch, x, y, size, colour) => text(ctx, ch, x, y, size, colour, 'IASymbols', 400);

export function drawMark(ctx, k, cell) {
  const x = k.x * cell;
  const y = k.y * cell;
  const c = cell;
  const [wu, hu] = markSize(k);
  const w = wu * c;
  const h = hu * c;
  ctx.save();
  ctx.lineJoin = 'round';
  if (k.k === 'door' || k.k === 'wall') {
    const len = MARKS[k.k].length * c;
    const t = k.k === 'door' ? c * 0.24 : c * 0.14;
    const [rx, ry, rw, rh] = k.dir === 'v' ? [x - t / 2, y, t, len] : [x, y - t / 2, len, t];
    if (k.k === 'wall') {
      ctx.fillStyle = '#3d9be9';
      ctx.fillRect(rx, ry, rw, rh);
    } else {
      roundRect(ctx, rx, ry, rw, rh, t / 3);
      ctx.fillStyle = '#d9dee8';
      ctx.fill();
      ctx.lineWidth = c * 0.05;
      ctx.strokeStyle = '#161b27';
      ctx.stroke();
      ctx.fillStyle = '#c62f36';
      if (k.dir === 'v') ctx.fillRect(x - t / 6, y + len * 0.3, t / 3, len * 0.4);
      else ctx.fillRect(x + len * 0.3, y - t / 6, len * 0.4, t / 3);
    }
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
  } else if (k.k === 'deploy') {
    const cx = x + c / 2;
    const cy = y + c / 2;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 ? c * 0.3 : c * 0.47;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = INK[k.c || 'red'];
    ctx.fill();
    ctx.lineWidth = c * 0.05;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    symbol(ctx, 'U', cx, cy + c * 0.02, c * 0.36, '#fff');
  } else if (k.k === 'entrance') {
    roundRect(ctx, x + c * 0.07, y + c * 0.07, c * 0.86, c * 0.86, c * 0.16);
    ctx.fillStyle = '#16325c';
    ctx.fill();
    ctx.lineWidth = c * 0.07;
    ctx.strokeStyle = '#7fe0a4';
    ctx.stroke();
    symbol(ctx, 'V', x + c / 2, y + c * 0.53, c * 0.55, '#fff');
  } else if (k.k === 'terminal') {
    roundRect(ctx, x + c * 0.1, y + c * 0.1, c * 0.8, c * 0.8, c * 0.1);
    ctx.fillStyle = '#222a3c';
    ctx.fill();
    ctx.lineWidth = c * 0.05;
    ctx.strokeStyle = '#e8ebf1';
    ctx.stroke();
    ctx.fillStyle = k.c ? INK[k.c] : '#8fb8d8';
    ctx.fillRect(x + c * 0.24, y + c * 0.22, c * 0.52, c * 0.32);
    ctx.fillStyle = '#e8ebf1';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + c * (0.26 + i * 0.18), y + c * 0.66, c * 0.12, c * 0.09);
  } else if (k.k === 'crate') {
    roundRect(ctx, x + c * 0.14, y + c * 0.18, c * 0.72, c * 0.64, c * 0.07);
    ctx.fillStyle = '#b9853a';
    ctx.fill();
    ctx.lineWidth = c * 0.06;
    ctx.strokeStyle = '#2a1c08';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + c * 0.14, y + c * 0.42); ctx.lineTo(x + c * 0.86, y + c * 0.42);
    ctx.stroke();
    ctx.fillStyle = '#f4e3b8';
    ctx.fillRect(x + c * 0.42, y + c * 0.36, c * 0.16, c * 0.14);
  } else if (k.k === 'token') {
    const cx = x + c / 2;
    const cy = y + c / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, c * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = k.f === 'rebel' ? '#8e2028' : k.f === 'imperial' ? '#3b414d' : '#d8dbe2';
    ctx.fill();
    ctx.lineWidth = c * 0.09;
    ctx.strokeStyle = k.c ? INK[k.c] : '#fff';
    ctx.stroke();
    symbol(ctx, k.f === 'rebel' ? 'V' : k.f === 'imperial' ? 'U' : 'X', cx, cy + c * 0.02, c * 0.45, k.f === 'neutral' || !k.f ? '#222' : '#fff');
  } else if (k.k === 'figure') {
    const g = GROUPS[k.g];
    const pad = c * 0.08;
    roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, (Math.min(w, h) - pad * 2) / 2);
    ctx.fillStyle = !g ? '#555' : g.side === 'Rebel' ? '#1d3f73' : g.side === 'Mercenary' ? '#27442f' : '#1b1f29';
    ctx.fill();
    ctx.lineWidth = c * 0.1;
    ctx.strokeStyle = g && g.elite ? '#e23b45' : '#aab2c2';
    ctx.stroke();
    text(ctx, initials(g ? g.name : '?'), x + w / 2, y + h / 2 + c * 0.02, c * 0.38);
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
  if (document.fonts) document.fonts.load('20px IASymbols').then(draw).catch(() => null);
  return canvas;
}
