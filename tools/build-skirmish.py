#!/usr/bin/env python3
"""Build js/data/skirmish-maps.js from the Skirmish Map Puzzle Guides PDFs by Trevor Payton
(thereisnotry on the FFG forums).

Usage: python3 tools/build-skirmish.py "<Skirmish Maps Puzzle Guides folder>" [--audit]

Each guide is a one-page grid drawn in a spreadsheet. The script finds the grid from the
spreadsheet's cell lines, renders the page, and reads every space and edge:
grey = out of bounds, white = floor, blue = difficult terrain, thick black = wall,
dash-dot black = tile edge, solid red = blocking, dashed red = impassable.
"""
import collections
import json
import re
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

import pdfplumber
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
AUDIT = '--audit' in sys.argv
K = 4  # raster pixels per point

BOX_BY_WAVE = {
    'Wave 1 Core Set': 'core', 'Wave 2 Twin Shadows': 'twin-shadows', 'Wave 4 Return to Hoth': 'return-to-hoth',
    'Wave 6 (Bespin Gambit)': 'bespin-gambit', "Wave 8 (Jabba's Realm)": 'jabbas-realm',
    'Wave 10 (Heart of the Empire)': 'heart-of-the-empire',
}
# Map source (from the file name) that is the big box itself rather than a pack.
BIG_BOX_SOURCES = {'Core Set', 'Twin Shadows', 'Return to Hoth', '4-player Return to Hoth', 'Bespin Gambit',
                   "Jabba's Realm", "4-player Jabba's Realm", 'Heart of the Empire', '4-player Heart of the Empire'}
CORE_PACKS = {'Luke Skywalker', 'Darth Vader'}
PACK_NAMES = {
    'Obiwan': 'Obi-Wan Kenobi', 'Inquisitor': 'The Grand Inquisitor', 'Gen. Weiss': 'General Weiss',
    'Princess Leia': 'Leia Organa', 'Luke Jedi Knight': 'Luke Skywalker, Jedi Knight', 'Terro': 'Captain Terro',
    'Jabba': 'Jabba the Hutt', 'Palpatine': 'Emperor Palpatine', 'Maul': 'Maul', 'Ahsoka': 'Ahsoka Tano',
    'Hera and Chopper': 'Hera Syndulla and C1-10P', 'R2-D2 and C-3P0': 'R2-D2 and C-3PO',
}
SET_NAMES = {'Core Set': 'Core Game'}


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower().replace("'", '')).strip('-')


def runs(vals, pitch):
    """Longest chain of grid lines spaced by whole multiples of pitch, starting at the first."""
    vals = sorted(vals)
    out = [vals[0]]
    for v in vals[1:]:
        gap = v - out[-1]
        n = round(gap / pitch)
        if n >= 1 and abs(gap - n * pitch) < 1.2 and n <= 4:
            out.append(v)
        elif n > 4:
            break
    return out[0], out[-1]


