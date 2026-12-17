#!/usr/bin/env python3
"""Builds the in-game sprites from the original character drawings in assets/ref.

The drawings are NOT redrawn. Each one is only
  * cropped to its own bounding box,
  * reduced to game resolution with an area (box) filter on premultiplied colour,
  * given a hard alpha edge so it sits cleanly on pixel-art backgrounds,
  * colour-snapped to a small palette taken from the drawing itself.
Donggyu's picture is split into its three separate parts (head, fist, finger hand)
so they can move independently in the boss fight.

Output: src/sprites.js  (base64 PNGs, so the game also runs from file://)
        assets/sprites/*.png (for inspection)
"""
import base64, io, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, "assets", "ref")
OUT = os.path.join(ROOT, "assets", "sprites")
os.makedirs(OUT, exist_ok=True)


def load(name):
    return np.array(Image.open(os.path.join(REF, name)).convert("RGBA")).astype(np.float64) / 255.0


def crop(a, box=None):
    if box is None:
        ys, xs = np.where(a[:, :, 3] > 0)
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    x0, y0, x1, y1 = box
    return a[y0:y1, x0:x1]


def area_resize(a, scale):
    """Premultiplied box-filter downscale."""
    h, w = a.shape[:2]
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    pm = a.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    img = Image.fromarray((pm * 255).round().astype(np.uint8), "RGBA")
    # BOX in Pillow does exact area averaging
    r = np.array(img.resize((nw, nh), Image.BOX)).astype(np.float64) / 255.0
    al = r[:, :, 3:4]
    rgb = np.where(al > 0, r[:, :, :3] / np.maximum(al, 1e-6), 0)
    return np.concatenate([np.clip(rgb, 0, 1), al], axis=2)


def palette_of(a, n):
    """Representative colours of the original drawing (k-means on opaque pixels)."""
    px = a[a[:, :, 3] > 0.9][:, :3]
    rng = np.random.default_rng(1)
    px = px[rng.choice(len(px), min(len(px), 6000), replace=False)]
    cent = px[rng.choice(len(px), n, replace=False)]
    for _ in range(30):
        d = ((px[:, None, :] - cent[None]) ** 2).sum(-1)
        lab = d.argmin(1)
        for k in range(n):
            if (lab == k).any():
                cent[k] = px[lab == k].mean(0)
    return cent


def ink_coverage(src, scale, out_shape, lum_t=0.38):
    lum = src[:, :, :3] @ np.array([0.3, 0.59, 0.11])
    m = ((lum < lum_t) & (src[:, :, 3] > 0.5)).astype(np.float64)
    img = Image.fromarray((m * 255).astype(np.uint8), "L")
    r = np.array(img.resize((out_shape[1], out_shape[0]), Image.BOX)).astype(np.float64) / 255.0
    return r


def snap(a, pal, alpha_cut=0.42, ink_bias=True, ink=None, ink_t=0.4):
    h, w = a.shape[:2]
    out = np.zeros((h, w, 4))
    al = a[:, :, 3]
    solid = al >= alpha_cut
    rgb = a[:, :, :3]
    d = ((rgb[:, :, None, :] - pal[None, None]) ** 2).sum(-1)
    idx = d.argmin(-1)
    out[:, :, :3] = pal[idx]
    out[:, :, 3] = solid
    if ink_bias:
        # keep the drawing's dark line work readable: pixels that were partly
        # covered by ink become ink, not a muddy mid-tone
        lum = rgb @ np.array([0.3, 0.59, 0.11])
        darkest = pal[np.argmin(pal @ np.array([0.3, 0.59, 0.11]))]
        inkm = solid & (lum < 0.05)
        if ink is not None:
            inkm |= solid & (ink > ink_t)
        out[inkm, :3] = darkest
    # silhouette outline: an opaque pixel next to transparency gets the line colour
    # only where the source already had a line there (keeps it faithful)
    return out


