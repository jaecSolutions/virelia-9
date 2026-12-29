"""Aperçu rapide de la forme, sans peau ni textures : python3 atelier/argile.py forme.png raptor trex"""

import math
import sys
import time

import numpy as np
from PIL import Image

from autres import bati_quetz, bati_sauro
from sculpt import Corps
from theropodes import ESP, bati


# rendu direct du volume : lancer de rayons sur le champ de distance, pour juger la forme sans cuire
def rendu(B, cam, cible, fov, w, h):
    C = Corps(B['lofts'])
    cam = np.array(cam, float)
    f = np.array(cible, float) - cam
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    t = math.tan(math.radians(fov / 2))
    X, Y = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, 1 - (np.arange(h) + 0.5) / h * 2)
    D = f + r * (X.ravel()[:, None] * t * w / h) + u * (Y.ravel()[:, None] * t)
    D /= np.linalg.norm(D, axis=1)[:, None]
    lo = np.min([l.lo for l in B['lofts']], 0)
    hi = np.max([l.hi for l in B['lofts']], 0)
    lo[2] = -hi[2]
    with np.errstate(divide='ignore', invalid='ignore'):
        t0 = (lo - cam) / D
        t1 = (hi - cam) / D
    tn = np.max(np.minimum(t0, t1), 1)
    tf = np.min(np.maximum(t0, t1), 1)
    act = np.where(tf > np.maximum(tn, 0))[0]
    T = np.maximum(tn, 0)[act]
    I = np.zeros((w * h, 3)) + [0.60, 0.64, 0.64]
    vif = np.ones(len(act), bool)
    hit = np.zeros(len(act), bool)
    g = B['E']['g']
    for _ in range(90):
        j = np.where(vif)[0]
        if len(j) == 0:
            break
        d = C.d(cam + D[act[j]] * T[j][:, None])
        hit[j[d < 0.0012 * g]] = True
        T[j] += d * 0.92
        vif[j] = (d >= 0.0012 * g) & (T[j] < tf[act[j]])
    k = np.where(hit)[0]
    P = cam + D[act[k]] * T[k][:, None]
    N = C.grad(P, 0.003 * g)
    N[:, 2] *= 1
    L1 = np.array([0.35, 0.75, -0.55 if cam[2] < 0 else 0.55])
    L1 /= np.linalg.norm(L1)
    ao = np.ones(len(P))
    for r_, w_ in ((0.05, 0.35), (0.14, 0.35), (0.35, 0.30)):
        x = r_ * g
        ao -= w_ * np.clip(1 - C.d(P + N * x) / x, 0, 1)
    li = 0.30 * (0.6 + 0.4 * N[:, 1]) + 0.78 * np.clip(N @ L1, 0, 1)
    c = np.clip(li, 0, 1) * np.clip(ao, 0.1, 1)
    I[act[k]] = (np.array([0.86, 0.80, 0.72]) * c[:, None]) ** (1 / 1.6)
    return Image.fromarray((np.clip(I, 0, 1) * 255).astype(np.uint8).reshape(h, w, 3))


if __name__ == '__main__':
    noms = sys.argv[2:]
    W, H = 1000, 620
    O = Image.new('RGB', (W * 2, H * len(noms)))
    for i, n in enumerate(noms):
        t = time.time()
        B = bati_sauro() if n == 'sauropode' else bati_quetz() if n == 'quetz' else bati(ESP[n])
        L = B['E']['long']
        hx, hy = B['T'].O[:2]
        y = B['patte'][0][1]
        O.paste(rendu(B, (0, y * 1.1, L * 0.86), (-0.05 * L, y * 0.92, 0), 44, W, H), (0, i * H))
        lt = B['E']['crane'][-1][0]
        O.paste(
            rendu(B, (hx + lt * 1.55, hy + lt * 0.25, lt * 2.5), (hx + lt * 0.18, hy - lt * 0.10, 0), 42, W, H),
            (W, i * H),
        )
        print(n, round(time.time() - t, 1), 's')
    O.save(sys.argv[1])
