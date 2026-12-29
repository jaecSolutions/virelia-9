"""Ouvre le dépôt dans un Chrome sans fenêtre, à partir d'un petit serveur local. Sert aux aperçus et aux essais.

Variables d'environnement, toutes facultatives :
  CHROME    chemin d'un Chrome déjà installé (sinon, celui de Playwright : « playwright install chromium »)
  SANS_GPU  mettre 1 sur une machine sans carte graphique : le dessin se fait au processeur, beaucoup plus lentement
  THREE     dossier « three » de npm, pour travailler sans Internet
"""

import http.server
import os
import threading

from playwright.sync_api import sync_playwright

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Serveur(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=RACINE, **k)

    def log_message(self, *a):
        pass


def ouvre(etapes, w=1280, h=720):
    """Appelle etapes(page, adresse) et rend son résultat. Les messages et les erreurs de la page s'affichent."""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Serveur)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    args = ['--autoplay-policy=no-user-gesture-required']
    if os.environ.get('SANS_GPU'):
        args += ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=args)
        page = nav.new_context(viewport={'width': w, 'height': h}).new_page()
        page.on(
            'console',
            lambda m: (
                None
                if any(x in m.text for x in ('GL Driver', 'favicon', '404', 'ERR_', 'KHR_parallel'))
                else print('  >', m.text[:600])
            ),
        )
        page.on('pageerror', lambda e: print('  !!', str(e)[:600]))
        if os.environ.get('THREE'):
            page.route(
                'https://cdn.jsdelivr.net/**',
                lambda r: r.fulfill(
                    path=os.environ['THREE'] + r.request.url.split('three@0.170.0')[1].split('?')[0],
                    content_type='text/javascript',
                    headers={'access-control-allow-origin': '*'},
                ),
            )
        try:
            return etapes(page, f'http://127.0.0.1:{srv.server_port}')
        finally:
            nav.close()
            srv.shutdown()


def partie(etapes, w=1280, h=720, boucle=False):
    """Charge le jeu puis appelle etapes(page). Sans boucle, le temps n'avance que par __jeu.avance(dt, commandes)."""

    def f(page, adresse):
        if not boucle:
            page.add_init_script('window.__banc = true')
        page.goto(adresse + '/index.html')
        page.wait_for_function('window.pret === true', timeout=400000)
        return etapes(page)

    return ouvre(f, w, h)
