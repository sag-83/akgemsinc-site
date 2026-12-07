"""Stud sprites cut out of real stud photographs (scripts/studs/ref/*.png).

  python3 -I scripts/studs/build_photo_studs.py [debug_dir]

Every shape is a real photographed stud (the round is the one on the try-on ear itself,
cut out by clean_ear.py). For each photo the stone outline and prongs are marked by hand
below (photo px); GrabCut finds the exact edge between them and the skin, the skin colour
is pulled off the anti-aliased rim, and the piece is graded toward the ear photo's light.
The other metal is made by recolouring the prongs only: yellow -> white gold desaturates
the gold, white -> yellow gold tints the marked prong regions.

Outputs
  public/images/tryon/studs/<shape>[-up|-down]-<yg|wg>.png
  src/data/studSprites.generated.ts   (sprite px, post point, px-per-mm at 1 ct)
"""
import json
import math
import os
import sys

import cv2
import numpy as np

ROOT = os.getcwd()
REF_DIR = os.path.join(ROOT, 'scripts/studs/ref')
OUT = os.path.join(ROOT, 'public/images/tryon/studs')
TS_OUT = os.path.join(ROOT, 'src/data/studSprites.generated.ts')
PHOTO_STUD = os.path.join(OUT, 'round-photo.png')

U = 4               # work upscale
OUT_PX_PER_MM = 34  # sprite resolution at 1 ct
# the try-on ear: a 2.5 ct round (6.4 mm at 1 ct) measures 77.2 px across
EAR_PX_PER_MM = 77.2 / (6.4 * 2.5 ** (1 / 3))

# face-up L x W (mm) at 1 ct (long axis vertical); proportions come from the photos, the
# area from the standard 1 ct sizes. Mirrors mmAt1ct in src/data/studTryOn.ts.
STD_MM = {
    'princess': (5.5, 5.5), 'cushion': (5.8, 5.6), 'radiant': (6.5, 5.5), 'oval': (7.7, 5.4),
    'pear': (8.5, 5.5), 'marquise': (10.0, 5.0), 'emerald': (7.0, 5.2), 'asscher': (5.5, 5.5),
    'baguette': (8.0, 4.0), 'heart': (6.5, 6.8), 'trillion': (6.6, 7.2),
}


def circ(x, y, r):
    return ('c', x, y, r)


def poly(*pts):
    return ('p', pts)


def rect(x0, y0, x1, y1, cut=0):
    c = cut
    return poly((x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c))


