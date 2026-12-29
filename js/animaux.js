// Les cerveaux. Chaque espèce a une règle que le joueur peut apprendre.
import * as THREE from './three.js';
import {
  sin,
  cos,
  PI,
  abs,
  min,
  max,
  hypot,
  atan2,
  exp,
  random,
  borne,
  mel,
  doux,
  vers,
  angle,
  hz,
  un,
  pow,
} from './outils.js';
import { Bete } from './betes.js';
import { hauteur, chemin, riviere, proches, pousse, masqueVue, couvert, sousArbre, CARCASSE } from './monde.js';
import { sons } from './sons.js';
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  VUE = 17;
export const SEUIL = 40,
  portee = (db, seuil = SEUIL) => pow(10, (db - seuil) / 20); // 6 dB de moins chaque fois que la distance double

export class Animal {
  constructor(J, D, o = {}) {
    this.J = J;
    this.b = new Bete(D, o);
    this.o = this.b.objet;
    J.scene.add(this.o);
    this.x = this.z = 0;
    this.y = 0;
    this.cap = 0;
    this.v = 0;
    this.tour = 0;
    this.ray = o.ray ?? 0.6;
    this.ech = o.echelle ?? 1;
    this.anim = o.anim ?? 'bipede';
    this.e = { v: 0 };
    this.t = 0;
    this.det = 0;
    this.etat = 'calme';
    this.poids = o.poids ?? 0;
    this.long = o.long ?? 1;
    this.nez = (D.T[0] + 0.5) * this.ech;
    this.b.pas = (s, c) => this.pas(s, c);
    this.incl = 0;
    const m = new THREE.Mesh(gOmbre, mOmbre.clone());
    m.scale.set(o.ombre?.[0] ?? 1, 1, o.ombre?.[1] ?? 2);
    m.renderOrder = 1;
    this.ombre = m;
    J.scene.add(m);
  }
  ou(x, z, cap = this.cap) {
    this.x = x;
    this.z = z;
    this.cap = cap;
    this.v = 0;
    this.y = hauteur(x, z);
    return this;
  }
  get dJ() {
    return dist(this, this.J.joueur);
  }
  get versJ() {
    const P = this.J.joueur;
    return atan2(P.x - this.x, P.z - this.z);
  }
  tete() {
    return { x: this.x + sin(this.cap) * this.nez, z: this.z + cos(this.cap) * this.nez };
  }
  passe(e) {
    this.etat = e;
    this.t = 0;
  }
  pas(s, c) {
    const d = this.dJ;
    if (d > 45) return;
    if (this.poids) {
      sons.joue('lourd', { p: this.pos(0.2), g: 0.55 * this.poids * mel(1, 1.35, c), ref: 6 * this.poids, r: 0.4 });
      this.J.secoue(0.3 * this.poids * mel(0.8, 1.5, c) * exp(-d / 11));
    } else if (d < 24) {
      sons.joue('pasBete', { p: this.pos(0.1), g: mel(0.1, 0.55, c), ref: 3 });
      if (couvert(this.x, this.z) > 0.4 && random() < 0.7)
        sons.joue('herbe', { p: this.pos(0.5), g: mel(0.14, 0.5, c), ref: 3 });
    }
  }
  pos(h = 1.4) {
    return { x: this.x, y: this.y + h, z: this.z };
  }
  dit(k, g = 1, ref = 7, txt) {
    const t = this.tete();
    sons.joue(k, { p: { x: t.x, y: this.y + 1.6, z: t.z }, g, ref, r: 0.6 });
    if (txt) this.J.sousTitre(txt, this);
  }
  /* déplacement : cap, vitesse, évitement des troncs et des rochers */
  avance(dt, tx, tz, vc, { acc = 7, tour = 3.4, evite = true } = {}) {
    let c = atan2(tx - this.x, tz - this.z);
    const d = hypot(tx - this.x, tz - this.z);
    if (evite && this.v > 0.3) {
      const s = sin(this.cap),
        k = cos(this.cap),
        L = 2.2 + this.ray + this.v * 0.55;
      let f = 0;
      for (const o of proches(this.x + s * L * 0.5, this.z + k * L * 0.5, L * 0.6 + 1)) {
        const ox = o.x - this.x,
          oz = o.z - this.z,
          av = ox * s + oz * k,
          la = ox * k - oz * s,
          m = o.r + this.ray + 0.35;
        if (av > -0.2 && av < L && abs(la) < m && av < d + 1)
          f -= (la >= 0 ? 1 : -1) * (1 - abs(la) / m) * (1.15 - av / L) * 2.4;
      }
      c += borne(f, -1.5, 1.5);
    }
    const e = angle(c - this.cap);
    this.tour = borne(e * 4.5, -tour, tour);
    this.cap = angle(this.cap + this.tour * dt);
    const cible = vc * (1 - 0.62 * min(1, abs(e) / 2.2)) * (d < 1.2 ? d / 1.2 : 1);
    this.v += borne(cible - this.v, -acc * 1.6 * dt, acc * dt);
    this.x += sin(this.cap) * this.v * dt;
    this.z += cos(this.cap) * this.v * dt;
    this.bloc = null;
    if (evite) {
      const p = { x: this.x, z: this.z };
      pousse(p, this.ray);
      this.x = p.x;
      this.z = p.z;
      this.bloc = p.bloc;
    }
    return d;
  }
  face(dt, c, k = 3) {
    const e = angle(c - this.cap);
    this.tour = borne(e * 4, -k, k);
    this.cap = angle(this.cap + this.tour * dt);
    this.v = vers(this.v, 0, 5, dt);
    this.x += sin(this.cap) * this.v * dt;
    this.z += cos(this.cap) * this.v * dt;
    return abs(e);
  }
  regarde(q, h = 1.3) {
    const dx = q.x - this.x,
      dz = q.z - this.z,
      d = hypot(dx, dz);
    this.e.regard = {
      yaw: borne(angle(atan2(dx, dz) - this.cap), -1.35, 1.35),
      pitch: borne(
        atan2((q.y ?? hauteur(q.x, q.z)) + h - (this.y + this.b.H * 1.25 * this.ech), max(d, 1)),
        -0.75,
        0.6,
      ),
    };
  }
  /* visibilité du joueur : 0 = invisible, sinon vitesse de repérage par seconde */
  voit(por = VUE, demi = PI / 3) {
    const P = this.J.joueur;
    if (!P.vivant) return 0;
    const d = this.dJ,
      c = P.couv;
    let r = por * (P.tapi ? 0.62 : 1) * (P.v < 0.3 ? 0.85 : P.course ? 1.16 : 1);
    if (c > 0.45) r = P.tapi ? 3.1 : r * 0.72;
    if (d > r) return 0;
    const a = abs(angle(this.versJ - this.cap - this.b.rg.yaw * 0.6));
    if (a > demi && d > 2.4) return 0;
    if (masqueVue(this.x, this.z, P.x, P.z, P.tapi ? 0.9 : 1.5)) return 0;
    return 1 / (0.28 + 1.5 * pow(d / r, 2));
  }
  maj(dt) {
    this.t += dt;
    const e = this.e;
    e.v = this.v;
    e.tour = this.tour;
    const s = sin(this.cap),
      k = cos(this.cap),
      L = this.long;
    const y = this.yFixe ?? hauteur(this.x, this.z);
    this.y = vers(this.y, y, 10, dt);
    const a =
      this.yFixe != null
        ? 0
        : atan2(hauteur(this.x + s * L, this.z + k * L) - hauteur(this.x - s * L, this.z - k * L), 2 * L);
    this.incl = vers(this.incl, borne(a, -0.4, 0.4), 5, dt);
    this.o.position.set(this.x, this.y + (this.leve ?? 0), this.z);
    this.o.rotation.set(-this.incl, this.cap, 0, 'YXZ');
    const d = this.dJ,
      vis = d < 60;
    this.o.visible = vis;
    this.ombre.visible = vis && d < 26 && !this.sansOmbre;
    if (vis) {
      this.ombre.material.opacity = exp(-d * 0.075) * (1 - 0.8 * min(1, this.leve ?? 0));
      this.b.niveau(d > 19 * max(1, this.ech * this.long * 0.5));
      this.b[this.anim](dt, e);
      this.ombre.position.set(this.x, hauteur(this.x, this.z) + 0.045, this.z);
      this.ombre.rotation.set(-this.incl, this.cap, 0, 'YXZ');
    }
  }
  retire() {
    this.J.scene.remove(this.o, this.ombre);
  }
}
const gOmbre = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
  mOmbre = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 3, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      fog: false,
    });
  })();

