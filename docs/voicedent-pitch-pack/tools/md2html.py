#!/usr/bin/env python3
"""Minimal Markdown -> HTML for the VoiceDent pitch pack."""
import re, sys, html, os

def inline(s):
    s = html.escape(s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<!\*)\*([^*]+)\*(?!\*)', r'<em>\1</em>', s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', r'<a href="\2">\1</a>', s)
    s = re.sub(r'(?<!["=>])(https?://[^\s<)]+)', r'<a href="\1">\1</a>', s)
    return s

def convert(md):
    lines = md.split('\n')
    out, i = [], 0
    list_open = None
    def close_list():
        nonlocal list_open
        if list_open:
            out.append(f'</{list_open}>')
            list_open = None
    while i < len(lines):
        line = lines[i]
        # table
        if line.startswith('|') and i + 1 < len(lines) and re.match(r'^\|[\s:|-]+\|$', lines[i+1]):
            close_list()
            header = [c.strip() for c in line.strip().strip('|').split('|')]
            out.append('<table><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in header) + '</tr></thead><tbody>')
            i += 2
            while i < len(lines) and lines[i].startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                out.append('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in cells) + '</tr>')
                i += 1
            out.append('</tbody></table>')
            continue
        if re.match(r'^\s*[-*]\s+\[[ x]\]\s+', line):
            if list_open != 'ul':
                close_list(); out.append('<ul class="check">'); list_open = 'ul'
            box = '☑' if '[x]' in line else '☐'
            item = re.sub(r'^\s*[-*]\s+\[[ x]\]\s+', '', line)
            out.append('<li>' + box + ' ' + inline(item) + '</li>')
            i += 1; continue
        if re.match(r'^\s*[-*]\s+', line):
            if list_open != 'ul':
                close_list(); out.append('<ul>'); list_open = 'ul'
            item = re.sub(r'^\s*[-*]\s+', '', line)
            out.append('<li>' + inline(item) + '</li>')
            i += 1; continue
        if re.match(r'^\s*\d+\.\s+', line):
            if list_open != 'ol':
                close_list(); out.append('<ol>'); list_open = 'ol'
            item = re.sub(r'^\s*\d+\.\s+', '', line)
            out.append('<li>' + inline(item) + '</li>')
            i += 1; continue
        close_list()
        if not line.strip():
            i += 1; continue
        if line.startswith('#'):
            lvl = len(line) - len(line.lstrip('#'))
            out.append(f'<h{min(lvl,4)}>{inline(line.lstrip("# ").strip())}</h{min(lvl,4)}>')
        elif line.strip() in ('---', '***', '___'):
            out.append('<hr>')
        elif line.startswith('> '):
            out.append(f'<blockquote>{inline(line[2:])}</blockquote>')
        else:
            out.append(f'<p>{inline(line)}</p>')
        i += 1
    close_list()
    return '\n'.join(out)

CSS = """
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #111; }
h1 { font-size: 22pt; margin: 0 0 6pt; }
h2 { font-size: 15pt; margin: 18pt 0 6pt; border-bottom: 1.5pt solid #111; padding-bottom: 3pt; }
h3 { font-size: 12pt; margin: 14pt 0 4pt; }
h4 { font-size: 11pt; margin: 10pt 0 3pt; }
p { margin: 4pt 0; }
ul, ol { margin: 4pt 0 4pt 16pt; padding: 0; }
li { margin: 1.5pt 0; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0; font-size: 9pt; }
th, td { border: 0.6pt solid #999; padding: 3pt 5pt; text-align: left; vertical-align: top; }
th { background: #eee; }
code { font-family: "SF Mono", Menlo, monospace; font-size: 8.8pt; background: #f2f2f2; padding: 0 2pt; }
a { color: #0b57d0; text-decoration: none; }
blockquote { margin: 6pt 0 6pt 10pt; padding: 3pt 0 3pt 8pt; border-left: 2.5pt solid #0b57d0; color: #222; }
hr { border: none; border-top: 0.6pt solid #ccc; margin: 10pt 0; }
.cover { page-break-after: always; }
.cover h1 { font-size: 30pt; }
.cover .sub { font-size: 13pt; color: #444; margin-top: 4pt; }
.cover .meta { margin-top: 24pt; font-size: 10pt; color: #555; }
.doc { page-break-before: always; }
.check li { list-style: none; margin-left: -12pt; }
"""

def main(files, title):
    parts = [f'<div class="cover"><h1>{html.escape(title)}</h1>'
             '<div class="sub">Питч-пакет: цифры, текст выступления, слайды, ответы на вопросы, сдача</div>'
             '<div class="meta">VoiceDent · интеграция для VoiceOS · Vibe Code Nights<br>4 декабря 2026</div></div>']
    for f in files:
        with open(f, encoding='utf-8') as fh:
            parts.append(f'<div class="doc">{convert(fh.read())}</div>')
    doc = f'<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>{html.escape(title)}</title><style>{CSS}</style></head><body>' + '\n'.join(parts) + '</body></html>'
    return doc

if __name__ == '__main__':
    out = sys.argv[1]
    files = sys.argv[2:]
    open(out, 'w', encoding='utf-8').write(main(files, 'VoiceDent — питч-пакет'))
    print('wrote', out, os.path.getsize(out), 'bytes')
