#!/usr/bin/env python3
"""Build js/data/rules.js from three PDFs:

  pasi.pdf  The Consolidated Star Wars: Imperial Assault Rules by Pasi 'a1bert' Ojala (main text)
  rrg.pdf   FFG Rules Reference Guide (original wording, shown on request and used for source tags)
  faq.pdf   FFG FAQ 4.0 (used for source tags)

Usage: python3 tools/build-rules.py <folder with pasi.pdf rrg.pdf faq.pdf>

Each block of Pasi's text is tagged with where it most likely comes from:
  rrg   wording matches the Rules Reference Guide
  faq   wording matches FAQ 4.0
  pasi  purple text: Pasi's own explanation where no official ruling exists
  other the rest: expansion rulebooks, rulesheets and known rulings that Pasi merged in
"""
import html
import json
import re
import subprocess
import sys
from difflib import SequenceMatcher
from pathlib import Path

import pdfplumber
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
IMG = ROOT / 'assets' / 'rules'
IMG.mkdir(parents=True, exist_ok=True)

PURPLE = (0.6, 0.0, 1.0)


def style_of(ch):
    f = ch['fontname'].split('+')[-1]
    return {
        'sym': 'ImperialAssaultSymbols' in f,
        'b': 'Bold' in f,
        'i': 'Italic' in f or '-It' in f,
        'mono': 'Mono' in f,
        'purple': tuple(round(v, 2) for v in (ch.get('non_stroking_color') or ())) == PURPLE,
        'size': round(ch['size']),
        'font': f,
    }


def page_lines(page):
    """Group characters into lines; symbol glyphs sit a point lower than the text, so join them in."""
    chars = [c for c in page.chars if c['text'] not in ('�',)]
    chars.sort(key=lambda c: (c['top'], c['x0']))
    lines = []
    for c in chars:
        for ln in lines:
            if abs(ln['top'] - c['top']) <= 2.5 or (style_of(c)['sym'] and abs(ln['top'] - c['top']) <= 4):
                ln['chars'].append(c)
                break
        else:
            lines.append({'top': c['top'], 'chars': [c]})
    for ln in lines:
        ln['chars'].sort(key=lambda c: c['x0'])
        ln['x0'] = ln['chars'][0]['x0']
        ln['bottom'] = max(c['bottom'] for c in ln['chars'])
        ln['text'] = ''.join(c['text'] for c in ln['chars'])
    lines.sort(key=lambda l: l['top'])
    return lines


def runs_html(chars):
    """Styled runs to HTML. Spaces are kept; the PDF leaves a gap where each symbol sits."""
    out = []
    cur = None
    buf = ''
    prev = None

    def flush():
        nonlocal buf
        if not buf:
            return
        s = cur
        if s['sym']:
            # The symbol font is encoded at U+F000 + ASCII.
            t = html.escape(''.join(chr(ord(ch) - 0xF000) if ord(ch) >= 0xF000 else ch for ch in buf).strip(), quote=False)
        else:
            t = html.escape(buf, quote=False)
        if s['sym']:
            t = f'<span class="sym">{t}</span>'
        if not s['sym']:
            if s['b']:
                t = f'<b>{t}</b>'
            if s['i']:
                t = f'<i>{t}</i>'
        if s['purple']:
            t = f'<span class="pasi">{t}</span>'
        out.append(t)
        buf = ''

    for c in chars:
        s = style_of(c)
        key = (s['sym'], s['b'], s['i'], s['purple'])
        # Insert a space when there is a visible gap the PDF did not fill.
        if prev is not None and c['x0'] - prev['x1'] > 1.5 and not buf.endswith(' ') and c['text'] != ' ':
            if cur is not None and key == (cur['sym'], cur['b'], cur['i'], cur['purple']):
                buf += ' '
            else:
                flush()
                out.append(' ')
        if cur is None or key != (cur['sym'], cur['b'], cur['i'], cur['purple']):
            flush()
            cur = s
        buf += c['text']
        prev = c
    flush()
    h = ''.join(out)
    h = re.sub(r'\(\s+(<span class="sym">)', r'(\1', h)
    h = re.sub(r'(</span>)\s+\)', r'\1)', h)
    return re.sub(r' {2,}', ' ', h)


def plain(htmltext):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', htmltext))).strip()


