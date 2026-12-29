"""Sculpture de créatures : volumes profilés (lofts) fondus ensemble, puis maillage, squelette, poids et textures."""

import base64
import math

import numpy as np
from numba import njit, prange
from skimage import measure


# ---------- lofts ----------
def lisse(ctrl, n):
    """Catmull-Rom centripète sur des stations [x,y,z,w,u,d]."""
    C = np.asarray(ctrl, float)
    P = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]])
    P[0, 3:] = C[0, 3:]
    P[-1, 3:] = C[-1, 3:]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C[:, :3], axis=0), axis=1))]
    out = []
    for q in np.linspace(0, s[-1], n):
        i = min(np.searchsorted(s, q, side='right') - 1, len(C) - 2)
        t = (q - s[i]) / max(s[i + 1] - s[i], 1e-9)
        a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]
        # tangentes ponderees par la longueur des segments
        l0 = max(np.linalg.norm(b[:3] - a[:3]), 1e-6)
        l1 = max(np.linalg.norm(c[:3] - b[:3]), 1e-6)
        l2 = max(np.linalg.norm(d[:3] - c[:3]), 1e-6)
        m1 = ((b - a) / l0 * l1 + (c - b) / l1 * l0) / (l0 + l1) * l1
        m2 = ((c - b) / l1 * l2 + (d - c) / l2 * l1) / (l1 + l2) * l1
        h = (2 * t**3 - 3 * t**2 + 1) * b + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * c + (t**3 - t**2) * m2
        h[3:] = np.maximum(h[3:], np.minimum(b[3:], c[3:]) * 0.8)
        out.append(h)
    return np.array(out)


class Loft:
    def __init__(s, ctrl, n=None, k=0.03, side=(0, 0, 1), cap=1.0, exp=2.0, nom='', chaine=None, sous=False):
        s.S = lisse(ctrl, n) if n else np.asarray(ctrl, float)
        s.k = k
        s.cap = cap
        s.exp = exp
        s.nom = nom
        s.chaine = chaine
        s.sous = sous
        P = s.S[:, :3]
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
        A = np.asarray(side, float)
        B = A - T @ A[:, None] * T
        B /= np.linalg.norm(B, axis=1)[:, None] + 1e-12
        N = np.cross(B, T)
        s.T, s.B, s.N = T, B, N
        L = np.linalg.norm(np.diff(P, axis=0), axis=1)
        s.long = np.r_[0, np.cumsum(L)]
        r = s.S[:, 3:].max() * 1.05
        s.lo = P.min(0) - r
        s.hi = P.max(0) + r


@njit(fastmath=True, cache=True)
def _loft(px, py, pz, S, T, B, N, cap, ex):
    best = 1e9
    bt = 0.0
    for i in range(S.shape[0] - 1):
        ax, ay, az = S[i, 0], S[i, 1], S[i, 2]
        dx, dy, dz = S[i + 1, 0] - ax, S[i + 1, 1] - ay, S[i + 1, 2] - az
        l2 = dx * dx + dy * dy + dz * dz + 1e-12
        t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2
        t = 0.0 if t < 0 else (1.0 if t > 1 else t)
        u1 = 1 - t
        qx, qy, qz = px - ax - dx * t, py - ay - dy * t, pz - az - dz * t
        w = S[i, 3] * u1 + S[i + 1, 3] * t
        hu = S[i, 4] * u1 + S[i + 1, 4] * t
        hd = S[i, 5] * u1 + S[i + 1, 5] * t
        a = (
            qx * (B[i, 0] * u1 + B[i + 1, 0] * t)
            + qy * (B[i, 1] * u1 + B[i + 1, 1] * t)
            + qz * (B[i, 2] * u1 + B[i + 1, 2] * t)
        )
        b = (
            qx * (N[i, 0] * u1 + N[i + 1, 0] * t)
            + qy * (N[i, 1] * u1 + N[i + 1, 1] * t)
            + qz * (N[i, 2] * u1 + N[i + 1, 2] * t)
        )
        L2 = qx * qx + qy * qy + qz * qz
        e2 = L2 - a * a - b * b
        e2 = 0.0 if e2 < 0 else e2
        f = b / (0.45 * min(hu, hd) + 1e-9)
        f = -1.0 if f < -1 else (1.0 if f > 1 else f)
        f = 0.5 + 0.25 * f * (3 - f * f)
        h = hd + (hu - hd) * f
        m = min(w, h)
        l = m * cap  # passage doux du dos au ventre
        bout = (i == 0 and t == 0.0) or (i == S.shape[0] - 2 and t == 1.0)
        if not bout:
            b = math.sqrt(b * b + e2)
            e2 = 0.0  # dans un coude, l'ecart axial compte comme du rayon : pas d'anneaux
        if ex == 2.0:
            rho = math.sqrt((a / w) ** 2 + (b / h) ** 2 + e2 / (l * l))
        else:
            rho = ((abs(a) / w) ** ex + (abs(b) / h) ** ex + (math.sqrt(e2) / l) ** ex) ** (1 / ex)
        L = math.sqrt(L2)
        d = -m if rho < 1e-4 else max(L * (1 - 1 / rho), -m)
        if d < best:
            best = d
            bt = i + t
    return best, bt


