"""Ray-traced emerald (step) cut, face-up, orthographic. Used by build_centers.py.

Stone = convex polyhedron (intersection of half-spaces):
  table plane, 3 crown step tiers x 8 directions, 3 pavilion step tiers x 8 directions.
Rays: enter (Fresnel reflect + refract), bounce inside with TIR / partial exit,
per-channel IOR for dispersion. Environment = studio softboxes above, dark camera,
warm linen + gold bezel wall below.
"""
import math
import sys

import numpy as np


def octagon_dirs(A, B, c):
    """8 outward side normals (unit, xy) and their distances for an octagon girdle
    with half-dims A (x), B (y) and corner cut c."""
    s = 1 / math.sqrt(2)
    dirs = [(1, 0), (-1, 0), (0, 1), (0, -1), (s, s), (-s, s), (s, -s), (-s, -s)]
    dist = [A, A, B, B] + [(A + B - c) * s] * 4
    return np.array(dirs, float), np.array(dist, float)


def build_planes(A, B, c, W):
    """Return (N [k,3], h [k]) with interior N.p <= h. Units: mm. z=0 at girdle, +z up.

    Proportions of a well-cut emerald: table ~64 % of width, 3 crown steps (shallow toward
    the table), 6 pavilion steps getting shallower toward a short keel. The steep outer
    pavilion steps are what fold the table into the nested "hall of mirrors" rectangles.
    """
    nd, d0 = octagon_dirs(A, B, c)
    N, h = [], []
    crown = [(0.0, 0.0)]
    for inset, ang in ((0.055, 44), (0.11, 36), (0.18, 27)):
        d_prev, z_prev = crown[-1]
        crown.append((inset * W, z_prev + (inset * W - d_prev) * math.tan(math.radians(ang))))
    pav = [(0.0, 0.0)]
    for inset, ang in ((0.07, 62), (0.14, 57), (0.22, 52), (0.30, 47), (0.39, 42), (0.48, 38)):
        d_prev, z_prev = pav[-1]
        pav.append((inset * W, z_prev - (inset * W - d_prev) * math.tan(math.radians(ang))))
    for tiers in (crown, pav):
        for (d_a, z_a), (d_b, z_b) in zip(tiers[:-1], tiers[1:]):
            m = (d_b - d_a) / (z_b - z_a)  # d(inset)/dz
            for (nx, ny), dist in zip(nd, d0):
                # nx*x + ny*y <= dist - (d_a + m (z - z_a))  ->  nx x + ny y + m z <= dist - d_a + m z_a
                N.append((nx, ny, m))
                h.append(dist - d_a + m * z_a)
    z_table = crown[-1][1]
    N.append((0, 0, 1))
    h.append(z_table)
    N = np.array(N, float)
    h = np.array(h, float)
    norm = np.linalg.norm(N, axis=1)
    return N / norm[:, None], h / norm, z_table, pav[-1][1]


def _soft(v, e0, e1, soft=0.035):
    """1 inside [e0, e1], smooth falloff over `soft` (radians)."""
    return np.clip((v - e0) / soft + 0.5, 0, 1) * np.clip((e1 - v) / soft + 0.5, 0, 1)


def env(d):
    """Studio environment radiance for unit directions d [...,3] (+z = toward camera).

    Matched to a real emerald-cut photo: high key (white and pale grey steps), large
    hard-edged softboxes, and only a small dark camera zone, so the step edges read as
    crisp thin dark lines rather than black bands.
    """
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    up = z > 0
    theta = np.arccos(np.clip(z, -1, 1))          # 0 = straight back at the camera
    phi = np.arctan2(y, x)
    r = np.radians
    sky = 0.42 + 0.25 * np.clip(z, 0, 1) ** 2
    # two big rectangular softboxes left / right, a top strip, a small kicker
    sky = sky + 1.7 * _soft(theta, r(14), r(58)) * _soft(phi, r(140), r(222))
    sky = sky + 1.5 * _soft(theta, r(14), r(58)) * _soft(phi, r(-40), r(38))
    sky = sky + 1.2 * _soft(theta, r(20), r(70)) * _soft(phi, r(-125), r(-55))
    sky = sky + 0.9 * _soft(theta, r(64), r(80)) * _soft(phi, r(60), r(120))
    # the camera and the photographer's dark surround right above the stone
    sky = sky * (1 - 0.5 * np.clip((r(6) - theta) / r(2), 0, 1))
    # below: warm gold bezel wall near the horizon, dark gallery further down
    horiz = np.clip(1 - (-z) / 0.4, 0, 1)
    gold = 0.55 * horiz
    below_l = 0.5 * (1 - horiz)  # linen seen through the open gallery
    out = np.zeros(d.shape, float)
    out[..., 0] = np.where(up, sky * 1.00, below_l + gold * 0.98)
    out[..., 1] = np.where(up, sky * 1.00, below_l * 0.95 + gold * 0.76)
    out[..., 2] = np.where(up, sky * 1.00, below_l * 0.86 + gold * 0.42)
    return out


