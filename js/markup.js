// Ability text layout for the card renderer.
// Tags follow the Imperial Card Creator Suite so text can be copied between the two.

export const SYMBOLS = {
  damage: 'H', surge: 'B', block: 'G', evade: 'F', 'power-damage': 'h', 'power-surge': 'b', 'power-block': 'g',
  'power-evade': 'f', 'power-any': 'e', dodge: 'E', action: 'A', 'attack-action': 'Q', strain: 'C', threat: 'D',
  rebel: 'V', merc: 'W', empire: 'U', neutral: 'X', firstorder: 'T', republic: 'N', cis: 'M', oldrepublic: 'n',
  sithempire: 'm', jedi: 'L', sith: 'l', range: 'O', melee: 'P', campaign: 'c', skirmish: 's',
};

// Buttons shown in the editor, in a sensible order.
export const SYMBOL_BUTTONS = [
  ['action', 'Action'], ['attack-action', 'Attack action'], ['damage', 'Damage'], ['surge', 'Surge'],
  ['block', 'Block'], ['evade', 'Evade'], ['dodge', 'Dodge'], ['strain', 'Strain'], ['threat', 'Threat'],
  ['range', 'Ranged'], ['melee', 'Melee'], ['power-damage', 'Power token: damage'], ['power-surge', 'Power token: surge'],
  ['power-block', 'Power token: block'], ['power-evade', 'Power token: evade'], ['power-any', 'Power token: any'],
  ['empire', 'Imperial'], ['rebel', 'Rebel'], ['merc', 'Mercenary'], ['neutral', 'Neutral'],
];

export const DICE = ['black', 'white', 'blue', 'green', 'red', 'yellow'];

const TOKEN_RE = /(<\/?[a-z*-]+>|\n|[ \t]+)/;

/**
 * Lay out marked-up text.
 * fonts: { reg, bold, it, boldIt, sym } as CSS font family strings with weight handled here.
 * Returns { height, draw(ctx, x, y) }.
 */
export function layoutText(ctx, text, opt) {
  const size = opt.size;
  const lh = Math.round(size * (opt.lineHeight || 1.12));
  const maxW = opt.width;
  const dice = opt.diceImages || {};
  const lines = [];
  let line = { items: [], width: 0, centre: false, extra: 0 };
  let bold = false, ital = false, trait = false, centre = opt.centre || false;
  let pendingSpace = false;

  const fontFor = () => {
    const f = opt.fonts;
    const w = bold ? f.boldWeight : f.regWeight;
    const st = ital || trait ? 'italic ' : '';
    const s = trait ? Math.round(size * 0.9) : size;
    return `${st}${w} ${s}px ${f.family}`;
  };
  const spaceW = () => { ctx.font = fontFor(); return ctx.measureText(' ').width; };

  const newLine = (gap = 0) => {
    line.centre = centre;
    lines.push(line);
    line = { items: [], width: 0, centre, extra: gap };
    pendingSpace = false;
  };
  const push = (item) => {
    const sw = pendingSpace && line.items.length ? spaceW() : 0;
    if (line.items.length && line.width + sw + item.w > maxW) {
      newLine();
    } else if (sw) {
      line.width += sw;
    }
    item.x = line.width;
    line.items.push(item);
    line.width += item.w;
    pendingSpace = false;
  };

  const parts = String(text || '').replace(/\r/g, '').split(TOKEN_RE).filter((p) => p !== '');
  for (const p of parts) {
    if (p === '\n') { newLine(Math.round(size * (opt.paraGap ?? 0.25))); continue; }
    if (/^[ \t]+$/.test(p)) { pendingSpace = true; continue; }
    const tag = p.match(/^<(\/?)([a-z*-]+)>$/);
    if (tag) {
      const close = tag[1] === '/';
      const name = tag[2];
      if (name === 'b' || name === 'skill') { bold = !close; continue; }
      if (name === 'i') { ital = !close; continue; }
      if (name === 'trait') { trait = !close; continue; }
      if (name === 'c') { centre = true; line.centre = true; continue; }
      if (name === 'br') { newLine(); continue; }
      if (name === 'bar') { if (line.items.length) newLine(); line.bar = true; newLine(Math.round(size * 0.1)); continue; }
      if (name === 'tab') { push({ kind: 'gap', w: size }); continue; }
      if (SYMBOLS[name]) {
        ctx.font = `${size}px ${opt.fonts.sym}`;
        push({ kind: 'sym', ch: SYMBOLS[name], w: ctx.measureText(SYMBOLS[name]).width, font: ctx.font });
        continue;
      }
      const d = name.match(/^dice-([a-z]+)$/);
      if (d && dice[d[1]]) { push({ kind: 'dice', img: dice[d[1]], w: Math.round(size * 0.8) }); continue; }
      // Unknown tag: show it as typed.
    }
    ctx.font = fontFor();
    const txt = trait ? p.toUpperCase() : p;
    push({ kind: 'text', text: txt, font: ctx.font, w: ctx.measureText(txt).width });
  }
  if (line.items.length || !lines.length) newLine();

  let height = 0;
  for (const l of lines) { l.y = height + l.extra; height = l.y + (l.bar ? Math.round(size * 0.5) : lh); }
  height = Math.ceil(height);

  return {
    height,
    lines,
    draw(c, x, y, colour = '#000') {
      c.save();
      c.textBaseline = 'alphabetic';
      c.fillStyle = colour;
      for (const l of lines) {
        const base = y + l.y + Math.round(size * 0.9);
        if (l.bar) {
          c.fillStyle = 'rgba(0,0,0,0.55)';
          c.fillRect(x, y + l.y + Math.round(size * 0.2), maxW, Math.max(2, Math.round(size / 14)));
          c.fillStyle = colour;
          continue;
        }
        const off = l.centre ? (maxW - l.width) / 2 : 0;
        for (const it of l.items) {
          if (it.kind === 'text' || it.kind === 'sym') {
            c.font = it.font;
            c.fillText(it.kind === 'text' ? it.text : it.ch, x + off + it.x, base);
          } else if (it.kind === 'dice') {
            c.drawImage(it.img, x + off + it.x, base - it.w + Math.round(size * 0.08), it.w, it.w);
          }
        }
      }
      c.restore();
    },
  };
}

/** Single line of text with tags, shrunk to fit. Returns the layout. */
export function fitLine(ctx, text, opt, maxW, minSize) {
  let size = opt.size;
  let lay;
  do {
    lay = layoutText(ctx, text, { ...opt, size, width: 4000 });
    if (lay.lines[0].width <= maxW || size <= minSize) break;
    size -= 1;
  } while (true);
  lay.width = lay.lines[0].width;
  lay.size = size;
  return lay;
}
