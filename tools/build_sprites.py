"""Converts the user's original character drawings (ref/*.png) into game-ready
sprites WITHOUT redrawing them: only area-resampling (line-preserving), a 1px
silhouette outline and trimming.  Output: src/chardata.js (data URLs + anchors)
and assets/chars/*.png for inspection.
usage: python3 tools/build_sprites.py"""
import base64, io, json, os
from collections import defaultdict
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
REF = os.path.join(ROOT, 'ref')
OUT = os.path.join(ROOT, 'assets', 'chars')
INK = (0, 0, 0)

def resample(im, s, thr=0.2, cov=0.45):
    W, H = im.size; px = im.load()
    tw, th = max(1, round(W * s)), max(1, round(H * s))
    out = Image.new('RGBA', (tw, th), (0, 0, 0, 0)); op = out.load()
    for ty in range(th):
        for tx in range(tw):
            x0, x1, y0, y1 = tx / s, (tx + 1) / s, ty / s, (ty + 1) / s
            acc = defaultdict(float); tot = a = 0.0
            for sy in range(int(y0), min(H, int(y1 + 0.999))):
                wy = min(y1, sy + 1) - max(y0, sy)
                if wy <= 0: continue
                for sx in range(int(x0), min(W, int(x1 + 0.999))):
                    wx = min(x1, sx + 1) - max(x0, sx)
                    if wx <= 0: continue
                    w = wx * wy; tot += w
                    r, g, b, al = px[sx, sy]
                    if al >= 128: a += w; acc[(r, g, b)] += w
            if tot == 0 or a / tot < cov: continue
            ink = sum(v for c, v in acc.items() if max(c) <= 14)
            if ink / a >= thr: op[tx, ty] = INK + (255,); continue
            fills = [(c, v) for c, v in acc.items() if max(c) > 14]
            if not fills: op[tx, ty] = INK + (255,); continue
            op[tx, ty] = max(fills, key=lambda t: t[1])[0] + (255,)
    return out

def outline(im):
    W, H = im.size
    out = Image.new('RGBA', (W + 2, H + 2), (0, 0, 0, 0)); out.paste(im, (1, 1))
    p = out.load(); src = [[p[x, y] for y in range(H + 2)] for x in range(W + 2)]
    for y in range(H + 2):
        for x in range(W + 2):
            if src[x][y][3]: continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W + 2 and 0 <= ny < H + 2 and src[nx][ny][3] and src[nx][ny][:3] != INK:
                    p[x, y] = INK + (255,); break
    return out

def trim(im):
    bb = im.getbbox(); return im.crop(bb), bb

def to_url(im):
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

def foot_anchor(im):
    """x centre of the lowest 12% of opaque rows, y = bottom"""
    W, H = im.size; p = im.load(); xs = []
    for y in range(int(H * 0.88), H):
        for x in range(W):
            if p[x, y][3]: xs.append(x)
    return (min(xs) + max(xs)) / 2 if xs else W / 2, H

def crop_box(im, box):
    """keep only the connected part (flood fill from the box's opaque pixels nearest its centre)"""
    x0, y0, x1, y1 = box; W, H = im.size; p = im.load()
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    seed = min(((x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if p[x, y][3] >= 128),
               key=lambda q: (q[0] - cx) ** 2 + (q[1] - cy) ** 2)
    seen = {seed}; st = [seed]
    while st:
        a, b = st.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            n = (a + dx, b + dy)
            if 0 <= n[0] < W and 0 <= n[1] < H and n not in seen and p[n][3] >= 128: seen.add(n); st.append(n)
    # include faint anti-aliased pixels touching the part
    m = Image.new('RGBA', im.size, (0, 0, 0, 0)); mp = m.load()
    for q in seen: mp[q] = p[q]
    return m.crop((x0, y0, x1 + 1, y1 + 1))

def main():
    os.makedirs(OUT, exist_ok=True)
    data = {}
    rig = {'front': '1.png', 'left': '2.png', 'right': '3.png', 'back': '4.png'}
    for scale_name, s in (('g', 0.3), ('p', 0.5), ('t', 0.9)):
        for k, f in rig.items():
            im = Image.open(os.path.join(REF, f)).convert('RGBA')
            r = outline(resample(im, s)); r, _ = trim(r)
            ax, ay = foot_anchor(r)
            name = f'rigun_{k}_{scale_name}'
            r.save(os.path.join(OUT, name + '.png'))
            data[name] = {'url': to_url(r), 'ax': ax, 'ay': ay, 'w': r.width, 'h': r.height}
    dg = Image.open(os.path.join(REF, '5.png')).convert('RGBA')
    parts = {'head': (46, 9, 175, 137), 'fist': (7, 131, 76, 189), 'finger': (133, 120, 197, 191)}
    for scale_name, s in (('g', 0.78), ('p', 0.42)):
        for k, box in parts.items():
            c = crop_box(dg, box)
            r = outline(resample(c, s)); r, _ = trim(r)
            name = f'dg_{k}_{scale_name}'
            r.save(os.path.join(OUT, name + '.png'))
            data[name] = {'url': to_url(r), 'ax': r.width / 2, 'ay': r.height / 2, 'w': r.width, 'h': r.height}
    # whole Dounggyu for title / portraits
    for scale_name, s in (('full', 0.62),):
        r = outline(resample(dg, s)); r, _ = trim(r)
        data['dg_' + scale_name] = {'url': to_url(r), 'ax': r.width / 2, 'ay': r.height, 'w': r.width, 'h': r.height}
        r.save(os.path.join(OUT, 'dg_full.png'))
    with open(os.path.join(ROOT, 'src', 'chardata.js'), 'w') as f:
        f.write('// AUTO-GENERATED by tools/build_sprites.py from the original character drawings in ref/.\n')
        f.write("'use strict';\nconst CHARDATA = " + json.dumps(data) + ';\n')
    print('ok', len(data))

main()
