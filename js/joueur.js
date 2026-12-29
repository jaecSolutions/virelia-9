// Elias, en première personne : déplacement, bruit, souffle, blessures et pistolet de détresse.
import * as THREE from './three.js';
import { sin, cos, PI, abs, min, max, hypot, atan2, exp, borne, mel, doux, vers, angle, random } from './outils.js';
import { hauteur, chemin, profondeur, couvert, surSentier, pousse, LONG } from './monde.js';
import { embrume } from './brume.js';
import { sons } from './sons.js';
export class Joueur {
  constructor(J, cam) {
    this.J = J;
    this.cam = cam;
    cam.rotation.order = 'YXZ';
    this.arme = pistolet();
    cam.add(this.arme.g);
    J.scene.add(cam);
    this.remet(2, 5);
  }
  remet(z, fusees) {
    this.z = z;
    this.x = chemin(z);
    this.y = hauteur(this.x, z);
    this.cap = atan2(chemin(z + 6) - this.x, 6);
    this.tang = -0.03;
    this.h = 1.66;
    this.v = 0;
    this.vCap = 0;
    this.vx = this.vz = 0;
    this.tapi = false;
    this.course = false;
    this.souffle = 1;
    this.vie = 3;
    this.vivant = true;
    this.couv = 0;
    this.db = 0;
    this.dbA = 0;
    this.fusees = fusees;
    this.rech = 0;
    this.recul = 0;
    this.invul = 1.5;
    this.soin = 0;
    this.dist = 0;
    this.balan = 0;
    this.choc = 0;
    this.pen = 0;
    this.sec = 0;
    this.t = 0;
    this.chute = 0;
    this.essouffle = false;
    this.tR = 0;
    this.rx = this.rz = 0;
    this.arme.g.visible = true;
  }
  maj(dt, c) {
    const J = this.J;
    this.t += dt;
    this.invul -= dt;
    this.rech = max(0, this.rech - dt);
    if (!this.vivant) return this.meurt(dt);
    this.cap = angle(this.cap - c.rx);
    this.tang = borne(this.tang - c.ry, -1.35, 1.35);
    if (c.tapi != null) this.tapi = c.tapi;
    let mx = c.mx,
      mz = c.mz,
      l = hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
      l = 1;
    }
    const veut = c.course && !c.scan && mz > 0.3 && l > 0.5 && !this.essouffle;
    if (veut && this.tapi) {
      this.tapi = false;
      c.leve?.();
    }
    this.course = veut && this.souffle > 0;
    if (this.course) {
      this.souffle = max(0, this.souffle - dt / 7.5);
      this.tR = 0.9;
      if (this.souffle <= 0) this.essouffle = true;
    } else if ((this.tR -= dt) < 0) {
      this.souffle = min(1, this.souffle + dt / 6.5);
      if (this.souffle > 0.3) this.essouffle = false;
    }
    const pr = max(0, profondeur(this.x, this.z)),
      eau = pr > 0.1;
    this.eau = eau;
    const frein = eau ? mel(1, 0.55, doux(0.1, 0.7, pr)) : 1,
      V =
        (this.tapi ? 1.35 : this.course ? 5.4 : 2.4) *
        frein *
        (this.choc > 0 ? 0.5 : 1) *
        (this.essouffle ? 0.82 : 1) *
        (c.scan ? 0.72 : 1) *
        l;
    this.choc -= dt;
    const s = sin(this.cap),
      k = cos(this.cap),
      wx = ((s * mz - k * mx) / (l || 1)) * V,
      wz = ((k * mz + s * mx) / (l || 1)) * V,
      ac = 1 - exp(-(l ? 9 : 11) * dt);
    this.vx += (wx - this.vx) * ac;
    this.vz += (wz - this.vz) * ac;
    this.rx *= exp(-4 * dt);
    this.rz *= exp(-4 * dt);
    const ox = this.x,
      oz = this.z;
    const essai = (nx, nz) => {
      const h0 = hauteur(ox, oz),
        h1 = hauteur(nx, nz),
        d = hypot(nx - ox, nz - oz) || 1e-6;
      if (
        (h1 - h0) / d > 1.15 ||
        (profondeur(nx, nz) > 1.15 && profondeur(nx, nz) > profondeur(ox, oz)) ||
        nz < -3 ||
        nz > LONG - 4
      )
        return false;
      this.x = nx;
      this.z = nz;
      return true;
    };
    const ax = (this.vx + this.rx) * dt,
      az = (this.vz + this.rz) * dt;
    if (!essai(ox + ax, oz + az)) if (!essai(ox + ax, oz)) essai(ox, oz + az);
    pousse(this, 0.34);
    const dx = this.x - ox,
      dz = this.z - oz,
      d = hypot(dx, dz);
    this.v = vers(this.v, d / max(dt, 1e-4), 14, dt);
    if (d > 0.002) this.vCap = atan2(dx, dz);
    this.couv = couvert(this.x, this.z);
    this.y = vers(this.y, hauteur(this.x, this.z), 16, dt);
    // pas : son, balancement et bruit entendu par les bêtes
    this.dist += d;
    const lg = this.tapi ? 0.62 : this.course ? 1.28 : 0.8;
    if (this.dist > lg) {
      this.dist = 0;
      this.cote = !this.cote;
      const herbe = this.couv > 0.4,
        G = this.tapi ? 0.16 : this.course ? 0.85 : 0.42;
      let db = this.tapi ? 45 : this.course ? 70 : 58,
        quoi = this.tapi ? 'pas feutrés' : this.course ? 'course' : 'marche';
      if (eau) {
        db += this.tapi ? 4 : 7;
        quoi = 'éclaboussures';
        sons.joue('eau', { g: G * 1.3, v: 0.15 });
        J.monde.riv.userData.onde(this.x, this.z, this.course ? 0.9 : 0.45);
      } else {
        sons.joue(surSentier(this.x, this.z) ? 'boue' : 'pas', { g: G, v: 0.12 });
        if (herbe) {
          db += this.tapi ? 0 : 3;
          sons.joue('herbe', { g: G * 0.9, v: 0.2 });
        }
      }
      this.db = db;
      J.bruit(db, this.x, this.z, quoi);
    }
    if (this.v < 0.25) this.db = vers(this.db, 0, 3, dt);
    this.dbA = vers(this.dbA, this.db, this.db > this.dbA ? 14 : 2.2, dt);
    if (this.souffle < 0.45 || this.vie === 1) {
      this.tS = (this.tS ?? 0) - dt;
      if (this.tS < 0) {
        this.ins = !this.ins;
        sons.joue(this.ins ? 'souffleI' : 'souffleE', { g: mel(0.75, 0.25, this.souffle) });
        this.tS = mel(0.42, 1.0, this.souffle);
      }
    }
    if (this.vie < 3 && J.danger < 0.15) {
      this.soin += dt;
      if (this.soin > 22) {
        this.soin = 0;
        this.vie++;
        J.annonce('Tu reprends des forces', 'ok');
      }
    } else this.soin = 0;
    // caméra
    const H = this.tapi ? 0.84 : 1.66;
    this.h = vers(this.h, H - (eau ? min(0.1, pr * 0.1) : 0), 8, dt);
    const m = min(1, this.v / 2.4),
      f = this.course ? 9.6 : this.tapi ? 5.2 : 7.2;
    this.balan += dt * f * (m > 0.1 ? 1 : 0);
    const A = (this.course ? 0.052 : this.tapi ? 0.018 : 0.026) * m;
    const by = -abs(sin(this.balan)) * A * 1.6 + A,
      bx = cos(this.balan) * A * 0.8;
    this.pen = vers(this.pen, -mx * 0.014 * m + cos(this.balan) * A * 0.1, 8, dt);
    this.recul = vers(this.recul, 0, 7, dt);
    this.sec = vers(this.sec, 0, 3.4, dt);
    const S = this.sec,
      T = this.t * 31,
      resp = sin(this.t * 1.5) * 0.004;
    this.cam.position.set(
      this.x - k * bx + sin(T * 1.3) * S * 0.05,
      this.y + this.h + by + resp + sin(T) * S * 0.09,
      this.z + s * bx,
    );
    this.cam.rotation.set(
      this.tang + this.recul * 0.09 + sin(T * 1.1) * S * 0.016 + (this.hx ?? 0),
      this.cap + PI + sin(T * 0.9) * S * 0.012,
      this.pen + sin(T * 0.7) * S * 0.02 + (this.hz ?? 0),
    );
    this.hx = vers(this.hx ?? 0, 0, 5, dt);
    this.hz = vers(this.hz ?? 0, 0, 5, dt);
    this.arme.maj(dt, this, m);
    if (c.tir) this.tire();
    if (this.rech > 0 && this.rech < 0.5 && !this.cl) {
      this.cl = true;
      sons.joue('clic', { g: 0.5 });
    }
  }
  tire() {
    if (this.rech > 0) return;
    if (this.fusees <= 0) {
      sons.joue('clic', { g: 0.6 });
      this.J.annonce('Plus de fusées', 'vue');
      this.rech = 0.5;
      this.cl = true;
      return;
    }
    this.fusees--;
    this.rech = 2.0;
    this.cl = false;
    this.recul = 1;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion),
      p = this.cam.position
        .clone()
        .addScaledVector(d, 0.7)
        .add(new THREE.Vector3(0, -0.1, 0));
    this.J.lance(p, d);
    sons.joue('tir', { g: 1, r: 0.7 });
    this.J.bruit(95, this.x, this.z, 'coup de feu');
  }
  blesse(n, src, nom, recul = 3.2) {
    if (!this.vivant || this.invul > 0 || this.J.dieu) return;
    this.vie -= n;
    this.invul = 1.7;
    this.choc = 0.9;
    this.soin = 0;
    const a = atan2(this.x - src.x, this.z - src.z);
    this.rx = sin(a) * recul;
    this.rz = cos(a) * recul;
    this.sec = max(this.sec, 1.6);
    this.hx = -0.16;
    this.hz = (random() < 0.5 ? -1 : 1) * 0.2;
    this.J.touche(n);
    sons.joue('choc', { g: 1 });
    this.J.stats.blessures++;
    if (this.vie <= 0) {
      this.vivant = false;
      this.chute = 0;
      this.tueur = src;
      this.J.perdu(nom);
    } else this.J.annonce(this.vie === 1 ? 'Blessé gravement : cache-toi' : 'Blessé', 'mal');
  }
  meurt(dt) {
    if (this.J.gagne) return;
    this.chute = min(1, this.chute + dt * 1.5);
    const q = doux(0, 1, this.chute);
    this.cam.position.set(this.x, this.y + mel(this.h, 0.28, q), this.z);
    const c = this.tueur ? atan2(this.tueur.x - this.x, this.tueur.z - this.z) : this.cap;
    this.cap = angle(this.cap + angle(c - this.cap) * (1 - exp(-2.4 * dt)));
    this.cam.rotation.set(mel(this.tang, 0.3, q), this.cap + PI, q * 0.55);
    this.arme.g.visible = q < 0.5;
  }
}
function pistolet() {
  const g = new THREE.Group(),
    M = (c, r = 0.5, m = 0) => {
      const x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
      return embrume(x);
    },
    orange = M(0xa9361a, 0.55),
    noir = M(0x17191a, 0.55, 0.2),
    acier = M(0x6a6f72, 0.35, 0.8),
    gant = M(0x2c2a24, 0.85),
    cuir = M(0x3d3426, 0.9),
    manche = M(0x3a4030, 0.95);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, p = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      p.add(o);
      return o;
    },
    cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 10),
    cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
  const can = new THREE.Group();
  can.position.set(0, 0.012, -0.02);
  g.add(can);
  add(cyl(0.0245, 0.0265, 0.15), orange, 0, 0.012, -0.085, PI / 2, 0, 0, can);
  add(cyl(0.0275, 0.0275, 0.018), noir, 0, 0.012, -0.155, PI / 2, 0, 0, can);
  add(cyl(0.0195, 0.0195, 0.012), M(0x050505, 1), 0, 0.012, -0.161, PI / 2, 0, 0, can);
  add(new THREE.BoxGeometry(0.01, 0.012, 0.09), noir, 0, 0.04, -0.09, 0, 0, 0, can);
  add(new THREE.BoxGeometry(0.006, 0.012, 0.01), acier, 0, 0.049, -0.145, 0, 0, 0, can);
  add(new THREE.BoxGeometry(0.038, 0.046, 0.085), orange, 0, 0.012, 0.025);
  add(cyl(0.019, 0.019, 0.038), orange, 0, 0.018, 0.066, 0, 0, PI / 2);
  add(new THREE.BoxGeometry(0.012, 0.028, 0.018), acier, 0, 0.046, 0.07, -0.5);
  add(cap(0.0185, 0.072), noir, 0, -0.052, 0.062, 0.34);
  add(new THREE.BoxGeometry(0.028, 0.08, 0.03), noir, 0, -0.048, 0.06, 0.34);
  add(new THREE.TorusGeometry(0.021, 0.0035, 8, 16), noir, 0, -0.022, 0.018, 0, PI / 2);
  add(cap(0.0035, 0.014), acier, 0, -0.02, 0.022, 0.3);
  const main = new THREE.Group();
  main.position.set(0, -0.052, 0.062);
  main.rotation.x = 0.34;
  g.add(main);
  add(new THREE.SphereGeometry(0.036, 14, 10), gant, 0.012, 0.004, 0.022, 0, 0, 0, main).scale.set(0.92, 1.25, 0.9);
  for (let i = 0; i < 4; i++) {
    const y = 0.03 - i * 0.02;
    add(cap(0.0098 - i * 0.0005, 0.026), gant, 0.0265, y, -0.01, PI / 2 - 0.1, 0.15, 0, main);
    add(cap(0.0092 - i * 0.0005, 0.02), gant, 0.006, y - 0.002, -0.029, 0, 0, PI / 2 - 0.1, main);
  }
  add(cap(0.0105, 0.034), gant, -0.022, 0.034, 0.006, PI / 2 - 0.5, -0.25, 0, main);
  add(cap(0.0098, 0.028), gant, 0.024, 0.036, -0.03, PI / 2 - 0.05, 0.1, 0, main);
  add(cap(0.029, 0.05), cuir, 0.016, -0.03, 0.058, 1.05, 0.1, 0, main);
  add(cyl(0.04, 0.056, 0.26), manche, 0.03, -0.115, 0.185, 1.05, 0.16, 0, main);
  g.traverse((o) => {
    o.frustumCulled = false;
  });
  g.scale.setScalar(0.98);
  let t = 0;
  const P = new THREE.Vector3(),
    Rr = new THREE.Vector3();
  return {
    g,
    maj(dt, j, m) {
      t += dt;
      const c = j.course ? 1 : 0,
        b = j.balan,
        r = j.rech > 0 ? doux(2.0, 1.7, j.rech) * doux(0, 0.35, j.rech) : 0;
      P.set(
        0.175 + sin(b) * 0.01 * m,
        -0.17 - abs(cos(b)) * 0.01 * m - c * 0.05 - r * 0.05 + sin(t * 1.5) * 0.0015,
        -0.4 + j.recul * 0.07 + c * 0.03 + r * 0.05,
      );
      Rr.set(0.02 + j.recul * 0.42 - c * 0.42 + r * 0.3, 0.05 + c * 0.3 + r * 0.25, r * -0.45 + sin(b) * 0.012 * m);
      const k = 1 - exp(-13 * dt);
      g.position.lerp(P, k);
      g.rotation.x += (Rr.x - g.rotation.x) * k;
      g.rotation.y += (Rr.y - g.rotation.y) * k;
      g.rotation.z += (Rr.z - g.rotation.z) * k;
      can.rotation.x = -r * 0.95;
    },
  };
}
