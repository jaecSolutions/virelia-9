// Le codex : une fiche par espèce, remplie morceau par morceau avec le scanner.
// Chaque morceau demande d'observer un comportement.
import * as THREE from './three.js';
import { sin, cos, PI, max } from './outils.js';
import { hauteur, chemin, matiere } from './monde.js';
import { Bete, YEUX } from './betes.js';

import { sons } from './sons.js';
/* t : titre, x : texte, c : ce qu'il faut observer, si : états du cerveau qui comptent (absent = n'importe quand) */
export const FICHES = [
  {
    n: 'raptor',
    nom: 'Raptor',
    mes: '5 m de long, en meute de trois',
    oeil: 'yeux jaunes',
    lieu: 'Hautes herbes',
    an: 'bipede',
    k: 1,
    cri: 'cri',
    v: [0, 1.6, 8.2],
    M: 'Ils comptent. On est entrés à quatre, on est ressortis à trois, et ils ont attendu le quatrième.',
    F: [
      {
        t: 'Identité',
        x: 'Grand dromaeosaure à plumes, long de 5 m. Les trois se déplacent toujours ensemble. Ses yeux jaunes renvoient la moindre lueur : dans la brume, tu verras souvent les yeux avant le corps.',
      },
      {
        t: 'Ouïe',
        c: 'quand il est calme ou qu’il fouille',
        si: ['calme', 'va'],
        x: 'Il chasse au son. Il entend marcher à 8 m, courir à 32 m et tirer à plus de 500 m. Accroupi, tu ne portes qu’à 2 m.',
      },
      {
        t: 'Chasse en meute',
        c: 'quand la meute t’encercle',
        si: ['place', 'charge', 'bond', 'repli'],
        x: 'Un seul attaque pendant que les deux autres ferment le cercle, et c’est souvent celui que tu ne regardes pas. Courir les rend plus pressés.',
      },
      {
        t: 'Peur du feu',
        c: 'quand il fuit une fusée ou va la voir',
        si: ['fuite', 'curieux'],
        x: 'Une fusée à moins de 7 m le fait fuir une dizaine de secondes. Plus loin, elle l’attire. Chaque tir l’intéresse un peu moins que le précédent.',
      },
    ],
  },
  {
    n: 'trex',
    nom: 'T-Rex adulte',
    mes: '12,5 m de long, 5 m de haut',
    oeil: 'yeux rouges',
    lieu: 'Bois mort',
    an: 'bipede',
    k: 2.5,
    cri: 'rugit',
    v: [0, 2.4, 6.6],
    M: 'Elle a cessé de charger la clôture le jour où on lui a rendu son petit. Personne n’a noté ça dans le rapport.',
    F: [
      {
        t: 'Identité',
        x: 'Une femelle de 12,5 m, reconnaissable à ses yeux rouges et à sa gueule tachée. Tu la sentiras marcher avant de la voir. Elle ne s’éloigne jamais longtemps de son petit.',
      },
      {
        t: 'Repas',
        c: 'quand elle mange',
        si: ['mange', 'retour'],
        x: 'Elle mange la gueule au sol, puis relève la tête toutes les cinq à neuf secondes. Le museau dans la carcasse, elle ne te voit pas.',
      },
      {
        t: 'Poursuite',
        c: 'quand elle te cherche ou te chasse',
        si: ['ecoute', 'cherche', 'rugit', 'poursuit', 'mord'],
        x: 'Elle rugit deux secondes avant de courir, et elle court plus vite que toi. Reste caché quatre secondes et elle perd ta trace.',
      },
      {
        t: 'Attirance pour le feu',
        c: 'quand une fusée la distrait',
        si: ['distrait'],
        x: 'Aucune fusée ne l’effraie. Elle va voir ce qui brille : tire loin de toi, jamais à tes pieds.',
      },
    ],
  },
  {
    n: 'juvenile',
    nom: 'T-Rex juvénile',
    mes: '5,8 m de long',
    oeil: 'yeux orange',
    lieu: 'Bois mort',
    an: 'bipede',
    k: 1.2,
    cri: 'jeune',
    v: [0, 1.8, 7],
    M: 'Il reconnaît ma voix. Il ne devrait pas.',
    F: [
      {
        t: 'Identité',
        x: 'Le petit de la femelle, 5,8 m de long. De longues pattes, un museau bas et des yeux orange. Seul, il est peu dangereux.',
      },
      {
        t: 'Curiosité',
        c: 'quand il te suit',
        si: ['suit'],
        x: 'Il te suit à 7 m, par jeu. Éloigne-toi en marchant : passé 19 m, il se désintéresse. Courir l’excite.',
      },
      {
        t: 'Appel',
        c: 'quand il crie ou qu’il s’enfuit',
        si: ['appelle', 'fuit'],
        x: 'S’il prend peur ou te suit trop longtemps, il crie. L’adulte vient à l’endroit du cri : change de place tout de suite.',
      },
    ],
  },
  {
    n: 'carnotaure',
    nom: 'Carnotaure',
    mes: '8,4 m de long, 43 km/h',
    oeil: 'yeux violets',
    lieu: 'Lande',
    an: 'bipede',
    k: 1.7,
    cri: 'carno',
    v: [0, 2.2, 11],
    M: 'On l’a conçu pour charger. Personne n’a pensé à lui apprendre à tourner.',
    F: [
      {
        t: 'Identité',
        x: 'Deux cornes, des bras minuscules et des yeux violets. C’est l’animal le plus rapide de la vallée : 43 km/h en ligne droite.',
      },
      {
        t: 'Charge',
        c: 'quand il t’a repéré ou qu’il charge',
        si: ['repere', 'charge'],
        x: 'Il se campe et crie avant de partir. Attends qu’il soit à moins de 8 m, puis fais un pas de côté : il ne peut plus corriger sa course.',
      },
      {
        t: 'Dérapage',
        c: 'juste après une charge ratée',
        si: ['derape', 'sonne'],
        x: 'S’il percute un tronc ou un rocher, il reste sonné plus de quatre secondes. Après quatre charges ratées, il se lasse.',
      },
      {
        t: 'Réaction au feu',
        c: 'quand il recule devant une fusée ou va la voir',
        si: ['part', 'distrait'],
        x: 'Une fusée à moins de 8 m le fait reculer une quinzaine de secondes. Plus loin, elle l’occupe jusqu’à ce qu’elle s’éteigne.',
      },
    ],
  },
  {
    n: 'spinosaure',
    nom: 'Spinosaure',
    mes: '14 m de long',
    oeil: 'yeux verts',
    lieu: 'Rivière',
    an: 'bipede',
    k: 2.7,
    cri: 'spino',
    v: [0, 1.9, 5.6],
    M: 'La rivière n’a jamais été clôturée. On disait que c’était elle, la clôture.',
    F: [
      {
        t: 'Identité',
        x: 'Un museau de crocodile, une voile sur le dos, une queue en rame et des yeux verts. Il vit dans la rivière et n’en sort jamais.',
      },
      {
        t: 'Ronde',
        c: 'quand il nage sans t’avoir repéré',
        si: ['derive', 'guette'],
        x: 'Il descend et remonte la rivière sans arrêt. Compte environ trois quarts de minute entre deux passages au gué.',
      },
      {
        t: 'Éclaboussures',
        c: 'quand un bruit l’attire ou qu’il attaque',
        si: ['attire', 'attaque', 'mord'],
        x: 'Dans l’eau, il t’entend courir à 100 m et marcher à 27 m, mais avancer accroupi à 4 m seulement.',
      },
      {
        t: 'Réaction au feu',
        c: 'quand une fusée le repousse ou l’attire',
        si: ['recule', 'distrait'],
        x: 'Une fusée à moins de 7 m le repousse. Posée plus loin sur la berge, elle l’attire assez longtemps pour traverser.',
      },
    ],
  },
  {
    n: 'quetz',
    nom: 'Quetzalcoatlus',
    mes: '10,7 m d’envergure',
    oeil: 'yeux bleus',
    lieu: 'Hautes herbes et lande',
    an: 'aile',
    k: 2.0,
    cri: 'quetz',
    M: 'Les drones de surveillance ont duré trois jours.',
    F: [
      {
        t: 'Identité',
        x: 'Un reptile volant de 10,7 m d’envergure, au bec plus long que ton bras. Ses yeux bleus font deux points froids dans le ciel.',
      },
      {
        t: 'Vue',
        c: 'quand il tourne dans le ciel',
        si: ['tourne', 'passe'],
        x: 'Il ne t’entend pas : il voit ce qui court à découvert. Il ignore ce qui marche et ce qui passe sous les arbres.',
      },
      {
        t: 'Piqué',
        c: 'quand il plonge sur toi',
        si: ['pique'],
        x: 'Un premier cri t’avertit, un second annonce le piqué. Accroupis-toi et il passe au-dessus de toi.',
      },
      {
        t: 'Peur du feu',
        c: 'quand une fusée le chasse',
        si: ['fuite'],
        x: 'Une fusée tirée vers lui le chasse pour un bon moment.',
      },
    ],
  },
  {
    n: 'sauropode',
    nom: 'Sauropode',
    mes: '16,5 m de long, 8 m de haut',
    oeil: 'yeux blancs',
    lieu: 'Hautes herbes',
    an: 'quadrupede',
    k: 3.2,
    v: [0, 1.4],
    M: 'Si tu te perds un jour, suis-les. Ils savent où est l’eau.',
    F: [
      {
        t: 'Identité',
        x: 'Un herbivore de 16,5 m, aussi haut qu’une maison de deux étages. Des yeux blancs dans la brume : ceux-là ne te chassent pas.',
      },
      {
        t: 'Troupeau',
        c: 'quand il marche avec les autres',
        si: ['marche'],
        x: 'Ils sont cinq et traversent toujours au même endroit. À moins de 22 m d’eux, le bruit de leurs pas couvre le tien.',
      },
      {
        t: 'Panique',
        c: 'quand une fusée l’affole',
        si: ['panique'],
        x: 'Une fusée à moins de 15 m affole le troupeau. Reste loin de leurs pattes : ils ne regardent pas où ils marchent.',
      },
    ],
  },
];
export const TOTAL = FICHES.reduce((s, f) => s + f.F.length, 0);
const CLE = 'virelia9.codex',
  $ = (s) => document.querySelector(s),
  el = (t, c, x) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (x != null) e.textContent = x;
    return e;
  };