def parse_pasi(pdf_path):
    pdf = pdfplumber.open(pdf_path)
    blocks = []  # each: {kind, html, page, y, purple}
    img_n = 0
    render_cache = {}
    for pno, page in enumerate(pdf.pages, start=1):
        lines = [l for l in page_lines(page) if not re.match(r'^\s*Page \d+ / \d+\s*$', l['text'])]
        # Images as blocks at their position.
        items = [('line', l['top'], l) for l in lines]
        for im in page.images:
            w = im['x1'] - im['x0']
            hgt = im['bottom'] - im['top']
            if w < 30 or hgt < 30:
                continue
            items.append(('img', im['bottom'], im))
        items.sort(key=lambda t: t[1])
        prev = None
        pending = []
        real_append = blocks.append

        def add(b):
            # Flush held pictures before any new block starts. Icons go first so they float beside the text.
            if pending:
                for pb in pending:
                    real_append(pb)
                pending.clear()
            real_append(b)
        for kind, top, obj in items:
            if kind == 'img':
                if pno not in render_cache:
                    out = Path('/tmp/rules_p')
                    subprocess.run(['pdftoppm', '-r', '200', '-png', '-singlefile', '-f', str(pno), '-l', str(pno), str(pdf_path), str(out)], check=True)
                    render_cache[pno] = Image.open(str(out) + '.png').convert('RGB')
                k = 200 / 72
                box = (int(obj['x0'] * k), int(obj['top'] * k), int(obj['x1'] * k), int(obj['bottom'] * k))
                img_n += 1
                name = f'pasi-{pno:02d}-{img_n:03d}.webp'
                crop = render_cache[pno].crop(box)
                crop.save(IMG / name, quality=82, method=6)
                small = (obj['x1'] - obj['x0']) < 80 and (obj['bottom'] - obj['top']) < 80
                # Text often wraps beside a picture: hold the picture until the paragraph ends.
                pending.append({'kind': 'icon' if small else 'img', 'src': f'assets/rules/{name}', 'w': crop.width, 'h': crop.height, 'page': pno})
                continue
            l = obj
            st = style_of(l['chars'][0])
            text = l['text'].strip()
            if not text:
                continue
            first = l['chars'][0]['text']
            colour = tuple(round(v, 2) for v in (l['chars'][0].get('non_stroking_color') or ()))
            big = max(round(c['size']) for c in l['chars'])
            if pno == 1 and l['top'] < 130 and 'AgencyFB' in st['font']:
                if 'NOTES' in text.upper():
                    add({'kind': 'h2', 'html': 'Notes from Pasi (v1.4)', 'page': pno})
                continue
            if 'AgencyFB' in st['font'] and big >= 21 and colour == (0.6, 0.0, 0.0):
                add({'kind': 'h1', 'html': html.escape(text), 'page': pno})
                prev = None
                continue
            if 'AgencyFB' in st['font'] and big >= 17:
                add({'kind': 'h2', 'html': html.escape(text), 'page': pno})
                prev = None
                continue
            if 'AgencyFB' in st['font'] and colour == (1.0, 0.6, 0.0):
                add({'kind': 'h3', 'html': html.escape(nice(text)), 'page': pno})
                prev = None
                continue
            if 'AgencyFB' in st['font']:
                add({'kind': 'h4', 'html': html.escape(nice(re.sub(r'\s+', ' ', text))), 'page': pno})
                prev = None
                continue
            if 'Arimo' in st['font'] and 'Contents' in text:
                return blocks
            if st['mono'] and blocks and blocks[-1]['kind'] == 'related' and not text.startswith('Related Topics'):
                blocks[-1]['text'] += ' ' + text
                continue
            if st['mono'] and text.startswith('Related Topics'):
                add({'kind': 'related', 'text': text.split(':', 1)[1].strip(), 'page': pno})
                prev = None
                continue
            body = runs_html(l['chars'])
            gap = (l['top'] - prev['bottom']) if prev else 99
            if first in '•':
                add({'x': l['x0'], 'kind': 'li', 'html': re.sub(r'^\s*(<[^>]+>)*•\s*', lambda m: m.group(0).replace('•', ''), body, count=1).strip(), 'page': pno})
            elif first in '━':
                add({'x': l['x0'], 'kind': 'li2', 'html': re.sub(r'^\s*(<[^>]+>)*━\s*', lambda m: m.group(0).replace('━', ''), body, count=1).strip(), 'page': pno})
            elif prev is not None and gap < 6 and blocks and blocks[-1]['kind'] in ('p', 'li', 'li2') \
                    and not re.match(r'^\d+\.\s', text) and l['x0'] >= blocks[-1].get('x', 0) - 2:
                blocks[-1]['html'] += ' ' + body.strip()
            elif prev is None and blocks and blocks[-1]['kind'] in ('li', 'li2') and l['x0'] > 60 and not re.match(r'^[A-Z][A-Z ]{3,}$', text):
                # A list item that runs onto the next page.
                blocks[-1]['html'] += ' ' + body.strip()
            elif all(style_of(c)['b'] or c['text'] == ' ' for c in l['chars']) and len(text) < 70:
                add({'kind': 'h3', 'html': body.strip(), 'page': pno})
            else:
                add({'x': l['x0'], 'kind': 'p', 'html': body.strip(), 'page': pno})
            prev = l
        for pb in pending:
            blocks.append(pb)
        pending.clear()
    return blocks


