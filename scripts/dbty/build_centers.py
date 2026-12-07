"""Generate Diamonds-by-the-Yard center-stone sprites from the round bezel photo.

The round bezel asset (public/images/dbty/layers/pendant-round-yg.png) is polar-remapped
into each outline (oval, pear, marquise, emerald) so lighting on the gold rim stays
consistent with the photo, and the rim keeps a constant real thickness.
Emerald is ray-traced as a real step cut (emerald_rt.py) instead of warped brilliant facets.

Run from the repo root:
  python3 -I scripts/dbty/build_centers.py
Outputs:
  public/images/dbty/centers/<shape>-<ns|ew>.png   (opaque inside, AA edges only)
  src/data/dbtyCenters.generated.ts                  (sprite geometry for the runtime)
"""
import json
import math
import os

import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import emerald_rt  # noqa: E402  (sibling module; -I mode skips the script dir)

ROOT = os.getcwd()
SRC = os.path.join(ROOT, 'public/images/dbty/layers/pendant-round-yg.png')
OUT = os.path.join(ROOT, 'public/images/dbty/centers')
TS_OUT = os.path.join(ROOT, 'src/data/dbtyCenters.generated.ts')

PX_PER_MM = 40          # sprite resolution
RIM_MM = 0.6            # bezel metal rim thickness
SS = 2                  # supersample factor
PAD = 6                 # transparent padding (px, final)

# Round asset geometry (measured): center, outer radius, inner (stone) radius
RC = (202.5, 211.5)
R_OUT = 196.5
R_IN = 160.0

# Face-up stone dimensions at 3 ct (length x width, mm). Runtime scales by cbrt(ct / 3).
SHAPES = {
    'round': (9.3, 9.3),
    'oval': (11.0, 7.6),
    'pear': (12.6, 8.0),
    'marquise': (15.0, 7.5),
    'emerald': (10.0, 7.4),
}
# Chain attach angle (deg from straight up, mirrored left/right) per shape+orientation.
ATTACH_DEG = {
    ('round', 'ns'): 50,
    ('oval', 'ns'): 42, ('oval', 'ew'): 62,
    ('pear', 'ns'): 40, ('pear', 'ew'): 62,
    ('marquise', 'ns'): 30, ('marquise', 'ew'): 70,
    ('emerald', 'ns'): 36, ('emerald', 'ew'): 58,
}


def outline(shape, L, W, n=2048):
    """Closed outline points (x, y) in mm, long axis vertical, centred on bbox; pear tip down."""
    a, b = L / 2, W / 2
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    if shape in ('round', 'oval'):
        x, y = b * np.cos(t), a * np.sin(t)
    elif shape == 'pear':
        X = np.cos(t)
        Y = np.sin(t) * ((1 - np.cos(t)) / 2) ** 0.55
        Y = Y / np.abs(Y).max()
        x, y = Y * b, X * a           # X=+1 (tip) -> y=+a (down)
        y = y - (y.max() + y.min()) / 2
    elif shape == 'marquise':
        h = b / a
        R = (1 + h * h) / (2 * h)
        d = R - h
        X = np.cos(t)
        Y = np.sign(np.sin(t)) * (np.sqrt(np.maximum(R * R - X * X, 0)) - d)
        x, y = Y * a, X * a
    elif shape == 'emerald':
        c = 0.2 * b                   # cut-corner size
        pts = [(-b + c, -a), (b - c, -a), (b, -a + c), (b, a - c), (b - c, a), (-b + c, a), (-b, a - c), (-b, -a + c)]
        pts.append(pts[0])
        xs, ys = [], []
        per = n // 8
        for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
            s = np.linspace(0, 1, per, endpoint=False)
            xs.append(x0 + (x1 - x0) * s)
            ys.append(y0 + (y1 - y0) * s)
        x, y = np.concatenate(xs), np.concatenate(ys)
    else:
        raise ValueError(shape)
    return x, y


def polar_radius_fn(x, y):
    th = np.arctan2(y, x)
    r = np.hypot(x, y)
    order = np.argsort(th)
    th, r = th[order], r[order]
    th = np.concatenate([th - 2 * np.pi, th, th + 2 * np.pi])
    r = np.concatenate([r, r, r])
    return lambda q: np.interp(q, th, r)