def fresnel(cos_i, n1, n2):
    """Unpolarised Fresnel reflectance; cos_i >= 0. Returns R and cos_t (nan if TIR)."""
    eta = n1 / n2
    sin_t2 = eta ** 2 * (1 - cos_i ** 2)
    tir = sin_t2 >= 1
    cos_t = np.sqrt(np.clip(1 - sin_t2, 0, 1))
    rs = ((n1 * cos_i - n2 * cos_t) / (n1 * cos_i + n2 * cos_t + 1e-12)) ** 2
    rp = ((n1 * cos_t - n2 * cos_i) / (n1 * cos_t + n2 * cos_i + 1e-12)) ** 2
    R = np.where(tir, 1.0, 0.5 * (rs + rp))
    return R, cos_t, tir


def trace_channel(px, py, N, h, ior, ch, tilt, bounces=9):
    """Trace orthographic rays (one channel). px, py: arrays of mm coords."""
    n = px.size
    d = np.tile(np.array(tilt, float), (n, 1))
    # ray passes through (px, py) at the girdle plane z=0; start well above the stone
    o = np.stack([px, py, np.zeros(n)], 1) - d * (50.0 / -d[0, 2])
    Nd = d @ N.T
    No = o @ N.T
    with np.errstate(divide='ignore', invalid='ignore'):
        t = (h[None, :] - No) / Nd
    t_enter = np.where(Nd < 0, t, -np.inf).max(1)
    k_enter = np.where(Nd < 0, t, -np.inf).argmax(1)
    t_exit = np.where(Nd > 0, t, np.inf).min(1)
    hit = t_enter < t_exit
    col = np.zeros(n)
    p = o + d * t_enter[:, None]
    nrm = N[k_enter]  # outward
    cos_i = -(d * nrm).sum(1)
    R, cos_t, _ = fresnel(cos_i, 1.0, ior)
    refl = d + 2 * cos_i[:, None] * nrm
    col += np.where(hit, R * env(refl)[:, ch], 0)
    eta = 1.0 / ior
    dt = eta * d + (eta * cos_i - cos_t)[:, None] * nrm
    dt /= np.linalg.norm(dt, axis=1, keepdims=True)
    thr = np.where(hit, 1 - R, 0.0)
    d = dt
    ids = [k_enter.copy()]
    for _ in range(bounces):
        Nd = d @ N.T
        No = p @ N.T
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (h[None, :] - No) / Nd
        t = np.where((Nd > 1e-9) & (t > 1e-6), t, np.inf)
        k = t.argmin(1)
        if len(ids) < 3:
            ids.append(k.copy())
        tt = t[np.arange(n), k]
        ok = np.isfinite(tt) & (thr > 1e-3)
        tt = np.where(ok, tt, 0)
        p = p + d * tt[:, None]
        nrm = N[k]
        cos_i = (d * nrm).sum(1)  # inside: angle to outward normal
        R, cos_t, tir = fresnel(cos_i, ior, 1.0)
        out_dir = ior * d + (cos_t - ior * cos_i)[:, None] * nrm
        out_dir /= np.linalg.norm(out_dir, axis=1, keepdims=True) + 1e-12
        col += np.where(ok & ~tir, thr * (1 - R) * env(out_dir)[:, ch], 0)
        d = d - 2 * cos_i[:, None] * nrm
        thr = np.where(ok, thr * R, 0)
        # slight absorption per bounce (body colour / gallery shadowing)
        thr *= 0.97
    # remaining energy: treat as dim
    col += thr * 0.3
    trace_channel.ids = ids[0] * 10000 + ids[1] * 100 + ids[2]
    return col


def render(A, B, c, W, px, py, tilt=(0.045, -0.03, -1.0)):
    """Returns (rgb, ids): ids is a per-ray facet-path id (green channel) — where it
    changes between neighbouring pixels there is a facet edge."""
    N, h, _, _ = build_planes(A, B, c, W)
    tilt = np.array(tilt, float)
    tilt /= np.linalg.norm(tilt)
    iors = (2.407, 2.419, 2.451)
    chans = []
    ids = None
    for ch in range(3):
        chans.append(trace_channel(px, py, N, h, iors[ch], ch, tilt))
        if ch == 1:
            ids = trace_channel.ids
    rgb = np.stack(chans, -1)
    render.ids = ids
    # filmic tone map: deep blacks, bright but not clipped flashes, a hint of cool white
    rgb = 1 - np.exp(-2.5 * rgb)
    rgb = np.clip(rgb, 0, 1) ** 1.05
    rgb = rgb * np.array([0.985, 0.995, 1.0]) + 0.012
    return np.clip(rgb, 0, 1)


if __name__ == '__main__':
    from PIL import Image
    L, W = 10.0, 7.4
    A, B = W / 2, L / 2
    c = 0.2 * W / 2
    res = 60  # px per mm
    xs = np.arange(-A, A, 1 / res) + 0.5 / res
    ys = np.arange(-B, B, 1 / res) + 0.5 / res
    gx, gy = np.meshgrid(xs, ys)
    img = render(A, B, c, W, gx.ravel(), gy.ravel()).reshape(gy.shape + (3,))
    # mask outside girdle
    nd, d0 = octagon_dirs(A, B, c)
    inside = np.ones(gx.shape, bool)
    for (nx, ny), dist in zip(nd, d0):
        inside &= nx * gx + ny * gy <= dist
    img[~inside] = 0.2
    Image.fromarray((img * 255).astype(np.uint8)).save(sys.argv[1])