# Hand marks, photo px. fg = surely the piece; pr = where the edge may be (prongs etc.);
# bg = surely not (neighbouring things); metal = prong regions (white-gold photos only);
# stone = (cx, cy, length px, width px) of the stone, length along the vertical.
REFS = {
    'marquise': dict(src='marquise.png', src_metal='wg', stone=(99, 142, 232, 108),
                     fg=[poly((99, 40), (118, 62), (135, 90), (145, 120), (147, 145), (143, 180), (130, 210), (112, 236),
                              (99, 246), (86, 236), (68, 210), (55, 180), (51, 145), (54, 120), (63, 90), (80, 62))],
                     prongs=[poly((76, 38), (99, 18), (124, 38), (124, 50), (114, 50), (99, 36), (84, 50), (76, 50)),
                             poly((74, 236), (84, 236), (99, 252), (114, 236), (124, 236), (124, 246), (99, 266), (74, 246))]),
    'emerald': dict(src='emerald.png', src_metal='yg', stone=(61.5, 71.5, 117, 79),
                    fg=[rect(28, 19, 95, 124, 5)],
                    prongs=[circ(31.7, 23, 5), circ(100, 23, 5), circ(26.7, 125, 5), circ(98, 125, 5)]),
    'asscher': dict(src='asscher.png', src_metal='yg', stone=(56.5, 38.5, 55, 53), sharpen=0.6,
                    fg=[rect(34, 15, 79, 62, 3)],
                    prongs=[circ(32.5, 16, 3.2), circ(81, 16, 3.2), circ(32, 61, 3.2), circ(81, 61, 3.2)]),
    'heart': dict(src='heart.png', src_metal='yg', stone=(122, 82, 113, 120),
                  fg=[poly((75, 55), (88, 38), (105, 37), (119, 50), (135, 35), (158, 35), (172, 52), (166, 75),
                           (148, 103), (125, 125), (102, 103), (82, 78))],
                  prongs=[circ(68, 43, 7.5), circ(179, 40, 7.5), circ(125, 142, 6.5)]),
    'trillion': dict(src='trillion.png', src_metal='wg', stone=(113, 68, 96, 107),
                     fg=[poly((110, 36), (73, 110), (155, 107))],
                     prongs=[circ(110, 24, 6.5), circ(62, 115, 6.5), circ(165, 111, 6.5)]),
    'princess': dict(src='princess.png', src_metal='yg', stone=(103.5, 64, 50, 50), sharpen=0.5,
                     fg=[rect(84, 43, 124, 85)],
                     prongs=[circ(80, 38, 4), circ(126, 40, 4), circ(79, 87, 4), circ(126, 88, 4)]),
    'cushion': dict(src='cushion.png', src_metal='wg', stone=(100, 78.5, 87, 84),
                    fg=[rect(66, 44, 134, 114, 10)],
                    prongs=[circ(61, 41, 6.5), circ(135, 41, 6.5), circ(62, 115, 6.5), circ(135, 115, 6.5)]),
    'radiant': dict(src='radiant.png', src_metal='wg', stone=(41.5, 63.5, 67, 49), sharpen=0.7,
                    fg=[rect(21, 35, 62, 92, 4)],
                    prongs=[circ(22.5, 34, 4), circ(62.5, 34, 4), circ(22.5, 91, 4), circ(61, 91, 4)]),
    'oval': dict(src='oval.png', src_metal='wg', stone=(46.5, 64.5, 67, 47), sharpen=0.6,
                 fg=[('e', 46.5, 64.5, 19, 29)],
                 prongs=[circ(27.5, 41, 4), circ(67.5, 42.5, 4), circ(29, 89, 4), circ(69, 89, 4)]),
    'toi-et-moi': dict(src='toi-et-moi.png', src_metal='yg', stone=(140.5, 84, 98, 69),
                       fg=[rect(104, 34, 177, 139), poly((85, 45), (93, 65), (92, 95), (83, 113), (65, 120), (50, 108),
                                                          (46, 90), (55, 70), (70, 55))],
                       prongs=[circ(87, 32, 5), circ(34, 100, 5), circ(88, 125, 5)]),
    # a single pear: the brochure's loose pear (sharp studio photo), set in the three gold
    # claws of the pear in the pear & emerald piece (tip claw + two at the round end)
    'pear': dict(src='pear-loose.png', src_metal='wg', stone=(71.5, 96, 172, 107), pear_tip=(70, 10),
                 fg=[poly((70, 25), (85, 45), (100, 75), (110, 110), (108, 145), (95, 168), (71, 175), (47, 168),
                          (32, 145), (30, 110), (40, 75), (55, 45))]),
}
# the pear inside the pear & emerald photo, used only to place the single pear's claws
TOI_PEAR = dict(tip=(89, 31), prongs=[(87, 32), (34, 100), (88, 125)],
                fg=[poly((85, 45), (93, 65), (92, 95), (83, 113), (65, 120), (50, 108), (46, 90), (55, 70), (70, 55))])

