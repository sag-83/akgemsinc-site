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
    """Return (N [k,3], h [k]) with interior N.p <= h. Units: mm. z=0 at girdle, +z up."""
    nd, d0 = octagon_dirs(A, B, c)
    N, h = [], []
    # crown tiers: (inset, height) breakpoints — angles ~42/36/30 deg
    crown = [(0.0, 0.0), (0.06 * W, 0.06 * W * math.tan(math.radians(42)))]
    crown.append((0.12 * W, crown[-1][1] + 0.06 * W * math.tan(math.radians(36))))
    crown.append((0.175 * W, crown[-1][1] + 0.055 * W * math.tan(math.radians(30))))
    # pavilion tiers going down — angles ~52/46/40 deg, keel near the centre line
    pav = [(0.0, 0.0), (0.12 * W, -0.12 * W * math.tan(math.radians(52)))]
    pav.append((0.26 * W, pav[-1][1] - 0.14 * W * math.tan(math.radians(46))))
    pav.append((0.485 * W, pav[-1][1] - 0.225 * W * math.tan(math.radians(40))))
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


def env(d):
    """Studio environment radiance for unit directions d [...,3] (+z = toward camera)."""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    up = z > 0

    def lobe(v, width):
        v = np.array(v, float)
        v /= np.linalg.norm(v)
        cos = x * v[0] + y * v[1] + z * v[2]
        return np.exp((cos - 1) / width)

    # big softbox upper-left, smaller one right, rim strip lower-left, dark camera overhead
    sky = (0.22
           + 1.25 * lobe((-0.55, -0.45, 0.70), 0.10)
           + 0.85 * lobe((0.75, -0.10, 0.65), 0.07)
           + 0.55 * lobe((-0.2, 0.8, 0.55), 0.05)
           + 0.25 * np.clip(z, 0, 1))
    # thin bright strip lights → sharp step-edge flashes
    sky = sky + 0.6 * np.exp(-((x + 0.1) / 0.06) ** 2) * (z > 0.3)
    cam = np.clip((z - 0.965) / 0.02, 0, 1)
    sky = sky * (1 - 0.88 * cam)
    # below: gold bezel wall near horizontal, warm linen / gallery opening further down
    horiz = np.clip(1 - (-z) / 0.45, 0, 1)
    below_l = 0.55 * (1 - horiz)
    gold = 0.75 * horiz
    out = np.zeros(d.shape, float)
    out[..., 0] = np.where(up, sky * 1.00, below_l * 0.92 + gold * 0.95)
    out[..., 1] = np.where(up, sky * 0.99, below_l * 0.86 + gold * 0.74)
    out[..., 2] = np.where(up, sky * 0.97, below_l * 0.78 + gold * 0.40)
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
    for _ in range(bounces):
        Nd = d @ N.T
        No = p @ N.T
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (h[None, :] - No) / Nd
        t = np.where((Nd > 1e-9) & (t > 1e-6), t, np.inf)
        k = t.argmin(1)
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
    return col


def render(A, B, c, W, px, py, tilt=(0.045, -0.03, -1.0)):
    N, h, _, _ = build_planes(A, B, c, W)
    tilt = np.array(tilt, float)
    tilt /= np.linalg.norm(tilt)
    iors = (2.407, 2.419, 2.451)
    rgb = np.stack([trace_channel(px, py, N, h, iors[ch], ch, tilt) for ch in range(3)], -1)
    # filmic tone map to the photo's range
    rgb = 1 - np.exp(-2.7 * rgb)
    return np.clip(rgb, 0, 1) ** (1 / 1.15)


if __name__ == '__main__':
    from PIL import Image
    L, W = 10.0, 7.4
    A, B = W / 2, L / 2
    c = 0.22 * (W / 2 + 0.6)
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
