"""Du volume au jeu : maillage allégé (une moitié, le jeu fait le miroir), squelette, poids, dépliage et textures.

python3 atelier/cuire.py raptor trex     écrit betes/raptor.json, raptor_c.webp, raptor_n.webp, etc."""

import json
import math
import os
import sys
import time

import fast_simplification
import numpy as np
import xatlas
from numba import njit
from PIL import Image

from autres import bati_quetz, bati_sauro
from sculpt import Corps, b64, bruit, cell, normales, ss
from theropodes import ESP, bati

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'betes')
os.makedirs(SORTIE, exist_ok=True)
C8 = lambda *c: (np.array(c) / 255.0) ** 2.2
ROBE = {  # dos, flanc, ventre, motif, accent, fréquence des bandes, force, forme
    'raptor': dict(
        dos=C8(74, 50, 32),
        flanc=C8(128, 92, 56),
        ventre=C8(190, 172, 138),
        motif=C8(30, 24, 21),
        accent=C8(142, 62, 30),
        f=3.1,
        force=0.88,
        type='bandes',
        ec=0.019,
        masque=0.9,
    ),
    'trex': dict(
        dos=C8(56, 48, 40),
        flanc=C8(104, 88, 68),
        ventre=C8(160, 142, 114),
        motif=C8(36, 31, 28),
        accent=C8(88, 52, 38),
        f=0.95,
        force=0.62,
        type='bandes',
        ec=0.052,
        masque=0.45,
    ),
    'juvenile': dict(
        dos=C8(104, 86, 52),
        flanc=C8(160, 136, 88),
        ventre=C8(204, 188, 150),
        motif=C8(54, 42, 28),
        accent=C8(118, 74, 44),
        f=2.3,
        force=0.92,
        type='bandes',
        ec=0.026,
        masque=0.5,
    ),
    'carnotaure': dict(
        dos=C8(66, 30, 26),
        flanc=C8(122, 62, 44),
        ventre=C8(178, 146, 112),
        motif=C8(34, 22, 21),
        accent=C8(58, 34, 30),
        f=2.2,
        force=0.82,
        type='taches',
        ec=0.040,
        masque=0.6,
    ),
    'spinosaure': dict(
        dos=C8(40, 56, 58),
        flanc=C8(84, 100, 92),
        ventre=C8(176, 176, 158),
        motif=C8(25, 35, 38),
        accent=C8(158, 72, 36),
        f=1.0,
        force=0.62,
        type='bandes',
        ec=0.046,
        masque=0.4,
    ),
    'sauropode': dict(
        dos=C8(78, 82, 84),
        flanc=C8(114, 116, 112),
        ventre=C8(154, 150, 138),
        motif=C8(56, 60, 62),
        accent=C8(100, 96, 88),
        f=0.5,
        force=0.45,
        type='taches',
        ec=0.085,
        masque=0,
    ),
    'quetz': dict(
        dos=C8(56, 56, 58),
        flanc=C8(190, 184, 168),
        ventre=C8(214, 208, 192),
        motif=C8(70, 66, 62),
        accent=C8(150, 56, 34),
        f=2.0,
        force=0.35,
        type='taches',
        ec=0.012,
        masque=0.3,
    ),
}
IC = {'raptor': 11, 'trex': 10, 'juvenile': 10, 'carnotaure': 9, 'spinosaure': 11, 'sauropode': 9, 'quetz': 5}
NB = {
    'raptor': (17000, 3600, 2048),
    'trex': (20000, 4400, 2048),
    'juvenile': (15000, 3200, 1792),
    'carnotaure': (18000, 3600, 2048),
    'spinosaure': (18000, 4000, 2048),
    'sauropode': (13000, 2600, 1536),
    'quetz': (9000, 2400, 1536),
}


def os_et_portees(nom, B):
    E = B['E']
    ax = B['lofts'][0]
    S = ax.S
    s = ax.long
    g = E.get('genre', 'theropode')
    ic = E['axe'][IC[nom]]
    hp = B['patte'][0]
    pos = lambda q: np.array([np.interp(q, s, S[:, i]) for i in range(3)])
    sx = lambda x: float(np.interp(x, S[:, 0], s))
    sh = sx(hp[0])
    sn = sx(ic[0])
    Z = s[-1]
    if g == 'pterosaure':
        J = [
            ('q1', sh * 0.55),
            ('bassin', sh),
            ('thorax', sx(0.10)),
            ('cou1', sn),
            ('cou2', sn + (Z - sn) * 0.33),
            ('cou3', sn + (Z - sn) * 0.68),
        ]
    else:
        J = [(f'q{6-i}', sh * f) for i, f in enumerate((0.15, 0.30, 0.46, 0.62, 0.78, 0.93))] + [
            ('bassin', sh),
            ('dos', sh + 0.14 * (sn - sh)),
            ('thorax', sh + 0.55 * (sn - sh)),
            ('cou1', sn),
            ('cou2', sn + (Z - sn) * 0.36),
            ('cou3', sn + (Z - sn) * 0.70),
        ]
    noms = [j[0] for j in J]
    O = np.r_[B['T'].O, 0]
    os_ = []
    idx = {}

    def add(n, par, p):
        idx[n] = len(os_)
        os_.append([n, idx.get(par, -1), [float(v) for v in p]])

    add('bassin', None, pos(sh))
    prec = 'bassin'
    for n in ('dos', 'thorax', 'cou1', 'cou2', 'cou3'):
        if n in noms:
            add(n, prec, pos(dict(J)[n]))
            prec = n
    add('tete', prec, O)
    add('mach', 'tete', B['T'].J(0, 0))
    prec = 'bassin'
    for i in range(1, 7):
        n = f'q{i}'
        if n in noms:
            add(n, prec, pos(dict(J)[n]))
            prec = n
    seg_p = ['cuisse', 'jambe', 'meta', 'pied'] if g != 'sauropode' else ['cuisse', 'jambe', 'pied']
    pts_p = list(B['patte'])
    if g == 'sauropode':
        pts_p = pts_p[:3]
    if g == 'pterosaure':
        seg_p = ['cuisse', 'jambe']
        pts_p = pts_p[:2]
    seg_b = ['bras', 'avant', 'main'] if g != 'pterosaure' else ['aile1', 'aile2', 'aile3', 'aile4']
    pts_b = list(B['bras'])[: len(seg_b)]
    for c, sg in (('G', 1), ('D', -1)):
        pr = 'bassin'
        for n, p in zip(seg_p, pts_p):
            add(n + c, pr, p * [1, 1, sg])
            pr = n + c
        pr = 'thorax'
        for n, p in zip(seg_b, pts_b):
            add(n + c, pr, p * [1, 1, sg])
            pr = n + c
    return os_, idx, J, seg_p, list(B['patte']), seg_b, list(B['bras'])


def param(P, Q):  # abscisse sur une ligne brisée
    Q = np.asarray(Q)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    best = np.full(len(P), 1e9)
    out = np.zeros(len(P))
    for i in range(len(Q) - 1):
        v = Q[i + 1] - Q[i]
        t = np.clip(((P - Q[i]) @ v) / (v @ v), 0 if i else -0.5, 1 if i < len(Q) - 2 else 1.6)
        d = np.linalg.norm(P - Q[i] - t[:, None] * v, axis=1)
        m = d < best
        best[m] = d[m]
        out[m] = L[i] + t[m] * (L[i + 1] - L[i])
    return out, L


def portees(q, bornes, noms, idx, n, dur=0.5):
    """poids continus le long d'une chaîne : 50/50 aux articulations."""
    W = np.zeros((len(q), n))
    b = np.array(bornes)
    k = np.clip(np.searchsorted(b, q, side='right') - 1, 0, len(noms) - 1)
    hi = np.r_[b[1:], b[-1] + (b[-1] - b[-2] if len(b) > 1 else 1)]
    f = np.clip((q - b[k]) / (hi[k] - b[k]), 0, 1)
    a = np.where(f > 0.5, np.minimum(k + 1, len(noms) - 1), np.maximum(k - 1, 0))
    w = np.abs(f - 0.5)
    w = np.clip((w - (0.5 - dur)) / dur, 0, 1)
    w = w * w * (3 - 2 * w) * 0.5
    I = np.array([idx[x] for x in noms])
    r = np.arange(len(q))
    W[r, I[k]] += 1 - w
    W[r, I[a]] += w
    return W


