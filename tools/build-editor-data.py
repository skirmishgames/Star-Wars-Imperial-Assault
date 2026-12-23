#!/usr/bin/env python3
"""Build the mission editor's tile art and component data.

    python3 tools/build-editor-data.py <clone of lvisintini/imperial-assault-data>

Writes assets/tiles/<id><side>.webp (64 px per space), assets/figures/*.webp (card art for figure
portraits) and js/data/editor.js.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SQ = 64

BOXES = {
    'Imperial Assault Core Set': ('core', 'Core'),
    'Twin Shadows': ('twin-shadows', 'Twin Shadows'),
    'Return to Hoth': ('return-to-hoth', 'Hoth'),
    'The Bespin Gambit': ('bespin-gambit', 'Bespin'),
    "Jabba's Realm": ('jabbas-realm', 'Jabba'),
    'Heart of the Empire': ('heart-of-the-empire', 'Empire'),
    'Tyrants of Lothal': ('tyrants-of-lothal', 'Lothal'),
}
TILE_PREFIX = {
    'core': 'core', 'twin-shadows': 'twin', 'return-to-hoth': 'hoth', 'bespin-gambit': 'bespin',
    'jabbas-realm': 'jabba', 'heart-of-the-empire': 'heart', 'tyrants-of-lothal': 'lothal',
}


# Where the head (or the hull) sits in each card's art: across (0 to 1), down (pixels), crop size (pixels),
# all in the 476 x 226 art window of a 476 x 740 card. Elite cards share the entry of the regular card.
FOCUS = {
    '000': (.47, 48, 130), 'atdp': (.33, 55, 150), 'atst': (.37, 80, 170), 'agentblaisecampaign': (.435, 70, 140),
    'ahsokatano': (.40, 70, 140), 'allianceranger': (.48, 65, 130), 'alliancesmuggler': (.33, 70, 130),
    'bt1': (.47, 80, 160), 'bantharider': (.42, 118, 200), 'bobafett': (.515, 64, 130), 'bossk': (.35, 52, 125),
    'c3po': (.48, 68, 130), 'c110p': (.50, 85, 170), 'captainterro': (.34, 60, 140), 'chewbacca': (.34, 68, 140),
    'clawditeshapeshifter': (.39, 55, 120), 'darthvader': (.32, 54, 130), 'deathtroopercampaign': (.43, 60, 140),
    'dengar': (.405, 55, 125), 'dewbackrider': (.31, 110, 210), 'ewebengineer': (.68, 105, 200),
    'echobasetrooper': (.39, 60, 130), 'emperorpalpatine': (.27, 58, 130), 'ezrabridgercampaign': (.34, 75, 130),
    'gamorreanguard': (.34, 76, 170), 'generalsorin': (.575, 52, 115), 'generalweiss': (.47, 90, 190),
    'greedo': (.4, 74, 140), 'hkassassindroid': (.35, 75, 160), 'hansolo': (.28, 92, 135),
    'heavystormtrooper': (.39, 62, 140), 'herasyndulla': (.375, 78, 130), 'hiredgun': (.41, 62, 140),
    'hondoohnakacampaign': (.51, 55, 130), 'ig88': (.29, 62, 150), 'isbinfiltrator': (.36, 55, 120),
    'imperialofficer': (.34, 66, 130), 'jabbathehuttcampaign': (.38, 90, 200), 'jawascavenger': (.34, 95, 170),
    'jettrooper': (.40, 55, 130), 'kananjarruscampaign': (.50, 68, 130), 'kaynsomos': (.63, 75, 135),
    'landocalrissian': (.30, 58, 130), 'leiaorganacampaign': (.56, 68, 135), 'lothcat': (.34, 95, 180),
    'lukeskywalker': (.27, 72, 135), 'lukeskywalkerjedi': (.29, 68, 135), 'maul': (.35, 62, 135),
    'nexu': (.30, 85, 160), 'obiwankenobicampaign': (.44, 52, 115), 'probedroid': (.49, 95, 190),
    'r2d2campaign': (.33, 95, 200), 'rancorcampaign': (.36, 90, 200), 'rebelsaboteur': (.46, 68, 140),
    'rebeltrooper': (.66, 58, 125), 'riottroopercampaign': (.39, 75, 160), 'royalguard': (.47, 72, 145),
    'royalguardchampion': (.40, 68, 140), 'sc2mrepulsortank': (.45, 115, 220), 'sabinewrencampaign': (.47, 60, 125),
    'sentrydroid': (.37, 75, 165), 'snowtrooper': (.49, 62, 140), 'stormtrooper': (.60, 62, 130),
    'thegrandinquisitor': (.62, 68, 135), 'thrawncampaign': (.39, 70, 135), 'trandoshanhunter': (.39, 75, 150),
    'tuskenraider': (.57, 70, 140), 'ugnaughttinkerer': (.37, 80, 150), 'wampa': (.57, 110, 180),
    'weequaypirate': (.31, 45, 135), 'wingguard': (.51, 65, 130), 'wookieewarrior': (.36, 62, 145),
    'zeborrelios': (.48, 60, 130),
}


def product_name(name):
    # The Luke Skywalker and Darth Vader packs ship inside the Core Set.
    if name.startswith('Imperial Assault Core') or name in ('Darth Vader', 'Luke Skywalker'):
        return 'Core Set'
    return name


def connectors(alpha, w, h, mx, my, mask):
    """Jigsaw tabs (T) and notches (N) on each outside edge, keyed "x,y,side"."""
    px = alpha.load()

    def opaque(x, y):
        return 0 <= x < alpha.width and 0 <= y < alpha.height and px[x, y] > 127

    out = {}
    for y in range(h):
        for x in range(w):
            if mask[y][x] != '#':
                continue
            for d, (dx, dy) in {'n': (0, -1), 's': (0, 1), 'w': (-1, 0), 'e': (1, 0)}.items():
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and mask[ny][nx] == '#':
                    continue
                beyond = within = 0
                for t in range(2, SQ - 2):
                    for depth in range(6, 14):
                        if d in 'ns':
                            line = my + (y + (d == 's')) * SQ
                            sign = -1 if d == 'n' else 1
                            a, b = (mx + x * SQ + t, line + sign * depth), (mx + x * SQ + t, line - sign * depth)
                        else:
                            line = mx + (x + (d == 'e')) * SQ
                            sign = -1 if d == 'w' else 1
                            a, b = (line + sign * depth, my + y * SQ + t), (line - sign * depth, my + y * SQ + t)
                        beyond += opaque(*a)
                        within += not opaque(*b)
                if beyond > 60:
                    out[f'{x},{y},{d}'] = 'T'
                elif within > 60:
                    out[f'{x},{y},{d}'] = 'N'
    return out


def main(repo):
    repo = Path(repo)

    def load(name):
        return json.loads((repo / 'data' / f'{name}.json').read_text(encoding='utf-8'))

    sources = {s['id']: s for s in load('sources')}
    contents = {}
    for row in load('source-contents'):
        contents.setdefault((row['content_type'], row['content_id']), []).append(
            (sources[row['source_id']], row['quantity']))

    out_dir = ROOT / 'assets' / 'tiles'
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir = ROOT / 'assets' / 'figures'

    tiles = {}
    tile_key = {}
    for t in load('map-tiles'):
        src, copies = contents[('map-tiles', t['id'])][0]
        box, short = BOXES[src['name']]
        tid = f'{TILE_PREFIX[box]}-{t["number"]:02d}'
        tile_key[t['id']] = tid
        rec = {'box': box, 'name': f'{short} {t["number"]:02d}', 'n': t['number'], 'copies': copies, 'sides': {}}
        for side in ('a', 'b'):
            im = Image.open(repo / 'images' / 'small' / t[f'side_{side}']).convert('RGBA')
            im.save(out_dir / f'{tid}{side}.webp', 'WEBP', quality=82, method=5)
            w, h = im.width // SQ, im.height // SQ
            mx, my = (im.width - w * SQ) // 2, (im.height - h * SQ) // 2
            alpha = im.getchannel('A')
            mask = [''.join('#' if alpha.getpixel((mx + x * SQ + SQ // 2, my + y * SQ + SQ // 2)) > 127 else '.'
                            for x in range(w)) for y in range(h)]
            rec['sides'][side] = {'w': w, 'h': h, 'mx': mx, 'my': my, 'mask': mask,
                                  'join': connectors(alpha, w, h, mx, my, mask)}
        tiles[tid] = rec

    # Deployment cards used in campaign play, plus how many figures exist for each.
    links = load('record-links')
    minis = {m['id']: m for m in load('miniatures')}
    figures = {}
    for l in links:
        if l['relation'] == 'figure-of' and l['to_type'] == 'deployment-cards':
            qty = sum(q for _, q in contents.get(('miniatures', l['from_id']), []))
            cur = figures.setdefault(l['to_id'], {})
            cur[l['from_id']] = (minis[l['from_id']]['squares'], qty)

    groups = {}
    for c in load('deployment-cards'):
        if 'Campaign' not in c['modes']:
            continue
        srcs = contents.get(('deployment-cards', c['id']), [])
        srcs.sort(key=lambda s: (s[0]['name'] != 'Imperial Assault Core Set', s[0]['name']))
        gid = c['iaspec']
        figs = figures.get(c['id'], {})
        rec = {
            'name': c['name'], 'elite': c['elite'], 'unique': c['unique'], 'side': c['affiliation'],
            'size': c['deployment_group'], 'cost': c['deployment_cost'], 'reinforce': c['reinforce_cost'],
            'health': c.get('health'), 'speed': c.get('speed'), 'traits': c.get('traits') or [],
            'product': srcs[0][0]['name'] if srcs else '',
            'squares': max((v[0] for v in figs.values()), default=1),
            'figures': sum(v[1] for v in figs.values()),
        }
        if c.get('description'):
            rec['desc'] = c['description']
        rec['product'] = product_name(rec['product'])
        while gid in groups:
            gid += 'x'
        # Portrait for the map: the art window of the card, shared by the regular and elite versions.
        base = gid[5:] if gid.startswith('elite') else gid
        base = base if base in FOCUS else base.replace('campaign', '') if base.replace('campaign', '') in FOCUS else base + 'campaign'
        if base in FOCUS:
            fig_dir.mkdir(parents=True, exist_ok=True)
            card = Image.open(repo / 'images' / 'large' / c['image']).convert('RGB').resize((476, 740), Image.LANCZOS)
            card.crop((0, 92, 476, 318)).resize((357, 170), Image.LANCZOS).save(fig_dir / f'{base}.webp', 'WEBP', quality=80, method=5)
            fx, fy, size = FOCUS[base]
            rec['art'] = [base, fx, round(fy / 226, 3), round(size / 226, 3)]
        else:
            print('no portrait focus for', gid)
        groups[gid] = rec

    heroes = []
    for h in load('heroes'):
        srcs = contents.get(('heroes', h['id']), [])
        product = srcs[0][0]['name'] if srcs else ''
        heroes.append({'name': h['name'], 'product': product_name(product)})
    heroes.sort(key=lambda x: x['name'])

    # Official layouts, so a fan mission can start from a known shape.
    maps = {m['id']: m for m in load('maps')}
    mission_types = {}
    for m in load('missions'):
        mission_types.setdefault(m['map_id'], m['content_type'])
    layouts = {}
    for row in load('map-layouts'):
        rec = maps[row['map_id']]
        for p in row['placements']:
            layouts.setdefault(rec['name'], {'group': '', 'tiles': []})['tiles'].append(
                [tile_key[row['tile_id']], row['side'].lower(), p['x'], p['y'], p['rotation']]
                + ([p['section']] if p['section'] else []))
    for mid, m in maps.items():
        if m['name'] in layouts:
            kind = mission_types.get(mid, '')
            layouts[m['name']]['group'] = 'skirmish' if 'skirmish' in kind or not kind else 'raid' if 'raid' in kind else 'campaign'

    def js(v):
        return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

    out = ('// Generated by tools/build-editor-data.py from lvisintini/imperial-assault-data (MIT). Do not edit by hand.\n'
           f'export const TILES = {js(tiles)};\n'
           f'export const GROUPS = {js(dict(sorted(groups.items(), key=lambda kv: (kv[1]["name"], kv[1]["elite"]))))};\n'
           f'export const HEROES = {js(heroes)};\n'
           f'export const LAYOUTS = {js(dict(sorted(layouts.items())))};\n')
    (ROOT / 'js' / 'data' / 'editor.js').write_text(out, encoding='utf-8')
    print(len(tiles), 'tiles,', len(groups), 'deployment cards,', len(heroes), 'heroes,', len(layouts), 'layouts')


if __name__ == '__main__':
    main(sys.argv[1])