/* ================= Raptors : ils écoutent, encerclent, un seul attaque ================= */
class Raptor extends Animal {
  constructor(J, D, i) {
    super(J, D, { ray: 0.5, ombre: [1.3, 3.2], echelle: 0.94 + i * 0.045 });
    this.i = i;
    this.vus = new Set();
    this.but = { x: 0, z: 0 };
    this.att = hz(0, 3);
  }
  passe(e) {
    if (e === 'va') this.fouille = null; // nouvelle piste : on oublie l'endroit fouillé avant
    super.passe(e);
  }
  crie(k, g, txt) {
    this.gu = 0.45;
    this.dit(k, g, 8, txt);
  }
}
export class Meute {
  constructor(J, D, n = 3) {
    this.J = J;
    this.L = Array.from({ length: n }, (_, i) => new Raptor(J, D, i));
    this.zMin = 60;
    this.zMax = 203;
    this.place();
  }
  place() {
    this.etat = 'calme';
    this.idee = null;
    this.att = null;
    this.repos = 4;
    this.pression = 9;
    this.tC = 0;
    this.tR = 0;
    this.tAppel = 4;
    const z = hz(128, 172),
      s = random() < 0.5 ? -1 : 1;
    this.centre = { x: chemin(z) + s * hz(10, 17), z };
    for (const r of this.L) {
      r.ou(this.centre.x + hz(-5, 5), this.centre.z + hz(-5, 5), hz(-3, 3));
      r.etat = 'calme';
      r.det = 0;
      r.att = hz(0, 3); // l'accueil les fige : on relance leur minuterie
      r.pause = false;
      r.role = null;
      r.vus.clear();
      r.but = { ...this.centre };
    }
  }
  proche() {
    let m = 1e9;
    for (const r of this.L) m = min(m, r.dJ);
    return m;
  }
  entend(db, x, z, quoi) {
    if (z < this.zMin - 3 || z > this.zMax + 1) return;
    const J = this.J,
      seuil = SEUIL + J.masque;
    let q = null;
    for (const r of this.L) {
      if (r.etat === 'fuite' || r.etat === 'curieux') continue;
      const d = hypot(r.x - x, r.z - z);
      if (d < portee(db, seuil) && (!q || d < q.d)) q = { r, d };
    }
    if (!q) return;
    const f = this.etat === 'traque' ? 0.1 : 0.22;
    const n = { x: x + hz(-1, 1) * q.d * f, z: z + hz(-1, 1) * q.d * f, t: J.t };
    if (this.etat === 'calme') {
      this.alerte(n);
      q.r.crie('aboie', 0.8, 'aboiement');
      J.annonce(`Entendu : ${quoi}, à ${Math.round(q.d)} m`, 'ouie');
    } else if (this.etat === 'alerte') {
      this.idee = n;
      this.tC = max(this.tC, 9);
    } else if (J.t - this.idee.t > 0.8) this.idee = n;
  }
  alerte(n, t = 14) {
    this.etat = 'alerte';
    this.idee = n;
    this.tC = t;
    const L = [...this.L].sort((a, b) => dist(a, n) - dist(b, n));
    L.forEach((r, i) => {
      r.rang = i;
      if (!['fuite', 'curieux', 'charge', 'bond'].includes(r.etat)) r.passe('va');
    });
  }
  maj(dt) {
    const J = this.J,
      P = J.joueur,
      L = this.L,
      dedans = P.vivant && P.z > this.zMin - 3 && P.z < this.zMax + 1;
    let vu = null;
    this.repos -= dt * (P.course ? 1.9 : 1);
    this.tAppel -= dt;
    for (const r of L) {
      if (r.etat === 'fuite') {
        r.det = 0;
        continue;
      }
      const g = dedans ? r.voit(r.etat === 'curieux' ? 7.5 : this.etat === 'traque' ? 21 : VUE) : 0;
      r.g = g;
      r.det = borne(r.det + (g > 0 ? g * dt : -0.4 * dt));
      if (r.det >= 1 && g > 0 && (!vu || r.dJ < vu.dJ)) vu = r;
    }
    if (vu) {
      if (this.etat !== 'traque') {
        this.etat = 'traque';
        this.pression = hz(5.5, 9.5) + J.douceur * 3;
        const pq = P.course ? 'en train de courir' : P.tapi ? 'accroupi' : 'debout';
        J.annonce(`Vu à ${Math.round(vu.dJ)} m, ${pq}`, 'vue');
        vu.crie('cri', 0.55, 'cri de ralliement');
        J.stats.reperes++;
        for (const r of L) if (!['fuite', 'curieux'].includes(r.etat)) r.passe('place');
      }
      this.idee = { x: P.x, z: P.z, t: J.t };
    }
    if (!dedans && this.etat !== 'calme') {
      this.etat = 'calme';
      this.att = null;
      for (const r of L) if (r.etat !== 'fuite') r.passe('calme');
    }
    if (this.etat === 'traque' && J.t - this.idee.t > 6.5 && !this.att) {
      this.alerte({ ...this.idee }, 12);
      J.annonce('Ils ont perdu ta trace', 'ok');
    }
    if (this.etat === 'alerte' && (this.tC -= dt) < 0) {
      this.etat = 'calme';
      J.annonce('Ils abandonnent', 'ok');
      for (const r of L) if (['va', 'place', 'repli'].includes(r.etat)) r.passe('calme');
    }
    if (this.etat === 'traque') {
      this.pression -= dt * (P.course ? 2.3 : 1) * (P.couv > 0.45 && P.tapi ? 0.45 : 1);
      if (this.pression < 0 && !this.att && this.repos < 0) {
        let m = null,
          s = -9;
        for (const r of L) {
          if (!['place', 'repli'].includes(r.etat) || r.dJ > 25) continue;
          const a = abs(angle(atan2(r.x - P.x, r.z - P.z) - P.cap)) - r.dJ * 0.03;
          if (a > s) {
            s = a;
            m = r;
          }
        }
        if (m) {
          this.att = m;
          m.passe('charge');
          m.crie('cri', 1, 'cri d’attaque');
        }
      }
    }
    // rôles d'encerclement
    const dx = chemin(P.z + 9) - P.x,
      a0 = P.v > 1 ? P.vCap : atan2(dx, 9);
    if (this.etat === 'traque' && (this.tR = (this.tR ?? 0) - dt) < 0) {
      this.tR = 2.2;
      const S = [
          [PI, 12.5],
          [PI * 0.55, 12],
          [-0.25, 15],
        ],
        L2 = L.filter((r) => ['place', 'repli', 'charge', 'bond'].includes(r.etat));
      const cote = L2.reduce((s, r) => s + sin(atan2(r.x - P.x, r.z - P.z) - a0), 0) >= 0 ? 1 : -1;
      const pris = new Set();
      for (const r of L2) {
        let m = 0,
          b = 1e9;
        S.forEach(([a], i) => {
          if (pris.has(i)) return;
          const e = abs(angle(atan2(r.x - P.x, r.z - P.z) - a0 - a * cote));
          if (e < b) {
            b = e;
            m = i;
          }
        });
        pris.add(m);
        r.role = [S[m][0] * cote, S[m][1]];
      }
    }
    if (this.etat === 'calme' && this.tAppel < 0 && P.z > 30) {
      this.tAppel = hz(8, 15);
      const r = un(L);
      if (r.dJ < 70) r.crie('appel', 0.5, r.dJ < 34 ? 'appel' : null);
    }
    for (const r of L) this.agit(r, dt, a0);
  }
  agit(r, dt, a0) {
    const J = this.J,
      P = J.joueur,
      e = r.e;
    e.regard = undefined;
    e.tapi = 0;
    e.saut = 0;
    e.bas = 0;
    e.gueule = r.gu = max(0, (r.gu ?? 0) - dt * 1.2);
    r.att -= dt;
    for (const f of J.fusees) this.fusee(r, f);
    for (const s of J.geants) {
      const d = hypot(s.x - r.x, s.z - r.z);
      if (d < 6.5 && r.etat !== 'bond') {
        r.x += ((r.x - s.x) / d) * dt * 3;
        r.z += ((r.z - s.z) / d) * dt * 3;
      }
    }
    for (const o of this.L)
      if (o !== r) {
        const d = dist(o, r);
        if (d < 2 && d > 0.01) {
          r.x += ((r.x - o.x) / d) * dt * 1.6;
          r.z += ((r.z - o.z) / d) * dt * 1.6;
        }
      }
    switch (r.etat) {
      case 'calme': {
        if (r.att < 0) {
          r.att = hz(2, 6);
          if (random() < 0.5 && this.L[0] === r) {
            const z = borne(this.centre.z + hz(-16, 16), 98, 186);
            this.centre = { x: chemin(z) + (this.centre.x > chemin(z) ? 1 : -1) * hz(6, 17), z };
          }
          r.but = { x: this.centre.x + hz(-6, 6), z: this.centre.z + hz(-6, 6) };
          r.pause = random() < 0.45;
        }
        if (r.pause || dist(r, r.but) < 1) r.face(dt, r.cap + 0.2 * sin(J.t * 0.4 + r.i), 0.4);
        else r.avance(dt, r.but.x, r.but.z, 1.35);
        break;
      }
      case 'va': {
        const n = this.idee,
          k = r.rang,
          a = atan2(n.x - r.x, n.z - r.z),
          q = k === 0 ? n : { x: n.x + cos(a) * (k === 1 ? 9 : -9), z: n.z - sin(a) * (k === 1 ? 9 : -9) };
        e.tapi = 0.55;
        if (r.att < -90) r.att = 0;
        if (dist(r, q) > 1.6 && !r.fouille) r.avance(dt, q.x, q.z, k ? 2.3 : 2.9);
        else {
          r.fouille ??= { ...q };
          if (dist(r, r.fouille) < 1.2) {
            if (r.att < 0) {
              r.att = hz(1.2, 2.6);
              r.fouille = { x: n.x + hz(-7, 7), z: n.z + hz(-7, 7) };
            }
            r.face(dt, r.cap + sin(J.t * 1.3 + r.i) * 0.5, 1);
            e.bas = 0.75;
          } else r.avance(dt, r.fouille.x, r.fouille.z, 1.9);
        }
        r.regarde(n, 0.8);
        break;
      }
      case 'place': {
        r.fouille = null;
        const [a, R0] = r.role ?? [PI, 13],
          n = this.idee,
          w = a0 + a,
          R = R0 + 1.6 * sin(J.t * 0.5 + r.i * 2),
          q = { x: n.x + sin(w) * R, z: n.z + cos(w) * R },
          d = dist(r, q);
        if (r.dJ < 7.5 && this.att !== r) {
          const f = r.versJ + PI;
          r.avance(dt, r.x + sin(f) * 5, r.z + cos(f) * 5, 4.6);
        } else if (d > 2.4) {
          r.avance(dt, q.x, q.z, d > 7 ? 6.4 : 3);
          e.tapi = d > 7 ? 0 : 0.6;
        } else {
          r.face(dt, r.versJ, 2.4);
          e.tapi = 0.75;
          if (r.att < 0) {
            r.att = hz(3, 6.5);
            r.gu = 0.3;
            r.dit(random() < 0.6 ? 'gronde' : 'siffle', 0.6, 5, random() < 0.5 ? 'grondement' : null);
          }
        }
        r.regarde(P);
        break;
      }
      case 'charge': {
        r.fouille = null;
        const d = r.dJ,
          k = 0.22,
          tx = P.x + sin(P.vCap) * P.v * k,
          tz = P.z + cos(P.vCap) * P.v * k;
        r.avance(dt, tx, tz, 8.7, { acc: 15, tour: 4.2 });
        r.regarde(P);
        r.gu = max(r.gu, d < 9 ? 0.8 : 0.25);
        if (d < 5 && abs(angle(r.versJ - r.cap)) < 0.35 && r.v > 4) {
          r.passe('bond');
          r.touche = false;
          r.vb = max(9.2, r.v);
          r.dit('cri', 0.8, 7);
        } else if (r.t > 5.5) {
          r.passe('repli');
          this.fin();
        }
        break;
      }
      case 'bond': {
        e.saut = r.t < 0.5 ? 1 : 0;
        r.leve = 0.4 * sin(PI * borne(r.t / 0.58));
        r.gu = 1;
        r.regarde(P, 0.9);
        r.v = mel(r.vb, 4, doux(0.45, 0.8, r.t));
        r.x += sin(r.cap) * r.v * dt;
        r.z += cos(r.cap) * r.v * dt;
        const p = { x: r.x, z: r.z };
        pousse(p, 0.5);
        r.x = p.x;
        r.z = p.z;
        r.tour = 0;
        const t = { x: r.x + sin(r.cap) * 0.9, z: r.z + cos(r.cap) * 0.9 };
        if (!r.touche && r.t < 0.62 && dist(t, P) < 1.15) {
          r.touche = true;
          P.blesse(1, r, 'un raptor');
        }
        if (r.t > 0.8) {
          r.passe('repli');
          this.fin();
          if (!r.touche) J.annonce('Esquivé', 'ok');
        }
        break;
      }
      case 'repli': {
        const f = r.versJ + PI + (r.i - 1) * 0.5;
        r.avance(dt, r.x + sin(f) * 6, r.z + cos(f) * 6, 7.2);
        if (r.dJ > 17 || r.t > 3.4) r.passe(this.etat === 'traque' ? 'place' : this.etat === 'alerte' ? 'va' : 'calme');
        break;
      }
      case 'fuite': {
        const f = r.fuit,
          a = atan2(r.x - f.x, r.z - f.z) + sin(J.t * 2 + r.i) * 0.2;
        r.avance(
          dt,
          borne(r.x + sin(a) * 8, chemin(r.z) - 34, chemin(r.z) + 34),
          borne(r.z + cos(a) * 8, this.zMin - 8, this.zMax - 2),
          r.t < r.duree * 0.55 ? 8.4 : 2,
        );
        if (r.t > r.duree) r.passe(this.etat === 'traque' ? 'place' : this.etat === 'alerte' ? 'va' : 'calme');
        break;
      }
      case 'curieux': {
        const f = r.feu,
          a = r.i * 2.1 + 1,
          q = { x: f.x + sin(a) * 6.4, z: f.z + cos(a) * 6.4 };
        e.tapi = 0.35;
        if (dist(r, q) > 1.2) r.avance(dt, q.x, q.z, dist(r, q) > 9 ? 5.4 : 2.4);
        else {
          r.face(dt, atan2(f.x - r.x, f.z - r.z), 3);
          if (r.att < 0) {
            r.att = hz(2.5, 5);
            r.dit('appel', 0.5, 7, 'appel');
          }
        }
        r.regarde(f, 0.2);
        if (f.reste <= 0) {
          r.fin = (r.fin ?? 1.6) - dt;
          if (r.fin < 0) {
            r.fin = null;
            r.det = 0;
            r.passe(this.etat === 'calme' ? 'calme' : 'va');
            r.rang ??= r.i;
            if (this.etat === 'traque' && this.L.every((o) => o.etat !== 'place' || o.g === 0))
              this.alerte({ x: f.x, z: f.z, t: J.t }, 9);
          }
        }
        break;
      }
    }
    if (r.bloc && r.v < 1 && r.etat === 'charge' && r.t > 1.4) {
      r.passe('repli');
      this.fin();
    }
    if (J.etat === 'menu') {
      const c = J.cam.position;
      r.regarde({ x: c.x, y: c.y - 1.1, z: c.z }, 1);
    }
    r.maj(dt);
  }
  fin() {
    this.att = null;
    this.repos = hz(5, 8) + this.J.douceur * 2;
    this.pression = hz(2, 5);
  }
  fusee(r, f) {
    if (f.reste <= 0 || f.t < 0.12) return;
    const d = hypot(r.x - f.x, r.z - f.z),
      J = this.J;
    if (d < 7 && r.etat !== 'fuite') {
      if (this.att === r) this.fin();
      r.fuit = { x: f.x, z: f.z };
      r.duree = hz(8, 12);
      r.passe('fuite');
      r.vus.add(f);
      r.crie('aboie', 0.9, 'glapissement');
      J.stats.fuites++;
      if (J.t - (this.tF ?? -9) > 2) J.annonce('La fusée le fait fuir', 'ok');
      this.tF = J.t;
      return;
    }
    if (r.vus.has(f) || !f.pose || d > 60 || ['fuite', 'charge', 'bond', 'curieux'].includes(r.etat)) return;
    r.vus.add(f);
    const p = borne((r.g > 0 && r.dJ < 9 ? 0.35 : this.etat === 'traque' ? 0.82 : 1) - 0.07 * (J.stats.tirs - 1));
    if (random() < p) {
      r.feu = f;
      r.passe('curieux');
      if (J.t - (this.tD ?? -9) > 2) J.annonce('Ils vont voir la fusée', 'ok');
      this.tD = J.t;
    }
  }
}