def poids(B, V, info, F=None, lis=3):
    os_, idx, J, sp, pp, sb, pb = info
    n = len(os_)
    E = B['E']
    g = E['g']
    ch = {}
    for l in B['lofts']:
        if not l.sous:
            ch.setdefault(l.chaine, []).append(l)
    D = {c: Corps(L).d(V) for c, L in ch.items()}
    dm = np.min(list(D.values()), 0)
    W = np.zeros((len(V), n))
    ax = B['lofts'][0]
    q, _ = param(V, ax.S[:, :3])
    Wa = portees(q, [j[1] for j in J], [j[0] for j in J], idx, n)

    def pair(f):
        a = f('G')
        b = f('D')
        s = (0.5 + 0.5 * np.clip(V[:, 2] / (0.07 * g), -1, 1))[:, None]
        return a * s + b * (1 - s)

    P = V * [1, 1, 1]
    P[:, 2] = np.abs(P[:, 2])
    Lp = param(P, pp)
    Lb = param(P, pb)
    Wp = pair(lambda c: portees(Lp[0], Lp[1][: len(sp)], [x + c for x in sp], idx, n, 0.34))
    Wb = pair(lambda c: portees(Lb[0], Lb[1][: len(sb)], [x + c for x in sb], idx, n, 0.34))
    e = np.eye(n)
    tt = e[idx['tete']][None].repeat(len(V), 0)
    mj = e[idx['mach']][None].repeat(len(V), 0)
    c3 = e[idx['cou3']][None].repeat(len(V), 0)
    a, b = B['T'].inv(V)
    lon = E['mach'][-1][0]
    kj = ss(-0.03 * lon, 0.16 * lon, a - B['T'].c[0])[:, None]
    Wm = mj * kj + tt * (1 - kj)
    Lg = ch['gorge'][0] if 'gorge' in ch else None
    if Lg is not None:
        tg, _ = param(V, Lg.S[:, :3])
        tg = np.clip(tg / Lg.long[-1], 0, 1)[:, None]
        wj = ss(0.45, 0.95, tg) * 0.75
        wc = 1 - ss(0.0, 0.5, tg)
        Wg = mj * wj + (1 - wj) * (c3 * wc + tt * (1 - wc))
    M = {'axe': Wa, 'patte': Wp, 'pied': Wp, 'bras': Wb, 'aile': Wb, 'crane': tt, 'mach': Wm}
    if Lg is not None:
        M['gorge'] = Wg
    sig = {
        'axe': 0.055,
        'patte': 0.05,
        'pied': 0.012,
        'bras': 0.03,
        'aile': 0.03,
        'crane': 0.022,
        'mach': 0.007,
        'gorge': 0.03,
    }
    tot = np.zeros(len(V))
    for c, w in M.items():
        if c not in D:
            continue
        m = np.exp(-np.clip(D[c] - dm, 0, None) / (sig[c] * g))
        m *= 1.35 if c in ('patte', 'bras', 'aile') else 1
        W += w * m[:, None]
        tot += m
    W /= tot[:, None]
    if F is not None:
        from scipy.sparse import coo_matrix, diags

        i = np.r_[F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]]
        j = np.r_[F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]]
        A = coo_matrix((np.ones(len(i)), (i, j)), shape=(len(V),) * 2).tocsr()
        A.data[:] = 1
        A = diags(1 / np.maximum(A.sum(1).A1 if hasattr(A.sum(1), 'A1') else np.asarray(A.sum(1)).ravel(), 1)) @ A
        gel = np.isin(np.argmax(W, 1), [idx['mach'], idx['tete']])[:, None]
        for _ in range(lis):
            W = np.where(gel, W, 0.5 * W + 0.5 * (A @ W))
    return W