@njit(fastmath=True, cache=True)
def _smin(a, b, k):
    # minimum adouci, d'après Inigo Quilez : https://iquilezles.org/articles/smin/
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * h * k / 6


@njit(parallel=True, fastmath=True, cache=True)
def _champ(P, SS, TT, BB, NN, deb, fin, caps, exps, ks, lo, hi, sous, out):
    for q in prange(P.shape[0]):
        x, y, z = P[q, 0], P[q, 1], P[q, 2]
        d = 1e3
        for j in range(deb.shape[0]):
            ex = max(lo[j, 0] - x, x - hi[j, 0], 0.0)
            ey = max(lo[j, 1] - y, y - hi[j, 1], 0.0)
            ez = max(lo[j, 2] - z, z - hi[j, 2], 0.0)
            bb = math.sqrt(ex * ex + ey * ey + ez * ez)
            if bb > ks[j] * 1.2 and bb > d:
                continue
            s0, s1 = deb[j], fin[j]
            v, _ = _loft(x, y, z, SS[s0:s1], TT[s0:s1], BB[s0:s1], NN[s0:s1], caps[j], exps[j])
            if sous[j]:
                d = -_smin(-d, v, ks[j])
            else:
                d = v if d > 999 else _smin(d, v, ks[j])
        out[q] = d


class Corps:
    def __init__(s, lofts):
        s.L = lofts
        c = np.cumsum([0] + [len(l.S) for l in lofts])
        s.a = (
            np.vstack([l.S for l in lofts]),
            np.vstack([l.T for l in lofts]),
            np.vstack([l.B for l in lofts]),
            np.vstack([l.N for l in lofts]),
            c[:-1].astype(np.int64),
            c[1:].astype(np.int64),
            np.array([l.cap for l in lofts], float),
            np.array([l.exp for l in lofts], float),
            np.array([l.k for l in lofts], float),
            np.array([l.lo for l in lofts]),
            np.array([l.hi for l in lofts]),
            np.array([l.sous for l in lofts]),
        )

    def d(s, P):
        P = np.ascontiguousarray(np.asarray(P, float).reshape(-1, 3)).copy()
        P[:, 2] = np.abs(P[:, 2])
        o = np.empty(len(P))
        _champ(P, *s.a, o)
        return o

    def grad(s, P, e=0.004):
        g = np.stack([s.d(P + np.eye(3)[i] * e) - s.d(P - np.eye(3)[i] * e) for i in range(3)], 1)
        return g / (np.linalg.norm(g, axis=1)[:, None] + 1e-12)

    def projette(s, P, n=4):
        P = P.copy()
        for _ in range(n):
            P -= s.grad(P) * s.d(P)[:, None] * 0.9
        return P

    def maille(s, vox, marge=0.06):
        lo = np.min([l.lo for l in s.L], 0) - marge
        hi = np.max([l.hi for l in s.L], 0) + marge
        hi[2] = max(hi[2], -lo[2])
        lo[2] = 0
        n = np.ceil((hi - lo) / vox).astype(int) + 1
        gros = 4
        X, Y, Z = [lo[i] + vox * np.arange(n[i]) for i in range(3)]
        Z = Z - 0.5 * vox  # la grille chevauche le plan de symetrie
        F = np.full(n, 1.0, np.float32)
        # reperage grossier, puis calcul fin pres de la surface seulement
        gx, gy, gz = X[::gros], Y[::gros], Z[::gros]
        G = np.stack(np.meshgrid(gx, gy, gz, indexing='ij'), -1).reshape(-1, 3)
        dg = s.d(G).reshape(len(gx), len(gy), len(gz))
        lim = vox * gros * 1.75
        F[:] = np.sign(np.repeat(np.repeat(np.repeat(dg, gros, 0), gros, 1), gros, 2)[: n[0], : n[1], : n[2]]) * lim
        pres = np.argwhere(np.abs(dg) < lim)
        o = np.arange(gros)
        O = np.stack(np.meshgrid(o, o, o, indexing='ij'), -1).reshape(-1, 3)
        for c in range(0, len(pres), 60000):
            I = (pres[c : c + 60000, None] * gros + O[None]).reshape(-1, 3)
            I = I[(I < n).all(1)]
            F[I[:, 0], I[:, 1], I[:, 2]] = s.d(np.stack([X[I[:, 0]], Y[I[:, 1]], Z[I[:, 2]]], 1))
        F = np.concatenate([F[:, :, :0:-1], F[:, :, 1:]], 2)
        z0 = -(n[2] - 1.5) * vox + 0 * vox
        V, T, _, _ = measure.marching_cubes(F, 0.0, spacing=(vox, vox, vox))
        V += [lo[0], lo[1], z0]
        return V.astype(np.float32), T.astype(np.int64)


