"""Faceted-stone geometry + ray tracing for stud sprites.

Every cut is a convex polyhedron (intersection of half-spaces N.p <= h, unit N), traced
face-up with refraction, Fresnel, total internal reflection and per-channel IOR
(dispersion). Lighting/trace core is shared with the DBTY emerald (scripts/dbty/emerald_rt.py)
so every stone on the site sits in the same studio light.

Coordinates: mm, x right, y DOWN (image space), z toward the camera, girdle at z = 0.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dbty'))
import emerald_rt  # noqa: E402

STUDIO_ENV = emerald_rt.env  # bright studio (same light directions) — used for polished metal

TILT = np.array([0.045, -0.03, -1.0])
TILT = TILT / np.linalg.norm(TILT)
IORS = (2.407, 2.419, 2.451)


# ------------------------------------------------------------------ outlines

def outline_points(shape, L, W, n=720):
    """Closed outline (x, y) in mm, centred on its bbox, long axis vertical (y),
    pear / heart / trillion tip pointing DOWN (+y). Returns arrays x, y."""
    a, b = L / 2, W / 2
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    if shape in ('round', 'oval'):
        x, y = b * np.cos(t), a * np.sin(t)
    elif shape == 'pear':
        X = np.cos(t)
        Y = np.sin(t) * ((1 - np.cos(t)) / 2) ** 0.55
        Y = Y / np.abs(Y).max()
        x, y = Y * b, X * a
    elif shape == 'marquise':
        h = b / a
        R = (1 + h * h) / (2 * h)
        d = R - h
        X = np.cos(t)
        Y = np.sign(np.sin(t)) * (np.sqrt(np.maximum(R * R - X * X, 0)) - d)
        x, y = Y * a, X * a
    elif shape in ('cushion',):
        p = 3.2  # superellipse: rounded square
        c, s = np.cos(t), np.sin(t)
        x = b * np.sign(c) * np.abs(c) ** (2 / p)
        y = a * np.sign(s) * np.abs(s) ** (2 / p)
    elif shape in ('princess', 'emerald', 'radiant', 'asscher', 'baguette'):
        cut = {'princess': 0.04, 'emerald': 0.22, 'radiant': 0.17, 'asscher': 0.3, 'baguette': 0.02}[shape]
        c = cut * min(a, b) * 2 if shape == 'asscher' else cut * b
        pts = [(-b + c, -a), (b - c, -a), (b, -a + c), (b, a - c), (b - c, a), (-b + c, a), (-b, a - c), (-b, -a + c)]
        x, y = _poly(pts, n)
    elif shape == 'heart':
        X = 16 * np.sin(t) ** 3
        Y = -(13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))
        x, y = X, Y
    elif shape == 'trillion':
        # curved-side triangle, apex DOWN (flipped later for apex up), slightly truncated corners
        verts = [(0, 1.0), (-0.866, -0.5), (0.866, -0.5)]
        xs, ys = [], []
        per = n // 3
        for i in range(3):
            (x0, y0), (x1, y1) = verts[i], verts[(i + 1) % 3]
            s = np.linspace(0, 1, per, endpoint=False)
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            nx, ny = mx, my
            nl = math.hypot(nx, ny)
            bulge = 0.12 * np.sin(np.pi * s)  # convex sides
            xs.append(x0 + (x1 - x0) * s + nx / nl * bulge)
            ys.append(y0 + (y1 - y0) * s + ny / nl * bulge)
        x, y = np.concatenate(xs), np.concatenate(ys)
        # soften the three corners
        x, y = _round_corners(x, y, 0.06)
    else:
        raise ValueError(shape)
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    # normalise to the requested bbox (W wide, L tall), centred
    x = (x - (x.max() + x.min()) / 2) / (x.max() - x.min()) * W
    y = (y - (y.max() + y.min()) / 2) / (y.max() - y.min()) * L
    return x, y


def _poly(pts, n):
    pts = pts + [pts[0]]
    seg = [math.hypot(x1 - x0, y1 - y0) for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:])]
    total = sum(seg)
    xs, ys = [], []
    for ((x0, y0), (x1, y1)), sl in zip(zip(pts[:-1], pts[1:]), seg):
        m = max(2, int(round(n * sl / total)))
        s = np.linspace(0, 1, m, endpoint=False)
        xs.append(x0 + (x1 - x0) * s)
        ys.append(y0 + (y1 - y0) * s)
    return np.concatenate(xs), np.concatenate(ys)


def _round_corners(x, y, k):
    # light circular smoothing along the outline
    n = len(x)
    w = max(1, int(n * k / 3))
    ker = np.ones(2 * w + 1) / (2 * w + 1)
    xx = np.convolve(np.concatenate([x[-w:], x, x[:w]]), ker, 'valid')
    yy = np.convolve(np.concatenate([y[-w:], y, y[:w]]), ker, 'valid')
    return xx, yy


def radius_fn(x, y):
    """Polar radius R(theta) of a star-shaped outline about the origin (image coords)."""
    th = np.arctan2(y, x)
    r = np.hypot(x, y)
    o = np.argsort(th)
    th, r = th[o], r[o]
    th = np.concatenate([th - 2 * np.pi, th, th + 2 * np.pi])
    r = np.concatenate([r, r, r])
    return lambda q: np.interp(q, th, r)


def inside_outline(px, py, x, y):
    """Even-odd point-in-polygon for arrays of points (handles the non-convex heart)."""
    inside = np.zeros(px.shape, bool)
    n = len(x)
    j = n - 1
    for i in range(n):
        xi, yi, xj, yj = x[i], y[i], x[j], y[j]
        cond = ((yi > py) != (yj > py)) & (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi)
        inside ^= cond
        j = i
    return inside


# ------------------------------------------------------------------ geometry

def _plane(p0, p1, p2, centroid):
    n = np.cross(np.subtract(p1, p0), np.subtract(p2, p0))
    ln = np.linalg.norm(n)
    if ln < 1e-12:
        return None
    n = n / ln
    h = float(np.dot(n, p0))
    if np.dot(n, centroid) > h:  # orient outward
        n, h = -n, -h
    return n, h


def convex_hull_outline(x, y, n=720):
    """Convex hull of a 2-D outline, resampled to n points (monotone chain)."""
    pts = sorted(set(zip(np.round(x, 6), np.round(y, 6))))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    hull = lower[:-1] + upper[:-1]
    return _poly([tuple(p) for p in hull], n)


def arc_param(x, y, start_index=0):
    """P(u) for u in [0,1): point on the outline at arc-length fraction u, from start_index."""
    x = np.roll(x, -start_index)
    y = np.roll(y, -start_index)
    xx = np.append(x, x[0])
    yy = np.append(y, y[0])
    seg = np.hypot(np.diff(xx), np.diff(yy))
    cum = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()

    def P(u):
        u = u % 1.0
        return float(np.interp(u, cum, xx)), float(np.interp(u, cum, yy))

    return P


def brilliant_planes(x, y, W, start_index=0, table=0.56, crown=0.15, pavilion=0.43, girdle_planes=120, convex=False):
    """Brilliant-style facets laid out by ARC LENGTH along the outline (so tips/corners get
    a girdle point). Crown: table + 8 stars + 16 bezel halves + 16 upper girdles.
    Pavilion: 16 lower girdles + 8 mains to the culet. Depths are fractions of width W.
    Girdle: vertical planes on the exact outline (skipped where the outline is concave)."""
    P = arc_param(x, y, start_index)
    zc = crown * W
    zp = -pavilion * W
    cen = np.array([0.0, 0.0, -0.1 * W])
    OUT = 1.0  # facets meet the girdle on the true outline (a real, scalloped girdle)

    def ring(u, scale, z):
        px, py = P(u)
        return np.array([px * scale, py * scale, z])

    # Girdle rings pushed OUT along each facet's own slope (crown down, pavilion up) so the
    # crown and pavilion angles stay ideal while the chords clear the true outline.
    tan_c = zc / ((1 - table) * 0.5 * W)          # crown slope
    tan_p = -zp / (0.5 * W)                       # pavilion slope

    def gring(u, kind):
        px, py = P(u)
        d = (OUT - 1) * math.hypot(px, py)
        g = 0.02 * W  # girdle thickness absorbs the scallop dip between facet points
        z = (g - d * tan_c) if kind == 'c' else (-g + d * tan_p)
        return np.array([px * OUT, py * OUT, z])

    Gm = [gring(k / 8, 'c') for k in range(8)]
    G = [gring(k / 8 + j / 32, 'c') for k in range(8) for j in (1, 3)]
    Gmp = [gring(k / 8, 'p') for k in range(8)]
    Gp = [gring(k / 8 + j / 32, 'p') for k in range(8) for j in (1, 3)]
    T = [ring(k / 8, table, zc) for k in range(8)]
    Bz = [ring(k / 8, 0.8, zc * 0.40) for k in range(8)]
    S = [ring(k / 8 + 1 / 16, 0.74, zc * 0.55) for k in range(8)]
    # lower-girdle tips sit BETWEEN the mains, ~78% of the way down to the culet
    Lt = [ring(k / 8 + 1 / 16, 0.24, zp * 0.78) for k in range(8)]
    C = np.array([0.0, 0.0, zp])
    planes = [(np.array([0.0, 0.0, 1.0]), zc)]

    def add(a, b, c):
        pl = _plane(a, b, c, cen)
        if pl:
            planes.append(pl)

    for k in range(8):
        k1 = (k + 1) % 8
        g_a, g_b = G[2 * k], G[2 * k + 1]
        add(T[k], T[k1], S[k])                                   # star
        add(T[k], S[k], Bz[k]); add(T[k1], Bz[k1], S[k])         # bezel halves
        add(Bz[k], Gm[k], g_a); add(Bz[k], g_a, S[k])            # upper girdles
        add(S[k], g_a, g_b); add(S[k], g_b, Bz[k1]); add(Bz[k1], g_b, Gm[k1])
        p_a, p_b = Gp[2 * k], Gp[2 * k + 1]
        add(Gmp[k], p_a, Lt[k]); add(p_a, p_b, Lt[k]); add(p_b, Gmp[k1], Lt[k])  # lower girdles
        km = (k - 1) % 8
        add(C, Lt[km], Gmp[k]); add(C, Gmp[k], Lt[k])            # pavilion main (kite)
    # girdle: vertical TANGENT planes on the true outline (skipped where it is concave)
    n = len(x)
    step = max(1, n // girdle_planes)
    for i in range(0, n, step):
        tx_, ty_ = x[(i + 1) % n] - x[i - 1], y[(i + 1) % n] - y[i - 1]
        nx, ny = ty_, -tx_
        ln = math.hypot(nx, ny)
        if ln < 1e-12:
            continue
        nx, ny = nx / ln, ny / ln
        hh = nx * x[i] + ny * y[i]
        if hh < 0:  # orient outward (origin is inside)
            nx, ny, hh = -nx, -ny, -hh
        if (nx * x + ny * y - hh).max() > 1e-4 * W:  # concave here (heart cleft)
            continue
        planes.append((np.array([nx, ny, 0.0]), hh))
    N = np.array([p[0] for p in planes])
    h = np.array([p[1] for p in planes])
    return N, h


def step_planes(A, B, c, W, crown_steps, pav_steps):
    """Step cut (emerald/asscher/baguette): 8-direction octagon tiers.
    crown_steps / pav_steps: lists of (inset_fraction_of_W, angle_deg)."""
    s = 1 / math.sqrt(2)
    nd = np.array([(1, 0), (-1, 0), (0, 1), (0, -1), (s, s), (-s, s), (s, -s), (-s, -s)], float)
    d0 = np.array([A, A, B, B] + [(A + B - c) * s] * 4)
    N, h = [], []

    def tiers(steps, sign):
        pts = [(0.0, 0.0)]
        for frac, ang in steps:
            d_prev, z_prev = pts[-1]
            d = d_prev + frac * W
            pts.append((d, z_prev + sign * frac * W * math.tan(math.radians(ang))))
        return pts

    crown = tiers(crown_steps, 1)
    pav = tiers(pav_steps, -1)
    for t in (crown, pav):
        for (d_a, z_a), (d_b, z_b) in zip(t[:-1], t[1:]):
            m = (d_b - d_a) / (z_b - z_a)
            for (nx, ny), dist in zip(nd, d0):
                N.append((nx, ny, m))
                h.append(dist - d_a + m * z_a)
    N.append((0, 0, 1))
    h.append(crown[-1][1])
    N = np.array(N, float)
    h = np.array(h, float)
    ln = np.linalg.norm(N, axis=1)
    return N / ln[:, None], h / ln


def rotate_planes(N, h, deg):
    if not deg:
        return N, h
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    Nr = N.copy()
    Nr[:, 0] = c * N[:, 0] - s * N[:, 1]
    Nr[:, 1] = s * N[:, 0] + c * N[:, 1]
    return Nr, h


# ------------------------------------------------------------------ tracing

def stud_env(d):
    """Jewellery-photography environment for studs worn on skin: mostly dark (black flags)
    with a strong soft key upper-left, a fill right, a thin top strip and a dark camera;
    warm dim skin below. Gives the high-contrast facet pattern of a real photographed stone."""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    up = z > 0

    def lobe(v, width):
        v = np.array(v, float)
        v /= np.linalg.norm(v)
        return np.exp(((x * v[0] + y * v[1] + z * v[2]) - 1) / width)

    sky = (0.035
           + 1.9 * lobe((-0.55, -0.5, 0.67), 0.06)
           + 0.9 * lobe((0.7, -0.15, 0.7), 0.045)
           + 0.5 * lobe((-0.1, 0.75, 0.65), 0.03)
           + 0.55 * np.exp(-((x + 0.12) / 0.05) ** 2) * (z > 0.35)
           + 0.12 * np.clip(z, 0, 1) ** 4)
    cam = np.clip((z - 0.96) / 0.02, 0, 1)
    sky = sky * (1 - 0.9 * cam)
    below = 0.16  # warm skin under the stone
    out = np.zeros(d.shape, float)
    out[..., 0] = np.where(up, sky, below * 1.0)
    out[..., 1] = np.where(up, sky * 0.985, below * 0.72)
    out[..., 2] = np.where(up, sky * 0.96, below * 0.6)
    return out


def use_stud_env():
    emerald_rt.env = stud_env


def trace(N, h, px, py, chunk=40000):
    """Linear-light RGB for rays through (px, py) mm."""
    out = np.zeros((px.size, 3))
    for i in range(0, px.size, chunk):
        sl = slice(i, i + chunk)
        for ch in range(3):
            out[sl, ch] = emerald_rt.trace_channel(px[sl], py[sl], N, h, IORS[ch], ch, TILT)
    return out


def tone(rgb, exposure=2.7, gamma=1.15):
    rgb = 1 - np.exp(-exposure * rgb)
    return np.clip(rgb, 0, 1) ** (1 / gamma)


# ------------------------------------------------------------------ metal

GOLD = {
    'yg': np.array([1.0, 0.77, 0.38]),
    'wg': np.array([0.86, 0.86, 0.84]),
}


def shade_metal(nx, ny, nz, metal):
    """Polished metal: environment reflection tinted by F0 (+ a little diffuse)."""
    n = np.stack([nx, ny, nz], -1)
    v = np.array([0.0, 0.0, 1.0])
    ndv = np.clip(n @ v, 0, 1)
    r = 2 * ndv[..., None] * n - v
    # Polished prongs mirror the bright studio; the stones keep the darker, contrasty env.
    env = STUDIO_ENV(r)
    F0 = GOLD[metal]
    fres = F0 + (1 - F0) * (1 - ndv[..., None]) ** 5
    diffuse = 0.06 * F0 * np.clip(n @ np.array([-0.5, -0.5, 0.7]) / 1.0, 0, 1)[..., None]
    return fres * env * 1.05 + diffuse


def capsules_field(px, py, caps):
    """For pixel coords (mm) and capsules [(x0,y0,x1,y1,r)], return mask, normal z-up, depth.
    Capsule = swept sphere: gives round prongs (zero-length) and V-tip arms."""
    best = np.full(px.shape, -np.inf)
    nx = np.zeros(px.shape)
    ny = np.zeros(px.shape)
    nz = np.zeros(px.shape)
    for (x0, y0, x1, y1, r) in caps:
        dx, dy = x1 - x0, y1 - y0
        ll = dx * dx + dy * dy
        t = np.clip(((px - x0) * dx + (py - y0) * dy) / ll, 0, 1) if ll > 1e-12 else np.zeros(px.shape)
        cx, cy = x0 + t * dx, y0 + t * dy
        ex, ey = px - cx, py - cy
        d2 = ex * ex + ey * ey
        inside = d2 < r * r
        z = np.sqrt(np.clip(r * r - d2, 0, None))
        top = np.where(inside, z, -np.inf)
        upd = top > best
        best = np.where(upd, top, best)
        nx = np.where(upd, ex / r, nx)
        ny = np.where(upd, ey / r, ny)
        nz = np.where(upd, z / r, nz)
    return np.isfinite(best), nx, ny, nz
