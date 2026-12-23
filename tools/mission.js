#!/usr/bin/env node
// Work with mission and campaign files from the command line.
//
//   node tools/mission.js check <file>                  list errors and warnings
//   node tools/mission.js render <file> <out-dir>       map pictures, page screenshots and a PDF
//   node tools/mission.js add <file> [--playtested]     put a submission in the fan library
//   node tools/mission.js index                         rebuild library/index.json
//   node tools/mission.js tiles [box] [--sheet out.png] tile shapes, one box or all
//   node tools/mission.js groups                        deployment card ids
//   node tools/mission.js layout <official map name>    tile placements of an official map
//   node tools/mission.js fit <file> <tile> <a|b>       where a tile can join the map
//       [--mission N]  pick a mission in a campaign file   [--add N]  place option N and save the file
//
// render, add and --sheet need the playwright package and Chrome (set CHROME to its path).
const fs = require('fs');
const path = require('path');
const http = require('http');

const root = path.resolve(__dirname, '..');
const lib = path.join(root, 'library');
const load = (p) => import(require('url').pathToFileURL(path.join(root, p)).href);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function withPage(fn) {
  const { chromium } = require('playwright');
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/#about`);
    await page.waitForSelector('h1');
    const v = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/app\.js\?v=(\w+)/)[1];
    return await fn(page, v);
  } finally {
    await browser.close();
    server.close();
  }
}

async function readItem(file) {
  const { parseFile } = await load('js/mission/model.js');
  return parseFile(fs.readFileSync(file, 'utf8'));
}

async function report(item) {
  const { validate } = await load('js/mission/validate.js');
  const r = validate(item);
  console.log(`${item.kind}: ${item.title || '(untitled)'}`);
  for (const e of r.errors) console.log('  ERROR ', e);
  for (const w of r.warnings) console.log('  warn  ', w);
  if (!r.errors.length && !r.warnings.length) console.log('  all checks pass');
  return r;
}

const mapPng = (page, v, mission) => page.evaluate(async ([v, m]) => {
  const { mapCanvas } = await import(`/js/mission/render-map.js?v=${v}`);
  return (await mapCanvas(m.map)).toDataURL('image/png').split(',')[1];
}, [v, mission]);

async function render(file, out) {
  const [item] = await readItem(file);
  await report(item);
  fs.mkdirSync(out, { recursive: true });
  const { slug } = await load('js/mission/model.js');
  await withPage(async (page, v) => {
    const missions = item.kind === 'campaign' ? item.missions : [item];
    for (const [i, m] of missions.entries()) {
      if (m.map.tiles.length) fs.writeFileSync(path.join(out, `map-${i + 1}-${slug(m.title)}.png`), Buffer.from(await mapPng(page, v, m), 'base64'));
    }
    await page.evaluate(async ([v, item]) => {
      const s = await import(`/js/mission/sheet.js?v=${v}`);
      const node = item.kind === 'campaign' ? s.campaignSheet(item) : s.missionSheet(item);
      let holder = document.getElementById('print-root');
      if (!holder) { holder = document.createElement('div'); holder.id = 'print-root'; document.body.append(holder); }
      holder.replaceChildren(node);
      await node.ready;
      await document.fonts.ready;
      document.body.classList.add('printing');
    }, [v, item]);
    await page.pdf({ path: path.join(out, `${slug(item.title)}.pdf`), format: 'Letter', printBackground: true, margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } });
    await page.addStyleTag({ content: '#print-root{display:block!important}body.printing>*:not(#print-root){display:none!important}' });
    const sheets = await page.locator('#print-root .sheet').all();
    for (const [i, s] of sheets.entries()) await s.screenshot({ path: path.join(out, `page-${i + 1}.png`) });
  });
  console.log('written to', out);
}