def normales(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V, dtype=float)
    for i in range(3):
        np.add.at(N, F[:, i], n)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)


# ---------- bruits ----------
@njit(fastmath=True)
def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 16777215.0


@njit(parallel=True, fastmath=True, cache=True)
def cellules(P, s, F1, F2, ID):
    """Bruit cellulaire : distance aux deux germes les plus proches."""
    for q in prange(P.shape[0]):
        x, y, z = P[q, 0], P[q, 1], P[q, 2]
        i0, j0, k0 = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
        a = b = 9.0
        g = 0.0
        for i in range(i0 - 1, i0 + 2):
            for j in range(j0 - 1, j0 + 2):
                for k in range(k0 - 1, k0 + 2):
                    dx = i + 0.15 + 0.7 * _h(i, j, k, s) - x
                    dy = j + 0.15 + 0.7 * _h(i, j, k, s + 1) - y
                    dz = k + 0.15 + 0.7 * _h(i, j, k, s + 2) - z
                    d = math.sqrt(dx * dx + dy * dy + dz * dz)
                    if d < a:
                        b = a
                        a = d
                        g = _h(i, j, k, s + 3)
                    elif d < b:
                        b = d
        F1[q] = a
        F2[q] = b
        ID[q] = g


@njit(parallel=True, fastmath=True, cache=True)
def _val(P, s, o):
    for q in prange(P.shape[0]):
        x, y, z = P[q, 0], P[q, 1], P[q, 2]
        i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
        u, v, w = x - i, y - j, z - k
        u = u * u * u * (u * (u * 6 - 15) + 10)
        v = v * v * v * (v * (v * 6 - 15) + 10)
        w = w * w * w * (w * (w * 6 - 15) + 10)
        r = 0.0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    r += _h(i + a, j + b, k + c, s) * (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
        o[q] = r


def bruit(P, f=1.0, s=0, oct=1):
    P = np.asarray(P, float)
    t = 0
    a = 1.0
    n = 0.0
    for i in range(oct):
        o = np.empty(len(P))
        _val(np.ascontiguousarray(P * f * 2**i + 17.3 * i), s + i * 7, o)
        t = t + o * a
        n += a
        a *= 0.5
    return t / n


def cell(P, s=0):
    P = np.ascontiguousarray(np.asarray(P, float))
    a, b, c = np.empty(len(P)), np.empty(len(P)), np.empty(len(P))
    cellules(P, s, a, b, c)
    return a, b, c


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
