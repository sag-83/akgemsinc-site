"""Make the try-on ear from the reference photo (which already wears a 4-prong round stud).

  python3 -I scripts/studs/clean_ear.py <ear-with-stud.webp>

Outputs
  public/images/tryon/ear.jpg              the ear with the stud removed (studs are composited on it)
  public/images/tryon/studs/round-photo.png the real photographed stud, cut out (used for Round)

The stud covers the bottom edge of the lobe, so a plain inpaint smears the dark background
into the skin. Instead the visible lobe edge is traced on both sides of the stud, a smooth
curve is fitted through the hidden part, and skin and background are filled separately
(each only from its own side), then skin texture from the neighbouring lobe is laid back on.
"""
import os
import sys

import cv2
import numpy as np

ROOT = os.getcwd()
OUT_EAR = os.path.join(ROOT, 'public/images/tryon/ear.jpg')
OUT_STUD = os.path.join(ROOT, 'public/images/tryon/studs/round-photo.png')

CX, CY = 418.6, 614.6      # stone centre (measured)
STONE_R = 38.6             # girdle radius, px
HOLE_R = 50.0              # stud + its contact shadow
PRONG_R = 46.0             # prong tips reach this radius


def lobe_edge(L):
    """Fit y(x) of the lobe's bottom edge from the visible parts either side of the stud."""
    xs, ys = [], []
    for x in list(range(332, 372, 2)) + list(range(466, 524, 2)):
        col = L[560:720, x]
        y = int(np.argmin(np.diff(col))) + 560
        xs.append(x)
        ys.append(y + 0.5)
    return np.poly1d(np.polyfit(xs, ys, 3))


def main(src):
    img = cv2.imread(src, cv2.IMREAD_COLOR)
    a = img.astype(np.float32)
    h, w = a.shape[:2]
    L = cv2.GaussianBlur(a.mean(2), (0, 0), 1.5)
    edge = lobe_edge(L)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.hypot(xx - CX, yy - CY)
    hole = r < HOLE_R
    box = (np.abs(xx - CX) < 110) & (np.abs(yy - CY) < 110)
    ey = edge(xx)
    lobe = yy < ey

    def fill(keep):
        m = ((hole | (box & ~keep)) * 255).astype(np.uint8)
        return cv2.inpaint(img, m, 7, cv2.INPAINT_TELEA).astype(np.float32)

    skin = fill(lobe)
    back = fill(~lobe)

    # skin texture: high-pass of nearby lobe skin, tiled with mirroring over the hole
    patch = a[515:555, 398:438]  # plain lobe skin just above the stud
    hp = patch - cv2.GaussianBlur(patch, (0, 0), 3)
    tile = np.concatenate([hp, hp[:, ::-1]], 1)
    tile = np.concatenate([tile, tile[::-1]], 0)
    reps = (int(np.ceil(h / tile.shape[0])), int(np.ceil(w / tile.shape[1])), 1)
    tex = np.tile(tile, reps)[:h, :w]
    tex = np.roll(tex, (int(CY) % tile.shape[0], int(CX) % tile.shape[1]), (0, 1))
    skin = skin + tex * 0.9

    # the lobe's rounded underside: the photo's edge is soft over ~1.5 px
    soft = np.clip((ey - yy) / 1.6 + 0.5, 0, 1)[..., None]
    fillc = skin * soft + back * (1 - soft)
    feather = np.clip((HOLE_R + 2 - r) / 4, 0, 1)[..., None]
    out = a * (1 - feather) + fillc * feather
    cv2.imwrite(OUT_EAR, np.clip(out + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])

    # --- the real stud, cut out -------------------------------------------------------
    pad = 52
    x0, y0 = int(CX) - pad, int(CY) - pad
    crop = a[y0:y0 + 2 * pad, x0:x0 + 2 * pad]
    ccx, ccy = CX - x0, CY - y0
    cy_, cx_ = np.mgrid[0:2 * pad, 0:2 * pad].astype(np.float32)
    cr = np.hypot(cx_ - ccx, cy_ - ccy)
    # four prongs, measured tip positions relative to the stone centre (px)
    tips = [(-24.9, -29.6), (33.9, -27.1), (-32.4, 30.4), (28.9, 34.2)]
    m = (cr < STONE_R - 0.3).astype(np.float32)
    for tx, ty in tips:
        d = np.hypot(tx, ty)
        ux, uy = tx / d, ty / d
        # capsule from inside the girdle out to the tip, ~6.5 px thick (the real claws)
        t = np.clip((cx_ - ccx) * ux + (cy_ - ccy) * uy, STONE_R - 4, d - 1.2)
        px, py = ccx + ux * t, ccy + uy * t
        m = np.maximum(m, (np.hypot(cx_ - px, cy_ - py) < 3.2).astype(np.float32))
        # rounded claw tip
        bx, by = ccx + ux * (d - 2.2), ccy + uy * (d - 2.2)
        m = np.maximum(m, (np.hypot(cx_ - bx, cy_ - by) < 3.7).astype(np.float32))
    m = cv2.GaussianBlur(m, (0, 0), 0.55)
    m = np.where(cr < STONE_R - 1.5, 1.0, m)
    # edge pixels carry skin colour; the girdle and metal are neutral, so desaturate the rim
    ring = ((cr > STONE_R - 3) & (m < 0.999))[..., None]
    grey = crop.mean(2, keepdims=True)
    crop = np.where(ring, grey * np.array([0.99, 1.0, 1.0]), crop)
    rgba = np.dstack([crop, m * 255])
    cv2.imwrite(OUT_STUD, np.clip(rgba + 0.5, 0, 255).astype(np.uint8))
    print('ear', OUT_EAR, 'stud', OUT_STUD, 'post (px in stud png)', round(ccx, 2), round(ccy, 2))


if __name__ == '__main__':
    main(sys.argv[1])
