// Scanner biologique : tenu de la main gauche.
// On vise une bête, le trait monte sur elle, et le codex apprend quelque chose.
import * as THREE from './three.js';
import { sin, cos, PI, abs, min, max, hypot, borne, mel, doux, vers } from './outils.js';
import { masqueVue } from './monde.js';
import { embrume, U } from './brume.js';
import { sons } from './sons.js';
import { FICHES } from './codex.js';
const $ = (s) => document.querySelector(s);
/* h : milieu du corps, r : demi-taille, d : portée */
const T = {
  raptor: [1.15, 1.25, 23],
  trex: [3.0, 3.0, 30],
  juvenile: [1.6, 1.6, 24],
  carnotaure: [2.2, 2.3, 28],
  spinosaure: [2.4, 3.2, 30],
  quetz: [0, 2.8, 36],
  sauropode: [4.0, 4.4, 38],
};
export class Scanner {
  constructor(J, cam, codex) {
    this.J = J;
    this.cam = cam;
    this.cx = codex;
    this.o = appareil();
    cam.add(this.o.g);
    this.l = 0;
    this.p = 0;
    this.av = {};
    this.cible = null;
    this.pause = 0;
    this.tb = 0;
    this.montre = 0;
    this.tAide = 0;
    this.V = new THREE.Vector3();
    this.F = new THREE.Vector3();
    const m = J.meute,
      f = J.famille;
    this.L = [
      ...m.L.map((a) => ({ n: 'raptor', a, e: () => a.etat })),
      { n: 'trex', a: f.A, e: () => f.A.etat },
      { n: 'juvenile', a: f.E, e: () => f.E.etat },
      { n: 'carnotaure', a: J.carno.A, e: () => J.carno.A.etat },
      { n: 'spinosaure', a: J.spino.A, e: () => J.spino.A.etat },
      { n: 'quetz', a: J.quetz.A, e: () => J.quetz.A.etat },
      ...J.troupeau.L.map((a) => ({ n: 'sauropode', a, e: () => (a.pan > 0 ? 'panique' : 'marche') })),
    ];
  }
  remet() {
    this.p = 0;
    this.cible = null;
    this.l = 0;
    this.o.g.visible = false;
    U.uScan.value.w = 0;
    $('#scan').classList.remove('on');
    $('#fragment').classList.remove('on');
    this.montre = 0;
  }
  place(x, y) {
    $('#sc-f').style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translateX(-50%)`;
  }
  centre(q) {
    const [h] = T[q.n],
      a = q.a;
    return this.V.set(a.x, (q.n === 'quetz' ? this.J.quetz.alt : a.y) + h * a.ech, a.z);
  }
  vise() {
    const P = this.J.joueur,
      c = this.cam.position;
    this.cam.getWorldDirection(this.F);
    let m = null,
      best = 9;
    for (const q of this.L) {
      if (!q.a.o.visible) continue;
      const [, r, dm] = T[q.n],
        v = this.centre(q),
        dx = v.x - c.x,
        dy = v.y - c.y,
        dz = v.z - c.z,
        d = hypot(dx, dy, dz);
      if (d > dm) continue;
      const co = (dx * this.F.x + dy * this.F.y + dz * this.F.z) / d,
        an = Math.acos(borne(co, -1, 1)),
        tol = Math.atan((r * q.a.ech) / d) + (q === this.cible ? 0.13 : 0.075);
      if (an > tol) continue;
      if (r < 2 && masqueVue(P.x, P.z, q.a.x, q.a.z, 2.1)) continue;
      const s = an / tol + (this.cx.lisible(q.n, q.e()) < 0 ? 0.6 : 0) - (q === this.cible ? 0.4 : 0) + d * 0.01;
      if (s < best) {
        best = s;
        m = q;
      }
    }
    return m;
  }
  maj(dt, tient) {
    const J = this.J,
      P = J.joueur,
      actif = tient && P.vivant && J.etat === 'jeu';
    this.l = vers(this.l, actif ? 1 : 0, actif ? 9 : 11, dt);
    this.o.g.visible = this.l > 0.02;
    this.pause -= dt;
    if (this.montre > 0 && (this.montre -= dt) <= 0) $('#fragment').classList.remove('on');
    if ((this.tAide -= dt) < 0) {
      this.tAide = 0.4;
      if (!this.vuAide && P.vivant && !actif) {
        const q = this.vise();
        if (q && q.a.dJ < 24) {
          this.vuAide = true;
          J.annonce('Tiens E ou le clic droit pour le scanner', 'ok');
        }
      }
    }
    const S = $('#scan');
    this.cible = actif && this.l > 0.6 ? this.vise() : null;
    S.classList.toggle('on', actif);
    if (actif) this.vuAide = true;
    const q = this.cible,
      u = U.uScan.value;
    if (!q) {
      this.p = 0;
      u.w = vers(u.w, 0, 9, dt);
      if (actif) {
        this.place(innerWidth / 2, innerHeight * 0.6);
        S.dataset.t = 'vide';
        $('#sc-n').textContent = 'Vise un dinosaure';
        $('#sc-e').textContent = '';
      }
      this.o.maj(dt, this.l, P, 0, null, this.cx);
      return;
    }
    const i = this.cx.lisible(q.n, q.e()),
      f = FICHES.find((f) => f.n === q.n),
      id = this.cx.sait(q.n, 0),
      [h, r] = T[q.n],
      y0 = q.n === 'quetz' ? J.quetz.alt - 1.2 : q.a.y,
      H = q.n === 'quetz' ? 2.4 : h * 2.05 * q.a.ech;
    u.set(q.a.x, q.a.z, r * q.a.ech * 2.9 + 1, vers(u.w, i >= 0 ? 1 : 0.25, 8, dt));
    q.a.dernier = J.t;
    const cle = q.n + i;
    this.p = i >= 0 ? (this.av[cle] ?? 0) : 0; // une lecture interrompue reprend où elle était
    if (i >= 0 && this.pause < 0) {
      const T_ = i === 0 ? 1.5 : 1.35;
      this.p += dt / T_;
      this.av[cle] = this.p;
      if ((this.tb -= dt) < 0) {
        this.tb = mel(0.2, 0.07, this.p);
        sons.joue('tic', { g: 0.22 + 0.2 * this.p, v: 0.01 });
      }
      if (this.p >= 1) {
        this.p = 0;
        delete this.av[cle];
        this.pause = 0.9;
        this.cx.apprend(q.n, i);
        J.stats.scans++;
        sons.joue('fiche', { g: 0.5, r: 0.5 });
        const F = $('#fragment');
        F.style.setProperty('--o', `var(--o-${q.n})`);
        $('#fr-n').textContent = f.nom;
        $('#fr-t').textContent = f.F[i].t;
        $('#fr-c').textContent = `${this.cx.su[q.n].length}/${f.F.length}`;
        F.classList.add('on');
        this.montre = 4.6;
      }
    }
    U.uScanY.value.set(y0 + H * this.p, 9 / max(1, H * 0.35));
    const v = this.centre(q).project(this.cam),
      w = innerWidth,
      hh = innerHeight,
      px = (((r * q.a.ech) / max(1, q.a.dJ)) * (hh * 0.5)) / Math.tan((this.cam.fov * PI) / 360),
      B = $('#sc-b'),
      t = borne(px * 1.15, 34, hh * 0.42);
    if (v.z < 1) {
      B.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px,${((0.5 - v.y * 0.5) * hh).toFixed(1)}px)`;
      B.style.setProperty('--t', t.toFixed(0) + 'px');
      this.place(
        borne((v.x * 0.5 + 0.5) * w, 170, w - 170),
        borne((0.5 - v.y * 0.5) * hh + t + 12, hh * 0.34, hh - 190),
      );
    }
    S.dataset.t = i >= 0 ? 'lit' : 'su';
    $('#sc-n').textContent = `${id ? f.nom : 'Espèce inconnue'}, ${Math.round(q.a.dJ)} m`;
    const reste = this.cx.reste(q.n);
    $('#sc-e').textContent =
      i >= 0 ? (i === 0 ? 'Identification' : f.F[i].t) : reste ? `Reviens le scanner ${reste}` : 'Fiche complète';
    $('#sc-p').style.width = this.p * 100 + '%';
    this.o.maj(dt, this.l, P, this.p, q.n, this.cx);
  }
}
function appareil() {
  const g = new THREE.Group(),
    M = (c, r = 0.6, m = 0) => embrume(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })),
    coque = M(0x2a302f, 0.62),
    bord = M(0x14181a, 0.5),
    jaune = M(0xc99a2a, 0.55),
    gant = M(0x2c2a24, 0.85),
    cuir = M(0x3d3426, 0.9),
    manche = M(0x3a4030, 0.95),
    add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      g.add(o);
      return o;
    };
  add(new THREE.BoxGeometry(0.108, 0.15, 0.03), coque, 0, 0, 0);
  add(new THREE.BoxGeometry(0.116, 0.018, 0.036), bord, 0, 0.072, 0);
  add(new THREE.BoxGeometry(0.116, 0.018, 0.036), bord, 0, -0.072, 0);
  add(new THREE.BoxGeometry(0.094, 0.006, 0.034), jaune, 0, -0.056, 0.001);
  add(new THREE.CylinderGeometry(0.013, 0.016, 0.05, 14), bord, 0.03, 0.092, -0.012, 0.35);
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 8), bord, -0.04, 0.12, -0.004);
  add(new THREE.SphereGeometry(0.007, 10, 8), jaune, -0.04, 0.172, -0.004);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 144;
  const x = c.getContext('2d'),
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  add(
    new THREE.PlaneGeometry(0.092, 0.104),
    embrume(
      new THREE.MeshStandardMaterial({
        color: 0x050808,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 1.25,
        roughness: 0.3,
      }),
    ),
    0,
    0.006,
    0.0157,
  );
  const fil = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 10, 8),
    embrume(new THREE.MeshStandardMaterial({ color: 0x083028, emissive: 0x3dffd2, emissiveIntensity: 2.2 })),
  );
  fil.position.set(0.03, 0.118, -0.021);
  g.add(fil);
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 10);
  for (let i = 0; i < 4; i++) add(cap(0.0098, 0.03), gant, -0.056, 0.03 - i * 0.021, -0.008, 0, 0, PI / 2 - 0.1);
  add(cap(0.0112, 0.036), gant, 0.052, 0.012, 0.012, 0.2, 0, 0.5);
  add(new THREE.SphereGeometry(0.04, 14, 10), gant, 0, -0.034, -0.03).scale.set(1.15, 1.3, 0.7);
  add(cap(0.029, 0.05), cuir, -0.004, -0.098, -0.018, 0.5, 0, 0.06);
  add(new THREE.CylinderGeometry(0.038, 0.054, 0.26, 16), manche, -0.012, -0.226, 0.034, 0.42, 0, 0.07);
  g.traverse((o) => {
    o.frustumCulled = false;
  });
  g.scale.setScalar(0.92);
  g.visible = false;
  let k = 0,
    bal = 0;
  const P = new THREE.Vector3(),
    O = [];
  return {
    g,
    maj(dt, l, j, p, n, cx) {
      bal += dt;
      const m = min(1, j.v / 2.4),
        b = j.balan;
      P.set(
        -0.158 - sin(b) * 0.008 * m,
        mel(-0.42, -0.15, doux(0, 1, l)) - abs(cos(b)) * 0.009 * m + sin(bal * 1.4) * 0.0015,
        -0.345 - 0.03 * p,
      );
      g.position.copy(P);
      g.rotation.set(mel(0.9, -0.1, l) + sin(bal * 1.1) * 0.006, 0.3, 0.05 + cos(b) * 0.012 * m);
      fil.material.emissiveIntensity = n ? 1.5 + 3 * (p > 0 ? 0.5 + 0.5 * sin(bal * 30) : 0) : 0.8;
      if ((k -= dt) > 0 || l < 0.05) return;
      k = 0.07;
      x.fillStyle = '#04100e';
      x.fillRect(0, 0, 128, 144);
      x.strokeStyle = 'rgba(61,255,210,.16)';
      x.lineWidth = 1;
      x.beginPath();
      for (let i = 0; i <= 8; i++) {
        x.moveTo(i * 16, 0);
        x.lineTo(i * 16, 92);
        x.moveTo(0, i * 11.5);
        x.lineTo(128, i * 11.5);
      }
      x.stroke();
      O.push(n ? sin(bal * 9) * (0.35 + 0.6 * p) + (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 0.14);
      while (O.length > 42) O.shift();
      x.strokeStyle = n ? '#3dffd2' : '#1d7d6a';
      x.lineWidth = 2.5;
      x.beginPath();
      O.forEach((v, i) => {
        const X = i * 3.1,
          Y = 46 - v * 34;
        i ? x.lineTo(X, Y) : x.moveTo(X, Y);
      });
      x.stroke();
      x.font = '700 15px "Barlow Condensed","Arial Narrow",sans-serif';
      x.fillStyle = '#aef7e6';
      const f = n && FICHES.find((f) => f.n === n),
        su = f && cx.sait(n, 0);
      x.fillText(n ? (su ? f.nom.toUpperCase().slice(0, 15) : 'INCONNU') : 'EN ATTENTE', 6, 110);
      x.fillStyle = 'rgba(61,255,210,.22)';
      x.fillRect(6, 120, 116, 12);
      x.fillStyle = '#3dffd2';
      x.fillRect(6, 120, 116 * p, 12);
      if (f)
        for (let i = 0; i < f.F.length; i++) {
          x.fillStyle = cx.sait(n, i) ? '#ffc061' : 'rgba(255,255,255,.18)';
          x.fillRect(94 + i * 8, 100, 6, 10);
        }
      t.needsUpdate = true;
    },
  };
}
