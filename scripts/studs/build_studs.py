"""Generate photographic stud sprites for the stud try-on.

Round is the REAL stud from the reference ear photo (cut out by clean_ear.py), so it is a
photograph. Every other shape is ray-traced from real cut geometry (gemrt.py), then its
brightness distribution and white balance are matched to that photographed diamond and it
is softened to the photo's sharpness — so every shape looks shot in the same light, on the
same ear. Prongs are polished yellow / white gold. Output is opaque inside the piece with
only an anti-aliased edge.

Run clean_ear.py first.

Run from the repo root:
  python3 -I scripts/studs/build_studs.py
Outputs:
  public/images/tryon/studs/<shape>[-up|-down]-<yg|wg>.png
  src/data/studSprites.generated.ts   (sprite px, post point, px-per-mm at 1 ct)
"""
import json
import math
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemrt  # noqa: E402

gemrt.use_stud_env()

ROOT = os.getcwd()
OUT = os.path.join(ROOT, 'public/images/tryon/studs')
TS_OUT = os.path.join(ROOT, 'src/data/studSprites.generated.ts')

PX_PER_MM = 48  # sprite resolution at 1 ct

# The reference photo: its stud is a 2.5 ct round (8.69 mm) and measures 77.2 px across.
PHOTO_STUD = os.path.join(ROOT, 'public/images/tryon/studs/round-photo.png')
PHOTO_CT = 2.5
PHOTO_STONE_R = 38.6
PHOTO_POST = (52.6, 52.6)
EAR_PX_PER_MM = 2 * PHOTO_STONE_R / (6.4 * PHOTO_CT ** (1 / 3))   # ≈ 8.89, mirrors studTryOn.ts
# photo sharpness: the ear is shown at ~EAR_PX_PER_MM, so blur the 48 px/mm render to match
PHOTO_BLUR_PX = 0.55 * PX_PER_MM / EAR_PX_PER_MM


