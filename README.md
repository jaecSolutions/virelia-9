# Virelia-9

Jeu de survie en première personne, jouable dans le navigateur. On traverse une vallée brumeuse pendant que la nuit tombe, sans arme mortelle, au milieu de dinosaures qui chassent au son et à la vue.

**Jouer : https://virelia9.jaec.ca**

Ce dépôt contient le prototype de la première zone, **Fog Valley**. Il est libre, sous licence MIT.

- **Un pistolet de détresse** : près d'un prédateur, la fusée le fait fuir. Loin de soi, elle l'attire et fait diversion.
- **Sept espèces** : raptors en meute, T-Rex adulte et juvénile, carnotaure, spinosaure dans sa rivière, quetzalcoatlus dans le ciel et troupeau de sauropodes.
- **Un scanner et un codex** de 26 fragments : le premier scan identifie l'espèce, les suivants demandent de l'observer pendant qu'elle mange, chasse ou réagit à une fusée.
- **Des yeux qui brillent dans le noir**, d'une couleur différente par espèce.

## Lancer le jeu sur son ordinateur

Rien à installer ni à compiler, mais il faut un petit serveur : un double-clic sur `index.html` ne suffit pas, parce que les navigateurs bloquent les modules JavaScript ouverts comme simples fichiers.

```sh
git clone https://github.com/jaecSolutions/virelia-9.git
cd virelia-9
python3 -m http.server 8000
```

Ouvrir ensuite http://localhost:8000. `npx serve` fait aussi l'affaire.

Il faut un navigateur récent avec WebGL 2 et une connexion Internet, car Three.js vient de jsDelivr et les polices de Google Fonts.

## Commandes

| | Clavier et souris | Manette |
|---|---|---|
| Marcher | W A S D ou flèches | Stick gauche |
| Regarder | Souris | Stick droit |
| Courir | Maj | L3 ou LB |
| S'accroupir | C | B |
| Tirer une fusée | Clic gauche ou F | RT |
| Scanner | Clic droit ou E, tenu | LT, tenu |
| Pause | Échap ou P | Menu |

Le jeu ne se joue pas au doigt, mais le codex se consulte sur un écran tactile.

## Les dinosaures

| Espèce | Zone de la vallée | Yeux | Réaction à une fusée |
|---|---|---|---|
| Raptor (meute de 3) | Hautes herbes | Jaunes | Fuit de près, curieux de loin |
| Sauropode (troupeau de 5) | Hautes herbes | Blancs | Panique |
| Quetzalcoatlus | Ciel des hautes herbes et de la lande | Bleus | Fuit |
| Spinosaure | Rivière seulement | Verts | Recule de près, attiré de loin |
| T-Rex adulte | Bois mort | Rouges | Jamais effrayé, seulement distrait |
| T-Rex juvénile | Bois mort | Orange | Prend peur et appelle l'adulte |
| Carnotaure | Lande | Violets | Recule de près, distrait de loin |

Le bruit suit une règle simple : un son perd 6 dB chaque fois que la distance double, et un raptor l'entend au-dessus de 40 dB. Avancer accroupi porte donc à 2 m, marcher à 8 m, courir à 32 m et tirer à 560 m.

## Mise en ligne

Le site est servi par le Worker Cloudflare `virelia-9`, relié à ce dépôt : un push sur `main` le met à jour tout seul. La configuration est dans `wrangler.jsonc`.

Seuls `index.html`, `js/` et `betes/` sont publiés. Pour ajouter un dossier au site, l'ajouter à la commande de copie dans ce fichier.

## Sauvegarde

Le codex et les réglages restent dans le navigateur (`localStorage`). Ils ne passent pas d'un appareil à l'autre, et ceux de la version de Claude ne suivent pas sur le site. Le point de reprise d'une partie est perdu quand on ferme la page.

## Le code

Du JavaScript en modules, sans étape de compilation. Le décor et les sons sont générés par le code au chargement. Seuls les dinosaures sont des fichiers, dans `betes/`.