export class Codex {
  constructor(J, D) {
    this.J = J;
    this.D = D;
    this.su = {};
    this.neuf = {};
    try {
      const d = JSON.parse(localStorage.getItem(CLE) ?? '{}');
      const valide = (l, f) => [...new Set(l)].filter((i) => Number.isInteger(i) && f.F[i]);
      for (const f of FICHES) if (Array.isArray(d[f.n])) this.su[f.n] = valide(d[f.n], f);
    } catch {
      // sauvegarde illisible ou stockage refusé : on repart d'un codex vide
    }
    for (const f of FICHES) {
      this.su[f.n] ??= [];
      this.neuf[f.n] = [];
    }
    this.i = -1;
    this.a = 2.5;
    this.h = 0.14;
    this.d = 1;
    this.b = {};
    this.act = 0;
    this.t = 0;
    this.homme = silhouette(J.scene);
    this.batit();
    this.compte();
  }
  sait(n, i) {
    return this.su[n].includes(i);
  }
  get nb() {
    return FICHES.reduce((s, f) => s + this.su[f.n].length, 0);
  }
  /* le morceau que l'on peut lire maintenant, selon ce que fait la bête */
  lisible(n, etat) {
    const f = FICHES.find((f) => f.n === n);
    return f.F.findIndex((q, i) => !this.sait(n, i) && (i === 0 || this.sait(n, 0)) && (!q.si || q.si.includes(etat)));
  }
  reste(n) {
    const f = FICHES.find((f) => f.n === n),
      i = f.F.findIndex((q, i) => !this.sait(n, i));
    return i < 0 ? null : f.F[i].c;
  }
  apprend(n, i) {
    if (this.sait(n, i)) return;
    this.su[n].push(i);
    this.neuf[n].push(i);
    try {
      localStorage.setItem(CLE, JSON.stringify(this.su));
    } catch {
      // stockage refusé par le navigateur : le codex dure le temps de la page
    }
    this.compte();
    this.liste();
  }
  compte() {
    const n = this.nb,
      neufs = Object.values(this.neuf).reduce((s, l) => s + l.length, 0);
    for (const b of document.querySelectorAll('[data-codex]')) {
      b.replaceChildren('Codex ', el('span', 'nb', `${n}/${TOTAL}`));
      if (neufs) b.append(el('span', 'neuf', neufs > 1 ? `${neufs} nouveautés` : '1 nouveauté'));
    }
    $('#cx-n').textContent = `${n} fragments sur ${TOTAL}`;
    $('#cx-j').style.width = (n / TOTAL) * 100 + '%';
  }
  batit() {
    const L = $('#cx-l');
    FICHES.forEach((f, i) => {
      const b = el('button');
      b.dataset.i = i;
      b.style.setProperty('--o', YEUX[f.n][0]);
      b.onclick = () => this.montre(i);
      b.append(el('i', 'yeux'), el('span', 'nm'), el('span', 'q'));
      L.append(b);
    });
    this.liste();
  }
  liste() {
    for (const b of $('#cx-l').children) {
      const f = FICHES[b.dataset.i],
        s = this.su[f.n];
      b.className = (s.length ? '' : 'inconnu') + (+b.dataset.i === this.i ? ' ici' : '');
      b.setAttribute('aria-current', +b.dataset.i === this.i);
      b.querySelector('.nm').textContent = s.length ? f.nom : 'Espèce inconnue';
      const q = b.querySelector('.q');
      q.textContent = this.neuf[f.n].length ? 'Nouveau' : `${s.length}/${f.F.length}`;
      q.classList.toggle('neuf', this.neuf[f.n].length > 0);
    }
  }
  ouvre() {
    let i = FICHES.findIndex((f) => this.neuf[f.n].length);
    if (i < 0)
      i =
        this.i >= 0
          ? this.i
          : max(
              0,
              FICHES.findIndex((f) => this.su[f.n].length),
            );
    this.montre(i);
  }
  montre(i) {
    const L = FICHES.length;
    this.i = i = (i + L) % L;
    const f = FICHES[i],
      s = this.su[f.n],
      vu = s.length > 0;
    for (const k in this.b) this.b[k].objet.visible = false;
    const b = (this.b[f.n] ??= (() => {
      const b = new Bete(this.D[f.n]);
      b.pres.material = this.D[f.n].mat;
      this.J.scene.add(b.objet);
      return b;
    })());
    b.objet.visible = true;
    this.a = vu ? 0.95 : 0.55;
    this.h = f.an === 'aile' ? 0.24 : 0.12;
    this.d = 1;
    this.act = f.an === 'aile' || f.an === 'quadrupede' ? 1 : 0;
    this.t = 0;
    this.crie = false;
    $('#cx-t').textContent = vu ? f.nom : 'Espèce inconnue';
    $('#cx-m').textContent = vu ? `${f.mes}, ${f.oeil}` : `Signalée : ${f.lieu.toLowerCase()}`;
    const F = $('#cx-f');
    F.replaceChildren(
      ...f.F.slice(0, vu ? 9 : 1).map((q, j) => {
        const li = el('li', this.sait(f.n, j) ? 'su' : 'clos');
        if (this.sait(f.n, j)) {
          const h = el('h3', '', q.t);
          if (this.neuf[f.n].includes(j)) h.append(el('span', 'neuf', 'Nouveau'));
          li.append(h, el('p', '', q.x));
        } else
          li.append(
            el('h3', '', vu ? q.t : 'Donnée manquante'),
            el(
              'p',
              '',
              vu
                ? `À scanner ${q.c}.`
                : `Scanne cette espèce une première fois pour l’identifier. Sa fiche compte ${f.F.length} fragments.`,
            ),
          );
        return li;
      }),
    );
    if (s.length === f.F.length) {
      const li = el('li', 'marcus');
      li.append(el('p', '', `« ${f.M} »`), el('cite', '', 'Note du Dr Marcus Ward'));
      F.append(li);
    }
    $('#codex').classList.toggle('inconnu', !vu);
    F.parentElement.scrollTop = 0;
    const B = !vu
      ? []
      : f.an === 'bipede'
        ? ['Immobile', 'Marcher', 'Courir', 'Crier']
        : f.an === 'aile'
          ? ['Planer', 'Battre des ailes']
          : ['Immobile', 'Marcher'];
    $('#cx-b').replaceChildren(
      ...B.map((t, j) => {
        const e = el('button', '', t);
        e.onclick = () => {
          this.act = j;
          this.t = 0;
        };
        return e;
      }),
    );
    this.neuf[f.n] = [];
    const la = $('#cx-l').contains(document.activeElement);
    this.liste();
    this.compte();
    const ici = $('#cx-l .ici');
    ici?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (la) ici?.focus({ preventScroll: true });
  }
  ferme() {
    for (const k in this.b) this.b[k].objet.visible = false;
    this.homme.visible = false;
  }
  /* scène : la bête dans la brume, un éclairage de côté, un homme pour l'échelle.
     Tant que l'espèce est inconnue, il ne reste que la silhouette et les yeux. */
  maj(dt, cam, jour, hemi, glisse) {
    const f = FICHES[this.i],
      b = this.b[f.n],
      Z = Codex.Z,
      k = f.k,
      x = chemin(Z),
      y = hauteur(x, Z),
      ail = f.an === 'aile',
      vu = this.su[f.n].length > 0;
    this.t += dt;
    this.a += dt * (glisse ? 0 : 0.1);
    const r = this.act === 3 && f.an === 'bipede';
    if (r && !this.crie) {
      this.crie = true;
      sons.joue(f.cri, { g: 0.8, r: 0.7 });
    }
    if (!r) this.crie = false;
    const e = ail
      ? { bat: this.act, gueule: 0 }
      : { v: f.v[this.act] ?? 0, gueule: 0, rugit: r && this.t < 2.4 ? 1 : 0 };
    if (r && this.t > 3.4) this.act = 0;
    const H = ail ? 3.4 : 0;
    b.objet.position.set(x, y + H, Z);
    b.objet.rotation.set(0, 0, 0);
    b.niveau(false);
    b[f.an](dt, e);
    b.eclat = 1;
    this.homme.visible = vu && !ail;
    this.homme.position.set(
      x + 0.15,
      y,
      Z +
        ({ raptor: 2.1, trex: 5.5, juvenile: 2.6, carnotaure: 3.5, spinosaure: 6.4, sauropode: 6.4 }[f.n] ?? 0) +
        0.55 +
        0.1 * k,
    );
    this.homme.rotation.y = PI;
    const large = cam.aspect > 1.15;
    const R = (6.6 * k + 2.8) * this.d * max(1, 1.5 / cam.aspect) * (large ? 1.12 : 1),
      cy =
        y +
        (ail ? H : { raptor: 1.15, trex: 2.7, juvenile: 1.45, carnotaure: 2, spinosaure: 2.5, sauropode: 3.7 }[f.n]);
    const sx = sin(this.a),
      sz = cos(this.a),
      cx = x + sx * R * cos(this.h),
      cz = Z + sz * R * cos(this.h);
    cam.position.set(cx, max(cy + sin(this.h) * R, hauteur(cx, cz) + 0.4), cz);
    cam.up.set(0, 1, 0);
    const de = large ? 0.075 : 0;
    cam.lookAt(x + sz * de * R, cy - (large ? 0.02 : 0.17) * R, Z - sx * de * R);
    const q = this.a - 0.95;
    jour.position.set(sin(q), 0.62, cos(q));
    jour.color.setHex(0xfff0dc);
    jour.intensity = vu ? 3.4 : 0;
    hemi.intensity = vu ? 0.85 : 0.015;
  }
}
Codex.Z = 366;
function silhouette(scene) {
  const g = new THREE.Group(),
    m = matiere(0x1b2022, 0.9),
    k = (r, l, x, y, z, rz = 0) => {
      const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 12), m);
      o.position.set(x, y, z);
      o.rotation.z = rz;
      g.add(o);
    };
  k(0.08, 0.72, -0.095, 0.44, 0, -0.03);
  k(0.08, 0.72, 0.095, 0.44, 0, 0.03);
  k(0.17, 0.4, 0, 1.18, 0);
  k(0.056, 0.54, -0.235, 1.15, 0, -0.09);
  k(0.056, 0.54, 0.235, 1.15, 0, 0.09);
  const t = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), m);
  t.position.y = 1.68;
  t.scale.y = 1.2;
  g.add(t);
  g.visible = false;
  scene.add(g);
  return g;
}