def draw(shape_list, h, w, grow=0.0):
    m = np.zeros((h, w), np.uint8)
    for s in shape_list:
        if s[0] == 'c':
            cv2.circle(m, (round(s[1] * U), round(s[2] * U)), max(1, round((s[3] + grow) * U)), 1, -1)
        elif s[0] == 'e':
            cv2.ellipse(m, (round(s[1] * U), round(s[2] * U)), (round((s[3] + grow) * U), round((s[4] + grow) * U)),
                        0, 0, 360, 1, -1)
        else:
            pts = np.array([[x * U, y * U] for x, y in s[1]], np.int32)
            cv2.fillPoly(m, [pts], 1)
            if grow:
                k = int(abs(grow) * U * 2) | 1
                op = cv2.dilate if grow > 0 else cv2.erode
                m = op(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    return m.astype(bool)


def cut_out(ref):
    img = cv2.imread(os.path.join(REF_DIR, ref['src']), cv2.IMREAD_COLOR)
    h0, w0 = img.shape[:2]
    big = cv2.resize(img, (w0 * U, h0 * U), interpolation=cv2.INTER_CUBIC)
    h, w = big.shape[:2]
    fg = draw(ref['fg'], h, w)
    prongs = ref.get('prongs', [])
    metal = draw(prongs, h, w)
    k = int(10 * U * 2) | 1
    pr = cv2.dilate(fg.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(bool)
    pr |= draw(prongs, h, w, grow=2)
    gc = np.full((h, w), cv2.GC_BGD, np.uint8)
    gc[pr] = cv2.GC_PR_FGD
    k = int(3 * U * 2) | 1
    ring = pr & ~cv2.erode(pr.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(bool)
    gc[ring] = cv2.GC_PR_BGD
    cores = [('c', c[1], c[2], c[3] * 0.55) if c[0] == 'c' else c for c in prongs]
    gc[fg | draw(cores, h, w, grow=0)] = cv2.GC_FGD
    bgm, fgm = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(big, gc, None, bgm, fgm, 8, cv2.GC_INIT_WITH_MASK)
    m = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8)
    # keep the piece (all components touching fg), fill holes, smooth the outline
    n, lab = cv2.connectedComponents(m, connectivity=8)
    keep = np.unique(lab[fg & (m > 0)])
    m = np.isin(lab, keep[keep > 0]).astype(np.uint8)
    flood = m.copy()
    cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 1)
    m = m | (1 - flood)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (U + 1, U + 1))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.9 * U)
    alpha = np.clip((soft - 0.5) * 1.6 + 0.5, 0, 1)  # ~1 photo px anti-aliased rim
    # pull the skin off the rim: colours near the edge come from just inside
    inner = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * U + 1, 2 * U + 1)))
    hole = ((alpha > 0) & (inner == 0)).astype(np.uint8)
    col = cv2.inpaint(big, hole * 255, 2 * U, cv2.INPAINT_TELEA)
    # keep the real rim where it's already neutral (metal / girdle), replace skin-tinted
    f = big.astype(np.float32)
    sat = (f.max(2) - f.min(2)) / np.maximum(f.max(2), 1)
    use_inpaint = (hole > 0) & (sat > 0.12)
    rgb = np.where(use_inpaint[..., None], col, big).astype(np.float32)
    if ref.get('sharpen'):
        bl = cv2.GaussianBlur(rgb, (0, 0), 1.0 * U)
        rgb = np.clip(rgb + ref['sharpen'] * (rgb - bl), 0, 255)
    return rgb, alpha, metal & (alpha > 0)


def white_balance(rgb, alpha, stone_px):
    """Grade the photo toward the ear photo's light: its diamond's white balance + range."""
    ref = cv2.imread(PHOTO_STUD, cv2.IMREAD_UNCHANGED).astype(np.float32)
    yy, xx = np.mgrid[0:ref.shape[0], 0:ref.shape[1]]
    inner = np.hypot(xx - 52.6, yy - 52.6) < 35
    rpx = ref[..., :3][inner]
    f = rgb[stone_px]
    # per-channel gain on the stone so its average colour matches the ear stud's
    gain = rpx.mean(0) / np.maximum(f.mean(0), 1)
    gain = gain / gain.max() * min(1.0, (rpx.mean() / f.mean()) ** 0.5 * gain.max())
    gain = 1 + 0.75 * (gain - 1)
    # blown highlights stay white (a gain on them would tint them)
    hi = np.clip((rgb.max(2, keepdims=True) - 200) / 50, 0, 1)
    g = 1 + (gain[None, None, :] - 1) * (1 - hi)
    return np.clip(rgb * g, 0, 255)


def gold_score(rgb):
    hsv = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    hue_ok = np.clip(1 - np.abs(hsv[..., 0] - 18) / 16, 0, 1)
    return np.clip((hsv[..., 1] - 40) / 60, 0, 1) * hue_ok


def pear_frame(alpha, tip):
    """tip, axis (tip -> centroid), its normal, length along the axis, width, width centre."""
    ys, xs = np.nonzero(alpha > 0.5)
    t = np.array(tip, float)
    u = np.array([xs.mean(), ys.mean()]) - t
    u /= np.linalg.norm(u)
    v = np.array([-u[1], u[0]])
    rel = np.stack([xs - t[0], ys - t[1]], 1)
    along, perp = rel @ u, rel @ v
    return t, u, v, along.max(), perp.max() - perp.min(), (perp.max() + perp.min()) / 2