/* ================= T-Rex : le juvénile est curieux, son cri appelle l'adulte ================= */
export class Famille {
  constructor(J, DA, DE) {
    this.J = J;
    this.A = new Animal(J, DA, { ray: 1.0, poids: 1, long: 2.2, ombre: [3.4, 9] });
    this.E = new Animal(J, DE, { ray: 0.6, ombre: [1.7, 4], long: 1.3 });
    this.zMin = 243;
    this.zMax = 333;
    this.S0 = { x: CARCASSE.x - 1.2, z: CARCASSE.z + 5.6, cap: atan2(1.2, -5.6) };
    this.place();
  }
  place() {
    const { A, E, S0 } = this;
    A.ou(S0.x, S0.z, S0.cap);
    A.passe('mange');
    A.det = 0;
    A.lv = false;
    A.idee = null;
    A.vus = new Set();
    E.ou(CARCASSE.x + 8, CARCASSE.z - 6, 1);
    E.passe('joue');
    E.det = 0;
    E.cur = 0;
    E.but = { x: E.x, z: E.z };
    E.att = 2;
    E.tP = 0;
    this.tLeve = hz(5, 9);
  }
  proche() {
    return min(this.A.dJ, this.E.dJ);
  }
  entend(db, x, z, quoi) {
    if (z < this.zMin - 8 || z > this.zMax + 6) return;
    const A = this.A,
      d = hypot(A.x - x, A.z - z);
    if (d > portee(db, SEUIL + 2) || ['poursuit', 'mord', 'rugit', 'distrait'].includes(A.etat)) return;
    A.idee = { x: x + hz(-1, 1) * d * 0.15, z: z + hz(-1, 1) * d * 0.15 };
    if (A.etat === 'mange' || A.etat === 'retour') {
      A.passe('ecoute');
      A.dit('renacle', 0.8, 12, 'souffle du T-Rex');
      this.J.annonce(`Le T-Rex a entendu : ${quoi}, à ${Math.round(d)} m`, 'ouie');
    } else if (A.etat === 'cherche') A.tC = 7;
  }
  maj(dt) {
    const { J, A, E, S0 } = this,
      P = J.joueur,
      dedans = P.vivant && P.z > this.zMin - 4 && P.z < this.zMax,
      a = A.e,
      b = E.e;
    a.regard = b.regard = undefined;
    a.mord = 0;
    a.rugit = 0;
    a.gueule = 0;
    a.bas = 0;
    b.gueule = E.gu = max(0, (E.gu ?? 0) - dt * 1.3);
    b.tapi = 0;
    b.rugit = 0;
    for (const f of J.fusees) {
      if (f.reste <= 0 || !f.pose || A.vus.has(f)) continue;
      const d = hypot(A.x - f.x, A.z - f.z);
      if (d < 58) {
        A.vus.add(f);
        if (!['mord', 'rugit'].includes(A.etat) || random() < 0.5) {
          if (A.etat !== 'poursuit' || A.dJ > 9 || random() < 0.6) {
            A.feu = f;
            A.passe('distrait');
            J.annonce('La fusée distrait l’adulte', 'ok');
          }
        }
      }
      if (hypot(E.x - f.x, E.z - f.z) < 8 && E.etat !== 'fuit') {
        E.passe('fuit');
        this.appel(true);
      }
    }
    // adulte
    const leve = A.etat !== 'mange' || A.lv,
      g = dedans && leve ? A.voit(A.etat === 'poursuit' ? 23 : 18) : 0;
    A.det = borne(A.det + (g ? g * 0.8 * dt : -0.35 * dt));
    if (g) A.tVu = J.t;
    if (A.det >= 1 && !['poursuit', 'mord', 'rugit', 'distrait'].includes(A.etat)) {
      A.passe('rugit');
      A.dit('rugit', 1, 26, 'rugissement du T-Rex');
      J.annonce(`Le T-Rex t’a vu à ${Math.round(A.dJ)} m`, 'vue');
      J.stats.reperes++;
    }
    switch (A.etat) {
      case 'mange': {
        this.tLeve -= dt;
        if (this.tLeve < 0) {
          A.lv = !A.lv;
          this.tLeve = A.lv ? hz(3, 4.6) : hz(5, 9);
          if (A.lv && random() < 0.5) A.dit('renacle', 0.5, 10, A.dJ < 40 ? 'souffle du T-Rex' : null);
        }
        A.face(dt, S0.cap, 1);
        if (!A.lv) {
          a.bas = 0.84;
          a.mord = 0.14 + 0.14 * sin(J.t * 2.6);
          a.gueule = 0.35 + 0.35 * sin(J.t * 5.2);
        }
        break;
      }
      case 'ecoute':
        A.face(dt, atan2(A.idee.x - A.x, A.idee.z - A.z), 1.5);
        A.regarde(A.idee, 1.5);
        if (A.t > 2.3) {
          A.passe('cherche');
          A.tC = 8;
        }
        break;
      case 'cherche': {
        const d = A.avance(dt, A.idee.x, A.idee.z, 3.1, { tour: 1.8, acc: 3 });
        A.regarde(
          d > 4 ? A.idee : { x: A.x + sin(A.cap + sin(J.t) * 1.2) * 9, z: A.z + cos(A.cap + sin(J.t) * 1.2) * 9 },
          1.4,
        );
        if (d < 4) {
          A.face(dt, A.cap, 1);
          if ((A.tC -= dt) < 0) A.passe('retour');
        } else if (A.t > 22) A.passe('retour');
        break;
      }
      case 'rugit':
        a.rugit = doux(0, 0.3, A.t) * doux(2.3, 1.7, A.t);
        A.face(dt, A.versJ, 1.6);
        J.secoue(0.1 * exp(-A.dJ / 14));
        if (A.t > 2.2) A.passe('poursuit');
        break;
      case 'poursuit': {
        A.avance(dt, P.x, P.z, 6.9, { tour: 1.9, acc: 4.5 });
        A.regarde(P);
        a.gueule = 0.35;
        a.bas = 0.26 * doux(13, 6, A.dJ);
        const t = A.tete();
        if (dist(t, P) < 2.5 && abs(angle(A.versJ - A.cap)) < 0.6) {
          A.passe('mord');
          A.touche = false;
          A.dit('renacle', 1, 12);
        } else if (J.t - (A.tVu ?? 0) > 3.6 || !dedans) {
          A.idee = { x: P.x, z: P.z };
          A.passe('cherche');
          A.tC = 6;
          A.det = 0;
          J.annonce('Le T-Rex t’a perdu', 'ok');
        }
        break;
      }
      case 'mord': {
        a.mord = sin(PI * borne(A.t / 0.62));
        a.bas = A.t < 0.7 ? (P.tapi ? 0.72 : 0.5) : 0.2;
        a.gueule = A.t < 0.34 ? 1 : 0;
        A.v = vers(A.v, A.t < 0.4 ? 5 : 0, 6, dt);
        A.x += sin(A.cap) * A.v * dt;
        A.z += cos(A.cap) * A.v * dt;
        A.tour = 0;
        if (!A.touche && A.t > 0.2 && A.t < 0.46 && dist(A.tete(), P) < 1.75) {
          A.touche = true;
          P.blesse(2, A, 'le T-Rex');
        }
        if (A.t > 2.6) A.passe('poursuit');
        break;
      }
      case 'distrait': {
        const f = A.feu,
          d = hypot(A.x - f.x, A.z - f.z);
        if (d > 8) A.avance(dt, f.x, f.z, 4.4, { tour: 1.7, acc: 3.4 });
        else A.face(dt, atan2(f.x - A.x, f.z - A.z), 1.3);
        A.regarde(f, 0.3);
        if (f.reste <= 0 && (A.fin = (A.fin ?? 2.5) - dt) < 0) {
          A.fin = null;
          A.det = 0;
          A.passe('retour');
        }
        break;
      }
      case 'retour':
        if (A.avance(dt, S0.x, S0.z, 2.5, { tour: 1.4, acc: 2.5 }) < 1.4) {
          A.passe('mange');
          A.lv = false;
        }
        break;
    }
    A.maj(dt);
    // juvénile
    const vj = dedans ? E.voit(16, 1.3) : 0,
      dj = E.dJ;
    E.att -= dt;
    if (['joue', 'suit'].includes(E.etat)) {
      E.det = borne(E.det + (vj ? vj * dt * 0.8 : -0.25 * dt));
      if (E.etat === 'joue' && E.det >= 1) {
        E.passe('suit');
        E.cur = 0;
        E.dit('piaille', 0.8, 8, 'piaillement du juvénile');
        J.annonce('Le juvénile est curieux : éloigne-toi sans courir', 'vue');
      }
    }
    switch (E.etat) {
      case 'joue':
        if (E.att < 0) {
          E.att = hz(2, 5);
          E.but = { x: CARCASSE.x + hz(-6, 17), z: CARCASSE.z + hz(-19, 15) };
          E.pause = random() < 0.35;
          if (random() < 0.3 && dj < 45) E.dit('piaille', 0.45, 8, 'piaillement');
        }
        if (E.pause || dist(E, E.but) < 1) E.face(dt, E.cap + sin(J.t + 1) * 0.4, 1);
        else E.avance(dt, E.but.x, E.but.z, 2);
        break;
      case 'suit': {
        E.regarde(P);
        const R = 7.2;
        if (dj > R + 1.5) E.avance(dt, P.x, P.z, dj > 13 ? 5 : 2.6);
        else if (dj < R - 2.5) {
          const f = E.versJ + PI;
          E.avance(dt, E.x + sin(f) * 4, E.z + cos(f) * 4, 3);
        } else E.face(dt, E.versJ, 2);
        E.cur += dt * (P.course ? 0.34 : P.tapi ? 0.02 : 0.085) * (dj < 12 ? 1 : 0.2);
        if (E.att < 0) {
          E.att = hz(2.5, 5);
          E.gu = 0.5;
          E.dit('piaille', 0.7, 8, 'piaillement');
        }
        if (dj < 2.6) E.cur = 1;
        if (dj > 19 || (!vj && (E.tP = (E.tP ?? 0) + dt) > 5)) {
          E.tP = 0;
          E.passe('joue');
          E.det = 0;
          J.annonce('Le juvénile se désintéresse', 'ok');
        }
        if (vj) E.tP = 0;
        if (E.cur >= 1) this.appel();
        break;
      }
      case 'appelle':
        b.rugit = doux(0, 0.2, E.t) * doux(1.7, 1.3, E.t);
        E.face(dt, E.versJ, 2);
        if (E.t > 1.7) E.passe('fuit');
        break;
      case 'fuit':
        E.avance(dt, A.x - sin(A.cap) * 5, A.z - cos(A.cap) * 5, 7);
        if (E.t > 7) {
          E.passe('joue');
          E.det = 0;
        }
        break;
    }
    E.maj(dt);
  }
  appel(fuite) {
    const { A, E, J } = this;
    if (!fuite) E.passe('appelle');
    E.dit('jeune', 1, 14, 'cri du juvénile');
    if (!['poursuit', 'mord', 'rugit', 'distrait'].includes(A.etat)) {
      A.idee = { x: E.x, z: E.z };
      A.passe('ecoute');
      A.t = 1;
      J.annonce('Le juvénile appelle l’adulte', 'vue');
    }
  }
}