SMALL = {'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'vs', 'with'}


def nice(t):
    """ALL CAPS headings to title case, keeping roman numerals and short words."""
    if not t.isupper():
        return t
    words = t.lower().split(' ')
    out = []
    for i, w in enumerate(words):
        if re.fullmatch(r'[ivx]+:?', w):
            out.append(w.upper())
        elif w == 'xp' or w == 'vps':
            out.append(w.upper() if w == 'xp' else 'VPs')
        elif i and w in SMALL:
            out.append(w)
        else:
            out.append(w[:1].upper() + w[1:])
    return ' '.join(out).replace('“you”', '“You”')


def entries_from_blocks(blocks):
    """Split into sections (h1) and entries (h2)."""
    sections = []
    sec = {'title': 'About this document', 'entries': []}
    entry = None
    for b in blocks:
        if b['kind'] == 'h1':
            if entry:
                sec['entries'].append(entry)
                entry = None
            if sec['entries']:
                sections.append(sec)
            sec = {'title': nice(plain(b['html'])), 'entries': []}
            continue
        if b['kind'] == 'h2':
            if entry:
                sec['entries'].append(entry)
            entry = {'title': nice(plain(b['html'])), 'page': b['page'], 'blocks': []}
            continue
        if entry is None:
            entry = {'title': sec['title'], 'page': b['page'], 'blocks': []}
        entry['blocks'].append(b)
    if entry:
        sec['entries'].append(entry)
    sections.append(sec)
    if sections[0]['entries'] and sections[0]['entries'][0]['title'] == 'About this document':
        sections[0]['entries'][0]['title'] = "Notes from Pasi (v1.4)"
    return sections


# Source text for tagging --------------------------------------------------

def norm_tokens(s):
    return re.findall(r"[a-z0-9]+", s.lower())


def shingles(tokens, n=5):
    return {' '.join(tokens[i:i + n]) for i in range(max(0, len(tokens) - n + 1))}


def pdf_text(path):
    return subprocess.run(['pdftotext', str(path), '-'], capture_output=True, text=True).stdout


def rrg_entries(path):
    """RRG glossary: split each column on its 12 pt Agency headings."""
    pdf = pdfplumber.open(path)
    entries = {}
    cur = None
    for pno, page in enumerate(pdf.pages, start=1):
        mid = page.width / 2
        for half in (page.crop((0, 0, mid, page.height)), page.crop((mid, 0, page.width, page.height))):
            for l in page_lines(half):
                st = style_of(l['chars'][0])
                t = l['text'].strip()
                if not t:
                    continue
                if 'AgencyFB' in st['font'] and 17 <= st['size'] <= 19:
                    cur = {'title': t, 'page': pno, 'lines': []}
                    entries.setdefault(t.lower(), cur)
                    continue
                if 'AgencyFB' in st['font'] or 'Teuton' in st['font']:
                    continue
                if cur is not None and st['size'] >= 9:
                    first = l['chars'][0]['text']
                    body = runs_html(l['chars']).strip()
                    if first == '•' or (l['x0'] - (mid if l['x0'] > mid else 0)) < 50 and cur['lines'] and cur['lines'][-1].endswith('.') and not body.startswith(('•')):
                        cur['lines'].append(body)
                    elif cur['lines']:
                        cur['lines'][-1] += ' ' + body
                    else:
                        cur['lines'].append(body)
    return entries


# Written for this site. Replaces Pasi's opening notes and the document introduction,
# whose points are summarised here.
PASI_URL = 'https://boardgamegeek.com/filepage/168240/the-consolidated-star-wars-imperial-assaulttm-rule'
ABOUT = {
    'title': 'About this page',
    'entries': [{
        'title': 'About this rules reference',
        'id': 'about',
        'page': 1,
        'sources': [],
        'blocks': [{'kind': 'p', 'html': t} for t in [
            'This page puts every Imperial Assault rule in one place. It combines the Rules Reference Guide, FAQ 4.0, '
            'the rulebooks and rulesheets from each expansion, and known rulings.',
            'It is built from <a href="' + PASI_URL + '" target="_blank" rel="noopener"><i>The Consolidated Star Wars: '
            'Imperial Assault Rules</i></a> (v1.4) by Pasi ‘a1bert’ Ojala. Pasi set out to fix a few gaps and '
            'inconsistencies in the Rules Reference Guide and ended up merging every rules source into one document. '
            'He also rewrote the text in gender-neutral language, so many rules are not word for word from the originals.',
            'Where no official ruling settles a question, Pasi gives his best reading of the rules. In the "With sources" '
            'view these notes are tagged Pasi and shown in purple. Treat them as how an experienced player would rule at '
            'the table, not as official rulings.',
            'Most rules apply to campaign, skirmish and the Legends of the Alliance app. A rule for one mode only says '
            '"during a campaign" or "during a skirmish".',
            'Page references in the text link to the matching rule. When exact wording matters, open "RRG wording" on an '
            'entry or check the original documents. For tournaments, the official documents and the current IACP rules apply.',
            '<b>Star Wars</b> © &amp; ™ Lucasfilm Ltd. <b>Star Wars: Imperial Assault</b> © Fantasy Flight Games.',
        ]],
    }],
}


def main():
    blocks = parse_pasi(SRC / 'pasi.pdf')
    sections = entries_from_blocks(blocks)

    rrg_txt = pdf_text(SRC / 'rrg.pdf')
    faq_txt = pdf_text(SRC / 'faq.pdf')
    rrg_sh = shingles(norm_tokens(rrg_txt))
    faq_sh = shingles(norm_tokens(faq_txt))
    rrg = rrg_entries(SRC / 'rrg.pdf')

    # Page index for cross references: Pasi page -> entries starting there.
    by_page = {}
    titles = {}
    for s in sections:
        for e in s['entries']:
            e['id'] = re.sub(r'[^a-z0-9]+', '-', e['title'].lower()).strip('-')
            by_page.setdefault(e['page'], []).append(e)
            titles[e['title'].lower()] = e['id']

    for s in sections:
        for e in s['entries']:
            for b in e['blocks']:
                if b['kind'] in ('h3', 'h4'):
                    b['id'] = e['id'] + '--' + re.sub(r'[^a-z0-9]+', '-', plain(b['html']).lower()).strip('-')
                    titles.setdefault(plain(b['html']).lower(), b['id'])

    counts = {'rrg': 0, 'faq': 0, 'pasi': 0, 'other': 0}
    for s in sections:
        for e in s['entries']:
            srcs = set()
            for b in e['blocks']:
                if b['kind'] in ('img', 'icon', 'related', 'h3', 'h4'):
                    continue
                txt = plain(b['html'])
                toks = norm_tokens(txt)
                sh = shingles(toks)
                purple_chars = len(plain(''.join(re.findall(r'<span class="pasi">(.*?)</span>', b['html']))))
                if purple_chars and purple_chars >= 0.5 * max(1, len(txt)):
                    tag = 'pasi'
                elif not sh:
                    tag = 'rrg' if any(t in rrg_txt.lower() for t in [txt.lower()]) else 'other'
                else:
                    r = len(sh & rrg_sh) / len(sh)
                    f = len(sh & faq_sh) / len(sh)
                    tag = 'rrg' if r >= 0.45 and r >= f else 'faq' if f >= 0.45 else 'rrg' if r >= 0.3 else 'faq' if f >= 0.3 else 'other'
                if purple_chars and tag != 'pasi':
                    b['note'] = True  # contains a short purple note
                    srcs.add('pasi')
                b['src'] = tag
                counts[tag] += 1
                srcs.add(tag)
            if e['title'].startswith('Notes from Pasi'):
                for b in e['blocks']:
                    if 'src' in b:
                        b['src'] = 'pasi'
                        b.pop('note', None)
                srcs = {'pasi'}
            e['sources'] = sorted(srcs)
            # Original RRG wording, when the RRG has an entry of the same name.
            key = e['title'].lower()
            cand = rrg.get(key) or rrg.get(key.rstrip('s')) or rrg.get(key + 's')
            if cand:
                lines = []
                for ln in cand['lines']:
                    ln = re.sub(r'\s+', ' ', ln.replace('\t', ' ')).strip()
                    if ln.startswith('<b>Related Topics'):
                        continue
                    lines.append(['li', ln[1:].strip()] if ln.startswith('•') else ['p', ln])
                e['rrg'] = {'page': cand['page'], 'blocks': lines}

    # Cross references: "Name" p.12 and Related Topics.
    def link_html(h):
        def repl(m):
            name, page = m.group(1), int(m.group(2))
            target = titles.get(name.lower()) or titles.get(name.lower().rstrip('s'))
            if not target:
                on_page = by_page.get(page) or []
                target = on_page[0]['id'] if on_page else None
            return f'<a href="#rules/{target}">“{name}”</a>' if target else m.group(0)
        h = re.sub(r'[“"]([^”"<]{2,60})[”"]\s*(?:on\s*)?p(?:age)?\.?\s*(\d+)', repl, h)

        # Bare page references such as "Reach (p.51)": link the words before them when they name an entry.
        def repl2(m):
            before, page = m.group(1), int(m.group(2))
            cands = (by_page.get(page) or []) + (by_page.get(page - 1) or [])
            low = before.lower()
            for e in sorted(cands, key=lambda e: -len(e['title'])):
                t = e['title'].lower()
                for form in (t, t + 's', t.rstrip('s')):
                    if low.endswith(form):
                        cut = len(before) - len(form)
                        return f'{before[:cut]}<a href="#rules/{e["id"]}">{before[cut:]}</a>'
            if cands:
                return f'{before} (<a href="#rules/{cands[0]["id"]}">see {cands[0]["title"]}</a>)'
            return m.group(0)
        h = re.sub(r'([^()<>]{0,60}?)\s*\(p\.\s*(\d+)\)', repl2, h)
        return h

    for s in sections:
        for e in s['entries']:
            for b in e['blocks']:
                if 'html' in b:
                    b['html'] = link_html(b['html'])
                if b['kind'] == 'related':
                    links = []
                    for part in b['text'].split(','):
                        part = part.strip()
                        m = re.match(r'(.*?)\s*(\d+)?$', part)
                        name = m.group(1).strip()
                        tid = titles.get(name.lower()) or titles.get(name.lower().rstrip('s')) or titles.get(name.lower() + 's')
                        if not tid and m.group(2):
                            on_page = by_page.get(int(m.group(2))) or []
                            tid = on_page[0]['id'] if on_page else None
                        links.append([name, tid])
                    b['links'] = links
                    del b['text']
            # Drop page numbers and positions from blocks to keep the data small.
            for b in e['blocks']:
                b.pop('page', None)
                b.pop('x', None)

    # Our own introduction replaces Pasi's notes and the document introduction.
    if sections[0]['title'] == 'About this document':
        sections[0] = ABOUT
    for s in sections:
        s['entries'] = [e for e in s['entries'] if e['id'] != 'introduction']
    out = {'sections': [{'title': s['title'], 'entries': s['entries']} for s in sections], 'counts': counts}
    js = ('// Generated by tools/build-rules.py. Do not edit by hand.\n'
          "// Main text: The Consolidated Star Wars: Imperial Assault Rules (v1.4) by Pasi 'a1bert' Ojala.\n"
          '// Original wording: Rules Reference Guide and FAQ 4.0, (c) Fantasy Flight Games.\n'
          'export const RULES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    (ROOT / 'js' / 'data' / 'rules.js').write_text(js)
    n = sum(len(s['entries']) for s in sections)
    print(f'{len(sections)} sections, {n} entries, {round(len(js) / 1024)} KB, tags {counts}, '
          f'{sum(1 for s in sections for e in s["entries"] if "rrg" in e)} with RRG wording')


main()