def add_pear_claws(rgb, alpha, tip, toi_rgb, toi_alpha):
    """Set the loose pear in the three real gold claws of the pear in the pear & emerald photo."""
    h, w = alpha.shape
    th, tw = toi_alpha.shape
    pm = draw(TOI_PEAR['fg'], th, tw)
    k = int(14 * U * 2) | 1
    pm = cv2.dilate(pm.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))).astype(bool)
    pm[:, int(100 * U):] = False
    pear_a = toi_alpha * pm
    T0, u0, v0, L0, W0, m0 = pear_frame(pear_a, (TOI_PEAR['tip'][0] * U, TOI_PEAR['tip'][1] * U))
    T1, u1, v1, L1, W1, m1 = pear_frame(alpha, (tip[0] * U, tip[1] * U))
    sc = 1.3 * L1 / L0  # the toi claws are fine wires; a single stud's claws are a bit heavier
    c, sn = float(u0 @ u1), float(u0[0] * u1[1] - u0[1] * u1[0])
    A = sc * np.array([[c, -sn], [sn, c]])
    gold = toi_alpha  # the claw = the cut-out inside each claw's circle
    out_rgb, out_a = rgb.copy(), alpha.copy()
    claws = None
    yy, xx = np.mgrid[0:th, 0:tw]
    for (px, py) in TOI_PEAR['prongs']:
        P = np.array([px * U, py * U], float)
        a = (P - T0) @ u0 / L0
        b = ((P - T0) @ v0 - m0) / W0
        Pb = T1 + a * L1 * u1 + (b * W1 + m1) * v1
        g = gold * np.clip((5.5 * U - np.hypot(xx - P[0], yy - P[1])) / U, 0, 1)
        M = np.hstack([A, (Pb - A @ P)[:, None]]).astype(np.float32)
        gw = np.clip(cv2.warpAffine(g.astype(np.float32), M, (w, h), flags=cv2.INTER_LINEAR), 0, 1)
        cw = cv2.warpAffine((toi_rgb * g[..., None]).astype(np.float32), M, (w, h), flags=cv2.INTER_LINEAR)
        cw = cw / np.maximum(cv2.warpAffine(g.astype(np.float32), M, (w, h)), 1e-3)[..., None]
        # claws come in as white metal; the yellow-gold version is tinted like every other piece
        cw = np.repeat((cw @ np.array([0.114, 0.587, 0.299], np.float32))[..., None], 3, 2) * 1.04
        out_rgb = out_rgb * (1 - gw[..., None]) + cw * gw[..., None]
        out_a = np.maximum(out_a, gw)
        claws = gw if claws is None else np.maximum(claws, gw)
    return np.clip(out_rgb, 0, 255), out_a, claws > 0.3


def recolour(rgb, alpha, metal_mask, src_metal, dst_metal):
    if src_metal == dst_metal:
        return rgb
    f = rgb.astype(np.float32)
    Y = f @ np.array([0.114, 0.587, 0.299], np.float32)
    if src_metal == 'yg':
        # gold (the marked prongs, plus anything gold-coloured: bezels, reflections) -> white gold
        s = np.maximum(gold_score(f), metal_mask.astype(np.float32)) * (alpha > 0)
        s = cv2.GaussianBlur(s.astype(np.float32), (0, 0), 0.6 * U)
        grey = np.clip(Y[..., None] * np.array([1.0, 1.0, 0.98]) * 1.06, 0, 255)
        return f * (1 - s[..., None]) + grey * s[..., None]
    m = cv2.GaussianBlur(metal_mask.astype(np.float32), (0, 0), 0.5 * U)[..., None]
    gold = np.clip(Y[..., None] * np.array([0.42, 0.80, 1.0]) * 1.12, 0, 255)
    return f * (1 - m) + gold * m