async function writeIndex() {
  const { productsNeeded } = await load('js/mission/model.js');
  const list = [];
  for (const f of fs.readdirSync(lib).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()) {
    const [item] = await readItem(path.join(lib, f));
    const name = f.replace(/\.json$/, '');
    const missions = item.kind === 'campaign' ? item.missions : [item];
    const needs = [...new Set(missions.flatMap(productsNeeded))];
    list.push({
      slug: name, file: f, kind: item.kind, title: item.title, author: item.author, summary: item.summary,
      type: item.kind === 'mission' ? item.type : undefined, missions: item.kind === 'campaign' ? missions.length : undefined,
      playtested: item.playtested, needs, updated: item.updated,
      thumb: fs.existsSync(path.join(lib, name + '.webp')) ? `library/${name}.webp` : undefined,
    });
  }
  fs.writeFileSync(path.join(lib, 'index.json'), JSON.stringify(list, null, 1) + '\n');
  console.log(`library/index.json: ${list.length} item(s)`);
}

async function add(file, playtested) {
  const [item] = await readItem(file);
  const r = await report(item);
  if (r.errors.length) { console.log('Not added. Fix the errors first.'); process.exit(1); }
  const { slug } = await load('js/mission/model.js');
  item.playtested = playtested;
  const name = slug(item.title);
  const target = path.join(lib, name + '.json');
  fs.mkdirSync(lib, { recursive: true });
  if (fs.existsSync(target)) {
    const [old] = await readItem(target);
    if (old.id !== item.id) { console.log(`Not added: library/${name}.json already holds a different ${old.kind} with that title.`); process.exit(1); }
  }
  fs.writeFileSync(target, JSON.stringify(item, null, 1) + '\n');
  const first = item.kind === 'campaign' ? item.missions.find((m) => m.map.tiles.length) : item;
  if (first) {
    await withPage(async (page, v) => {
      const data = await page.evaluate(async ([v, m]) => {
        const { mapCanvas } = await import(`/js/mission/render-map.js?v=${v}`);
        const big = await mapCanvas(m.map);
        const k = Math.min(1, 440 / big.width, 330 / big.height);
        const small = document.createElement('canvas');
        small.width = Math.round(big.width * k);
        small.height = Math.round(big.height * k);
        small.getContext('2d').drawImage(big, 0, 0, small.width, small.height);
        return small.toDataURL('image/webp', 0.85).split(',')[1];
      }, [v, first]);
      fs.writeFileSync(path.join(lib, name + '.webp'), Buffer.from(data, 'base64'));
    });
  }
  await writeIndex();
}

async function tiles(box, sheet) {
  const { TILES } = await load('js/data/editor.js');
  const list = Object.entries(TILES).filter(([, t]) => !box || t.box === box);
  if (!list.length) { console.log('No such box. Boxes:', [...new Set(Object.values(TILES).map((t) => t.box))].join(', ')); return; }
  if (sheet) {
    await withPage(async (page) => {
      await page.setContent(`<base href="${page.url().split('#')[0]}"><style>body{margin:0;background:#111;color:#fff;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1500px}figure{margin:0;text-align:center;border:1px solid #444;padding:6px}img{display:block;margin:0 auto}</style>`
        + list.flatMap(([id, t]) => ['a', 'b'].map((s) => `<figure><img src="assets/tiles/${id}${s}.webp" style="zoom:.5"><figcaption>${id} ${s} (${t.sides[s].w}x${t.sides[s].h})</figcaption></figure>`)).join(''));
      await page.waitForLoadState('networkidle');
      await page.setViewportSize({ width: 1516, height: 900 });
      await page.screenshot({ path: sheet, fullPage: true });
    });
    console.log('written', sheet);
    return;
  }
  for (const [id, t] of list) {
    console.log(`${id}  ${t.name}  copies ${t.copies}`);
    const { a, b } = t.sides;
    const rows = Math.max(a.h, b.h);
    for (let y = 0; y < rows; y++) console.log(`    a ${(a.mask[y] || '').padEnd(a.w)}    b ${b.mask[y] || ''}`);
  }
}