| Fichiers dans `js/` | Rôle |
|---|---|
| `jeu.js` | Démarrage, menus, commandes, boucle de jeu, tombée de la nuit |
| `joueur.js` | Déplacement, bruit des pas, souffle, blessures, pistolet |
| `animaux.js` | Comportement des sept espèces |
| `betes.js` | Chargement des modèles, animation des pattes, des ailes et du regard, yeux |
| `scanner.js`, `codex.js` | Scanner tenu en main, fiches et textes du codex |
| `fusee.js` | Fusées : vol, rebonds, lumière, fumée |
| `monde.js`, `flore.js` | Relief, rivière, poste de recherche, arbres et herbes |
| `brume.js`, `image.js` | Brouillard, heure, peau mouillée, rendu final |
| `sons.js` | Cris, pas, vent, rivière et tension, tous synthétisés |
| `outils.js`, `three.js` | Petites fonctions de calcul, version de Three.js |

Les noms sont en français, et les plus fréquents sont courts :

| Nom | Sens |
|---|---|
| `J` | La partie : tout l'état partagé. Aussi accessible dans la console du navigateur, sous `__jeu` |
| `P` | Le joueur (`J.joueur`) |
| `A`, `r`, `b` | Un animal, un raptor, le corps animé d'une bête |
| `U` | Les valeurs communes à tous les shaders |
| `dt` | Le temps écoulé depuis l'image précédente, en secondes |
| `maj(dt)` | La mise à jour, appelée à chaque image |
| `passe(etat)` | Le changement d'état d'un animal |
| `dJ` | La distance d'un animal au joueur, en mètres |
| `cap` | L'angle vers lequel on regarde, en radians |
| `borne`, `mel`, `doux`, `vers` | Limiter, mélanger, lisser, approcher peu à peu (`outils.js`) |

Quelques réglages faciles à changer :

- la vitesse et le bruit du joueur : `maj`, dans `js/joueur.js` ;
- la couleur des yeux : `YEUX`, dans `js/betes.js` ;
- les textes du codex, y compris les notes de Marcus : `FICHES`, dans `js/codex.js` ;
- la vitesse à laquelle la nuit tombe : `tombee`, dans `js/jeu.js`.

## Resculpter un dinosaure

Les modèles sont sculptés par des scripts Python, dans `atelier/`. Les proportions des prédateurs au sol sont dans `ESP` (`theropodes.py`), celles du sauropode et du quetzalcoatlus dans `autres.py`, et les couleurs de peau dans `ROBE` (`cuire.py`).

```sh
pip install -r atelier/requirements.txt
python3 atelier/argile.py forme.png raptor    # aperçu rapide de la forme, sans peau
python3 atelier/cuire.py raptor               # refait les trois fichiers dans betes/, de 20 s à 3 min par espèce
```

Noms des espèces : `raptor`, `trex`, `juvenile`, `carnotaure`, `spinosaure`, `sauropode`, `quetz`.

## Essais

```sh
pip install -r atelier/requirements.txt
playwright install chromium
python3 essais/codex.py                 # chaque fragment du codex se débloque-t-il ?
python3 essais/robots.py                # des robots jouent, pour mesurer la difficulté de chaque section
python3 atelier/vues.py vue.png trex    # photos d'un modèle, de profil et de face
```

Sur une machine sans carte graphique, ajouter `SANS_GPU=1` devant la commande.

## Contribuer

Les idées, les bogues et les demandes de fusion sont les bienvenus. Avant de proposer un changement :

1. Mettre le code en forme : `npx prettier --write js essais index.html`, et `black -l 120 -S atelier essais` pour le Python.
2. Lancer les deux essais ci-dessus. Un joueur prudent devrait finir presque toutes ses parties, un joueur qui court tout droit presque aucune.
3. Essayer le jeu sur une vraie carte graphique : certains défauts d'affichage ne se voient pas sans elle.

## Licence

[MIT](LICENSE), pour le code comme pour les dinosaures, les sons et les textes. On peut copier, modifier et vendre le jeu, à condition de garder la mention du droit d'auteur. Les formules et bibliothèques empruntées sont dans [CREDITS.md](CREDITS.md).
