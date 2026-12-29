# Crédits

Le code, les dinosaures, les textures, les sons et les textes ont été faits pour Virelia-9 et suivent la licence du projet ([MIT](LICENSE)). Voici ce qui vient d'ailleurs.

## Chargé par la page

| Quoi | Auteur | Licence | D'où |
|---|---|---|---|
| [Three.js](https://threejs.org) 0.170.0 | les auteurs de Three.js | MIT | jsDelivr |
| Barlow et Barlow Condensed | Jeremy Tribby | SIL Open Font License 1.1 | Google Fonts |

## Formules reprises dans le code

| Où | Quoi | Source |
|---|---|---|
| `js/brume.js`, `bh` et `bn` | Bruit de valeur en 3D | Inigo Quilez, [Noise - value - 3D](https://www.shadertoy.com/view/4sfGzS), MIT |
| `js/brume.js`, `brume` | Brouillard selon la hauteur | Inigo Quilez, [article sur le brouillard](https://iquilezles.org/articles/fog/) |
| `js/brume.js`, `halo` | Lumière diffusée dans la brume | Miles Macklin, [In-Scattering Demo](https://blog.mmacklin.com/2010/05/29/in-scattering-demo/) (2010) |
| `js/image.js`, `aces` | Courbe de couleurs ACES | Stephen Hill, tirée de [Baking Lab](https://github.com/TheRealMJP/BakingLab/blob/master/BakingLab/ACES.hlsl), MIT |
| `js/outils.js`, `graine` | Hasard à graine mulberry32 | Tommy Ettinger, domaine public |
| `js/sons.js`, `Bq` | Filtres audio | Robert Bristow-Johnson, « Audio EQ Cookbook » |
| `atelier/sculpt.py`, `_smin` | Minimum adouci | Inigo Quilez, [article sur le minimum adouci](https://iquilezles.org/articles/smin/) |

## Bibliothèques Python

Seulement pour l'atelier et les essais, le jeu n'en a pas besoin : NumPy, SciPy, Numba et scikit-image (BSD), fast-simplification et xatlas (MIT), Pillow (MIT-CMU), Playwright (Apache 2.0).

## Avis de licence

Les extraits d'Inigo Quilez et de Baking Lab sont sous licence MIT, au même texte que le fichier [LICENSE](LICENSE), avec ces mentions :

- Copyright © 2013 Inigo Quilez
- Copyright © 2016 MJP