def finish(rgb, alpha, post, px_per_mm_work):
    """premultiplied resize to OUT_PX_PER_MM at 1 ct, crop to the piece."""
    k = OUT_PX_PER_MM / px_per_mm_work
    prem = np.dstack([rgb * alpha[..., None], alpha * 255])
    h, w = alpha.shape
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    small = cv2.resize(prem.astype(np.float32), (nw, nh), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    a = np.clip(small[..., 3], 0, 255)
    col = np.where(a[..., None] > 0.5, small[..., :3] * 255 / np.maximum(a[..., None], 1e-3), 0)
    ys, xs = np.nonzero(a > 1)
    pad = 6
    x0, y0 = max(0, xs.min() - pad), max(0, ys.min() - pad)
    x1, y1 = min(nw, xs.max() + pad + 1), min(nh, ys.max() + pad + 1)
    out = np.dstack([col, a])[y0:y1, x0:x1]
    px, py = post[0] * (nw / w) - x0, post[1] * (nh / h) - y0
    return np.clip(out + 0.5, 0, 255).astype(np.uint8), (px, py)


def rotate(rgb, alpha, post, deg):
    h, w = alpha.shape
    d = int(math.hypot(h, w)) + 4
    M = cv2.getRotationMatrix2D(post, deg, 1.0)
    M[0, 2] += d / 2 - post[0]
    M[1, 2] += d / 2 - post[1]
    rr = cv2.warpAffine(rgb * alpha[..., None], M, (d, d), flags=cv2.INTER_CUBIC)
    aa = np.clip(cv2.warpAffine(alpha, M, (d, d), flags=cv2.INTER_CUBIC), 0, 1)
    rr = np.where(aa[..., None] > 1e-3, rr / np.maximum(aa[..., None], 1e-3), 0)
    return np.clip(rr, 0, 255), aa, (d / 2, d / 2)


def main(debug_dir=None):
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    sizes = {}
    sheet = []
    for name, ref in REFS.items():
        rgb, alpha, metal_mask = cut_out(ref)
        cx, cy, Lpx, Wpx = ref['stone']
        post = (cx * U, cy * U)
        stone_px = draw(ref['fg'], *alpha.shape) & (alpha > 0.99)
        rgb = white_balance(rgb, alpha, stone_px)
        if name == 'toi-et-moi':
            toi = (rgb, alpha)
        if name == 'pear':
            rgb, alpha, metal_mask = add_pear_claws(rgb, alpha, ref['pear_tip'], *toi)
        if name == 'toi-et-moi':
            # calibrate on the emerald (0.5 ct of each 1 ct); post between the stones
            px_per_mm = Lpx * U / (STD_MM['emerald'][0] * 0.5 ** (1 / 3))
            ys, xs = np.nonzero(alpha > 0.5)
            post = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
            sizes[name] = (round(float(ys.max() - ys.min()) / px_per_mm, 2), round(float(xs.max() - xs.min()) / px_per_mm, 2))
        else:
            sL, sW = STD_MM[name]
            area = sL * sW
            ratio = Lpx / Wpx
            mmL = math.sqrt(area * ratio)
            mmW = mmL / ratio
            sizes[name] = (round(float(mmL), 2), round(float(mmW), 2))
            px_per_mm = Lpx * U / mmL
        variants = [(name, 0)] if name != 'pear' else [('pear-up', 0), ('pear-down', 180)]
        for key, rot in variants:
            r_rgb, r_a, r_post = (rgb, alpha, post) if rot == 0 else rotate(rgb, alpha, post, rot)
            r_metal = metal_mask if rot == 0 else rotate(rgb, metal_mask.astype(np.float32), post, rot)[1] > 0.5
            for metal in ('yg', 'wg'):
                c = recolour(r_rgb, r_a, r_metal, ref['src_metal'], metal)
                out, p = finish(c, r_a, r_post, px_per_mm)
                cv2.imwrite(os.path.join(OUT, f'{key}-{metal}.png'), out)
                if metal == 'yg':
                    sheet.append(out)
            meta[key] = {'w': out.shape[1], 'h': out.shape[0], 'post': {'x': round(float(p[0]), 2), 'y': round(float(p[1]), 2)},
                         'pxPerMm': OUT_PX_PER_MM}
        print(name, sizes[name], meta[variants[0][0]])

    # baguette: the emerald, narrowed to a baguette's proportions
    em = cv2.imread(os.path.join(OUT, 'emerald-yg.png'), cv2.IMREAD_UNCHANGED)
    eL, eW = sizes['emerald']
    bL, bW = STD_MM['baguette']
    area = bL * bW
    ratio = 2.0
    mmL = math.sqrt(area * ratio)
    mmW = mmL / ratio
    sizes['baguette'] = (round(mmL, 2), round(mmW, 2))
    for metal in ('yg', 'wg'):
        src = cv2.imread(os.path.join(OUT, f'emerald-{metal}.png'), cv2.IMREAD_UNCHANGED).astype(np.float32)
        a = src[..., 3:] / 255
        prem = np.dstack([src[..., :3] * a, src[..., 3:]])
        sx, sy = mmW / eW, mmL / eL
        nw, nh = round(src.shape[1] * sx), round(src.shape[0] * sy)
        r = cv2.resize(prem, (nw, nh), interpolation=cv2.INTER_AREA)
        aa = r[..., 3:] / 255
        col = np.where(aa > 1e-3, r[..., :3] / np.maximum(aa, 1e-3), 0)
        cv2.imwrite(os.path.join(OUT, f'baguette-{metal}.png'), np.clip(np.dstack([col, r[..., 3:]]) + 0.5, 0, 255).astype(np.uint8))
    ep = meta['emerald']['post']
    meta['baguette'] = {'w': nw, 'h': nh, 'post': {'x': round(ep['x'] * nw / em.shape[1], 2), 'y': round(ep['y'] * nh / em.shape[0], 2)},
                        'pxPerMm': OUT_PX_PER_MM}

    # round: the stud on the ear photo itself (clean_ear.py); yellow gold = claws recoloured
    photo = cv2.imread(PHOTO_STUD, cv2.IMREAD_UNCHANGED)
    cv2.imwrite(os.path.join(OUT, 'round-wg.png'), photo)
    yy, xx = np.mgrid[0:photo.shape[0], 0:photo.shape[1]]
    ang = np.degrees(np.arctan2(yy - 52.6, xx - 52.6))
    rr = np.hypot(xx - 52.6, yy - 52.6)
    dirs = [np.degrees(np.arctan2(ty, tx)) for tx, ty in ((-24.9, -29.6), (33.9, -27.1), (-32.4, 30.4), (28.9, 34.2))]
    near = np.zeros(ang.shape, bool)
    core = np.zeros(ang.shape, bool)
    for d in dirs:
        dd = np.abs((ang - d + 180) % 360 - 180)
        near |= dd < 9
        core |= dd < 4.5
    claws = ((near & (rr > 39.1)) | (core & (rr > 35.6))) & (photo[..., 3] > 0)
    f = photo[..., :3].astype(np.float64)
    Y = f @ np.array([0.114, 0.587, 0.299])
    gold = np.clip(Y[..., None] * np.array([0.42, 0.80, 1.0]) * 1.12, 0, 255)
    yg = photo.copy()
    yg[..., :3] = np.where(claws[..., None], gold, f).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, 'round-yg.png'), yg)
    meta = {'round': {'w': photo.shape[1], 'h': photo.shape[0], 'post': {'x': 52.6, 'y': 52.6},
                      'pxPerMm': round(EAR_PX_PER_MM * 2.5 ** (1 / 3), 4)}, **meta}

    with open(TS_OUT, 'w') as fh:
        fh.write('// Generated by scripts/studs/build_photo_studs.py — do not edit by hand.\n')
        fh.write('// Sprites are drawn at 1 ct per stone; post = where the post exits (stone centre).\n')
        fh.write('export const studSprites = ')
        fh.write(json.dumps(meta, indent=2))
        fh.write(' as const\n\n')
        fh.write('/** Face-up L x W (mm) at 1 ct, in the photographed stones\' proportions. */\n')
        fh.write('export const studPhotoMm = ')
        fh.write(json.dumps({k: {'length': v[0], 'width': v[1]} for k, v in sizes.items()}, indent=2))
        fh.write(' as const\n')

    if debug_dir:
        os.makedirs(debug_dir, exist_ok=True)
        hmax = 300
        tiles = []
        for name in ['round'] + [k for k in meta if k != 'round']:
            for metal in ('yg', 'wg'):
                im = cv2.imread(os.path.join(OUT, f'{name}-{metal}.png'), cv2.IMREAD_UNCHANGED).astype(np.float32)
                a = im[..., 3:] / 255
                bg = np.array([120, 140, 190], np.float32)
                comp = im[..., :3] * a + bg * (1 - a)
                s = hmax / max(im.shape[:2])
                comp = cv2.resize(comp, (round(im.shape[1] * s), round(im.shape[0] * s)), interpolation=cv2.INTER_AREA)
                t = np.full((hmax + 20, hmax, 3), 60, np.uint8)
                t[:comp.shape[0], :comp.shape[1]] = np.clip(comp, 0, 255).astype(np.uint8)
                cv2.putText(t, f'{name}-{metal}', (4, hmax + 14), 0, 0.45, (255, 255, 255), 1)
                tiles.append(t)
        rows = [np.hstack(tiles[i:i + 8] + [np.zeros_like(tiles[0])] * (8 - len(tiles[i:i + 8]))) for i in range(0, len(tiles), 8)]
        cv2.imwrite(os.path.join(debug_dir, 'photo_studs.png'), np.vstack(rows).astype(np.uint8))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