def quatre(W):
    I = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, I, 1)
    w /= w.sum(1)[:, None]
    q = np.floor(w * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    return I.astype(np.uint8), q.astype(np.uint8)


@njit(cache=True)
def rasterise(UV, F, W, H, TI, BA):
    for t in range(F.shape[0]):
        ax, ay, bx, by, cx, cy = (
            UV[F[t, 0], 0] * W - 0.5,
            UV[F[t, 0], 1] * H - 0.5,
            UV[F[t, 1], 0] * W - 0.5,
            UV[F[t, 1], 1] * H - 0.5,
            UV[F[t, 2], 0] * W - 0.5,
            UV[F[t, 2], 1] * H - 0.5,
        )
        a = (ax, ay)
        b = (bx, by)
        c = (cx, cy)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        for y in range(max(0, int(min(a[1], b[1], c[1])) - 1), min(H - 1, int(max(a[1], b[1], c[1])) + 2) + 1):
            for x in range(max(0, int(min(a[0], b[0], c[0])) - 1), min(W - 1, int(max(a[0], b[0], c[0])) + 2) + 1):
                w1 = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d
                w2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
                w0 = 1 - w1 - w2
                m = min(w0, w1, w2)
                if m > -0.0005 or (TI[y, x] < 0 and m > -0.25):
                    if TI[y, x] >= 0 and m < 0:
                        continue
                    TI[y, x] = t
                    BA[y, x, 0] = w0
                    BA[y, x, 1] = w1
                    BA[y, x, 2] = w2


def etale(img, ok, n=8):
    from scipy.ndimage import uniform_filter

    img = img.copy()
    ok = ok.copy()
    for _ in range(n):
        k = uniform_filter(ok.astype(np.float32), 3)
        s = np.stack([uniform_filter(np.where(ok, img[..., i], 0).astype(np.float32), 3) for i in range(3)], -1)
        m = (~ok) & (k > 1e-4)
        img[m] = (s / np.maximum(k, 1e-6)[..., None])[m]
        ok |= m
    return img


def couleur(nom, B, corps, P, N, h, cid, duvet=0.0):
    r = ROBE[nom]
    E = B['E']
    ax = B['lofts'][0]
    S = ax.S
    g = E['g']
    q, _ = param(P, S[:, :3])
    a, b = B['T'].inv(P)
    tl = E['crane'][-1][0]
    tete = ss(-0.02 * tl, 0.14 * tl, a) * (b > -0.6 * tl)
    k = np.clip(q / ax.long[-1] * (len(S) - 1), 0, len(S) - 1)
    j = k.astype(int).clip(0, len(S) - 2)
    f = (k - j)[:, None]
    c = S[j, :3] * (1 - f) + S[j + 1, :3] * f
    nn = ax.N[j] * (1 - f) + ax.N[j + 1] * f
    ru = S[j, 4] * (1 - f[:, 0]) + S[j + 1, 4] * f[:, 0]
    rd = S[j, 5] * (1 - f[:, 0]) + S[j + 1, 5] * f[:, 0]
    v = ((P - c) * nn).sum(1)
    v = np.where(v > 0, v / ru, v / rd)
    v = np.clip(v, -1.4, 1.4)
    v = v * 0.75 + N[:, 1] * 0.35
    v = np.where(tete > 0.5, np.clip(b / (0.30 * tl) * 1.1 + N[:, 1] * 0.45 - 0.1, -1, 1.2), v)
    n1 = bruit(P / g, 2.2, 1, 4)
    n2 = bruit(P / g, 9.0, 5, 3)
    n3 = bruit(P / g, 0.8, 9, 2)
    vv = v + (n1 - 0.5) * 0.7
    col = r['ventre'] + (r['flanc'] - r['ventre']) * ss(-0.70, -0.02, vv)[:, None]
    col = col + (r['dos'] - col) * ss(0.12, 0.95, vv)[:, None]
    if r['type'] == 'bandes':
        ph = q * r['f'] + (n3 - 0.5) * 2.2 + (n1 - 0.5) * 1.3 + 0.35 * np.sin(v * 2.2)
        w = np.abs((ph % 1) - 0.5) * 2
        ep = 0.30 + 0.34 * ss(-0.45, 0.9, v) + (n2 - 0.5) * 0.5
        m = ss(0, 0.20, ep - w) * ss(-0.55, 0.10, v + (n1 - 0.5) * 0.5)
    else:
        f1, f2, _ = cell(P * r['f'] + np.stack([n1, n2, n1], 1) * 0.8, 31)
        m = ss(0.02, 0.20, 0.46 - f1 + (n2 - 0.5) * 0.35) * ss(-0.40, 0.35, v + (n1 - 0.5) * 0.4)
    m = m * r['force'] * (1 - tete * 0.75) * (0.72 + 0.28 * n2)
    col = col + (r['motif'] - col) * m[:, None]
    pl_ = bruit(P / g, 1.15, 91, 3)
    col = col * (0.80 + 0.42 * pl_)[:, None]
    bl = ss(0.60, 0.78, bruit(P / g, 3.1, 92, 3)) * ss(-0.6, 0.4, v) * 0.30
    col = col + (r['flanc'] * 1.25 - col) * bl[:, None]
    if nom in ('trex', 'carnotaure', 'spinosaure'):  # cicatrices : sur le museau, le cou et le flanc
        rg = np.random.default_rng({'trex': 5, 'carnotaure': 8, 'spinosaure': 11}[nom])
        ci = np.zeros(len(P))
        for z_ in range(13):
            if z_ < 7:
                p0 = np.array([rg.uniform(0.15, 0.9) * tl, rg.uniform(-0.05, 0.22) * tl])
                d_ = rg.uniform(0.07, 0.20) * tl
                X = np.stack([a, b], 1)
                w_ = 0.0040 * tl * rg.uniform(0.7, 1.6)
                ok_ = tete > 0.5
            else:
                p0 = np.array([rg.uniform(-0.8, 3.0) * g * 0.9, rg.uniform(0.95, 1.45) * B['patte'][0][1]])
                d_ = rg.uniform(0.10, 0.30) * g
                X = P[:, :2]
                w_ = 0.0065 * g * rg.uniform(0.7, 1.5)
                ok_ = tete < 0.5
            an = rg.uniform(0.5, 2.2)
            p1 = p0 + d_ * np.array([math.cos(an), math.sin(an)])
            e_ = p1 - p0
            t_ = np.clip(((X - p0) @ e_) / (e_ @ e_), 0, 1)
            dd_ = np.linalg.norm(X - p0 - t_[:, None] * e_, axis=1) * (1 + 0.5 * (n2 - 0.5))
            ci = np.maximum(ci, ss(1.0, 0.25, dd_ / (w_ * (1.15 - 0.9 * np.abs(t_ - 0.5) * 2 * 0.8))) * ok_)
        col = col + (r['ventre'] * [1.02, 0.86, 0.80] - col) * (ci * 0.62)[:, None]
    ox, oy, oz, orr = E['oeil']
    do = np.hypot((a - ox) * 0.62, b - oy) / (orr * 3.2)
    mq = (1 - ss(0.55, 1.5, do + (n2 - 0.5) * 0.6)) * tete * r['masque']
    col = col + (r['motif'] * 0.8 - col) * mq[:, None]
    mus = ss(0.45, 1.0, a / tl) * tete * 0.45
    col = col + (r['accent'] * 0.8 - col) * (mus * ss(-0.2, 0.6, v))[:, None]
    if nom == 'spinosaure':
        vo = ss(3.12, 3.45, P[:, 1]) * (np.abs(P[:, 2]) < 0.16) * (P[:, 0] < 2.9) * (P[:, 0] > -3.0)
        bd = ss(-0.15, 0.35, np.sin(P[:, 0] * 6.2 + (n1 - 0.5) * 4))
        cv = r['accent'] * (0.55 + 0.6 * n1[:, None]) * (1 - 0.55 * bd[:, None])
        col = col + (cv - col) * (vo * 0.86)[:, None]
        bh = ss(3.9, 4.7, P[:, 1]) * vo
        col = col + (r['motif'] - col) * (bh * 0.55)[:, None]
    if nom == 'quetz':
        cr = ss(0.12, 0.17, b) * (a > -0.15) * (a < 0.8)
        col = col + (r['accent'] * (0.7 + 0.6 * n2[:, None]) - col) * cr[:, None]
        bec = ss(0.30, 0.60, a) * tete
        cb = C8(168, 146, 104) * (1 - 0.6 * ss(1.2, 1.95, a)[:, None])
        col = col + (cb - col) * bec[:, None]
    if nom == 'carnotaure':
        co = ss(0.26, 0.34, b) * tete
        col = col + (C8(44, 38, 34) - col) * co[:, None]
    sol = 1 - ss(0.06 * g, 0.62 * g, P[:, 1] + (n1 - 0.5) * 0.45 * g)
    ecl_ = ss(0.62, 0.74, bruit(P / g, 7.0, 95, 2)) * (1 - ss(0.4 * g, 1.1 * g, P[:, 1]))
    col = (
        col + (C8(58, 47, 35) * (0.7 + 0.6 * n2)[:, None] - col) * (np.clip(sol * 0.80 + ecl_ * 0.6, 0, 0.85))[:, None]
        if nom != 'quetz'
        else col
    )
    if nom == 'raptor':
        pt = ss(1.12, 0.80, P[:, 1]) * (np.abs(P[:, 2]) > 0.02)
        col = col + (C8(150, 124, 78) * (0.75 + 0.5 * n2)[:, None] - col) * (pt * 0.55 * (1 - sol))[:, None]
    if np.ndim(duvet):
        col = col * (1 - (duvet * (1 - h).clip(0, 1) * 0.42))[:, None]
    # intérieur de la gueule
    m0 = E['mach']
    T = B['T']
    aj = a - T.c[0]
    lj = m0[-1][0]
    hj = np.interp(aj, [x[0] for x in m0], [x[2] for x in m0])
    wj = np.interp(aj, [x[0] for x in m0], [x[1] for x in m0])
    yb = np.interp(a, [x[0] for x in E['crane']], [x[1] - x[4] * 0.92 for x in E['crane']])
    yj = aj * math.tan(T.j) + hj * 0.80 + T.c[1]
    ny = -N[:, 0] * math.sin(T.t) + N[:, 1] * math.cos(T.t)
    dd = (
        (aj > -0.02 * lj)
        & (aj < lj * 1.04)
        & (b < yb + 0.012 * tl)
        & (b > yj - 0.012 * tl)
        & (np.abs(P[:, 2]) < wj * 1.02)
    )
    gu = np.where(dd, ss(0.25, 0.6, np.where(b > (yb + yj) / 2, -ny, ny)), 0) * (1 - ss(0.92, 1.0, aj / lj))
    gu = np.maximum(gu, np.where(dd & (aj < 0.16 * lj), 1.0, 0))
    cg = C8(116, 44, 42) * (0.55 + 0.7 * n2[:, None]) * (0.45 + 0.55 * ss(0, 0.55, aj / lj)[:, None])
    col = col + (cg - col) * gu[:, None]
    if nom == 'trex':  # sang séché autour de la gueule
        lv = np.minimum(np.abs(b - yb), np.abs(b - yj)) / tl
        sg = ss(0.17, 0.02, lv + (n2 - 0.5) * 0.10) * ss(0.10, 0.35, a / tl) * tete
        col = col + (C8(74, 20, 15) * (0.6 + 0.8 * n2)[:, None] - col) * (sg * 0.72)[:, None]
    lev = np.minimum(np.abs(b - yb), np.abs(b - yj)) / tl
    col = col * (1 - 0.35 * ss(0.035, 0.008, lev) * tete)[:, None]
    ecl = (0.62 + 0.46 * np.clip(h, -0.8, 1.2)) * (0.88 + 0.24 * cid) * (0.86 + 0.28 * n2)
    ecl = np.where(gu > 0.5, 1, ecl)
    return np.clip(col * ecl[:, None], 0, 1), gu


def griffe(P, R, n=7, c=6, plat=0.62):
    P = np.array(P)
    s = np.linspace(0, 1, len(P))
    t = np.linspace(0, 1, n)
    Q = np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)
    for _ in range(2):
        Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    r = np.interp(t, s, R)
    T = np.gradient(Q, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    V = []
    N = []
    U = []
    b = np.array([0, 0, 1.0])
    for i in range(n):
        B = b - T[i] * (T[i] @ b)
        B /= np.linalg.norm(B) + 1e-9
        M = np.cross(B, T[i])
        for k in range(c):
            a = 2 * math.pi * k / c
            o = M * math.cos(a) + B * math.sin(a) * plat
            V.append(Q[i] + o * r[i])
            N.append(o / np.linalg.norm(o))
            U.append(t[i])
    F = []
    for i in range(n - 1):
        for k in range(c):
            a, b2 = i * c + k, i * c + (k + 1) % c
            F += [(a, a + c, b2 + c), (a, b2 + c, b2)]
    return np.array(V), np.array(N), np.array(U), np.array(F)


def cuire(nom):
    t0 = time.time()
    B = {'sauropode': bati_sauro, 'quetz': bati_quetz}.get(nom, lambda: bati(ESP[nom]))()
    E = B['E']
    corps = Corps(B['lofts'])
    n0, n1_, res = NB[nom]
    vox = E['long'] / (620 if nom != 'quetz' else 760)
    V, F = corps.maille(vox)
    if nom != 'quetz':
        V[:, 1] = np.maximum(V[:, 1], 0)
    # moitié gauche, coupée sur le plan de symétrie
    ok = (V[F][:, :, 2] > -vox * 0.75).all(1)
    Fh = F[ok]
    Vh = V.copy()
    Vh[:, 2] = np.where(Vh[:, 2] < vox * 0.55, 0, Vh[:, 2])
    u, inv = np.unique(Fh, return_inverse=True)
    Vh = Vh[u]
    Fh = inv.reshape(-1, 3)
    A = np.linalg.norm(np.cross(Vh[Fh[:, 1]] - Vh[Fh[:, 0]], Vh[Fh[:, 2]] - Vh[Fh[:, 0]]), axis=1)
    pl = (Vh[Fh][:, :, 2] == 0).all(1)
    Fh = Fh[(A > 1e-12) & ~pl]
    u, inv = np.unique(Fh, return_inverse=True)
    Vh = Vh[u]
    Fh = inv.reshape(-1, 3)
    info = os_et_portees(nom, B)
    os_, idx = info[0], info[1]
    out = {
        'os': os_,
        'nom': nom,
        'gueule': -float(np.degrees(B['T'].j)),
        'T': [float(B['T'].O[0]), float(B['T'].O[1]), float(B['T'].t)],
        'oeil': B['T'].H(*E['oeil'][:3]) + [E['oeil'][3]],
        'patte': [list(map(float, p)) for p in B['patte']],
        'bras': [list(map(float, p)) for p in B['bras']],
    }
    niv = []
    for cible in (n0 // 2, n1_ // 2):
        v, f = fast_simplification.simplify(Vh.astype(np.float32), Fh.astype(np.int32), target_count=cible, agg=4)
        v = v.astype(float)
        v[np.abs(v[:, 2]) < vox * 0.8, 2] = 0
        f = f[~(v[f][:, :, 2] == 0).all(1)]
        n = normales(v, f)
        m = v[:, 2] == 0
        n[m, 2] = 0
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        niv.append((v, f, n))
    v, f, n = niv[0]
    W = poids(B, v, info, f)
    at = xatlas.Atlas()
    at.add_mesh(v.astype(np.float32), f.astype(np.uint32), n.astype(np.float32))
    co = xatlas.ChartOptions()
    co.max_cost = 3.0
    co.normal_deviation_weight = 1.2
    po = xatlas.PackOptions()
    po.resolution = res
    po.padding = 4
    po.bilinear = True
    po.blockAlign = False
    po.bruteForce = False
    at.generate(co, po)
    vm, fi, uv = at[0]
    print(
        '  atlas',
        at.width,
        at.height,
        'usage',
        [round(float(u), 2) for u in [at.utilization]] if not hasattr(at.utilization, '__len__') else at.utilization,
    )
    ra = at.width / at.height
    LG = int(round(res * math.sqrt(ra) / 4)) * 4
    HT = int(round(res / math.sqrt(ra) / 4)) * 4
    haut = 0.775 if 'membrane' in B else 0.965
    uv = uv * [1, haut] * 0.998 + 0.001 * np.array([1, haut])
    V0, N0, W0 = v[vm], n[vm], W[vm]
    f = fi.astype(np.int64)
    # ---- textures ----
    TI = np.full((HT, LG), -1, np.int32)
    BA = np.zeros((HT, LG, 3), np.float32)
    rasterise(uv.astype(np.float64), f, LG, HT, TI, BA)
    ok = TI >= 0
    ti = TI[ok]
    ba = BA[ok].astype(float)
    ba = np.clip(ba, -0.3, 1.3)
    tr = f[ti]
    P = (V0[tr] * ba[..., None]).sum(1)
    Nl = (N0[tr] * ba[..., None]).sum(1)
    Nl /= np.linalg.norm(Nl, axis=1)[:, None] + 1e-12
    Ph = P - Nl * np.clip(corps.d(P), -0.03 * E['g'], 0.03 * E['g'])[:, None]
    at_, bt_ = B['T'].inv(P)
    mt = (ss(-0.10, 0.06, at_ / E['crane'][-1][0]) * (bt_ > -0.7 * E['crane'][-1][0]))[:, None]
    Nh = corps.grad(Ph, 0.012 * E['g']) * (1 - mt) + corps.grad(Ph, 0.0035 * E['g']) * mt
    Nh /= np.linalg.norm(Nh, axis=1)[:, None] + 1e-12
    Nh = np.where(((Nh * Nl).sum(1) < 0.35)[:, None], Nl, Nh)
    print(nom, 'surface', round(time.time() - t0, 1), 's', len(P), 'texels', len(V0), 'sommets')
    ec = ROBE[nom]['ec']
    a, b = B['T'].inv(P)
    tl = E['crane'][-1][0]
    fin = ss(-0.1 * tl, 0.25 * tl, a) * (b > -0.5 * tl)
    fin = np.maximum(
        fin,
        (
            1
            - ss(
                0.25 * E['patte'][2][1] if 'patte' in E else 0.5,
                0.9 * E['patte'][2][1] if 'patte' in E else 1.0,
                P[:, 1],
            )
            if nom not in ('quetz',)
            else 0
        ),
    )
    # repère local le long du corps, pour orienter plis et duvet
    ax = B['lofts'][0]
    S = ax.S
    g = E['g']
    q0, _ = param(Ph, S[:, :3])
    kk = np.clip(q0 / ax.long[-1] * (len(S) - 1), 0, len(S) - 1.001)
    jj = kk.astype(int)
    ff = (kk - jj)[:, None]
    cx = S[jj, :3] * (1 - ff) + S[jj + 1, :3] * ff
    Tq = ax.T[jj] * (1 - ff) + ax.T[jj + 1] * ff
    Tq /= np.linalg.norm(Tq, axis=1)[:, None]
    rr = Ph - cx
    rr -= Tq * (rr * Tq).sum(1)[:, None]
    Ra = np.maximum(np.linalg.norm(rr, axis=1), 0.02 * g)
    Tt = np.cross(Tq, rr / Ra[:, None])
    th0 = np.arctan2(rr[:, 2], rr[:, 1])
    ch = {}
    for l in B['lofts']:
        if not l.sous:
            ch.setdefault(l.chaine, []).append(l)
    dax = Corps(ch['axe']).d(Ph)
    dpa = Corps(ch['patte']).d(Ph) if 'patte' in ch else dax + 9
    dbr = Corps(ch['bras']).d(Ph) if 'bras' in ch else dax + 9
    sx = lambda x: float(np.interp(x, S[:, 0], ax.long))
    zcou = E['axe'][IC[nom]][0]
    mcou = (
        ss(sx(zcou) - 0.25 * g, sx(zcou) + 0.45 * g, q0)
        * (dax < 0.05 * g)
        * (1 - ss(-0.02 * tl, 0.10 * tl, a) * (b > -0.5 * tl))
    )
    mple = np.exp(-np.abs(dax - dpa) / (0.075 * g)) * (dax < 0.10 * g) + 0.8 * np.exp(
        -np.abs(dax - dbr) / (0.05 * g)
    ) * (dax < 0.08 * g)
    mart = np.zeros(len(P))
    for J_ in list(B['patte'][1:]) + list(B['bras'][1:3] if nom != 'quetz' else []):
        mart = np.maximum(
            mart,
            np.exp(
                -(
                    (
                        np.linalg.norm(Ph * [1, 1, 1] - J_, axis=1)
                        / (0.13 * np.linalg.norm(np.array(B['patte'][1]) - B['patte'][0]))
                    )
                    ** 2
                )
            ),
        )
    Rm = (
        (S[jj, 3] + S[jj, 4] + S[jj, 5]) * (1 - ff[:, 0]) + (S[jj + 1, 3] + S[jj + 1, 4] + S[jj + 1, 5]) * ff[:, 0]
    ) / 3
    ptete = ss(-0.1 * tl, 0.05 * tl, a) * (b > -0.6 * tl)
    vh = rr[:, 1] / Ra
    duvet = np.zeros(len(P))
    if nom == 'raptor':
        duvet = np.clip(
            ss(-0.55, 0.10, vh + (bruit(Ph, 3.0, 55, 2) - 0.5) * 0.7)
            * (dax < 0.03)
            * (1 - ss(0.02 * tl, 0.34 * tl, a) * (b > -0.5 * tl)),
            0,
            1,
        ) * (1 - ss(-0.02, 0.05, dax - np.minimum(dpa, dbr)) * 0.8)
    if nom == 'quetz':
        duvet = np.clip((dax < 0.02) * (1 - ss(0.05 * tl, 0.30 * tl, a) * (b > -0.5 * tl)), 0, 1) * 0.9
    rides = E.get('rides', 1.0)

    def relief(Q, dq, dt):
        wq = np.stack([bruit(Q / ec * 0.42, 1.0, 61 + i_, 2) for i_ in range(3)], 1) - 0.5
        Qs = Q + wq * ec * 0.55
        f1, f2, i1 = cell(Qs / (ec * 0.60) * [0.84, 1.10, 1.10], 3)
        h1 = ss(0.0, 0.36, f2 - f1) * (1 - 0.30 * f1)
        g1, g2, i2 = cell(Qs / (ec * 0.38), 7)
        h2 = ss(0.0, 0.36, g2 - g1) * (1 - 0.25 * g1)
        fm = np.clip(fin, 0, 1)
        hs = h1 * (1 - fm) + h2 * fm * 0.62
        idc = i1 * (1 - fm) + i2 * fm
        k1, k2, _ = cell(Qs / (ec * 4.4) * [1, 1.25, 1.25], 13)
        gr = ss(0.30, 0.05, k1) * (1 - fm) * (1.0 if nom in ('carnotaure', 'trex', 'spinosaure', 'sauropode') else 0.30)
        u = (q0 + dq) / (g * 0.085)
        t_ = th0 + dt
        n_ = bruit(np.stack([u * 0.35, t_ * 1.1, t_ * 0 + 3.0], 1), 1.0, 71, 2) - 0.5
        pc = 1 - np.abs(bruit(np.stack([u + n_ * 3.4, t_ * 1.25, t_ * 0], 1), 1.0, 72, 2) * 2 - 1)
        plc = ss(0.70, 0.99, pc)
        pj = 1 - np.abs(bruit(Q / g * [4.0, 13.0, 4.0] + n_[:, None] * 1.2, 1.0, 73, 2) * 2 - 1)
        plj = ss(0.70, 0.99, pj)
        pf = 1 - np.abs(bruit(Q / g * [7.0, 5.0, 7.0], 1.0, 74, 3) * 2 - 1)
        plf = ss(0.80, 0.99, pf)
        plis = (
            (
                plc * np.clip(mcou * 0.95 + 0.10, 0, 1) * (1 - ptete)
                + plj * np.clip(np.maximum(mple * 0.8, mart * 1.0), 0, 1) * (1 - ptete)
                + plf * 0.30
            )
            * rides
            * (1 - duvet)
        )
        fil = bruit(
            np.stack(
                [
                    (q0 + dq) * 8.0 / g + n_ * 0.5,
                    (t_ * Rm + (q0 + dq) * 0.30) * (120.0 if nom == 'raptor' else 90.0) / g,
                    t_ * 0,
                ],
                1,
            ),
            1.0,
            75,
            2,
        )
        h = (
            hs * (1 - duvet) * ec * 0.150
            + gr * (1 - duvet) * ec * 0.20
            - plis * 0.0105 * g
            + (fil - 0.5) * duvet * 0.0085 * g * (1.0 if nom == 'raptor' else 0.5)
        )
        return h, idc, hs * (1 - duvet) + (0.25 + 0.75 * fil) * duvet - plis * 0.75

    up = np.where(np.abs(Nl[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    T1 = np.cross(up, Nh)
    T1 /= np.linalg.norm(T1, axis=1)[:, None] + 1e-12
    T2 = np.cross(Nh, T1)
    eps = ec * 0.075
    de = lambda D: ((D * Tq).sum(1) * eps, (D * Tt).sum(1) * eps / Ra)
    h0, cid, hc = relief(Ph, 0.0, 0.0)
    hx = relief(Ph + T1 * eps, *de(T1))[0]
    hy = relief(Ph + T2 * eps, *de(T2))[0]
    col, gu = couleur(nom, B, corps, Ph, Nh, hc, cid, duvet)
    k = (1.0 / eps * (1 - 0.75 * gu))[:, None]
    Nd = Nh - T1 * ((hx - h0)[:, None] * k) - T2 * ((hy - h0)[:, None] * k)
    Nd /= np.linalg.norm(Nd, axis=1)[:, None] + 1e-12
    print('  relief et robe', round(time.time() - t0, 1), 's')
    e1, e2 = V0[tr[:, 1]] - V0[tr[:, 0]], V0[tr[:, 2]] - V0[tr[:, 0]]
    d1, d2 = uv[tr[:, 1]] - uv[tr[:, 0]], uv[tr[:, 2]] - uv[tr[:, 0]]
    q1, q0 = np.cross(e2, Nl), np.cross(Nl, e1)
    T = q1 * d1[:, :1] + q0 * d2[:, :1]
    Bt = q1 * d1[:, 1:] + q0 * d2[:, 1:]
    sc = 1 / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (Bt * Bt).sum(1)), 1e-30))[:, None]
    T *= sc
    Bt *= sc
    M = np.stack([T, Bt, Nl], 2)
    det = np.abs(np.linalg.det(M))
    M[det < 0.02] = np.eye(3)
    nt = np.linalg.solve(M, Nd[..., None])[..., 0]
    nt[det < 0.02] = [0, 0, 1]
    nt[:, 2] = np.maximum(nt[:, 2], 0.12)
    nt /= np.linalg.norm(nt, axis=1)[:, None]
    ao = np.zeros(len(P))
    for r_, w_ in ((0.035, 0.34), (0.09, 0.30), (0.20, 0.22), (0.42, 0.14)):
        x = r_ * E['g']
        ao += w_ * np.clip(1 - corps.d(Ph + Nh * x) / x, 0, 1)
    ao = np.clip(1 - ao * 1.25, 0.12, 1)
    col = col * ao[:, None]
    print('  occlusion', round(time.time() - t0, 1), 's')
    IC_ = np.zeros((HT, LG, 3), np.float32)
    IN = np.zeros((HT, LG, 3), np.float32)
    IC_[ok] = col
    IN[ok] = nt * 0.5 + 0.5
    IC_ = etale(IC_, ok, 9)
    IN = etale(IN, ok, 9)
    vide = IN.sum(-1) == 0
    IN[vide] = [0.5, 0.5, 1]
    IC_[vide] = col.mean(0)
    y0 = int(HT * 0.970)
    x = np.linspace(0, 1, LG // 4)[None, :, None]
    hh = HT - y0
    corne = (
        C8(74, 62, 48) * (1 - x) + C8(20, 17, 15) * x
        if nom != 'raptor'
        else C8(58, 49, 40) * (1 - x) + C8(16, 14, 13) * x
    )
    iv = C8(120, 96, 62) * (1 - x) + C8(214, 204, 178) * np.minimum(1, x * 1.0 + 0.0)
    w = LG // 4
    IC_[y0:, :w] = corne
    IC_[y0:, w : 2 * w] = iv
    IC_[y0:, 2 * w : 3 * w] = C8(142, 60, 58)
    IN[y0:] = [0.5, 0.5, 1]
    # ---- ajouts : griffes, dents, langue, membranes ----
    EV, EN, EU, EW, EF = [], [], [], [], []
    no = len(V0)

    def ajoute(v_, n_, u_, w_, f_):
        nonlocal no
        EV.append(v_)
        EN.append(n_)
        EU.append(u_)
        EW.append(w_)
        EF.append(f_ + no)
        no += len(v_)

    un = lambda b_, m: np.eye(len(os_))[idx[b_]][None].repeat(m, 0)
    yb = 0.985
    for P_, R_, b_ in B['griffes']:
        v_, n_, u_, f_ = griffe(P_, R_, 8 if nom == 'raptor' else 6, 6)
        o_ = {'pied': 'piedG', 'main': 'mainG', 'avant': 'mainG'}[b_]
        ajoute(v_, n_, np.stack([0.004 + u_ * 0.24, np.full(len(u_), yb)], 1), un(o_, len(v_)), f_)
    for p, q, r_, b_ in B['dents']:
        v_, n_, u_, f_ = griffe(
            [p, (np.array(p) + q) / 2 + np.array([0.0, 0, 0]), q], [r_, r_ * 0.8, r_ * 0.08], 3, 5, 0.75
        )
        ajoute(
            v_,
            n_,
            np.stack([0.254 + u_ * 0.24, np.full(len(u_), yb)], 1),
            un('mach' if b_ == 'mach' else 'tete', len(v_)),
            f_,
        )
    m0 = E['mach']
    lt = m0[-1][0]
    TT = B['T']
    P_ = [TT.J(lt * 0.10, m0[1][2] * 0.6), TT.J(lt * 0.45, m0[3][2] * 1.0), TT.J(lt * 0.80, m0[3][2] * 1.15)]
    r0 = m0[2][1] * 0.62
    v_, n_, u_, f_ = griffe(P_, [r0, r0 * 0.85, r0 * 0.35], 7, 8, 1.0)
    mid = np.array([TT.J(s_, m0[3][2] * 0.9) for s_ in np.linspace(lt * 0.1, lt * 0.8, 7)]).repeat(8, 0)
    dy = v_[:, 1] - mid[:, 1]
    v_ = v_.copy()
    v_[:, 1] = mid[:, 1] + dy * 0.34
    v_[:, 2] = np.maximum(v_[:, 2], 0)
    ajoute(v_, n_, np.stack([0.52 + u_ * 0.2, np.full(len(u_), yb)], 1), un('mach', len(v_)), f_)
    # ---- crêtes d'écailles sur le dos, et plumes du raptor ----
    from scipy.spatial import cKDTree

    kd = cKDTree(V0)
    axl = B['lofts'][0]

    def surface(x, v, lat):
        i = float(np.interp(x, axl.S[:, 0], np.arange(len(axl.S))))
        j = min(int(i), len(axl.S) - 2)
        t = i - j
        q = axl.S[j] * (1 - t) + axl.S[j + 1] * t
        nn = axl.N[j] * (1 - t) + axl.N[j + 1] * t
        bb = axl.B[j] * (1 - t) + axl.B[j + 1] * t
        p = q[:3] + nn * v * (q[4] if v > 0 else q[5]) + bb * lat * q[3]
        p = corps.projette(p[None], 5)[0]
        n_ = corps.grad(p[None], 0.01 * E['g'])[0]
        return p, n_, axl.T[j]

    CR = {
        'trex': [(3.5, -5.2, 0.165, 0.080, 0.09, 0.99), (3.2, -3.6, 0.27, 0.045, 0.44, 0.86)],
        'juvenile': [(1.62, -2.5, 0.105, 0.030, 0.09, 0.99), (1.5, -1.7, 0.17, 0.018, 0.44, 0.86)],
        'carnotaure': [
            (2.55, -3.9, 0.125, 0.050, 0.10, 0.99),
            (2.4, -2.9, 0.20, 0.038, 0.42, 0.86),
            (2.2, -2.2, 0.26, 0.034, 0.70, 0.66),
            (2.0, -1.6, 0.30, 0.028, 0.90, 0.36),
        ],
        'spinosaure': [
            (4.3, 2.75, 0.16, 0.050, 0.09, 0.99),
            (-2.85, -7.0, 0.20, 0.060, 0.05, 1.0),
            (4.1, -2.0, 0.30, 0.032, 0.62, 0.70),
        ],
        'sauropode': [(6.1, -8.4, 0.36, 0.19, 0.02, 1.0)],
    }.get(nom, [])
    rs = np.random.default_rng(4)
    sP, sN, sT, sH = [], [], [], []
    for x0, x1, pas, ht, lat, v_ in CR:
        n_ = max(2, int(abs(x1 - x0) / pas))
        for i_, x_ in enumerate(np.linspace(x0, x1, n_)):
            f_ = math.sin(math.pi * (0.12 + 0.80 * i_ / max(1, n_ - 1))) * rs.uniform(0.75, 1.2)
            p_, nn_, tt_ = surface(
                x_ + rs.uniform(-0.2, 0.2) * pas, v_, lat * rs.uniform(0.8, 1.2) if lat > 0.15 else lat
            )
            sP.append(p_)
            sN.append(nn_)
            sT.append(tt_)
            sH.append(ht * f_)
    if sP:
        sP, sN, sT, sH = map(np.array, (sP, sN, sT, sH))
        sW = poids(B, sP, info)
        _, ku = kd.query(sP)
        v_, n_, u_, w_, f_ = [], [], [], [], []
        for p_, nn_, tt_, h_, W_, u0 in zip(sP, sN, sT, sH, sW, uv[ku]):
            tt_ = tt_ - nn_ * (tt_ @ nn_)
            tt_ /= np.linalg.norm(tt_) + 1e-9
            bb_ = np.cross(tt_, nn_)
            k0 = len(v_)
            el = 1.5 if nom != 'sauropode' else 0.55
            la = 0.62 if nom != 'sauropode' else 0.22
            for a_ in range(6):
                c_, s_ = math.cos(a_ * math.pi / 3), math.sin(a_ * math.pi / 3)
                q_ = p_ + tt_ * c_ * h_ * el * 0.72 + bb_ * s_ * h_ * la - nn_ * h_ * 0.22
                v_.append(q_)
                m_ = nn_ * 0.45 + tt_ * c_ * 0.6 + bb_ * s_ * 0.8
                n_.append(m_ / np.linalg.norm(m_))
                u_.append(u0)
                w_.append(W_)
            v_.append(p_ + nn_ * h_ * 0.95 - tt_ * h_ * (0.62 if nom != 'sauropode' else 0.30))
            n_.append(nn_)
            u_.append(u0)
            w_.append(W_)
            f_ += [(k0 + a_, k0 + (a_ + 1) % 6, k0 + 6) for a_ in range(6)]
        v_, n_, u_, w_, f_ = map(np.array, (v_, n_, u_, w_, f_))
        fn = np.cross(v_[f_[:, 1]] - v_[f_[:, 0]], v_[f_[:, 2]] - v_[f_[:, 0]])
        inv_ = (fn * n_[f_[:, 0]]).sum(1) < 0
        f_[inv_] = f_[inv_][:, ::-1]
        v_[:, 2] = np.maximum(v_[:, 2], 0)
        ajoute(v_, n_, u_, w_, f_)
    loinP = []
    if nom == 'raptor':
        PL = []
        un_ = lambda q: np.array(q) / np.linalg.norm(q)
        e_, w__ = np.array(E['bras']['p'][1]), np.array(E['bras']['p'][2])
        s0 = np.array(E['bras']['p'][0])
        for i_ in range(30):
            t = i_ / 29
            x_ = -1.25 - 1.46 * t
            p_, nn_, tt_ = surface(x_, 0.10, 0.95)
            an = math.radians(46 - 34 * t)
            PL.append((p_, un_([-math.cos(an), 0.06, math.sin(an)]), un_([0, 1, -0.12]), 0.15 + 0.23 * t, 0.044, 0, 1))
        for i_ in range(22):
            t = i_ / 21
            x_ = 0.85 - 3.3 * t
            p_, nn_, tt_ = surface(x_, 0.97, (0.06, 0.20)[i_ % 2])
            PL.append((p_, un_(-tt_ + nn_ * 0.34), nn_, 0.085 + 0.075 * t, 0.024, 2, 0))
        for i_ in range(17):
            t = i_ / 16
            p_ = e_ + (w__ - e_) * (t * 1.18 - 0.05) + np.array([-0.012, -0.018, 0.018])
            al_ = rs.uniform(-0.09, 0.09)
            PL.append(
                (
                    p_,
                    un_([-0.84 + 0.34 * t + al_, -0.42 - 0.30 * t - al_, 0.26]),
                    un_([0.10 + al_, 0.25, 1]),
                    (0.17 + 0.15 * math.sin(math.pi * (0.25 + 0.6 * t))) * rs.uniform(0.86, 1.10),
                    0.038,
                    0,
                    1,
                )
            )
        for i_ in range(9):
            t = i_ / 8
            p_ = s0 + (e_ - s0) * (0.25 + 0.8 * t) + np.array([-0.02, 0.0, 0.045])
            PL.append((p_, un_([-0.72, -0.55, 0.12]), un_([0.0, 0.25, 1]), 0.12 + 0.04 * t, 0.040, 0, 0))
        for i_ in range(26):
            t = i_ / 25
            x_ = 1.455 - 0.62 * t
            p_, nn_, tt_ = surface(x_, 0.96, (0.05, 0.26, 0.44)[i_ % 3])
            PL.append(
                (
                    p_,
                    un_(-tt_ * 1.0 + nn_ * (0.62 - 0.30 * t)),
                    nn_,
                    0.085 + 0.050 * math.sin(math.pi * min(1, t * 1.5)),
                    0.026,
                    1,
                    0,
                )
            )
        bP = np.array([q[0] for q in PL])
        bW = poids(B, bP, info)
        bW[52:78] = 0
        bW[52:69, idx['avantG']] = 1
        bW[69:78, idx['brasG']] = 1
        _, kp = kd.query(bP)
        uP = uv[kp]
        v_, n_, u_, w_, f_ = [], [], [], [], []
        for (p_, d_, nn_, l_, lg_, ac, gd), W_, u0 in zip(PL, bW, uP):
            nn_ = nn_ - d_ * (nn_ @ d_)
            nn_ /= np.linalg.norm(nn_) + 1e-9
            b_ = np.cross(d_, nn_)
            for sg in (1, -1):
                k0 = len(v_)
                for t, lw in ((0, 0.30), (0.30, 1.0), (0.72, 0.90), (1.0, 0.10)):
                    c_ = p_ + d_ * l_ * t - nn_ * l_ * 0.16 * t * t + nn_ * 0.004
                    for sd in (-1, 0, 1):
                        v_.append(c_ + b_ * sd * lg_ * 0.5 * lw - nn_ * abs(sd) * lg_ * 0.10 * lw + nn_ * sg * 0.0012)
                        m_ = nn_ * sg + b_ * sd * 0.45
                        n_.append(m_ / np.linalg.norm(m_))
                        u_.append(u0 if ac == 2 else [0.756 + t * 0.238, (0.9775 if not ac else 0.9925) + sd * 0.0055])
                        w_.append(W_)
                for i_ in range(3):
                    for j_ in range(2):
                        a_ = k0 + i_ * 3 + j_
                        q4 = [(a_, a_ + 3, a_ + 4), (a_, a_ + 4, a_ + 1)]
                        f_ += q4 if sg < 0 else [t_[::-1] for t_ in q4]
            if gd:
                for sg in (1, -1):
                    loinP.append(
                        (
                            np.array(
                                [
                                    p_ - b_ * lg_ * 0.2,
                                    p_ + b_ * lg_ * 0.2,
                                    p_ + d_ * l_ - nn_ * l_ * 0.16 + b_ * lg_ * 0.35,
                                    p_ + d_ * l_ - nn_ * l_ * 0.16 - b_ * lg_ * 0.35,
                                ]
                            )
                            + nn_ * sg * 0.001,
                            nn_ * sg,
                            W_,
                        )
                    )
        v_, n_, u_, w_, f_ = map(np.array, (v_, n_, u_, w_, f_))
        fn = np.cross(v_[f_[:, 1]] - v_[f_[:, 0]], v_[f_[:, 2]] - v_[f_[:, 0]])
        inv_ = (fn * n_[f_[:, 0]]).sum(1) < 0
        f_[inv_] = f_[inv_][:, ::-1]
        ajoute(v_, n_, u_, w_, f_)
        yy, xx = np.mgrid[0:hh, 0 : LG - 3 * w]
        uu = xx / (LG - 3 * w)
        vv = yy / hh
        moit = vv > 0.5
        vl = np.where(moit, vv - 0.5, vv) * 2
        ct = np.abs(vl - 0.5) * 2
        bx = bruit(
            np.stack([(uu * 46 + ct * 5.0).ravel(), (ct * 2.0).ravel(), (moit * 9.0).ravel()], 1), 1.0, 44, 2
        ).reshape(uu.shape)
        ba_ = ss(0.35, 0.75, np.sin(uu * 13.0 + ct * 1.6) * 0.5 + 0.5) * ss(0.12, 0.3, uu) * 0.75
        c0 = C8(98, 70, 46)[None, None] * (1 - uu[..., None] * 0.35)
        c0 = c0 + (C8(26, 21, 19) - c0) * np.clip(ba_ * 0.9 + ss(0.80, 0.95, uu), 0, 1)[..., None]
        c1_ = C8(152, 64, 30)[None, None] * (1.05 - uu[..., None] * 0.45)
        cc = np.where(moit[..., None], c1_, c0) * (0.62 + 0.70 * bx)[..., None]
        cc = cc + (C8(186, 164, 124) - cc) * (ss(0.11, 0.03, ct) * (1 - uu) * 0.7)[..., None]
        IC_[y0:, 3 * w :] = cc
        gn = np.gradient(bx, axis=1) * 2.2
        nn2 = np.stack([-gn, np.zeros_like(gn), np.ones_like(gn)], -1)
        nn2 /= np.linalg.norm(nn2, axis=-1)[..., None]
        IN[y0:, 3 * w :] = nn2 * 0.5 + 0.5
    if 'membrane' in B:
        G = B['membrane']
        nu, nv = G.shape[:2]
        id_ = np.arange(nu * nv).reshape(nu, nv)
        q = np.array(
            [
                t
                for i in range(nu - 1)
                for j in range(nv - 1)
                for t in ((id_[i, j], id_[i + 1, j], id_[i + 1, j + 1]), (id_[i, j], id_[i + 1, j + 1], id_[i, j + 1]))
            ]
        )
        g_ = G.reshape(-1, 3)
        nm = normales(g_, q)
        s_ = np.sign(nm[:, 1].mean())
        q = q if s_ > 0 else q[:, ::-1]
        nm = nm * s_
        U_, V_ = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        uvm = np.stack([0.01 + U_.ravel() * 0.98, 0.785 + V_.ravel() * 0.17], 1)
        wb = poids(B, g_, info)
        kv = (V_.ravel() * ss(0.55, 0.0, U_.ravel()))[:, None]
        wb = np.zeros_like(wb)
        bo = param(np.array([G[i, 0] for i in range(nu)]), info[6])[0].repeat(nv)
        wb = portees(bo, param(g_, info[6])[1][:4], [x + 'G' for x in info[5]], idx, len(os_), 0.5)
        cu = un('jambeG', len(g_)) * 0.6 + un('bassin', len(g_)) * 0.4
        wb = wb * (1 - kv) + cu * kv
        ajoute(g_ + nm * 0.004, nm, uvm, wb, q)
        ajoute(g_ - nm * 0.004, -nm, uvm, wb, q[:, ::-1])
        av = np.array(B['avant'])
        a0, a1, a2, a3, a4 = av
        tri = np.array([a0, a1, a2, a3, a4])
        ft = np.array([(0, 1, 2), (0, 2, 3), (0, 3, 4)])
        nt_ = normales(tri, ft)
        s2 = np.sign(nt_[:, 1].mean())
        ft = ft if s2 > 0 else ft[:, ::-1]
        nt_ = nt_ * s2
        wa = portees(param(tri, info[6])[0], param(tri, info[6])[1][:4], [x + 'G' for x in info[5]], idx, len(os_), 0.5)
        wa[0] = np.eye(len(os_))[idx['thorax']]
        ua = np.array([[0.05, 0.80], [0.30, 0.80], [0.34, 0.80], [0.20, 0.80], [0.03, 0.80]])
        ajoute(tri + [0, 0.004, 0], nt_, ua, wa, ft)
        ajoute(tri - [0, 0.004, 0], -nt_, ua, wa, ft[:, ::-1])
        ya, yz = int(HT * 0.785), int(HT * 0.955)
        H_, W_ = yz - ya + 12, LG
        yy, xx = np.mgrid[0:H_, 0:W_]
        uu = xx / W_
        vv = yy / (H_ - 12)
        Q = np.stack([uu.ravel() * 26, vv.ravel() * 3, np.zeros(H_ * W_)], 1)
        fb = bruit(Q * [5, 1, 1], 1.0, 3, 3).reshape(H_, W_)
        nb = bruit(Q, 0.6, 8, 4).reshape(H_, W_)
        vn = 1 - np.abs(bruit(Q * [0.5, 1.4, 1], 1.0, 17, 3).reshape(H_, W_) * 2 - 1)
        ve = ss(0.93, 0.995, vn)
        cm = C8(104, 90, 78)[None, None] * (0.62 + 0.75 * nb[..., None])
        cm = cm * (1 - 0.45 * ss(0.78, 1.0, vv)[..., None]) * (0.86 + 0.28 * fb[..., None])
        cm = cm + (C8(92, 44, 36) - cm) * (ve * 0.45)[..., None]
        IC_[ya - 6 : ya - 6 + H_] = cm
        gy = np.gradient(fb * 1.6 - ve * 0.6, axis=1) * 3
        gx = np.gradient(nb * 4, axis=0) * 2
        nn_ = np.stack([-gy, -gx, np.ones_like(gy)], -1)
        nn_ /= np.linalg.norm(nn_, axis=-1)[..., None]
        IN[ya - 6 : ya - 6 + H_] = nn_ * 0.5 + 0.5
    Va = np.vstack([V0] + EV)
    Na = np.vstack([N0] + EN)
    Ua = np.vstack([uv] + EU)
    Wa = np.vstack([W0] + EW)
    Fa = np.vstack([f] + EF)

    def paquet(V, N, F, W, U=None, C=None):
        lo = np.array([V[:, 0].min(), V[:, 1].min(), 0.0])
        ec_ = np.array([np.ptp(V[:, 0]), np.ptp(V[:, 1]), max(V[:, 2].max(), 1e-6)])
        lo[2] = min(0, V[:, 2].min())
        ec_[2] = V[:, 2].max() - lo[2]
        I, w = quatre(W)
        d = {
            'n': len(V),
            'lo': lo.tolist(),
            'ec': ec_.tolist(),
            'p': b64(np.round((V - lo) / ec_ * 65535).astype(np.uint16)),
            'no': b64(np.round(np.clip(N, -1, 1) * 127).astype(np.int8)),
            'si': b64(I),
            'sw': b64(w),
            'i': b64(F.astype(np.uint16 if len(V) < 65536 else np.uint32)),
            'nf': len(F),
        }
        if U is not None:
            d['uv'] = b64(np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16))
        if C is not None:
            d['c'] = b64(np.round(np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
        return d

    out['lod0'] = paquet(Va, Na, Fa, Wa, U=Ua)
    v1, f1, n1 = niv[1]
    W1 = poids(B, v1, info, f1, 2)
    h_ = np.full(len(v1), 0.6)
    c1, _ = couleur(nom, B, corps, v1, n1, h_, h_ * 0 + 0.5)
    a1 = np.zeros(len(v1))
    for r_, w_ in ((0.09, 0.40), (0.20, 0.34), (0.42, 0.26)):
        x = r_ * E['g']
        a1 += w_ * np.clip(1 - corps.d(v1 + n1 * x) / x, 0, 1)
    c1 = c1 * np.clip(1 - a1 * 1.15, 0.15, 1)[:, None]
    if 'membrane' in B:
        gg = g_ + 0
        v1 = np.vstack([v1, gg + nm * 0.004, gg - nm * 0.004])
        f1 = np.vstack([f1, q + len(n1), q[:, ::-1] + len(n1) + len(gg)])
        c1 = np.vstack([c1] + [C8(104, 90, 78)[None].repeat(len(gg), 0) * 0.8] * 2)
        n1 = np.vstack([n1, nm, -nm])
        W1 = np.vstack([W1, wb, wb])
    if loinP:
        k0 = len(v1)
        v1 = np.vstack([v1] + [q[0] for q in loinP])
        n1 = np.vstack([n1] + [q[1][None].repeat(4, 0) for q in loinP])
        W1 = np.vstack([W1] + [q[2][None].repeat(4, 0) for q in loinP])
        c1 = np.vstack([c1, C8(60, 45, 33)[None].repeat(4 * len(loinP), 0)])
        ft = []
        for i_, (p4, m4, _) in enumerate(loinP):
            t_ = [(0, 1, 2), (0, 2, 3)]
            t_ = t_ if np.cross(p4[1] - p4[0], p4[2] - p4[0]) @ m4 > 0 else [x[::-1] for x in t_]
            ft += [[k0 + i_ * 4 + z for z in x] for x in t_]
        f1 = np.vstack([f1, np.array(ft)])
    out['lod1'] = paquet(v1, n1, f1, W1, C=c1)
    json.dump(out, open(f'{SORTIE}/{nom}.json', 'w'), separators=(',', ':'))
    Image.fromarray(np.round(np.clip(IC_, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(
        f'{SORTIE}/{nom}_c.webp', quality=82, method=6
    )
    Image.fromarray(np.round(np.clip(IN, 0, 1) * 255).astype(np.uint8)).save(
        f'{SORTIE}/{nom}_n.webp', quality=80, method=6
    )
    print(
        nom,
        'fini',
        round(time.time() - t0, 1),
        's ·',
        len(Fa) * 2,
        'triangles ·',
        len(f1) * 2,
        'au loin ·',
        [os.path.getsize(f'{SORTIE}/{nom}{x}') // 1024 for x in ('.json', '_c.webp', '_n.webp')],
        'Ko',
    )


if __name__ == '__main__':
    for n in sys.argv[1:]:
        cuire(n)