def build(shape, orient, src, dims=None, rim_mm=RIM_MM, name=None):
    L, W = dims or SHAPES[shape]
    x, y = outline(shape, L + 2 * rim_mm, W + 2 * rim_mm)
    if orient == 'ew':
        x, y = y, -x                   # rotate -90deg: tip/long axis -> horizontal (pear tip right)
    elif shape == 'pear':
        y = -y                         # north-south pear is worn tip up, round end down
    k = PX_PER_MM * SS
    x, y = x * k, y * k
    Rfn = polar_radius_fn(x, y)
    pad = PAD * SS
    w = int(math.ceil(x.max() - x.min())) + 2 * pad
    h = int(math.ceil(y.max() - y.min())) + 2 * pad
    cx, cy = -x.min() + pad, -y.min() + pad
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32) + 0.5, np.arange(h, dtype=np.float32) + 0.5)
    dx, dy = gx - cx, gy - cy
    th = np.arctan2(dy, dx)
    r = np.hypot(dx, dy)
    Ro = Rfn(th)
    # rim thickness measured along the outline normal, not radially (keeps metal at tips/corners)
    eps = 0.002
    dR = (Rfn(th + eps) - Rfn(th - eps)) / (2 * eps)
    rim = rim_mm * k * np.minimum(np.sqrt(1 + (dR / np.maximum(Ro, 1)) ** 2), 3.5)
    inner = np.maximum(Ro - rim, 1)
    src_r = np.where(r <= inner, r / inner * (R_IN - 2),
                     R_IN + (r - inner) / rim * (R_OUT - R_IN))
    src_r = np.minimum(src_r, R_OUT - 0.5)
    mx = (RC[0] + src_r * np.cos(th)).astype(np.float32)
    my = (RC[1] + src_r * np.sin(th)).astype(np.float32)
    out = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    if shape == 'emerald':
        # stone girdle = bezel outline inset by the rim (mm, sprite axes, y down)
        A, B = (W / 2, L / 2) if orient == 'ns' else (L / 2, W / 2)
        c_out = 0.2 * (W / 2 + rim_mm)
        # the girdle tucks a little under the rim so no gap shows at the cut corners
        tuck = 0.12
        A, B = A + tuck, B + tuck
        c_stone = c_out - rim_mm * (2 - math.sqrt(2)) - 0.25
        m = r <= inner - 0.5
        rgb = emerald_rt.render(A, B, c_stone, W, (dx[m] / k).astype(float), (dy[m] / k).astype(float))
        # crisp thin dark lines along facet edges (as in a real emerald photo): wherever the
        # facet path of neighbouring rays changes
        idimg = np.full(r.shape, -1, np.int64)
        idimg[m] = emerald_rt.render.ids
        edge = np.zeros(r.shape, np.float32)
        for ax in (0, 1):
            for sh in (1, -1):
                edge = np.maximum(edge, (np.roll(idimg, sh, ax) != idimg).astype(np.float32))
        edge = cv2.GaussianBlur(edge, (0, 0), 0.6 * SS)
        rgb = rgb * (1 - 0.3 * np.clip(edge[m], 0, 1))[:, None]
        stone = (rgb * 255).astype(np.float32)
        out_f = out[..., :3].astype(np.float32)
        out_f[m] = stone[:, ::-1]  # RGB -> BGR
        out[..., :3] = np.clip(out_f, 0, 255).astype(np.uint8)
    alpha = np.where(r <= Ro, 255, 0).astype(np.uint8)
    out[..., 3] = alpha
    # premultiply-safe downsample: zero colour outside to avoid fringes
    out[alpha == 0] = 0
    out = cv2.resize(out, (w // SS, h // SS), interpolation=cv2.INTER_AREA)
    # attach points (outline at +/- angle from up, in final px)
    ang = math.radians(ATTACH_DEG.get((shape, orient), 90))
    pts = {}
    for side, s in (('left', -1), ('right', 1)):
        t = math.atan2(-math.cos(ang), s * math.sin(ang))  # screen coords, up = -y
        R = float(Rfn(np.array([t]))[0])
        pts[side] = {'x': round((cx + R * math.cos(t)) / SS, 2), 'y': round((cy + R * math.sin(t)) / SS, 2),
                     'nx': round(math.cos(t), 4), 'ny': round(math.sin(t), 4)}
    meta = {
        'src': f'images/dbty/centers/{name or shape + "-" + orient}.png',
        'w': w // SS, 'h': h // SS,
        'cx': round(cx / SS, 2), 'cy': round(cy / SS, 2),
        'pxPerMm': PX_PER_MM,
        'attach': pts,
    }
    return out, meta


def main():
    src = cv2.imread(SRC, cv2.IMREAD_UNCHANGED)
    if src is None or src.shape[2] != 4:
        raise SystemExit('round bezel asset missing or not RGBA')
    os.makedirs(OUT, exist_ok=True)
    metas = {}
    for shape in SHAPES:
        for orient in (('ns',) if shape == 'round' else ('ns', 'ew')):
            img, meta = build(shape, orient, src)
            cv2.imwrite(os.path.join(OUT, f'{shape}-{orient}.png'), img)
            metas[f'{shape}-{orient}'] = meta
            print(shape, orient, img.shape[1], 'x', img.shape[0])
    # chain station: small round bezel, proportionally heavier rim (as on the real piece)
    img, meta = build('round', 'ns', src, dims=(4.0, 4.0), rim_mm=0.45, name='station')
    cv2.imwrite(os.path.join(OUT, 'station.png'), img)
    metas['station'] = meta
    print('station', img.shape[1], 'x', img.shape[0])
    with open(TS_OUT, 'w') as f:
        f.write('// Generated by scripts/dbty/build_centers.py — do not edit by hand.\n')
        f.write('// Sprite px for each center stone at 3 ct; attach = chain jump-ring points on the rim.\n')
        f.write('export const dbtyCenterSprites = ')
        f.write(json.dumps(metas, indent=2))
        f.write(' as const\n')


main()