/* ================= Carnotaure : très rapide en ligne droite, tourne mal ================= */
export class Carnotaure {
  constructor(J, D) {
    this.J = J;
    this.A = new Animal(J, D, { ray: 0.8, poids: 0.45, long: 1.7, ombre: [2.3, 6] });
    this.zMin = 337;
    this.zMax = 418;
    this.place();
  }
  place() {
    const s = random() < 0.5 ? -1 : 1;
    this.A.ou(chemin(388) + s * 20, 388, hz(-3, 3));
    this.A.passe('rode');
    this.A.det = 0;
    this.A.but = null;
    this.A.vus = new Set();
    this.n = 0;
  }
  proche() {
    return this.A.dJ;
  }
  entend(db, x, z) {
    const A = this.A;
    if (z < this.zMin - 4 || z > this.zMax + 6 || A.etat !== 'rode') return;
    const d = hypot(A.x - x, A.z - z);
    if (d < portee(db, SEUIL + 3)) {
      A.but = { x, z };
      A.att = 7;
      if (d < 40 && this.J.t - (this.tE ?? -9) > 6) {
        this.tE = this.J.t;
        A.dit('renacle', 0.6, 9, 'souffle du carnotaure');
      }
    }
  }
  maj(dt) {
    const { J, A } = this,
      P = J.joueur,
      e = A.e,
      dedans = P.vivant && P.z > this.zMin - 3 && P.z < this.zMax + 3;
    e.regard = undefined;
    e.gueule = 0;
    e.rugit = 0;
    e.mord = 0;
    e.tapi = 0;
    e.bas = 0;
    e.face = 0;
    e.battement = 0;
    for (const f of J.fusees) {
      if (f.reste <= 0 || f.t < 0.12) continue;
      const d = hypot(A.x - f.x, A.z - f.z);
      if (d < 8.5 && A.etat !== 'part') {
        A.fuit = { x: f.x, z: f.z };
        A.passe('part');
        A.dit('carno', 0.8, 14, 'cri du carnotaure');
        J.annonce('Le carnotaure recule', 'ok');
        J.stats.fuites++;
      } else if (f.pose && d < 60 && !A.vus.has(f) && ['rode', 'repere'].includes(A.etat)) {
        A.vus.add(f);
        A.feu = f;
        A.passe('distrait');
        J.annonce('La fusée attire le carnotaure', 'ok');
      }
    }
    const g = dedans && ['rode', 'distrait'].includes(A.etat) ? A.voit(A.etat === 'distrait' ? 8 : 22) : 0;
    A.det = borne(A.det + (g ? g * dt : -0.3 * dt));
    if (A.det >= 1 && A.etat !== 'repere') {
      this.n = 0;
      this.vise(1.7);
      J.annonce(`Le carnotaure t’a vu à ${Math.round(A.dJ)} m : esquive de côté`, 'vue');
      J.stats.reperes++;
    }
    switch (A.etat) {
      case 'rode':
        A.att = (A.att ?? 0) - dt;
        if (!A.but || A.att < 0 || dist(A, A.but) < 2) {
          A.att = hz(6, 11);
          const z = hz(350, 412);
          A.but = { x: chemin(z) + hz(-24, 24), z };
        }
        A.avance(dt, A.but.x, A.but.z, 2.4, { tour: 1.5, acc: 3 });
        break;
      case 'repere': {
        const r = A.face(dt, A.versJ, 2.6);
        A.regarde(P, 1);
        e.tapi = 0.4 * doux(0, 0.5, A.t);
        e.bas = 0.34 * doux(this.pr * 0.5, this.pr * 0.8, A.t);
        e.rugit = A.t < this.pr * 0.6 ? doux(0, 0.2, A.t) * 0.8 : 0;
        if (!dedans) {
          A.passe('rode');
          A.det = 0;
        } else if (A.t > this.pr && r < 0.3) {
          A.passe('charge');
          A.touche = false;
          this.n++;
        }
        break;
      }
      case 'charge': {
        const d = A.dJ,
          c = angle(A.versJ - A.cap),
          av = cos(c) * d,
          la = abs(sin(c) * d);
        A.tour = borne(c * 3, -1, 1) * (av > 8 ? 0.75 : 0.13);
        A.cap += A.tour * dt;
        A.v = min(12, A.v + 15 * dt);
        A.x += sin(A.cap) * A.v * dt;
        A.z += cos(A.cap) * A.v * dt;
        e.bas = 0.42;
        e.face = 1;
        e.gueule = d < 9 ? 0.8 : 0.2;
        A.regarde(P, 2.3);
        const p = { x: A.x + sin(A.cap) * 1.6, z: A.z + cos(A.cap) * 1.6 },
          o = { ...p };
        pousse(o, 0.75);
        if (o.bloc && A.v > 6 && dist(o, p) > 0.1) {
          A.x += o.x - p.x;
          A.z += o.z - p.z;
          A.passe('sonne');
          A.v = 0;
          sons.joue('choc', { p: A.pos(), g: 1, ref: 14 });
          J.secoue(0.5 * exp(-d / 12));
          J.annonce('Il a percuté l’obstacle : cours!', 'ok');
          break;
        }
        if (!A.touche && la < 1.05 && av > -0.6 && av < 3.7) {
          A.touche = true;
          P.blesse(1, A, 'le carnotaure', 9);
        }
        if (av < -5 || A.t > 5) A.passe('derape');
        break;
      }
      case 'derape':
        A.v = vers(A.v, 0, 2.2, dt);
        A.tour = 0;
        A.x += sin(A.cap) * A.v * dt;
        A.z += cos(A.cap) * A.v * dt;
        {
          const p = { x: A.x, z: A.z };
          pousse(p, 0.8);
          A.x = p.x;
          A.z = p.z;
        }
        if (A.t > 1.3) {
          if (this.n >= 4 || !dedans) {
            A.fuit = { x: P.x, z: P.z };
            A.passe('part');
            J.annonce('Le carnotaure se lasse', 'ok');
          } else this.vise(1.05);
        }
        break;
      case 'sonne':
        e.regard = { yaw: sin(J.t * 7) * 0.5, pitch: -0.4 };
        A.face(dt, A.cap, 0.1);
        if (A.t > 4.6) this.vise(1.4);
        break;
      case 'part': {
        const a = atan2(A.x - A.fuit.x, A.z - A.fuit.z);
        A.avance(
          dt,
          borne(A.x + sin(a) * 8, chemin(A.z) - 30, chemin(A.z) + 30),
          borne(A.z + cos(a) * 8, 344, 416),
          A.t < 4 ? 8 : 2.5,
          { tour: 2 },
        );
        if (A.t > 15) {
          A.passe('rode');
          A.det = 0;
          A.but = null;
        }
        break;
      }
      case 'distrait': {
        const f = A.feu;
        if (hypot(A.x - f.x, A.z - f.z) > 9.5) A.avance(dt, f.x, f.z, 5, { tour: 1.8 });
        else A.face(dt, atan2(f.x - A.x, f.z - A.z), 1.5);
        A.regarde(f, 0.2);
        if (f.reste <= 0) A.passe('rode');
        break;
      }
    }
    A.maj(dt);
  }
  vise(t) {
    this.pr = t;
    this.A.passe('repere');
    this.A.dit('carno', 0.95, 16, 'cri du carnotaure');
  }
}

