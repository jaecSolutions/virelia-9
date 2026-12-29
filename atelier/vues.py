"""Photographie les modèles cuits, de profil et de face : python3 atelier/vues.py apercu.png raptor trex"""

import json
import sys
import urllib.parse

from navigateur import ouvre

# caméra et cible du profil, puis de la tête
D = {
    'raptor': ([5.2, 1.5, 0.2], [0, 1.25, 0.05], [1.15, 2.15, 3.1], [0, 2.02, 1.6]),
    'trex': ([12.6, 3.4, 0.4], [0, 3.0, 0], [2.9, 4.9, 7.6], [0, 4.5, 4.6]),
    'juvenile': ([6.2, 1.9, 0.2], [0, 1.6, 0], [1.35, 2.55, 3.7], [0, 2.3, 2.0]),
    'carnotaure': ([8.6, 2.7, 0.3], [0, 2.3, 0], [1.9, 3.75, 4.9], [0, 3.45, 3.0]),
    'spinosaure': ([14.5, 3.4, 0.6], [0, 2.7, 0.2], [2.6, 4.3, 8.0], [0, 3.75, 5.3]),
    'sauropode': ([17, 4.5, 2], [0, 3.9, -1], [4.5, 8.2, 10.5], [0, 7.4, 6.4]),
    'quetz': ([3.2, 2.0, 5.4], [0, 0.1, 0.2], [1.2, 0.9, 4.4], [0, 0, 2.2]),
}
ANIM = {'sauropode': 'quadrupede', 'quetz': 'aile'}


def photos(vues, sortie, w=1800, h=1050, nx=2):
    def f(page, adresse):
        page.goto(
            adresse + '/atelier/poses.html?' + urllib.parse.urlencode({'v': json.dumps(vues), 'w': w, 'h': h, 'nx': nx})
        )
        page.wait_for_function('window.pret === true', timeout=240000)
        page.screenshot(path=sortie)

    ouvre(f, w, h)


if __name__ == '__main__':
    noms = sys.argv[2:] or ['raptor', 'trex']
    V = []
    for n in noms:
        a = ANIM.get(n, 'bipede')
        e = {'bat': 0} if a == 'aile' else {'v': 0, 'gueule': 0.3}
        V += [
            dict(b=n, c=D[n][0], t=D[n][1], fov=60 if a == 'aile' else 42, n=30, anim=a, e=e, sol=a != 'aile'),
            dict(b=n, c=D[n][2], t=D[n][3], fov=36, n=30, anim=a, e=e, sol=a != 'aile'),
        ]
    photos(V, sys.argv[1] if len(sys.argv) > 1 else 'apercu.png', 1800, 525 * len(noms))
