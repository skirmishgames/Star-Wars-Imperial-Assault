// Canvas renderer for custom cards. Positions are in template pixels (about 300 dpi,
// bleed included), taken from the layout of the Imperial Card Creator Suite by ToTaCe.
import { layoutText, fitLine, DICE } from './markup.js?v=c825ec9277';

export const TEMPLATES = {
  deployment: { w: 731, h: 1108, trim: { x: 32, y: 34, w: 667, h: 1040 }, size: 'standard' },
  upgrade: { w: 731, h: 1108, trim: { x: 32, y: 34, w: 667, h: 1040 }, size: 'standard' },
  command: { w: 544, h: 804, trim: { x: 33, y: 30, w: 479, h: 745 }, size: 'mini' },
  // Loadout cards are mini size, landscape and printed on both sides. No bleed, like the IACP files.
  loadout: { w: 744, h: 484, trim: { x: 0, y: 0, w: 744, h: 484 }, size: 'mini', landscape: true },
};

const TITLE = 'Saira Condensed';
const BODY = 'Crimson Pro';
const SYM = 'IASymbols';
const F_TITLE = { family: TITLE, regWeight: 400, boldWeight: 700, sym: SYM };
const F_BODY = { family: BODY, regWeight: 500, boldWeight: 700, sym: SYM };

const imgCache = new Map();
export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((res, rej) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im);
      im.onerror = () => { imgCache.delete(src); rej(new Error('Could not load ' + src.slice(0, 80))); };
      im.src = src;
    }));
  }
  return imgCache.get(src);
}

let fontsReady = null;
export function loadFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all([
      `400 20px "${TITLE}"`, `700 20px "${TITLE}"`, `800 20px "${TITLE}"`, `italic 400 20px "${TITLE}"`,
      `500 20px "${BODY}"`, `700 20px "${BODY}"`, `italic 500 20px "${BODY}"`, `20px "${SYM}"`,
    ].map((f) => document.fonts.load(f, 'AaBH'))).catch(() => {});
  }
  return fontsReady;
}

const D = 'assets/frames/deployment/';
const frame = (n) => loadImage(D + n + '.png');

async function diceImages() {
  const out = {};
  await Promise.all(DICE.map(async (d) => { out[d] = await loadImage(`assets/dice/${d}.png`); }));
  return out;
}

function strokeText(ctx, text, x, y, font, align = 'center', base = 'middle', stroke = 3) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  ctx.lineWidth = stroke * 2;
  ctx.strokeStyle = '#000';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x, y);
  ctx.restore();
}

async function drawArt(ctx, card, w, h) {
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, w, h);
  if (!card.art || !card.art.data) return;
  const im = await loadImage(card.art.data);
  if (!im) return;
  const a = card.art;
  // Default fit: cover the card width, top aligned.
  const base = w / im.width;
  const s = base * (a.scale || 1);
  ctx.drawImage(im, (a.x || 0), (a.y || 0), im.width * s, im.height * s);
}

function centredLine(ctx, text, fonts, size, minSize, cx, top, maxW, colour = '#000') {
  if (!text) return null;
  const lay = fitLine(ctx, text, { size, fonts }, maxW, minSize);
  lay.draw(ctx, cx - lay.width / 2, top - Math.round(lay.size * 0.2) + (size - lay.size) / 2, colour);
  return lay;
}

export async function renderCard(card, scale = 1, side = 0) {
  await loadFonts();
  const t = TEMPLATES[card.kind];
  const cv = document.createElement('canvas');
  cv.width = Math.round(t.w * scale);
  cv.height = Math.round(t.h * scale);
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  if (card.kind === 'command') await drawCommand(ctx, card, t);
  else if (card.kind === 'loadout') await drawLoadout(ctx, card, t, side);
  else await drawDeployment(ctx, card, t);
  return cv;
}

/** Card trimmed to its cut size, as a canvas. side picks the face of a two-sided card. */
export async function renderTrimmed(card, scale = 1, side = 0) {
  const full = await renderCard(card, scale, side);
  const t = TEMPLATES[card.kind].trim;
  const cv = document.createElement('canvas');
  cv.width = Math.round(t.w * scale);
  cv.height = Math.round(t.h * scale);
  cv.getContext('2d').drawImage(full, -t.x * scale, -t.y * scale);
  return cv;
}

