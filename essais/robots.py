"""Fait jouer des robots pour mesurer la difficulté : python3 essais/robots.py"""

import collections
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'atelier'))
from navigateur import partie

STRATEGIES = ['course', 'marche', 'tapi', 'prudent', 'fusee']
SECTIONS = [('hautes herbes', 72, 196), ('rivière', 196, 240), ('bois mort', 240, 334), ('lande', 334, 999)]


def resume(nom, R):
    n = len(R)
    moy = lambda k: round(sum(r[k] for r in R) / n, 1)
    par = collections.Counter(r['par'] or ('au bout' if r['ok'] else 'bloqué') for r in R)
    print(
        f"{nom:24s} réussi {sum(r['ok'] for r in R):2d}/{n}  {moy('t'):5}s  repéré {moy('rep')}  fusées {moy('tirs')}  blessures {moy('bl')}  {dict(par)}"
    )
    for r in R:
        if r['err'] or r['ev']:
            print('   attention :', r['err'] or r['ev'][:3])
            break


def essais(page):
    with open(os.path.join(ICI, 'robots.js'), encoding='utf-8') as f:
        page.evaluate(f.read())
    print('Partie complète, une seule vie')
    for s in STRATEGIES:
        resume(s, page.evaluate(f"() => lot(8, '{s}')"))
    for nom, z0, z1 in SECTIONS:
        print(f'\nSection : {nom}')
        for s in STRATEGIES:
            resume(
                s,
                page.evaluate(
                    f"() => {{ const R = lot(12, '{s}', {z0}, 5, {z1}); for (const r of R) if (!r.par && r.z >= {min(z1, 424)} - 1) r.ok = true; return R; }}"
                ),
            )


partie(essais, 640, 360)