def load_reference():
    """Luma quantiles + white balance of the photographed diamond (RGB 0..1)."""
    img = cv2.imread(PHOTO_STUD, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise SystemExit('run scripts/studs/clean_ear.py first (round-photo.png missing)')
    rgb = img[..., [2, 1, 0]].astype(np.float64) / 255
    yy, xx = np.mgrid[0:img.shape[0], 0:img.shape[1]]
    inner = np.hypot(xx - PHOTO_POST[0], yy - PHOTO_POST[1]) < PHOTO_STONE_R - 3
    px = rgb[inner]
    Y = px @ np.array([0.299, 0.587, 0.114])
    q = np.quantile(Y, np.linspace(0, 1, 257))
    tint = (px / np.maximum(Y[:, None], 1e-3)).mean(0)
    return q, tint


REF_Q, REF_TINT = load_reference()


def match_photo(col):
    """Map ray-traced stone colours onto the photographed diamond's tonal range."""
    Y = col @ np.array([0.299, 0.587, 0.114])
    order = np.argsort(Y, kind='stable')
    rank = np.empty_like(Y)
    rank[order] = np.linspace(0, 1, Y.size)
    Ym = np.interp(rank, np.linspace(0, 1, REF_Q.size), REF_Q)
    chroma = col / np.maximum(Y[:, None], 1e-3)
    # keep a little of the traced dispersion, take the photo's white balance
    c = REF_TINT[None, :] * (1 + 0.35 * (chroma - 1))
    return np.clip(Ym[:, None] * c, 0, 1)
SS = 2          # supersampling
PAD_MM = 0.9

# Face-up L x W (mm) at 1.00 ct per stone, long axis vertical. Mirrors src/data/studTryOn.ts.
SIZES = {
    'round': (6.4, 6.4), 'princess': (5.5, 5.5), 'cushion': (5.8, 5.6), 'radiant': (6.5, 5.5),
    'oval': (7.7, 5.4), 'pear': (8.5, 5.5), 'marquise': (10.0, 5.0), 'emerald': (7.0, 5.2),
    'asscher': (5.5, 5.5), 'baguette': (8.0, 4.0), 'heart': (6.5, 6.8), 'trillion': (6.6, 7.2),
}
STEP = {
    # (corner cut as fraction of half-width, crown steps, pavilion steps)
    'emerald': (0.22, [(0.06, 42), (0.06, 36), (0.055, 30)], [(0.12, 52), (0.14, 46), (0.225, 40)]),
    'asscher': (0.55, [(0.07, 42), (0.06, 36), (0.05, 30)], [(0.11, 54), (0.12, 48), (0.12, 42), (0.13, 36)]),
    'baguette': (0.04, [(0.08, 40), (0.07, 32)], [(0.14, 50), (0.18, 42), (0.16, 36)]),
}
BRILLIANT_START = {  # outline index where the facet layout starts (tip / edge middle)
    'princess': 90, 'cushion': 90, 'radiant': 90,
}


def stone_outline(shape, L, W, flip=False):
    x, y = gemrt.outline_points(shape, L, W)
    if shape in ('emerald', 'asscher', 'baguette'):
        A, B = W / 2, L / 2
        cut, _, _ = STEP[shape]
        c = cut * (min(A, B) if shape == 'asscher' else A)
        pts = [(-A + c, -B), (A - c, -B), (A, -B + c), (A, B - c), (A - c, B), (-A + c, B), (-A, B - c), (-A, -B + c)]
        x, y = gemrt._poly(pts, 720)
    if flip:
        y = -y
    return x, y


def stone_planes(shape, x, y, L, W):
    if shape in STEP:
        A, B = W / 2, L / 2
        cut, crown, pav = STEP[shape]
        c = cut * (min(A, B) if shape == 'asscher' else A)
        return gemrt.step_planes(A, B, c, W, crown, pav)
    if shape == 'heart':
        hx, hy = gemrt.convex_hull_outline(x, y)
        tip = int(np.argmax(np.abs(hy) * np.sign(hy[np.argmax(np.abs(hy))])))
        return gemrt.brilliant_planes(hx, hy, W, start_index=tip)
    si = BRILLIANT_START.get(shape, 0)
    if shape in ('pear', 'trillion', 'marquise'):
        si = int(np.argmax(np.abs(y)))  # start at a tip
    return gemrt.brilliant_planes(x, y, W, start_index=si)


def outline_point_toward(x, y, deg):
    """Outline point in direction deg (image coords: 0=right, 90=down)."""
    a = math.radians(deg)
    R = gemrt.radius_fn(x, y)
    r = float(R(np.array([math.atan2(math.sin(a), math.cos(a))]))[0])
    return r * math.cos(a), r * math.sin(a), r


def v_prong(x, y, tip_idx, arm_mm, r):
    """Two capsules hugging the outline on either side of a tip."""
    n = len(x)
    seg = np.hypot(np.diff(np.append(x, x[0])), np.diff(np.append(y, y[0])))
    tx, ty = x[tip_idx], y[tip_idx]
    ln = math.hypot(tx, ty) or 1.0
    ox, oy = tx / ln * r * 0.35, ty / ln * r * 0.35  # sit slightly outside the point
    caps = []
    for direction in (1, -1):
        dist, i = 0.0, tip_idx
        while dist < arm_mm:
            j = (i + direction) % n
            dist += seg[min(i, j)]
            i = j
        caps.append((tx + ox, ty + oy, x[i] * 0.97, y[i] * 0.97, r))
    return caps


def prongs(shape, x, y, L, W, flip):
    """Capsules (x0, y0, x1, y1, r) in mm for the setting."""
    r = 0.42 * (min(L, W) / 5.5) ** 0.5
    caps = []

    def ball(deg, inset=0.12):
        px, py, rr = outline_point_toward(x, y, deg)
        k = (rr - inset) / rr
        caps.append((px * k, py * k, px * k, py * k, r))

    if shape in ('round',):
        for d in (45, 135, 225, 315):
            ball(d)
    elif shape in ('princess', 'cushion', 'radiant', 'asscher', 'emerald', 'baguette'):
        for sx in (-1, 1):
            for sy in (-1, 1):
                ball(math.degrees(math.atan2(sy * L / 2, sx * W / 2)), inset=0.18 if shape != 'cushion' else 0.12)
    elif shape == 'oval':
        for d in (-120, -60, 60, 120):
            ball(d)
    elif shape == 'pear':
        tip = int(np.argmax(-y)) if flip else int(np.argmax(y))  # pointed end
        caps += v_prong(x, y, tip, 1.15, r * 0.78)
        base = 90 if flip else -90  # rounded end
        for d in (base - 48, base + 48):
            ball(d)
    elif shape == 'marquise':
        caps += v_prong(x, y, int(np.argmax(y)), 1.25, r * 0.75)
        caps += v_prong(x, y, int(np.argmin(y)), 1.25, r * 0.75)
    elif shape == 'heart':
        caps += v_prong(x, y, int(np.argmax(y)), 1.1, r * 0.78)
        for d in (-150, -30):
            ball(d)
        # cleft prong: outline point straight above the centre
        cx_idx = int(np.argmin(np.abs(x) + (y > 0) * 99))
        caps.append((x[cx_idx], y[cx_idx] + 0.1, x[cx_idx], y[cx_idx] + 0.1, r * 0.85))
    elif shape == 'trillion':
        # corners: farthest points in three directions
        for d in ((-90, 30, 150) if flip else (90, -30, -150)):
            a = math.radians(d)
            idx = int(np.argmax(x * math.cos(a) + y * math.sin(a)))
            caps += v_prong(x, y, idx, 1.0, r * 0.72)
    return caps


def render_piece(stones, metal, ss_px_per_mm):
    """stones: list of dicts {shape, L, W, flip, rot, cx, cy}. Returns RGBA (supersampled) + bbox."""
    # collect outlines/prongs in world mm
    items = []
    for st in stones:
        x, y = stone_outline(st['shape'], st['L'], st['W'], st.get('flip', False))
        N, h = stone_planes(st['shape'], x, y, st['L'], st['W'])
        caps = prongs(st['shape'], x, y, st['L'], st['W'], st.get('flip', False))
        rot = math.radians(st.get('rot', 0))
        c, s = math.cos(rot), math.sin(rot)
        wx = c * x - s * y + st.get('cx', 0)
        wy = s * x + c * y + st.get('cy', 0)
        Nr, hr = gemrt.rotate_planes(N, h, st.get('rot', 0))
        # translate planes: N.(p - t) <= h  ->  N.p <= h + N.t
        t = np.array([st.get('cx', 0), st.get('cy', 0), 0.0])
        hr = hr + Nr @ t
        wcaps = []
        for (x0, y0, x1, y1, rr) in caps:
            wcaps.append((c * x0 - s * y0 + t[0], s * x0 + c * y0 + t[1], c * x1 - s * y1 + t[0], s * x1 + c * y1 + t[1], rr))
        items.append((wx, wy, Nr, hr, wcaps))
    allx = np.concatenate([it[0] for it in items])
    ally = np.concatenate([it[1] for it in items])
    x0, x1 = allx.min() - PAD_MM, allx.max() + PAD_MM
    y0, y1 = ally.min() - PAD_MM, ally.max() + PAD_MM
    k = ss_px_per_mm
    w = int(math.ceil((x1 - x0) * k / SS)) * SS
    hgt = int(math.ceil((y1 - y0) * k / SS)) * SS
    gx, gy = np.meshgrid((np.arange(w) + 0.5) / k + x0, (np.arange(hgt) + 0.5) / k + y0)
    rgb = np.zeros((hgt, w, 3))
    alpha = np.zeros((hgt, w))
    stone_mask = np.zeros((hgt, w), bool)
    for (wx, wy, Nr, hr, _) in items:
        m = gemrt.inside_outline(gx, gy, wx, wy)
        if m.any():
            col = match_photo(gemrt.tone(gemrt.trace(Nr, hr, gx[m], gy[m])))
            rgb[m] = col
            alpha[m] = 1
            stone_mask |= m
    metal_mask = np.zeros((hgt, w), bool)
    for (_, _, _, _, wcaps) in items:
        mask, nx, ny, nz = gemrt.capsules_field(gx, gy, wcaps)
        metal_mask |= mask
        if mask.any():
            col = gemrt.tone(gemrt.shade_metal(nx[mask], ny[mask], nz[mask], metal))
            rgb[mask] = col
            alpha[mask] = 1
    # the photo is soft: blur the stone interior to its sharpness (edges stay crisp via alpha)
    if PHOTO_BLUR_PX > 0:
        # normalised blur: only stone pixels contribute, so the edge doesn't pull in black
        stone_mask = stone_mask & ~metal_mask  # prongs over the stone stay crisp metal
        sm = stone_mask.astype(np.float32)
        num = cv2.GaussianBlur((rgb * sm[..., None]).astype(np.float32), (0, 0), PHOTO_BLUR_PX * SS)
        den = cv2.GaussianBlur(sm, (0, 0), PHOTO_BLUR_PX * SS)
        blurred = num / np.maximum(den, 1e-4)[..., None]
        rgb = np.where(stone_mask[..., None], blurred, rgb)
    rgba = np.dstack([rgb * alpha[..., None], alpha]).astype(np.float32)
    # premultiplied downsample → straight alpha
    small = cv2.resize(rgba, (w // SS, hgt // SS), interpolation=cv2.INTER_AREA)
    a = small[..., 3:4]
    col = np.where(a > 1e-4, small[..., :3] / np.maximum(a, 1e-4), 0)
    out = np.dstack([col, a])
    # snap near-opaque interior to fully opaque (only the outer AA ring stays partial)
    out[..., 3] = np.where(out[..., 3] > 0.985, 1.0, out[..., 3])
    origin = (-x0 * k / SS, -y0 * k / SS)  # world (0,0) mm in final px
    return out, origin


def save_png(path, rgba):
    img = (np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(path, cv2.cvtColor(img, cv2.COLOR_RGBA2BGRA))


def main():
    os.makedirs(OUT, exist_ok=True)
    ss_k = PX_PER_MM * SS
    jobs = []
    for shape, (L, W) in SIZES.items():
        if shape == 'pear':
            jobs.append(('pear-up', [dict(shape='pear', L=L, W=W, flip=True)]))
            jobs.append(('pear-down', [dict(shape='pear', L=L, W=W, flip=False)]))
        elif shape == 'trillion':
            jobs.append(('trillion', [dict(shape='trillion', L=L, W=W, flip=True)]))
        else:
            jobs.append((shape, [dict(shape=shape, L=L, W=W)]))
    # Pear & emerald (toi-et-moi): two 0.5 ct stones per 1 ct, set on a diagonal
    s = 0.5 ** (1 / 3)
    pL, pW = SIZES['pear'][0] * s, SIZES['pear'][1] * s
    eL, eW = SIZES['emerald'][0] * s, SIZES['emerald'][1] * s
    jobs.append(('toi-et-moi', [
        dict(shape='emerald', L=eL, W=eW, rot=-28, cx=-1.95, cy=-2.0),
        dict(shape='pear', L=pL, W=pW, rot=-28, flip=False, cx=1.95, cy=2.35),
    ]))
    meta = {}
    # Round: the photographed stud itself (white gold in the photo); yellow gold recolours
    # the claws only.
    photo = cv2.imread(PHOTO_STUD, cv2.IMREAD_UNCHANGED)
    cv2.imwrite(os.path.join(OUT, 'round-wg.png'), photo)
    yy, xx = np.mgrid[0:photo.shape[0], 0:photo.shape[1]]
    # the four claws only (measured tip directions), not the whole girdle ring
    ang = np.degrees(np.arctan2(yy - PHOTO_POST[1], xx - PHOTO_POST[0]))
    claw_dirs = [np.degrees(np.arctan2(ty, tx)) for tx, ty in ((-24.9, -29.6), (33.9, -27.1), (-32.4, 30.4), (28.9, 34.2))]
    near = np.zeros(ang.shape, bool)
    for d in claw_dirs:
        near |= np.abs((ang - d + 180) % 360 - 180) < 9
    rr = np.hypot(xx - PHOTO_POST[0], yy - PHOTO_POST[1])
    # outside the girdle the wedge is all claw; over the stone, only the claw's narrow core
    core = np.zeros(ang.shape, bool)
    for d in claw_dirs:
        core |= np.abs((ang - d + 180) % 360 - 180) < 4.5
    claws = ((near & (rr > PHOTO_STONE_R + 0.5)) | (core & (rr > PHOTO_STONE_R - 3))) & (photo[..., 3] > 0)
    f = photo[..., :3].astype(np.float64)
    Y = f @ np.array([0.114, 0.587, 0.299])
    gold_bgr = np.array([0.42, 0.80, 1.0])
    gold = np.clip(Y[..., None] * gold_bgr * 1.12, 0, 255)
    yg = photo.copy()
    yg[..., :3] = np.where(claws[..., None], gold, f).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, 'round-yg.png'), yg)
    meta['round'] = {
        'w': photo.shape[1], 'h': photo.shape[0],
        'post': {'x': PHOTO_POST[0], 'y': PHOTO_POST[1]},
        # sprite px per mm at 1 ct (the sprite itself is the 2.5 ct photo)
        'pxPerMm': round(EAR_PX_PER_MM * PHOTO_CT ** (1 / 3), 4),
    }
    jobs = [j for j in jobs if j[0] != 'round']
    for name, stones in jobs:
        for metal in ('yg', 'wg'):
            rgba, origin = render_piece(stones, metal, ss_k)
            fn = f'{name}-{metal}.png'
            save_png(os.path.join(OUT, fn), rgba)
            if metal == 'yg':
                interior = rgba[..., 3]
                print(f'{name}: {rgba.shape[1]}x{rgba.shape[0]}  opaque {(interior >= 1).mean():.3f}')
        h, w = rgba.shape[:2]
        meta[name] = {
            'w': w, 'h': h,
            # post = centre of the stone (world origin); toi-et-moi: between the two stones
            'post': {'x': round(origin[0], 2), 'y': round(origin[1], 2)},
            'pxPerMm': PX_PER_MM,
        }
    with open(TS_OUT, 'w') as f:
        f.write('// Generated by scripts/studs/build_studs.py — do not edit by hand.\n')
        f.write('// Sprites are drawn at 1 ct per stone; post = where the post exits (stone centre).\n')
        f.write('export const studSprites = ')
        f.write(json.dumps(meta, indent=2))
        f.write(' as const\n')


main()