/* ================= Spinosaure : il ne quitte jamais la rivière ================= */
export class Spinosaure {
  constructor(J, D) {
    this.J = J;
    this.A = new Animal(J, D, { ray: 0.4, poids: 0.35, long: 2, ombre: [3, 9] });
    this.A.sansOmbre = true;
    this.A.pas = (s, c) => {
      if (this.A.dJ < 40) {
        sons.joue('eau', { p: this.A.pos(0), g: mel(0.35, 0.9, c), ref: 6, v: 0.15 });
        J.monde.riv.userData.onde(this.A.x, this.A.z, 0.8);
      }
    };
    this.place();
  }
  place() {
    const s = random() < 0.5 ? -1 : 1;
    this.A.ou(s * hz(24, 34), 216, (s * -PI) / 2);
    this.A.passe('derive');
    this.sens = -s;
    this.A.det = 0;
    this.A.idee = null;
    this.A.vus = new Set();
    this.scene = 0;
  }
  proche() {
    return abs(this.J.joueur.z - 214) < 34 ? this.A.dJ : 99;
  }
  rive(x, z) {
    return abs(z - riviere(x));
  }
  entend(db, x, z, quoi) {
    const A = this.A;
    if (this.rive(x, z) > 13 || ['attaque', 'mord', 'recule'].includes(A.etat)) return;
    const d = hypot(A.x - x, A.z - z),
      k = quoi === 'éclaboussures' ? 2.4 : 1;
    if (d < portee(db, SEUIL + 4) * k) {
      A.idee = { x, z };
      if (A.etat !== 'attire') {
        A.passe('attire');
        if (d < 60 && this.J.t - (this.tE ?? -9) > 5) {
          this.tE = this.J.t;
          A.dit('spino', 0.7, 14, 'grondement dans la rivière');
          this.J.annonce(`Le spinosaure a entendu : ${quoi}, à ${Math.round(d)} m`, 'ouie');
        }
      } else A.t = 0;
    }
  }
  nage(dt, x, z, v) {
    const A = this.A,
      zr = riviere(x),
      q = borne(z, zr - 3.2, zr + 3.2);
    const d = A.avance(dt, borne(x, -52, 52), q, v, { tour: 1.7, acc: v > 6 ? 7 : 4, evite: false });
    const r = riviere(A.x);
    A.z = borne(A.z, r - 4.2, r + 4.2);
    return d;
  }
  maj(dt) {
    const { J, A } = this,
      P = J.joueur,
      e = A.e,
      bord = P.vivant && this.rive(P.x, P.z) < 9.5;
    e.regard = undefined;
    e.gueule = 0;
    e.mord = 0;
    e.rugit = 0;
    e.tapi = 0.3;
    e.bas = 0;
    e.battement = 1;
    if (!this.scene && P.vivant && P.z > 188 && P.z < 213) {
      this.scene = 1;
      const s = random() < 0.5 ? -1 : 1,
        x = chemin(209) + s * 18;
      A.ou(x, riviere(x), (s * -PI) / 2);
      A.passe('derive');
      A.det = 0;
      this.sens = -s;
      A.dit('spino', 0.5, 15);
      J.sousTitre('quelque chose nage dans la rivière', A);
    }
    if (this.scene === 1 && (A.etat !== 'derive' || (A.x - chemin(209)) * this.sens > 16)) this.scene = 2;
    A.yFixe = max(hauteur(A.x, A.z), -1.75);
    for (const f of J.fusees) {
      if (f.reste <= 0 || !f.pose || A.vus.has(f)) continue;
      const d = hypot(A.x - f.x, A.z - f.z);
      if (d < 7.5) {
        A.vus.add(f);
        A.passe('recule');
        A.sf = A.x > f.x ? 1 : -1;
        J.annonce('Le spinosaure recule', 'ok');
        J.stats.fuites++;
      } else if (d < 55 && this.rive(f.x, f.z) < 22 && !['attaque', 'mord'].includes(A.etat)) {
        A.vus.add(f);
        A.feu = f;
        A.passe('distrait');
        J.annonce('La fusée attire le spinosaure', 'ok');
      }
    }
    const g = bord ? A.voit(15) * (this.scene === 1 ? 0.4 : 1) : 0;
    A.det = borne(A.det + (g ? g * dt * 0.9 : -0.4 * dt));
    if (A.det >= 1 && bord && !['attaque', 'mord', 'recule'].includes(A.etat)) {
      A.passe('attaque');
      A.dit('spino', 1, 20, 'rugissement du spinosaure');
      J.annonce(`Le spinosaure t’a vu à ${Math.round(A.dJ)} m : sors de l’eau`, 'vue');
      J.stats.reperes++;
    }
    switch (A.etat) {
      case 'derive': {
        const x = this.sens * 38;
        if (this.nage(dt, x, riviere(x), 1.7) < 5) {
          this.sens *= -1;
          if (random() < 0.6 && A.dJ < 70) A.dit('spino', 0.4, 14, A.dJ < 40 ? 'grondement dans la rivière' : null);
        }
        break;
      }
      case 'attire': {
        const d = this.nage(dt, A.idee.x, A.idee.z, P.course && P.eau ? 6.4 : 4.3);
        A.regarde(A.idee, 0.6);
        if (d < 5 || A.t > 9) A.passe('guette');
        break;
      }
      case 'guette':
        A.face(dt, A.cap + sin(J.t * 0.8) * 0.5, 0.7);
        e.tapi = 0.5;
        e.bas = 0.4;
        if (A.t > 6.5) {
          A.passe('derive');
          this.sens = random() < 0.5 ? -1 : 1;
        }
        break;
      case 'attaque': {
        this.nage(dt, P.x, P.z, 7.4);
        A.regarde(P);
        e.gueule = 0.5;
        const t = A.tete();
        if (dist(t, P) < 2.6 && abs(angle(A.versJ - A.cap)) < 0.8) {
          A.passe('mord');
          A.touche = false;
        } else if ((!bord && A.t > 0.8) || A.t > 9) {
          A.passe('guette');
          A.det = 0;
          if (P.vivant) {
            J.annonce('Il ne quitte pas la rivière', 'ok');
            A.dit('spino', 0.7, 14);
          }
        }
        break;
      }
      case 'mord':
        e.mord = sin(PI * borne(A.t / 0.6));
        e.gueule = A.t < 0.33 ? 1 : 0;
        A.face(dt, A.versJ, A.t < 0.3 ? 2 : 0.3);
        if (!A.touche && A.t > 0.18 && A.t < 0.46 && dist(A.tete(), P) < 2.0) {
          A.touche = true;
          P.blesse(2, A, 'le spinosaure');
          sons.joue('eau', { p: A.pos(), g: 1, ref: 9 });
        }
        if (A.t > 2.3) A.passe(bord ? 'attaque' : 'guette');
        break;
      case 'recule':
        this.nage(dt, A.x + A.sf * 9, A.z, 5.4);
        if (A.t > 6) {
          A.passe('derive');
          A.det = 0;
          this.sens = A.sf;
        }
        break;
      case 'distrait': {
        const f = A.feu,
          d = this.nage(dt, f.x, f.z, 4);
        A.regarde(f, 0.2);
        if (d < 7) A.v = vers(A.v, 0, 4, dt);
        if (f.reste <= 0) A.passe('derive');
        break;
      }
    }
    A.maj(dt);
    if (A.v > 0.6 && (this.tO = (this.tO ?? 0) - dt) < 0) {
      this.tO = 0.8;
      J.monde.riv.userData.onde(A.x + sin(A.cap) * 3, A.z + cos(A.cap) * 3, 0.5);
    }
  }
}

