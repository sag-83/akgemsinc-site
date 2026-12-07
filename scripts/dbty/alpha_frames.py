"""Turn the flat-fielded bust frames into transparent cut-outs (RGBA webp).

Run after flatten_backdrop.py (frames whose backdrop is exactly SITE_BG):
  python3 -I scripts/dbty/alpha_frames.py

Why: an opaque frame only matches the page if every browser decodes the photo to the same
colour as the CSS background, and mobile Safari doesn't (it lands a few levels off, which
shows as a box). With alpha the page colour itself shows through.

How: the bust is cut out by its linen texture (the backdrop and the shadow are smooth),
so it is solid; the cast shadow becomes one warm shadow colour whose alpha is how much
darker than the backdrop each pixel was. The photographed cast shadow ran
off the edge of the photo; it is faded out with distance from the bust so it ends softly
on the page instead of being clipped by the frame rectangle.
"""
import glob
import os

import cv2
import numpy as np

SITE_BG = np.array([246, 241, 232], np.float64)  # RGB, --bg #f6f1e8
ROOT = os.getcwd()

# shadow falloff (frame px at 900 wide): untouched near the bust, gone by FADE_END
FADE_START = 40.0
FADE_END = 240.0
EDGE_FADE = (8.0, 70.0)  # and always gone near the frame border


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bust_mask(rgb, s):
    """The bust is linen (strong fine texture); backdrop and cast shadow are smooth."""
    g = rgb.mean(2).astype(np.float32)
    hp = np.abs(g - cv2.GaussianBlur(g, (0, 0), 1.5 * s))
    energy = cv2.GaussianBlur(hp, (0, 0), 6 * s)
    m = (energy > 0.8).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    # bright, lit edges have little visible weave: a large round closing fills those bites
    # (anything it adds outside the bust is backdrop-coloured, so it is invisible on the page)
    k = int(41 * s) | 1
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        m = (lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    # fill holes
    flood = m.copy()
    ff = np.zeros((m.shape[0] + 2, m.shape[1] + 2), np.uint8)
    cv2.floodFill(flood, ff, (0, 0), 1)
    m = m | (1 - flood)
    # the blurred energy spreads ~6 px past the real silhouette; pull it back in
    m = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2)
    return m


def to_alpha(rgb):
    """rgb float (h, w, 3), backdrop == SITE_BG -> rgba uint8."""
    h, w = rgb.shape[:2]
    s = w / 900.0
    bg = SITE_BG[None, None, :]
    body = bust_mask(rgb, s)
    # the flat-field left a faint lighter halo hugging the silhouette, and the mask's
    # closing pulls some of it in: nothing within 28 px of the edge may be lighter than the
    # page, so the silhouette never shows a pale fringe
    inside_d = cv2.distanceTransform(body, cv2.DIST_L2, 5)
    near_edge = smooth(1 - (inside_d - 10 * s) / (18 * s))[..., None]
    rgb = rgb - np.clip(rgb - bg, 0, None) * near_edge
    edge_a = cv2.GaussianBlur(body.astype(np.float64), (0, 0), 1.1 * s)

    # cast shadow: one warm shadow colour, alpha from how much darker than the backdrop
    shadow_rgb = SITE_BG * 0.42
    drop = np.clip((bg - rgb) @ np.array([0.299, 0.587, 0.114]), 0, None)
    span = float((SITE_BG - shadow_rgb) @ np.array([0.299, 0.587, 0.114]))
    sh = np.clip(drop / span - 0.012, 0, 1)
    sh = cv2.GaussianBlur(sh, (0, 0), 3.0 * s)

    dist = cv2.distanceTransform(1 - body, cv2.DIST_L2, 5)
    fall = 1 - smooth((dist - FADE_START * s) / ((FADE_END - FADE_START) * s))
    ys, xs = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(xs, w - 1 - xs), np.minimum(ys, h - 1 - ys)).astype(np.float64)
    fall *= smooth((edge - EDGE_FADE[0] * s) / ((EDGE_FADE[1] - EDGE_FADE[0]) * s))
    fall = cv2.GaussianBlur(fall, (0, 0), 6 * s)
    sh *= fall

    # bust over shadow (both premultiplied)
    alpha = edge_a + sh * (1 - edge_a)
    prem = rgb * edge_a[..., None] + shadow_rgb[None, None, :] * (sh * (1 - edge_a))[..., None]

    # In a thin ring just outside the mask (where the mask may have missed a lit edge),
    # use the exact colour-to-alpha solution instead, so nothing of the silhouette is lost.
    # Only darkening counts: the flat-field left a faint *lighter* halo around the bust,
    # which is an artefact, not part of the bust.
    dark = np.clip((bg - rgb) / bg, 0, 1)
    ca = np.clip((dark.max(2) - 0.012) / 0.988, 0, 1)
    rgb_d = np.minimum(rgb, bg)
    ca_prem = rgb_d - (1 - ca[..., None]) * bg
    # wider on the lit upper bust (where the weave washes out), narrow at the base so the
    # cast shadow keeps its smooth model
    reach = np.where(ys < 780 * s, 44.0, 8.0) * s
    ring = (1 - smooth((dist - reach) / (10 * s))) * (body == 0)
    alpha = alpha * (1 - ring) + ca * ring
    prem = prem * (1 - ring[..., None]) + ca_prem * ring[..., None]
    color = prem / np.maximum(alpha, 1e-6)[..., None]
    alpha = np.where(alpha < 1.5 / 255, 0, alpha)
    color = np.where(alpha[..., None] > 0, color, 0)
    rgba = np.dstack([color, alpha * 255.0])
    return np.clip(rgba + 0.5, 0, 255).astype(np.uint8)


def write(path, rgba, quality=88):
    cv2.imwrite(path, rgba[..., [2, 1, 0, 3]], [cv2.IMWRITE_WEBP_QUALITY, quality])


def main():
    paths = sorted(glob.glob(os.path.join(ROOT, 'public/images/dbty/turn/frame_*.webp')))
    for p in paths:
        img = cv2.imread(p, cv2.IMREAD_UNCHANGED)
        if img.shape[2] == 4:
            print('already alpha, skipping', os.path.basename(p))
            continue
        rgb = img[..., ::-1].astype(np.float64)
        rgba = to_alpha(rgb)
        write(p, rgba)
        # downscale premultiplied so transparent (black) pixels don't bleed into edges
        f = rgba.astype(np.float64)
        prem = np.dstack([f[..., :3] * f[..., 3:] / 255.0, f[..., 3]])
        prem = cv2.resize(prem, (600, 800), interpolation=cv2.INTER_AREA)
        a_s = prem[..., 3:]
        col = np.where(a_s > 0, prem[..., :3] * 255.0 / np.maximum(a_s, 1e-6), 0)
        small = np.clip(np.dstack([col, a_s]) + 0.5, 0, 255).astype(np.uint8)
        write(p.replace('/turn/', '/turn-sm/'), small, 84)
        print(os.path.basename(p))


if __name__ == '__main__':
    main()