async function drawDeployment(ctx, c, t) {
  const W = t.w, H = t.h;
  const e = c.elite ? 'e' : '';
  const upgrade = c.kind === 'upgrade';
  const dice = await diceImages();
  await drawArt(ctx, c, W, H);

  // Ability text and its background.
  const bodySize = Number(c.fontSize) || 32;
  const textW = upgrade ? W - 160 : W - 85;
  const textX = upgrade ? 84 : 49;
  const lay = c.text ? layoutText(ctx, c.text, { size: bodySize, width: textW, fonts: F_TITLE, diceImages: dice, lineHeight: 1.1 }) : null;
  const th = lay ? lay.height : 0;
  const attach = c.attachment ? 1 : 0;

  if (upgrade) {
    const yBg = H - th - 220 - attach * 36;
    ctx.drawImage(await frame(e + 'AttachmentHead'), 0, yBg);
    ctx.drawImage(await frame(e + 'AttachmentFiller'), 0, yBg + 197);
    ctx.drawImage(await frame(e + 'AttachmentBase'), 0, 0);
    if (attach) ctx.drawImage(await frame('Attachment_ENG'), 0, 871);
  } else {
    const yBg = H - th - 236;
    ctx.drawImage(await frame(e + 'Head'), 0, yBg - 8);
    ctx.drawImage(await frame('Filler'), 0, yBg);
    if (attach) ctx.drawImage(await frame('Attachment_ENG'), 0, yBg - 44);
    ctx.drawImage(await frame(e + 'Base'), 0, 0);
    ctx.drawImage(await frame('text_ENG'), 0, 0);
    const gs = Math.max(0, Math.min(5, Number(c.groupSize) || 0));
    if (gs > 0) {
      ctx.drawImage(await frame(e + 'C' + gs), 0, 0);
      if (gs > 1) ctx.drawImage(await frame(e + 'ReCost'), 0, 0);
    }
  }
  ctx.drawImage(await frame(e + 'Cost'), 0, 0);
  const sym = await loadImage(`assets/factions/${c.faction || 'neutral'}.png`);
  if (sym) ctx.drawImage(sym, 34, 926);

  // Name, subtitle, traits.
  const cx = upgrade ? 397 : 290;
  const nameMax = upgrade ? 560 : 370;
  const hasSub = !!c.subtitle;
  const name = (c.unique ? '• ' : '') + (c.name || '');
  centredLine(ctx, name, { ...F_TITLE, regWeight: 700 }, 48, 34, cx, hasSub ? 917 : 929, nameMax);
  if (hasSub) centredLine(ctx, '<i>' + c.subtitle.toUpperCase() + '</i>', F_TITLE, 20, 14, cx, 971, nameMax);
  if (c.traits) centredLine(ctx, c.traits, F_TITLE, 29, 20, cx, upgrade ? 994 : 992, nameMax);

  if (lay) lay.draw(ctx, textX, upgrade ? H - th - 205 - attach * 36 : H - th - 226);

  // Surge and ability boxes, two per row, filled bottom up.
  if (!upgrade) {
    const boxes = (c.boxes || []).filter((b) => b && b.trim()).slice(0, 8);
    if (boxes.length) {
      const yPos = H - th - 244 - 198 - 36 * attach;
      ctx.drawImage(await frame(e + 'S' + boxes.length), 0, yPos);
      boxes.forEach((b, i) => {
        const n = i + 1;
        const bx = n % 2 === 0 ? 586 : 145;
        const row = Math.floor(i / 2);
        const by = yPos + 141 - row * 50;
        const l = fitLine(ctx, b, { size: 28, fonts: F_BODY, diceImages: dice }, 206, 20);
        l.draw(ctx, bx - l.width / 2, by + 15 + (28 - l.size) / 2);
      });
    }
  }

  // Cost and reinforce cost.
  strokeText(ctx, String(c.cost ?? 0), 79, 44 + 40, `700 72px "${TITLE}"`);
  if (!upgrade && Number(c.groupSize) > 1) strokeText(ctx, String(c.reinforce ?? 0), 166, 39 + 30, `700 50px "${TITLE}"`);

  if (upgrade) return;
  // Health, speed, attack, defence.
  strokeText(ctx, String(c.health ?? ''), 556, 958, `700 52px "${TITLE}"`);
  strokeText(ctx, String(c.speed ?? ''), 556, 1044, `700 52px "${TITLE}"`);
  const def = [];
  for (let i = 0; i < (Number(c.defBlack) || 0); i++) def.push('black');
  for (let i = 0; i < (Number(c.defWhite) || 0); i++) def.push('white');
  if (def.length) def.forEach((d, i) => ctx.drawImage(dice[d], Math.round(649 - 30 * def.length / 2 + 30 * i), 1032));
  else strokeText(ctx, '—', 649, 1044, `700 52px "${TITLE}"`);
  if (c.attackType && c.attackType !== 'none') {
    ctx.save();
    ctx.font = `26px "${SYM}"`;
    ctx.fillStyle = '#d9d9d9';
    ctx.textBaseline = 'top';
    ctx.fillText(c.attackType === 'melee' ? 'P' : 'O', 664, 908);
    ctx.restore();
    const atk = [];
    for (const col of ['blue', 'green', 'red', 'yellow']) for (let i = 0; i < (Number(c['atk_' + col]) || 0); i++) atk.push(col);
    atk.forEach((d, i) => ctx.drawImage(dice[d], Math.round(649 - 30 * atk.length / 2 + 30 * i), 946));
  } else {
    strokeText(ctx, '—', 649, 958, `700 52px "${TITLE}"`);
  }
}