def keep_features(src, out, scale, lum_t=0.2, min_area=6, max_area=400):
    """Small ink marks (eyes, mouth corners) can vanish when reduced. Put one
    pixel of ink back at the centre of every such mark from the drawing."""
    lum = src[:, :, :3] @ np.array([0.3, 0.59, 0.11])
    m = (lum < lum_t) & (src[:, :, 3] > 0.5)
    lab, n = ndimage.label(m)
    darkest = out[out[:, :, 3] > 0][:, :3]
    ink = darkest[np.argmin(darkest @ np.array([0.3, 0.59, 0.11]))]
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if not (min_area <= len(ys) <= max_area):
            continue
        # only marks inside the silhouette (not on the outer contour)
        cy, cx = ys.mean(), xs.mean()
        oy, ox = int(cy * out.shape[0] / src.shape[0]), int(cx * out.shape[1] / src.shape[1])
        if 1 <= oy < out.shape[0] - 1 and 1 <= ox < out.shape[1] - 1 and out[oy - 1:oy + 2, ox - 1:ox + 2, 3].min() > 0:
            out[oy, ox, :3] = ink
    return out


def outline(a, col=(0.106, 0.114, 0.18)):
    """1px dark contour around the silhouette (the drawing's own line colour),
    so the white hoodie still reads against snow after reduction."""
    h, w = a.shape[:2]
    out = np.zeros((h + 2, w + 2, 4))
    out[1:-1, 1:-1] = a
    al = out[:, :, 3] > 0
    grow = np.zeros_like(al)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        grow |= np.roll(np.roll(al, dy, 0), dx, 1)
    edge = grow & ~al
    out[edge, :3] = col
    out[edge, 3] = 1
    return out


def to_png(a):
    img = Image.fromarray((a * 255).round().astype(np.uint8), "RGBA")
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return img, buf.getvalue()


sprites = {}


def emit(name, a):
    img, data = to_png(a)
    img.save(os.path.join(OUT, name + ".png"))
    img.resize((img.width * 6, img.height * 6), Image.NEAREST).save(os.path.join(OUT, "_x6_" + name + ".png"))
    sprites[name] = "data:image/png;base64," + base64.b64encode(data).decode()
    print(f"{name:14s} {img.width}x{img.height}")


# ---------------------------------------------------------------- Rigun
RIGUN_SCALE = float(sys.argv[1]) if len(sys.argv) > 1 else 0.28
views = {
    "rigun_front": "rigun_front.png",
    "rigun_left": "rigun_side_a.png",
    "rigun_right": "rigun_side_b.png",
    "rigun_back": "rigun_back.png",
}
allpx = np.concatenate([load(f).reshape(-1, 4) for f in views.values()])
rpal = palette_of(allpx.reshape(-1, 1, 4), 20)
for name, f in views.items():
    src = crop(load(f))
    small = area_resize(src, RIGUN_SCALE)
    sn = snap(small, rpal, ink=ink_coverage(src, RIGUN_SCALE, small.shape, 0.07), ink_t=0.3)
    emit(name, outline(sn))
    # a larger version for story panels / title (still a reduction, never redrawn)
    big = area_resize(src, 0.62)
    emit(name + "_l", outline(snap(big, rpal, alpha_cut=0.5)))

# ---------------------------------------------------------------- Donggyu
dg = load("donggyu.png")
lab, n = ndimage.label(dg[:, :, 3] > 0)
parts = []
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    if len(ys) > 200:
        parts.append((len(ys), i, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)))
parts.sort(key=lambda p: p[2][0])  # left to right: fist, head, finger
fist, head, finger = parts[0], parts[1], parts[2]
dpal = palette_of(dg, 16)
DG_SCALE = 0.62
for name, (cnt, lid, box) in (("dg_head", head), ("dg_fist", fist), ("dg_finger", finger)):
    part = dg.copy()
    part[lab != lid] = 0
    src = crop(part, box)
    sm = area_resize(src, DG_SCALE)
    emit(name, snap(sm, dpal, ink=ink_coverage(src, DG_SCALE, sm.shape), ink_t=0.3))
emit("dg_full", snap(area_resize(crop(dg), 0.5), dpal))

with open(os.path.join(ROOT, "src", "sprites.js"), "w") as fh:
    fh.write("// generated by tools/build_sprites.py from assets/ref (original drawings)\n")
    fh.write("const SPRITE_DATA = {\n")
    for k, v in sprites.items():
        fh.write(f'  {k}: "{v}",\n')
    fh.write("};\n")
