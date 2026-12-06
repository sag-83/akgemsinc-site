"""Build a clean, one-direction bust turn sequence from the usable source poses.

Usage: python3 -I build_turn.py <dbty_dir>
Writes <dbty_dir>/turn/frame_XXX.webp (900x1200) and turn-sm/ (600x800).
"""
import os
import sys

import cv2
import numpy as np

root = sys.argv[1]
POSES = [f'bust/frame_{i:03d}.webp' for i in (0, 1, 5, 6, 7, 8)] + ['bust-final.jpg']
# final photo is offset (-9, +4) px relative to the turntable run (measured on the neck)
SHIFT = {'bust-final.jpg': (9, -4)}
TOTAL = 40


def load(p):
    img = cv2.imread(os.path.join(root, p), cv2.IMREAD_COLOR)
    if p.endswith('.webp') and img is None:
        raise SystemExit(f'cannot read {p}')
    dx, dy = SHIFT.get(p, (0, 0))
    if dx or dy:
        m = np.float32([[1, 0, dx], [0, 1, dy]])
        img = cv2.warpAffine(img, m, (img.shape[1], img.shape[0]), borderMode=cv2.BORDER_REPLICATE)
    return img


poses = [load(p) for p in POSES]
h, w = poses[0].shape[:2]
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_ULTRAFAST)
dis.setFinestScale(0)
dis.setPatchSize(12)
dis.setPatchStride(4)
dis.setGradientDescentIterations(25)
dis.setVariationalRefinementIterations(10)

gray = [cv2.cvtColor(p, cv2.COLOR_BGR2GRAY) for p in poses]
flows = []
mags = []
for a, b in zip(gray[:-1], gray[1:]):
    f_ab = dis.calc(a, b, None)
    f_ba = dis.calc(b, a, None)
    flows.append((f_ab, f_ba))
    mags.append(float(np.percentile(np.hypot(f_ab[..., 0], f_ab[..., 1]), 98)))
print('segment motion (98th pct px):', [round(m, 1) for m in mags])

# distribute in-between frames proportional to motion
weights = np.array(mags) / sum(mags)
steps = np.maximum(1, np.round(weights * (TOTAL - 1)).astype(int))

gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))


def warp(img, flow, t):
    mx = gx + flow[..., 0] * t
    my = gy + flow[..., 1] * t
    return cv2.remap(img, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


frames = []
for i, (n, (f_ab, f_ba)) in enumerate(zip(steps, flows)):
    a, b = poses[i], poses[i + 1]
    for k in range(n):
        t = k / n
        if t == 0:
            frames.append(a)
            continue
        # backward-warp approximation: sample A along -t*flow(B->A)... use symmetric blend
        wa = warp(a, f_ba, t)        # A moved toward B
        wb = warp(b, f_ab, 1 - t)    # B moved back toward A
        frames.append(cv2.addWeighted(wa, 1 - t, wb, t, 0))
frames.append(poses[-1])

for d, size in (('turn', (w, h)), ('turn-sm', (600, 800))):
    out = os.path.join(root, d)
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))
    for i, f in enumerate(frames):
        img = f if size == (w, h) else cv2.resize(f, size, interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(out, f'frame_{i:03d}.webp'), img, [cv2.IMWRITE_WEBP_QUALITY, 86])
print('frames', len(frames))