async function drawCommand(ctx, c, t) {
  await drawArt(ctx, c, t.w, t.h);
  const dice = await diceImages();
  const base = await loadImage(c.restriction ? 'assets/frames/command/base-restriction.png' : 'assets/frames/command/base.png');
  ctx.drawImage(base, 0, 0);
  centredLine(ctx, c.name || '', { ...F_TITLE, regWeight: 700 }, 44, 30, 272, 59, 392);
  if (c.restriction) centredLine(ctx, c.restriction, F_TITLE, 31, 22, 272, 369, 338);
  if (c.text) {
    const lay = layoutText(ctx, c.text, { size: Number(c.fontSize) || 30, width: 375, fonts: F_BODY, diceImages: dice, lineHeight: 1.08 });
    lay.draw(ctx, 84, 415);
  }
  // Cost in the white circle and limit squares on the dark tab, centred on their shapes.
  centreText(ctx, String(c.cost ?? 0), 75.5, 730, `800 40px "${TITLE}"`, '#000');
  const lim = Math.max(1, Math.min(3, Number(c.limit) || 1));
  centreText(ctx, '\u25A0'.repeat(lim), 135, 730, `700 26px "${TITLE}"`, '#fff');
}

function centreText(ctx, text, cx, cy, font, colour) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(text);
  ctx.fillText(text, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  ctx.restore();
}

/** The picture for one side of a loadout card. Side 2 borrows side 1's if it has none. */
export const loadoutArt = (card, side) => (card.sides[side]?.art?.data ? card.sides[side].art : card.sides[0]?.art);

function panel(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#d2d2d2');
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, '#d2d2d2');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

async function drawLoadout(ctx, c, t, side) {
  const s = c.sides[side] || c.sides[0];
  const dice = await diceImages();
  const bar = (y, h, colour) => { ctx.fillStyle = colour; ctx.fillRect(0, y, t.w, h); };
  bar(0, t.h, c.colour || '#3f3a5c');
  bar(0, 11, '#808080');
  bar(12, 5, '#fff');

  // Surge boxes, then the text panel under them.
  const boxes = (s.boxes || []).filter((b) => b && b.trim()).slice(0, 2);
  const boxW = boxes.length === 2 ? 307 : 619;
  boxes.forEach((b, i) => {
    const x = 61 + i * 312;
    panel(ctx, x, 31, boxW, 45);
    centredLine(ctx, '<b>' + b + '</b>', F_BODY, 26, 18, x + boxW / 2, 45, boxW - 16);
  });
  let y = boxes.length ? 79 : 31;
  panel(ctx, 61, y, 619, 318 - y);
  if (s.keyword && s.keyword.trim()) {
    centredLine(ctx, '<b>' + s.keyword + '</b>', F_BODY, 27, 18, 371, y + 15, 590);
    ctx.fillStyle = c.colour || '#3f3a5c';
    ctx.fillRect(61, y + 45, 619, 3);
    y += 48;
  }
  if (s.text) {
    // Shrink the text until it fits the panel.
    let size = Number(s.fontSize) || 28;
    let lay;
    do {
      lay = layoutText(ctx, s.text, { size, width: 546, fonts: F_TITLE, diceImages: dice, lineHeight: 1.25, paraGap: 0.45 });
      size -= 1;
    } while (lay.height > 312 - (y + 13) && size >= 14);
    ctx.save();
    ctx.beginPath();
    ctx.rect(61, y, 619, 318 - y);
    ctx.clip();
    lay.draw(ctx, 98, y + 13);
    ctx.restore();
  }

  // Name bar, type line and the black foot.
  bar(325, 3, 'rgba(0, 0, 0, .45)');
  bar(333, 65, '#cbcbcb');
  bar(398, 31, '#e2e2e2');
  bar(446, 38, '#000');
  bar(479, 3, '#fff');
  centredLine(ctx, s.name || '', { ...F_TITLE, regWeight: 700 }, 40, 24, 371, 352, 450);
  if (c.subtitle) centredLine(ctx, c.subtitle, F_TITLE, 24, 16, 371, 406, 560);

  // Round portrait on the left, faction symbol on the right.
  const cx = 87, cy = 365, r = 32;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#9a9a9a';
  ctx.fill();
  ctx.clip();
  const a = loadoutArt(c, side);
  if (a?.data) {
    const im = await loadImage(a.data);
    const k = Math.max((r * 2) / im.width, (r * 2) / im.height) * (a.scale || 1);
    ctx.drawImage(im, cx - (im.width * k) / 2 + (a.x || 0), cy - (im.height * k) / 2 + (a.y || 0), im.width * k, im.height * k);
  }
  ctx.restore();
  const sym = await loadImage(`assets/factions/${c.faction || 'neutral'}.png`);
  if (sym) ctx.drawImage(sym, 622, 334, 62, 62);
}

/** Back image path for a custom card. */
export function customBack(card) {
  if (card.kind === 'command') return 'assets/backs/command.jpg';
  return `assets/backs/deployment-${card.faction || 'neutral'}.jpg`;
}