/* ================= Quetzalcoatlus : il voit ce qui court à découvert ================= */
export class Quetzal {
  constructor(J, D) {
    this.J = J;
    this.A = new Animal(J, D, { anim: 'aile', ray: 1, long: 1 });
    this.A.sansOmbre = true;
    this.A.pas = () => {
      if (this.A.dJ < 45) sons.joue('ailes', { p: { x: this.A.x, y: this.alt, z: this.A.z }, g: 0.9, ref: 9 });
    };
    this.place();
  }
  place() {
    this.A.ou(chemin(20) - 40, 60, 1);
    this.alt = 19;
    this.A.passe('tourne');
    this.a = random() * 6;
    this.vu = 0;
    this.rep = 6;
    this.intro = this.cri1 = false;
    this.pass = this.av = this.touche = false;
    this.rl = 0;
    this.pt = 0;
  }
  proche() {
    return this.A.etat === 'pique' ? this.A.dJ : 99;
  }
  entend() {}
  maj(dt) {
    const { J, A } = this,
      P = J.joueur,
      e = A.e,
      sol = hauteur(P.x, P.z),
      ouvert = P.vivant && ((P.z > 74 && P.z < 196) || P.z > 336);
    this.rep -= dt;
    e.bat = 0;
    e.pli = 0;
    e.gueule = 0;
    e.regard = undefined;
    const ax = A.x,
      az = A.z,
      aa = this.alt;
    if (!this.cri1 && P.z > 30 && P.z < 60) {
      this.cri1 = true;
      A.dit('quetz', 0.5, 16, 'cri dans le ciel');
    }
    if (!this.intro && P.z > 77) {
      this.intro = true;
      A.ou(P.x - 13, P.z + 40, 2.8);
      this.alt = sol + 13;
      A.passe('passe');
      A.dit('quetz', 0.9, 16, 'cri au-dessus de toi');
      this.cx = P.x + 13;
      this.cz = P.z - 40;
    }
    for (const f of J.fusees)
      if (f.reste > 0 && hypot(A.x - f.x, A.z - f.z, this.alt - f.y) < 13 && A.etat !== 'fuite') {
        A.passe('fuite');
        A.dit('quetz', 0.8, 14, 'cri du quetzalcoatlus');
        if (this.vu > 0.2) J.annonce('Le quetzalcoatlus s’enfuit', 'ok');
        J.stats.fuites++;
      }
    if (A.etat === 'tourne') {
      this.a += dt * 0.23;
      const R = 25 + 5 * sin(J.t * 0.1),
        cx = P.x + sin(this.a) * R,
        cz = P.z + 6 + cos(this.a) * R;
      this.vole(dt, cx, sol + 15 + 3 * sin(J.t * 0.17), cz, 9.5);
      e.bat = sin(J.t * 0.35) > 0.2 ? 0.75 : 0;
      if (ouvert) {
        const m = P.v > 3 && !sousArbre(P.x, P.z) && P.couv < 0.8;
        this.vu = borne(this.vu + (m ? dt / 1.25 : -dt * 0.5));
        if (this.vu > 0.45 && !this.av && m) {
          this.av = true;
          A.dit('quetz', 0.8, 16, 'cri dans le ciel');
          J.annonce('Il voit ce qui court : accroupis-toi', 'vue');
        }
        if (this.vu < 0.1) this.av = false;
        if (this.vu >= 1 && this.rep < 0) {
          A.passe('pique');
          this.touche = false;
          J.stats.reperes++;
          A.dit('quetz', 1, 18, 'le quetzalcoatlus plonge');
        }
      } else this.vu = 0;
    } else if (A.etat === 'passe') {
      this.vole(dt, this.cx, sol + 9, this.cz, 13);
      e.bat = 0.55;
      if (A.t > 5.5) A.passe('tourne');
    } else if (A.etat === 'pique') {
      const loin = hypot(A.x - P.x, A.z - P.z);
      if (!this.pass && (loin > 4 || A.t < 0.5)) {
        this.vole(dt, P.x, P.y + (loin > 14 ? 4.5 : 1.9), P.z, mel(11, 17, doux(0, 1.6, A.t)), 3.2);
        e.pli = 0.62;
        e.bat = loin < 9 ? 1 : 0;
        e.regard = { yaw: 0, pitch: -0.5 };
        e.gueule = loin < 8 ? 0.9 : 0;
      } else {
        this.pass = true;
        this.vole(dt, A.x + sin(A.cap) * 20, this.alt + 9, A.z + cos(A.cap) * 20, 15);
        e.bat = 1;
      }
      const t = { x: A.x + sin(A.cap) * 2.4, z: A.z + cos(A.cap) * 2.4 };
      if (!this.touche && min(dist(t, P), dist(A, P)) < 1.9 && this.alt - P.y < 3.4) {
        this.touche = true;
        if (P.tapi) J.annonce('Il t’a manqué', 'ok');
        else P.blesse(1, A, 'le quetzalcoatlus', 6);
      }
      if ((this.pass && this.alt > sol + 13) || A.t > 9) {
        this.pass = false;
        A.passe('tourne');
        this.vu = 0;
        this.rep = hz(15, 24);
        this.a = atan2(A.x - P.x, A.z - P.z);
      }
    } else if (A.etat === 'fuite') {
      this.vole(dt, A.x + sin(A.cap) * 30, sol + 30, A.z + cos(A.cap) * 30, 14);
      e.bat = 1;
      if (A.t > 5) {
        A.passe('tourne');
        this.vu = 0;
        this.rep = 14;
      }
    }
    const vx = (A.x - ax) / max(dt, 1e-4),
      vz = (A.z - az) / max(dt, 1e-4),
      vy = (this.alt - aa) / max(dt, 1e-4);
    this.pt = vers(this.pt, borne(atan2(vy, hypot(vx, vz)), -0.9, 0.7), 4, dt);
    this.rl = vers(this.rl, borne(-A.tour * 0.75, -0.8, 0.8), 3, dt);
    A.yFixe = this.alt;
    A.y = this.alt;
    A.v = 0;
    const tt = A.tour;
    A.tour = 0;
    A.maj(dt);
    A.tour = tt;
    A.o.rotation.set(-this.pt * 0.8, A.cap, this.rl, 'YXZ');
    A.o.position.y = this.alt;
  }
  vole(dt, x, y, z, v, k = 1.5) {
    const A = this.A,
      c = atan2(x - A.x, z - A.z),
      e = angle(c - A.cap);
    A.tour = vers(A.tour, borne(e * 1.6, -k, k), 3, dt);
    A.cap = angle(A.cap + A.tour * dt);
    A.x += sin(A.cap) * v * dt;
    A.z += cos(A.cap) * v * dt;
    const d = max(hypot(x - A.x, z - A.z), 3);
    this.alt += borne(((y - this.alt) / d) * v, -11, 8) * dt;
  }
}

