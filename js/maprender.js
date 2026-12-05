// Draws a mission map as SVG from the compact grid data in js/data/campaign-maps.js.
const S = 40; // pixels per space

const THEMES = {
  light: {
    floor: '#e2e6ed', diffBase: '#d3deef', diffLine: '#94acd1', cell: '#a7afbf', tile: '#5b647b',
    wall: '#141a2b', block: '#c0242f', diffEdge: '#2f68b5', label: '#4b5468',
  },
  dark: {
    floor: '#2a3249', diffBase: '#2c3d5f', diffLine: '#4d6ca3', cell: '#4b546e', tile: '#8c95ab',
    wall: '#e8ebf1', block: '#e5434e', diffEdge: '#62a0ef', label: '#aab2c4',
  },
};

const STYLE = {
  c: (t) => `stroke="${t.cell}" stroke-width="1" stroke-dasharray="3 4"`,
  t: (t) => `stroke="${t.tile}" stroke-width="2"`,
  d: (t) => `stroke="${t.diffEdge}" stroke-width="5" stroke-linecap="square"`,
  i: (t) => `stroke="${t.block}" stroke-width="5" stroke-dasharray="12 7"`,
  b: (t) => `stroke="${t.block}" stroke-width="5" stroke-linecap="square"`,
  w: (t) => `stroke="${t.wall}" stroke-width="6" stroke-linecap="square"`,
};
const ORDER = ['c', 't', 'd', 'i', 'b', 'w'];

/** Merge runs of the same edge into path segments. */
function edgePaths(map) {
  const paths = { c: '', t: '', d: '', i: '', b: '', w: '' };
  // Horizontal edges: map.h[y][x] lies along the top of cell (x, y).
  map.h.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const e = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === e) end++;
      if (e !== '.') paths[e] += `M${x * S} ${y * S}H${end * S}`;
      x = end;
    }
  });
  // Vertical edges: map.v[y][x] lies along the left of cell (x, y).
  const cols = map.cols + 1;
  for (let x = 0; x < cols; x++) {
    let y = 0;
    while (y < map.rows) {
      const e = map.v[y][x];
      let end = y + 1;
      while (end < map.rows && map.v[end][x] === e) end++;
      if (e !== '.') paths[e] += `M${x * S} ${y * S}V${end * S}`;
      y = end;
    }
  }
  return paths;
}

export function mapSvg(map, opts = {}) {
  const t = THEMES[opts.theme === 'dark' ? 'dark' : 'light'];
  const pad = 6;
  const w = map.cols * S;
  const hgt = map.rows * S;
  const id = 'p' + Math.random().toString(36).slice(2, 7);
  let floor = '';
  let diff = '';
  map.grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch === 'o') floor += `<rect x="${x * S}" y="${y * S}" width="${(end - x) * S}" height="${S}"/>`;
      else if (ch === 'd') diff += `<rect x="${x * S}" y="${y * S}" width="${(end - x) * S}" height="${S}"/>`;
      x = end;
    }
  });
  const paths = edgePaths(map);
  const lines = ORDER.filter((k) => paths[k]).map((k) => `<path d="${paths[k]}" fill="none" ${STYLE[k](t)}/>`).join('');
  const labels = opts.labels === false ? '' : `<g font-family="'Saira Condensed', 'Arial Narrow', sans-serif" font-weight="700" font-size="${S * 0.36}" fill="${t.label}" text-anchor="middle" dominant-baseline="central">${
    map.labels.map(([y, x, n]) => `<text x="${x * S + S / 2}" y="${y * S + S / 2}">${n}</text>`).join('')}</g>`;
  const title = opts.title ? `<title>${opts.title.replace(/[<&]/g, '')}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w + pad * 2} ${hgt + pad * 2}" role="img" class="map-svg">${title}`
    + `<defs><pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="${t.diffBase}"/><line x1="0" y1="0" x2="0" y2="10" stroke="${t.diffLine}" stroke-width="3"/></pattern></defs>`
    + `<g fill="${t.floor}">${floor}</g><g fill="url(#${id})">${diff}</g>${lines}${labels}</svg>`;
}

export function mapDataUrl(map, opts) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mapSvg(map, { ...opts, labels: false }));
}

/** Legend entries: [code, label]. */
export const LEGEND = [['w', 'Wall'], ['b', 'Blocking terrain'], ['i', 'Impassable terrain'], ['d', 'Difficult terrain edge'], ['t', 'Tile edge']];

export function legendSwatch(code, theme) {
  const t = THEMES[theme === 'dark' ? 'dark' : 'light'];
  if (code === 'dfill') {
    return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><defs><pattern id="lg" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${t.diffBase}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${t.diffLine}" stroke-width="2"/></pattern></defs><rect width="24" height="24" fill="url(#lg)"/></svg>`;
  }
  return `<svg viewBox="0 0 34 14" width="34" height="14" aria-hidden="true"><path d="M3 7H31" fill="none" ${STYLE[code](t)}/></svg>`;
}