/** Every legal place to join a tile to a map: it must lock onto a tab, overlap nothing and clash with nothing. */
async function fits(map, t, s) {
  const M = await load('js/mission/model.js');
  const floor = M.floorCells(map);
  const out = [];
  if (!floor.size) return [{ t, s, x: 0, y: 0, r: 0, joins: 0 }];
  const b = M.bounds({ tiles: map.tiles, marks: [] });
  for (const r of [0, 90, 180, 270]) {
    const shape = M.tileShape({ t, s, r, x: 0, y: 0 });
    for (let x = b.x - shape.w; x <= b.x + b.w; x++) {
      for (let y = b.y - shape.h; y <= b.y + b.h; y++) {
        const p = { t, s, x, y, r };
        if (M.tileCells(p).some(([cx, cy]) => floor.has(`${cx},${cy}`))) continue;
        const next = { tiles: [...map.tiles, p], marks: [] };
        if (M.badJoins(next).length) continue;
        let joins = 0;
        for (const key of M.tileEdges(p).keys()) {
          const [ex, ey, d] = key.split(',');
          const nx = +ex + (d === 'e') - (d === 'w');
          const ny = +ey + (d === 's') - (d === 'n');
          if (floor.has(`${nx},${ny}`) && M.tileEdges(p).get(key) !== '-') joins++;
        }
        if (joins) out.push({ ...p, joins });
      }
    }
  }
  return out.sort((a, c) => c.joins - a.joins || a.x - c.x || a.y - c.y);
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'check') {
    let bad = false;
    for (const item of await readItem(args[0])) bad = (await report(item)).errors.length > 0 || bad;
    process.exit(bad ? 1 : 0);
  }
  if (cmd === 'render') return render(args[0], args[1] || 'mission-out');
  if (cmd === 'add') return add(args[0], args.includes('--playtested'));
  if (cmd === 'index') return writeIndex();
  if (cmd === 'tiles') {
    const i = args.indexOf('--sheet');
    const sheet = i >= 0 ? args.splice(i, 2)[1] : '';
    return tiles(args[0], sheet);
  }
  if (cmd === 'groups') {
    const { GROUPS } = await load('js/data/editor.js');
    for (const [id, g] of Object.entries(GROUPS)) {
      console.log(`${id.padEnd(34)} ${g.name}${g.desc ? ` (${g.desc})` : ''}${g.elite ? ' [elite]' : ''}  ${g.side}, ${g.size} fig, cost ${g.cost}${g.reinforce ? '/' + g.reinforce : ''}, ${g.product}, figures ${g.figures}`);
    }
    return;
  }
  if (cmd === 'fit') {
    const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? Number(args.splice(i, 2)[1]) : 0; };
    const which = flag('--mission') || 1;
    const add = flag('--add');
    const [file, tile, side] = args;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const mission = raw.kind === 'campaign' ? raw.missions[which - 1] : raw;
    if (!mission || !mission.map) { console.log('No mission with a map there. For a campaign file use --mission N.'); process.exit(1); }
    const { TILES } = await load('js/data/editor.js');
    if (!TILES[tile]) { console.log('Unknown tile. See: node tools/mission.js tiles'); process.exit(1); }
    const found = await fits(mission.map, tile, side === 'b' ? 'b' : 'a');
    if (!found.length) { console.log('It does not fit anywhere on this map.'); return; }
    if (!add) { found.forEach((f, i) => console.log(`${String(i + 1).padStart(2)}  ${JSON.stringify(f)}`)); return; }
    const p = found[add - 1];
    if (!p) { console.log(`There are only ${found.length} positions.`); process.exit(1); }
    mission.map.tiles.push({ t: p.t, s: p.s, x: p.x, y: p.y, r: p.r });
    fs.writeFileSync(file, JSON.stringify(raw, null, 1) + '\n');
    console.log('added', JSON.stringify(mission.map.tiles.at(-1)));
    return;
  }
  if (cmd === 'layout') {
    const { LAYOUTS } = await load('js/data/editor.js');
    const name = args.join(' ');
    const l = LAYOUTS[name] || LAYOUTS[Object.keys(LAYOUTS).find((n) => n.toLowerCase() === name.toLowerCase())];
    if (!l) { console.log('No such map. Names:\n' + Object.keys(LAYOUTS).join('\n')); return; }
    console.log(JSON.stringify(l.tiles.map(([t, s, x, y, r, section]) => ({ t, s, x, y, r, section }))));
    return;
  }
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter((x) => x.startsWith('//')).join('\n'));
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { fits };