/* ================= Sauropodes : ils traversent, couvrent le bruit et écrasent ================= */
const ROUTE = [
  [74, 152],
  [40, 150],
  [14, 142],
  [-14, 133],
  [-44, 128],
  [-80, 126],
].map(([x, z]) => ({ x, z }));
export class Troupeau {
  constructor(J, D, n = 5) {
    this.J = J;
    this.L = Array.from({ length: n }, (_, i) => {
      const a = new Animal(J, D, {
        anim: 'quadrupede',
        ray: 1.6,
        poids: 1.25,
        long: 3,
        echelle: [1, 0.92, 0.58, 1.06, 0.84][i],
        ombre: [5, 12],
      });
      a.i = i;
      a.pas = (s, c, hx) => this.pas(a, s, hx);
      return a;
    });
    this.place();
  }
  place() {
    this.parti = false;
    this.L.forEach((a, i) => {
      a.ou(84 + i * 12.5, 153 + [0, 5, -4.5, 3.5, -3][i], -PI / 2);
      a.k = 0;
      a.dec = [0, 5, -4.5, 3.5, -3][i];
      a.pan = 0;
      a.o.visible = false;
      a.tC = hz(3, 14);
    });
  }
  proche() {
    let m = 99;
    for (const a of this.L) m = min(m, a.dJ);
    return m;
  }
  entend() {}
  pas(a, s, hx) {
    const J = this.J,
      d = a.dJ;
    if (d > 55) return;
    const f = {
      x: a.x + (sin(a.cap) * (hx + 0.9) + cos(a.cap) * s * 0.72) * a.ech,
      z: a.z + (cos(a.cap) * (hx + 0.9) - sin(a.cap) * s * 0.72) * a.ech,
    };
    sons.joue('lourd', { p: { ...f, y: a.y }, g: 0.85 * a.ech, ref: 9, r: 0.5 });
    J.secoue(0.34 * a.ech * exp(-d / 13));
    const P = J.joueur;
    if (P.vivant && dist(f, P) < 0.85 * a.ech) P.blesse(1, a, 'un sauropode', 5);
  }
  maj(dt) {
    const J = this.J,
      P = J.joueur;
    if (!this.parti) {
      if (P.z > 92 && P.z < 190) {
        this.parti = true;
        J.sousTitre('le sol tremble', this.L[0]);
        this.L[0].dit('sauro', 0.9, 22);
      } else {
        for (const a of this.L) {
          a.o.visible = a.ombre.visible = false;
        }
        return;
      }
    }
    let finis = 0;
    for (const a of this.L) {
      for (const f of J.fusees)
        if (f.reste > 0 && f.t > 0.1 && hypot(a.x - f.x, a.z - f.z) < 15 && a.pan <= 0) {
          a.pan = hz(8, 12);
          a.dit('sauro', 1, 24, 'barrissement');
          J.annonce('Le troupeau panique', 'vue');
        }
      a.pan -= dt;
      a.tC -= dt;
      const e = a.e;
      e.gueule = max(0, (e.gueule ?? 0) - dt * 0.35);
      if (a.tC < 0) {
        a.tC = hz(9, 22);
        if (a.dJ < 70) {
          e.gueule = 0.8;
          a.dit('sauro', 0.75, 20, a.dJ < 45 ? 'appel d’un géant' : null);
        }
      }
      const R = ROUTE[a.k];
      if (!R) {
        finis++;
        a.o.visible = a.ombre.visible = false;
        continue;
      }
      const d = a.avance(dt, R.x, R.z + a.dec, a.pan > 0 ? 4.3 : 1.45, { tour: 0.32, acc: 1.4, evite: false });
      if (d < 6) a.k++;
      e.panique = a.pan > 0 ? 1 : 0;
      for (const b of this.L)
        if (b !== a) {
          const q = dist(a, b),
            m = 5.2 * (a.ech + b.ech) * 0.62;
          if (q < m && q > 0.1) {
            a.x += ((a.x - b.x) / q) * dt * 0.8;
            a.z += ((a.z - b.z) / q) * dt * 0.8;
          }
        }
      for (const [hx, s] of [
        [1.9, 0.74],
        [1.9, -0.74],
        [-1.5, 0.68],
        [-1.5, -0.68],
      ]) {
        const fx = a.x + (sin(a.cap) * hx + cos(a.cap) * s) * a.ech,
          fz = a.z + (cos(a.cap) * hx - sin(a.cap) * s) * a.ech,
          q = hypot(P.x - fx, P.z - fz),
          m = 0.42 * a.ech + 0.3;
        if (q < m && q > 0.01) {
          P.x = fx + ((P.x - fx) / q) * m;
          P.z = fz + ((P.z - fz) / q) * m;
        }
      }
      a.maj(dt);
    }
    if (finis === this.L.length) {
      this.place();
      this.L.forEach((a) => {
        a.x += 60;
      });
    }
  }
}
