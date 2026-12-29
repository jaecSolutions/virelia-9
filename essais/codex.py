"""Vérifie que chaque fragment du codex se débloque en scannant le bon comportement : python3 essais/codex.py"""

import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'atelier'))
from navigateur import partie


def essai(page):
    with open(os.path.join(ICI, 'codex.js'), encoding='utf-8') as f:
        page.evaluate(f.read())
    R = page.evaluate('() => essaiCodex()')
    print('\n'.join(R))
    return any(r.startswith('ÉCHEC') for r in R)


sys.exit(1 if partie(essai, 640, 360) else 0)
