"""Flat-field the bust frames so the photo backdrop becomes exactly the site background.

Instead of cutting the bust out (fragile on cream-on-cream), fit the backdrop's smooth
gradient B(x, y) per frame and scale every pixel by SITE / B. Backdrop pixels land on the
site colour exactly; the bust, its soft edges and the natural shadow under the base keep
their real tone (shadows stay darker than the backdrop by the same ratio).

Run from the repo root after build_turn.py:
  python3 -I scripts/dbty/flatten_backdrop.py
Rewrites public/images/dbty/turn/*.webp and turn-sm/*.webp in place.
"""
import glob
import os
import sys

import cv2
import numpy as np

SITE_BG = np.array([246, 241, 232], np.float64)  # --bg #f6f1e8 (RGB)
ROOT = os.getcwd()


def design(h, w, deg=3, step=6):
    ys, xs = np.mgrid[0:h:step, 0:w:step]
    xn = xs / (w - 1) * 2 - 1
    yn = ys / (h - 1) * 2 - 1
    terms = [xn ** i * yn ** j for i in range(deg + 1) for j in range(deg + 1 - i)]
    return xs, ys, np.stack([t.ravel() for t in terms], 1)


def full_design(h, w, deg=3):
    ys, xs = np.mgrid[0:h, 0:w]
    xn = xs / (w - 1) * 2 - 1
    yn = ys / (h - 1) * 2 - 1
    return [xn ** i * yn ** j for i in range(deg + 1) for j in range(deg + 1 - i)]


def fit_backdrop(img):
    """Robust low-order fit of the backdrop per channel. img: float RGB."""
    h, w = img.shape[:2]
    xs, ys, X = design(h, w)
    samples = img[ys, xs].reshape(-1, 3)
    luma = samples @ [0.299, 0.587, 0.114]
    # start from clearly-bright pixels, then iterate keeping only pixels close to the fit
    keep = luma > np.percentile(luma, 45)
    coefs = None
    for _ in range(6):
        coefs, *_ = np.linalg.lstsq(X[keep], samples[keep], rcond=None)
        pred = X @ coefs
        resid = (samples - pred) @ [0.299, 0.587, 0.114]
        keep = np.abs(resid) < 3.5
    terms = full_design(h, w)
    B = np.zeros((h, w, 3))
    for k, t in enumerate(terms):
        B += t[..., None] * coefs[k][None, None, :]
    return B, keep.mean()


def flatten(rgb):
    B, frac = fit_backdrop(rgb)
    out = rgb * (SITE_BG[None, None, :] / np.clip(B, 1, None))
    # feather a thin border band onto the exact site colour (absorbs fit overshoot at the
    # corners; the bust never reaches within 30 px of the frame edge)
    h, w = out.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xs, w - 1 - xs), np.minimum(ys, h - 1 - ys)).astype(np.float64)
    t = np.clip(d / 30.0, 0, 1)
    t = t * t * (3 - 2 * t)
    out = SITE_BG[None, None, :] + (out - SITE_BG[None, None, :]) * t[..., None]
    return np.clip(out + 0.5, 0, 255).astype(np.uint8), frac


def process(path):
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    rgb = bgr[..., ::-1].astype(np.float64)
    out, frac = flatten(rgb)
    cv2.imwrite(path, out[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88])
    return frac


def main():
    paths = sorted(glob.glob(os.path.join(ROOT, 'public/images/dbty/turn/frame_*.webp')))
    if not paths:
        sys.exit('no frames')
    for p in paths:
        frac = process(p)
        print(os.path.basename(p), f'backdrop px used {frac:.2f}')
    # mobile set: resample from the flattened desktop frames
    for p in paths:
        img = cv2.imread(p, cv2.IMREAD_COLOR)
        small = cv2.resize(img, (600, 800), interpolation=cv2.INTER_AREA)
        cv2.imwrite(p.replace('/turn/', '/turn-sm/'), small, [cv2.IMWRITE_WEBP_QUALITY, 86])


if __name__ == '__main__':
    if len(sys.argv) > 1:  # preview: flatten one file to an output path
        bgr = cv2.imread(sys.argv[1], cv2.IMREAD_COLOR)
        rgb = bgr[..., ::-1].astype(np.float64)
        out, frac = flatten(rgb)
        cv2.imwrite(sys.argv[2], out[..., ::-1])
        print('backdrop px used', round(frac, 2))
    else:
        main()
