// PDF print sheets. Cards sit edge to edge so one cut separates two cards.
// Sizes in millimetres: Standard American 56 x 87, Mini American 41 x 63.
export const CARD_MM = { standard: { w: 56, h: 87 }, mini: { w: 41, h: 63 } };
const PAPER = { letter: { w: 215.9, h: 279.4 }, a4: { w: 210, h: 297 } };
const MARGIN = 6;
const FOOT = 0;
const MARK = 4;
const DPMM = 300 / 25.4;

const imgData = new Map();

/** Draw a source (image or canvas) rotated by deg into a JPEG data URL at 300 dpi. */
async function prepared(key, getSource, deg, size) {
  const k = `${key}|${deg}|${size}`;
  if (imgData.has(k)) return imgData.get(k);
  const src = await getSource();
  const mm = CARD_MM[size];
  const w = Math.round(mm.w * DPMM);
  const h = Math.round(mm.h * DPMM);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(w / 2, h / 2);
  ctx.rotate((deg * Math.PI) / 180);
  if (deg % 180 === 0) ctx.drawImage(src, -w / 2, -h / 2, w, h);
  else ctx.drawImage(src, -h / 2, -w / 2, h, w);
  const url = cv.toDataURL('image/jpeg', 0.92);
  imgData.set(k, url);
  return url;
}

function grid(paper, cellW, cellH, orientation) {
  const pw = orientation === 'landscape' ? paper.h : paper.w;
  const ph = orientation === 'landscape' ? paper.w : paper.h;
  const cols = Math.floor((pw - 2 * MARGIN) / cellW);
  const rows = Math.floor((ph - 2 * MARGIN - FOOT) / cellH);
  return { pw, ph, cols, rows, n: cols * rows, orientation };
}

function bestGrid(paper, cellW, cellH, portraitOnly) {
  const p = grid(paper, cellW, cellH, 'portrait');
  if (portraitOnly) return p;
  const l = grid(paper, cellW, cellH, 'landscape');
  return l.n > p.n ? l : p;
}

function cropMarks(doc, g, x0, y0, cw, ch, foldH, used) {
  const rows = Math.ceil(used / g.cols);
  doc.setDrawColor(0);
  doc.setLineWidth(0.2);
  doc.setLineDashPattern([], 0);
  const gw = g.cols * cw;
  const gh = rows * ch;
  for (let c = 0; c <= g.cols; c++) {
    const x = x0 + c * cw;
    doc.line(x, y0 - 1 - MARK, x, y0 - 1);
    doc.line(x, y0 + gh + 1, x, y0 + gh + 1 + MARK);
  }
  for (let r = 0; r <= rows; r++) {
    const y = y0 + r * ch;
    doc.line(x0 - 1 - MARK, y, x0 - 1, y);
    doc.line(x0 + gw + 1, y, x0 + gw + 1 + MARK, y);
  }
  if (foldH) {
    doc.setLineDashPattern([0.8, 0.8], 0);
    for (let r = 0; r < rows; r++) {
      const y = y0 + r * ch + foldH;
      doc.line(x0 - 1 - MARK, y, x0 - 1, y);
      doc.line(x0 + gw + 1, y, x0 + gw + 1 + MARK, y);
    }
    doc.setLineDashPattern([], 0);
  }
}

function footer(doc, g, text, y0) {
  if (y0 < 9) return;
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text(text, g.pw / 2, g.ph - y0 / 2 + 1, { align: 'center' });
}

/**
 * entries: [{ key, size: 'standard'|'mini', landscape, front: () => source, backKey, back: () => source|null, qty }]
 * opts: { paper, backs: 'none'|'fold'|'separate', marks, onProgress }
 */
export async function makePdf(entries, opts) {
  const { jsPDF } = window.jspdf;
  const paper = PAPER[opts.paper] || PAPER.letter;
  const mode = opts.backs || 'none';
  let doc = null;
  const cards = [];
  for (const e of entries) for (let i = 0; i < e.qty; i++) cards.push(e);
  const total = cards.length;
  let done = 0;
  const tick = () => opts.onProgress && opts.onProgress(++done, total);

  const newPage = (g) => {
    if (!doc) doc = new jsPDF({ unit: 'mm', format: opts.paper === 'a4' ? 'a4' : 'letter', orientation: g.orientation });
    else doc.addPage(opts.paper === 'a4' ? 'a4' : 'letter', g.orientation);
  };
  const note = mode === 'fold'
    ? 'Print at 100% (actual size). Cut on the solid marks, fold on the dashed line, glue back to front.'
    : mode === 'separate'
      ? 'Print at 100% (actual size). For double-sided printing, flip on the long edge.'
      : 'Print at 100% (actual size).';

  for (const size of ['standard', 'mini']) {
    const list = cards.filter((c) => c.size === size);
    if (!list.length) continue;
    const mm = CARD_MM[size];
    const cellH = mode === 'fold' ? mm.h * 2 : mm.h;
    const g = bestGrid(paper, mm.w, cellH, mode === 'separate');
    if (g.n < 1) throw new Error('These cards do not fit on the chosen paper.');
    const x0 = (g.pw - g.cols * mm.w) / 2;
    const y0 = (g.ph - FOOT - g.rows * cellH) / 2;
    for (let start = 0; start < list.length; start += g.n) {
      const page = list.slice(start, start + g.n);
      newPage(g);
      for (let i = 0; i < page.length; i++) {
        const c = page[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const x = x0 + col * mm.w;
        const y = y0 + row * cellH;
        const rot = c.landscape ? 90 : 0;
        if (mode === 'fold') {
          const b = await prepared(c.backKey, c.back, rot + 180, size);
          doc.addImage(b, 'JPEG', x, y, mm.w, mm.h, `${c.backKey}|${rot + 180}`, 'FAST');
          const f = await prepared(c.key, c.front, rot, size);
          doc.addImage(f, 'JPEG', x, y + mm.h, mm.w, mm.h, `${c.key}|${rot}`, 'FAST');
        } else {
          const f = await prepared(c.key, c.front, rot, size);
          doc.addImage(f, 'JPEG', x, y, mm.w, mm.h, `${c.key}|${rot}`, 'FAST');
        }
        tick();
      }
      if (opts.marks !== false) cropMarks(doc, g, x0, y0, mm.w, cellH, mode === 'fold' ? mm.h : 0, page.length);
      footer(doc, g, note + '  swia.skirmishgames.app', y0);
      if (mode === 'separate') {
        newPage(g);
        for (let i = 0; i < page.length; i++) {
          const c = page[i];
          const col = g.cols - 1 - (i % g.cols);
          const row = Math.floor(i / g.cols);
          const rot = c.landscape ? 90 : 0;
          const b = await prepared(c.backKey, c.back, rot, size);
          doc.addImage(b, 'JPEG', x0 + col * mm.w, y0 + row * cellH, mm.w, mm.h, `${c.backKey}|${rot}`, 'FAST');
        }
        if (opts.marks !== false) cropMarks(doc, g, x0, y0, mm.w, cellH, 0, page.length);
        footer(doc, g, 'Card backs. ' + note, y0);
      }
    }
  }
  if (!doc) throw new Error('The print queue is empty.');
  return doc;
}

/** How many cards of each size fit on one page with the given options. */
export function perPage(paperName, mode, size) {
  const mm = CARD_MM[size];
  const g = bestGrid(PAPER[paperName] || PAPER.letter, mm.w, mode === 'fold' ? mm.h * 2 : mm.h, mode === 'separate');
  return g.n;
}
