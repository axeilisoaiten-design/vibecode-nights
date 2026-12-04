#!/usr/bin/env python3
"""Minimal PDF text extractor for Flate-encoded, hex-string Tj PDFs."""
import re, sys, zlib

def load(path):
    return open(path, 'rb').read()

def get_objects(data):
    objs = {}
    for m in re.finditer(rb'(\d+)\s+(\d+)\s+obj\b', data):
        num = int(m.group(1))
        start = m.end()
        end = data.find(b'endobj', start)
        objs[num] = data[start:end]
    return objs

def get_stream(body):
    m = re.search(rb'stream\r?\n', body)
    if not m:
        return None
    start = m.end()
    end = body.rfind(b'endstream')
    raw = body[start:end]
    if b'FlateDecode' in body[:m.start()]:
        try:
            return zlib.decompress(raw)
        except Exception:
            try:
                return zlib.decompressobj().decompress(raw)
            except Exception:
                return None
    return raw

def parse_cmap(text):
    mapping = {}
    for m in re.finditer(rb'beginbfchar(.*?)endbfchar', text, re.S):
        for a, b in re.findall(rb'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', m.group(1)):
            code = int(a, 16)
            try:
                s = bytes.fromhex(b.decode()).decode('utf-16-be', 'ignore')
            except Exception:
                s = ''
            mapping[code] = (s, len(a) // 2)
    for m in re.finditer(rb'beginbfrange(.*?)endbfrange', text, re.S):
        for a, b, c in re.findall(rb'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', m.group(1)):
            lo, hi = int(a, 16), int(b, 16)
            base = int(c, 16)
            for i in range(lo, hi + 1):
                mapping[i] = (chr(base + i - lo), len(a) // 2)
    return mapping

def resolve(objs, ref):
    body = objs.get(ref, b'')
    return body

def main(path):
    data = load(path)
    objs = get_objects(data)

    # font name per page -> (fontobj, cmap)
    def font_maps(res_body):
        maps = {}
        for m in re.finditer(rb'/(F\d+)\s+(\d+)\s+0\s+R', res_body):
            name = m.group(1).decode()
            fobj = int(m.group(2))
            fb = objs.get(fobj, b'')
            tu = re.search(rb'/ToUnicode\s+(\d+)\s+0\s+R', fb)
            cmap = {}
            if tu:
                st = get_stream(objs.get(int(tu.group(1)), b''))
                if st:
                    cmap = parse_cmap(st)
            maps[name] = cmap
        return maps

    pages = []
    for num, body in objs.items():
        if re.search(rb'/Type\s*/Page[^s]', body):
            pages.append((num, body))
    pages.sort()

    out_pages = []
    for num, body in pages:
        # resources may be inline or ref
        rm = re.search(rb'/Resources\s+(\d+)\s+0\s+R', body)
        if rm:
            res_body = objs.get(int(rm.group(1)), b'')
        else:
            idx = body.find(b'/Resources')
            res_body = b''
            if idx >= 0:
                j = body.find(b'<<', idx)
                if j >= 0:
                    depth = 0
                    k = j
                    while k < len(body) - 1:
                        if body[k:k+2] == b'<<':
                            depth += 1
                            k += 2
                            continue
                        if body[k:k+2] == b'>>':
                            depth -= 1
                            k += 2
                            if depth == 0:
                                break
                            continue
                        k += 1
                    res_body = body[j:k]
        fonts = font_maps(res_body)
        # contents
        cs = []
        cm = re.search(rb'/Contents\s+(\d+)\s+0\s+R', body)
        if cm:
            cs = [int(cm.group(1))]
        else:
            cm = re.search(rb'/Contents\s*\[(.*?)\]', body, re.S)
            if cm:
                cs = [int(x) for x in re.findall(rb'(\d+)\s+0\s+R', cm.group(1))]
        text = b''.join(get_stream(objs.get(c, b'')) or b'' for c in cs)
        out_pages.append(render(text, fonts))
    return out_pages

def render(text, fonts):
    lines = []
    cur = ''
    cur_y = None
    cur_font = None
    for m in re.finditer(rb'BT(.*?)ET', text, re.S):
        block = m.group(1)
        font = 'F4'
        for tok in re.finditer(rb'/(F\d+)\s+([\d.]+)\s+Tf|([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm|([-\d.]+)\s+([-\d.]+)\s+Td|<([0-9A-Fa-f]+)>\s*Tj', block):
            if tok.group(1):
                font = tok.group(1).decode()
            elif tok.group(3) is not None:
                y = float(tok.group(7))
                if cur_y is not None and abs(y - cur_y) > 2:
                    lines.append(cur)
                    cur = ''
                cur_y = y
            elif tok.group(9) is not None:
                dy = float(tok.group(10))
                if abs(dy) > 2:
                    lines.append(cur)
                    cur = ''
            elif tok.group(11) is not None:
                h = tok.group(11)
                code = int(h, 16)
                cmap = fonts.get(font, {})
                ch = cmap.get(code, ('?', 1))[0]
                cur += ch
    if cur:
        lines.append(cur)
    return lines

if __name__ == '__main__':
    for i, page in enumerate(main(sys.argv[1]), 1):
        print(f'===== PAGE {i} =====')
        for line in page:
            if line.strip():
                print(line)