def grid_of(page):
    # The tile list table sits under the map; ignore its lines.
    table_top = min([w['top'] for w in page.extract_words() if re.match(r'^\d\d[AB].*,', w['text'], re.I)] or [page.height])
    xs, ys = [], []
    for l in page.lines:
        if l['top'] > table_top - 2:
            continue
        if abs(l['x0'] - l['x1']) < 0.5:
            xs.append(l['x0'])
        elif abs(l['top'] - l['bottom']) < 0.5:
            ys.append(l['top'])
    if len(xs) < 10 or len(ys) < 10:
        # Some guides draw every grid line as a thin rectangle.
        for r in page.rects:
            if r['top'] > table_top - 2:
                continue
            if r['width'] <= 1.1 and r['height'] > 10:
                xs.append(r['x0'] + r['width'] / 2)
            elif r['height'] <= 1.1 and r['width'] > 10:
                ys.append(r['top'] + r['height'] / 2)

    def pitch(v):
        v = sorted(set(round(a, 1) for a in v))
        d = [round(b - a, 1) for a, b in zip(v, v[1:]) if b - a > 5]
        return statistics.median(sorted(d)[:max(1, len(d) // 2 + 1)])
    px, py = pitch(xs), pitch(ys)
    x0, x1 = runs(xs, px)
    y0, y1 = runs(ys, py)
    cols = round((x1 - x0) / px)
    rows = round((y1 - y0) / py)
    return x0, y0, cols, rows, (x1 - x0) / cols, (y1 - y0) / rows


def kind(p):
    r, g, b = p[:3]
    if r < 90 and g < 90 and b < 90:
        return 'k'
    if r > 170 and g < 90 and b < 90:
        return 'r'
    return None


def classify_cell(img, x, y, w, h):
    cols = []
    for i in range(1, 6):
        for j in range(1, 6):
            px = img.getpixel((int((x + w * i / 6) * K), int((y + h * j / 6) * K)))
            if kind(px) is None and not (px[0] < 140 and px[1] < 140 and px[2] < 140):
                cols.append(px[:3])
    if not cols:
        return 'o', None
    c = collections.Counter(cols).most_common(1)[0][0]
    r, g, b = c
    if r > 240 and g > 240 and b > 240:
        return 'o', c
    if b - r > 25:
        return 'd', c
    if abs(r - g) < 12 and abs(g - b) < 12:
        return '.', c
    return 'x', c


def classify_edge(img, ax, ay, bx, by, horizontal, sc):
    n = 14
    hits = {'k': [], 'r': []}
    for i in range(n):
        t = 0.08 + 0.84 * i / (n - 1)
        cx = (ax + (bx - ax) * t) * K
        cy = (ay + (by - ay) * t) * K
        thick = {'k': 0, 'r': 0}
        for d in range(-int(2.2 * K * sc), int(2.2 * K * sc) + 1):
            p = img.getpixel((int(cx), int(cy + d)) if horizontal else (int(cx + d), int(cy)))
            kd = kind(p)
            if kd:
                thick[kd] += 1
        for kd in thick:
            hits[kd].append(thick[kd] / K)
    out = '.'
    red = [t for t in hits['r'] if t > 0.5]
    blk = [t for t in hits['k'] if t > 0.5]
    if len(red) >= 3:
        return 'b' if len(red) >= n - 1 else 'i'
    if blk:
        th = statistics.median(blk)
        cov = len(blk) / n
        if th >= 2.3 * sc and cov >= 0.75:
            return 'w'
        if th >= 1.4 * sc:
            return 't'
        return 'c'
    return out


def parse_tiles(page, ybottom):
    """Tile list table under the map: set name on the left, tiles on the right."""
    words = [w for w in page.extract_words(keep_blank_chars=False) if w['top'] > ybottom + 2]
    if not words:
        return []
    split = min(w['x0'] for w in words if re.match(r'^\d\d[AB]', w['text'], re.I)) - 2
    labels = [w for w in words if w['x1'] <= split]
    tiles = [w for w in words if w['x0'] >= split]
    # Cluster label words into blocks (a label may wrap onto two lines).
    blocks = []
    for w in sorted(labels, key=lambda w: w['top']):
        if blocks and w['top'] - blocks[-1]['bottom'] < 6:
            blocks[-1]['text'] += ' ' + w['text']
            blocks[-1]['bottom'] = w['bottom']
        else:
            blocks.append({'text': w['text'], 'top': w['top'], 'bottom': w['bottom']})
    groups = [[] for _ in blocks]
    for w in tiles:
        cy = (w['top'] + w['bottom']) / 2
        i = min(range(len(blocks)), key=lambda i: abs((blocks[i]['top'] + blocks[i]['bottom']) / 2 - cy))
        groups[i].append(w)
    out = []
    for b, ws in zip(blocks, groups):
        txt = ' '.join(w['text'] for w in sorted(ws, key=lambda w: (round(w['top']), w['x0'])))
        lst = []
        for m in re.finditer(r'(\d\d[AB])(?:\s*\((\d+)\))?', txt.replace('&', ','), re.I):
            lst += [m.group(1).upper()] * int(m.group(2) or 1)
        name = re.sub(r'\s+', ' ', b['text']).strip()
        out.append({'title': SET_NAMES.get(name, name), 'tiles': lst})
    return out


def main():
    files = sorted(p for p in SRC.rglob('Map - *.pdf'))
    out = []
    colours = collections.Counter()
    tmp = Path(tempfile.mkdtemp())
    for f in files:
        wave_dir = f.parent.name
        m = re.match(r'Map - (.*) \((.*)\)\.pdf$', f.name)
        title, source = m.group(1), m.group(2)
        page = pdfplumber.open(f).pages[0]
        x0, y0, cols, rows, pw, ph = grid_of(page)
        sc = min(1.0, min(pw / 28.2, ph / 25.3))  # some guides are scaled down to fit the page
        subprocess.run(['pdftoppm', '-r', str(72 * K), '-png', '-singlefile', str(f), str(tmp / 'p')], check=True)
        img = Image.open(tmp / 'p.png').convert('RGB')
        grid = []
        special = []
        for r in range(rows):
            line = ''
            for c in range(cols):
                ch, col = classify_cell(img, x0 + c * pw, y0 + r * ph, pw, ph)
                if col:
                    colours[(ch, col)] += 1
                if ch == 'x':
                    special.append([r, c])
                    ch = 'o'
                line += ch
            grid.append(line)
        h = []
        for r in range(rows + 1):
            h.append(''.join(classify_edge(img, x0 + c * pw, y0 + r * ph, x0 + (c + 1) * pw, y0 + r * ph, True, sc) for c in range(cols)))
        v = []
        for r in range(rows):
            v.append(''.join(classify_edge(img, x0 + c * pw, y0 + r * ph, x0 + c * pw, y0 + (r + 1) * ph, False, sc) for c in range(cols + 1)))
        def inb(r, c):
            return 0 <= r < rows and 0 <= c < cols and grid[r][c] != '.'
        # Spaces next to each other with no line between them still get a faint space edge.
        h = [''.join('c' if e == '.' and inb(r - 1, c) and inb(r, c) else e for c, e in enumerate(row)) for r, row in enumerate(h)]
        v = [''.join('c' if e == '.' and inb(r, c - 1) and inb(r, c) else e for c, e in enumerate(row)) for r, row in enumerate(v)]
        h = [''.join(e if (inb(r - 1, c) and inb(r, c)) or (e != 'c' and (inb(r - 1, c) or inb(r, c))) else '.' for c, e in enumerate(row)) for r, row in enumerate(h)]
        v = [''.join(e if (inb(r, c - 1) and inb(r, c)) or (e != 'c' and (inb(r, c - 1) or inb(r, c))) else '.' for c, e in enumerate(row)) for r, row in enumerate(v)]
        labels = []
        for w in page.extract_words():
            if re.match(r'^\d\d[AB]$', w['text']):
                cx = (w['x0'] + w['x1']) / 2
                cy = (w['top'] + w['bottom']) / 2
                c = int((cx - x0) // pw)
                r = int((cy - y0) // ph)
                if 0 <= r < rows and 0 <= c < cols:
                    labels.append([r, c, w['text']])
        tiles = parse_tiles(page, y0 + rows * ph)
        # Trim empty out-of-bounds border rows and columns.
        keep_r = [i for i, row in enumerate(grid) if row.strip('.')]
        keep_c = [i for i in range(cols) if any(row[i] != '.' for row in grid)]
        r0, r1 = keep_r[0], keep_r[-1] + 1
        c0, c1 = keep_c[0], keep_c[-1] + 1
        grid = [row[c0:c1] for row in grid[r0:r1]]
        h = [row[c0:c1] for row in h[r0:r1 + 1]]
        v = [row[c0:c1 + 1] for row in v[r0:r1]]
        labels = [[r - r0, c - c0, n] for r, c, n in labels if r0 <= r < r1 and c0 <= c < c1]
        special = [[r - r0, c - c0] for r, c in special if r0 <= r < r1 and c0 <= c < c1]
        four = source.startswith('4-player')
        if source in BIG_BOX_SOURCES:
            box = BOX_BY_WAVE.get(wave_dir, 'core')
            pack = None
        elif source in CORE_PACKS:
            box, pack = 'core', None
        else:
            box, pack = 'packs', PACK_NAMES.get(source, source)
        wave = int(re.search(r'Wave (\d+)', wave_dir).group(1))
        out.append({
            'id': slug(title), 'title': title, 'box': box, 'pack': pack, 'wave': wave, 'players': 4 if four else 2,
            'rows': r1 - r0, 'cols': c1 - c0, 'grid': grid, 'h': h, 'v': v, 'labels': labels, 'special': special,
            'tiles': tiles,
        })
        print(f'{title:34} {r1 - r0:>2}x{c1 - c0:<2} labels {len(labels):>2} tiles {sum(len(t["tiles"]) for t in tiles):>2} special {len(special)}', file=sys.stderr)
    if AUDIT:
        for (ch, col), n in colours.most_common(40):
            print(ch, col, n, file=sys.stderr)
    order = {b: i for i, b in enumerate(['core', 'twin-shadows', 'return-to-hoth', 'bespin-gambit', 'jabbas-realm', 'heart-of-the-empire', 'packs'])}
    out.sort(key=lambda m: (order[m['box']], m['wave'], m['pack'] or '', m['title']))
    js = ('// Generated by tools/build-skirmish.py. Do not edit by hand.\n'
          '// Map layouts from the Skirmish Map Puzzle Guides by Trevor Payton (thereisnotry on the FFG forums).\n'
          'export const SKIRMISH_MAPS = ' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
    (ROOT / 'js' / 'data' / 'skirmish-maps.js').write_text(js)
    print(len(out), 'maps,', round(len(js) / 1024), 'KB', file=sys.stderr)


main()
