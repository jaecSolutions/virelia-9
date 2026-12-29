// Les bêtes : chargement des modèles sculptés, squelettes et animation calculée (aucune animation enregistrée).
import * as THREE from './three.js';
import { U } from './brume.js';
import { borne, mel, doux, vers } from './outils.js';
const { sin, cos, PI, abs, min, max, sqrt, atan2, acos, hypot } = Math;
const dec = (s, T) => new T(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);

/* Couleur des yeux dans le noir : une par espèce, pour savoir à quoi on a affaire avant de le voir. */
export const YEUX = {
  raptor: ['#ffe03a', '#ffe98c', '#a8820e'],
  trex: ['#ff2a12', '#e8895a', '#7a2210'],
  juvenile: ['#ff8a1c', '#ffc27a', '#a04c08'],
  carnotaure: ['#b45cff', '#dcb4ff', '#5c2a96'],
  spinosaure: ['#3dff6e', '#c8ffb0', '#23803a'],
  quetz: ['#6cc8ff', '#d2efff', '#2a6694'],
  sauropode: ['#fff4dc', '#e8dcc0', '#6e6046'],
};

/* Le fichier ne contient qu'une moitié de l'animal : on reconstruit l'autre par symétrie. */
function geometrie(L, noms) {
  const P = dec(L.p, Uint16Array),
    N = dec(L.no, Int8Array),
    SI = dec(L.si, Uint8Array),
    SW = dec(L.sw, Uint8Array),
    I = L.n < 65536 ? dec(L.i, Uint16Array) : dec(L.i, Uint32Array),
    U = L.uv && dec(L.uv, Uint16Array),
    C = L.c && dec(L.c, Uint8Array),
    n = L.n;
  const p = new Float32Array(n * 6),
    no = new Float32Array(n * 6),
    si = new Uint8Array(n * 8),
    sw = new Uint8Array(n * 8),
    uv = U && new Uint16Array(n * 4),
    c = C && new Uint8Array(n * 6);
  const mir = noms.map((q) => {
    const f = q.at(-1),
      a = q.slice(0, -1);
    const j = f === 'G' ? noms.indexOf(a + 'D') : f === 'D' ? noms.indexOf(a + 'G') : -1;
    return j < 0 ? noms.indexOf(q) : j;
  });
  for (let i = 0; i < n; i++)
    for (let s = 0; s < 2; s++) {
      const k = i + s * n,
        x = L.lo[0] + (P[i * 3] / 65535) * L.ec[0],
        y = L.lo[1] + (P[i * 3 + 1] / 65535) * L.ec[1],
        z = (L.lo[2] + (P[i * 3 + 2] / 65535) * L.ec[2]) * (s ? -1 : 1);
      p[k * 3] = -z;
      p[k * 3 + 1] = y;
      p[k * 3 + 2] = x;
      no[k * 3] = (-N[i * 3 + 2] / 127) * (s ? -1 : 1);
      no[k * 3 + 1] = N[i * 3 + 1] / 127;
      no[k * 3 + 2] = N[i * 3] / 127;
      for (let j = 0; j < 4; j++) {
        si[k * 4 + j] = s ? mir[SI[i * 4 + j]] : SI[i * 4 + j];
        sw[k * 4 + j] = SW[i * 4 + j];
      }
      if (U) {
        uv[k * 2] = U[i * 2];
        uv[k * 2 + 1] = U[i * 2 + 1];
      }
      if (C) for (let j = 0; j < 3; j++) c[k * 3 + j] = C[i * 3 + j];
    }
  const m = I.length,
    id = new (n * 2 < 65536 ? Uint16Array : Uint32Array)(m * 2);
  for (let i = 0; i < m; i += 3) {
    id[i] = I[i];
    id[i + 1] = I[i + 1];
    id[i + 2] = I[i + 2];
    id[m + i] = I[i] + n;
    id[m + i + 1] = I[i + 2] + n;
    id[m + i + 2] = I[i + 1] + n;
  }
  const g = new THREE.BufferGeometry(),
    A = THREE.BufferAttribute;
  g.setAttribute('position', new A(p, 3));
  g.setAttribute('normal', new A(no, 3));
  g.setAttribute('skinIndex', new A(si, 4));
  g.setAttribute('skinWeight', new A(sw, 4, true));
  if (U) g.setAttribute('uv', new A(uv, 2, true));
  if (C) g.setAttribute('color', new A(c, 3, true));
  g.setIndex(new A(id, 1));
  return g;
}
export async function chargeBete(nom, base = 'betes/', suivi) {
  const D = await (await fetch(`${base}${nom}.json`)).json(),
    TL = new THREE.TextureLoader();
  suivi?.();
  const tex = async (f, srgb) => {
    const t = await TL.loadAsync(base + f);
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    suivi?.();
    return t;
  };
  const [map, normalMap] = await Promise.all([tex(nom + '_c.webp', true), tex(nom + '_n.webp', false)]),
    noms = D.os.map((o) => o[0]);
  D.nom = nom;
  D.noms = noms;
  D.g0 = geometrie(D.lod0, noms);
  D.g1 = geometrie(D.lod1, noms);
  delete D.lod0;
  delete D.lod1;
  {
    const g = D.g0,
      P = g.attributes.position.array,
      T = g.attributes.uv.array,
      I = g.index.array,
      W = map.image.width,
      H = map.image.height;
    let a = 0,
      b = 0;
    for (let i = 0; i < I.length / 2; i += 9) {
      const [x, y, z] = [I[i], I[i + 1], I[i + 2]],
        v = (p, q, k) => P[q * 3 + k] - P[p * 3 + k],
        e = [v(x, y, 0), v(x, y, 1), v(x, y, 2)],
        f = [v(x, z, 0), v(x, z, 1), v(x, z, 2)];
      a += hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
      const u = (p, q, k) => ((T[q * 2 + k] - T[p * 2 + k]) / 65535) * (k ? H : W);
      b += abs(u(x, y, 0) * u(x, z, 1) - u(x, z, 0) * u(x, y, 1));
    }
    D.pxm = sqrt(b / a);
    D.larg = W;
    D.haut = H;
  } // pixels de texture par mètre de peau
  D.mat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughness: 0.78,
    metalness: 0,
    normalScale: new THREE.Vector2(1.15, 1.15),
  });
  D.mat1 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  return D;
}
const gOeil = new THREE.SphereGeometry(1, 14, 10);
/* Lueur des yeux : deux disques face à la caméra, vus seulement si la bête regarde vers toi. */
function lueur(D, T, coul) {
  const [ox, oy, oz, r] = D.oeil,
    p = [],
    c = [],
    d = [],
    id = [];
  for (const s of [1, -1]) {
    const n = p.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p.push(x, y, 0);
      c.push(-oz * s - T.x, oy - T.y, ox - T.z);
      d.push(-s * 0.66, 0.05, 0.75);
    }
    id.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(),
    F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(p, 3));
  g.setAttribute('aC', F(c, 3));
  g.setAttribute('aD', F(d, 3));
  g.setIndex(id);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDens: U.uDens,
      uNuit: U.uNuit,
      uC: { value: new THREE.Color(coul) },
      uR: { value: r },
      uI: { value: 1 },
    },
    vertexShader: `
      attribute vec3 aC, aD;
      uniform float uR, uI, uDens, uNuit;
      varying vec2 vQ;
      varying float vA, vP;
      void main() {
        vQ = position.xy;
        vec4 c = modelViewMatrix * vec4(aC, 1.);
        float k = length(modelViewMatrix[0].xyz), d = length(c.xyz);
        vec3 n = normalize(mat3(modelViewMatrix) * aD);
        float f = smoothstep(-.02, .55, dot(n, -c.xyz / d));
        c.xyz *= 1. - min(.4, uR * k * 3.5 / d);
        vP = smoothstep(2.2, 8., d);
        c.xy += position.xy * max(uR * k * mix(4.0, 5.6, vP), d * .0085);
        vA = uI * f * exp(-d * uDens * .40) * mix(.05, 1., uNuit);
        gl_Position = projectionMatrix * c;
      }
    `,
    fragmentShader: `
      uniform vec3 uC;
      varying vec2 vQ;
      varying float vA, vP;
      void main() {
        float r = length(vQ);
        if (r > 1.) discard;
        float co = smoothstep(.27, .07, r) * mix(.12, 1., vP), ha = pow(max(1. - r, 0.), 2.8);
        gl_FragColor = vec4((uC * (co * 4.6 + ha * .95) + co * .9) * vA, 1.);
      }
    `,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
}
function matOeil(teinte) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#17100a';
  x.fillRect(0, 0, 128, 64);
  for (const cx of [32, 96]) {
    const g = x.createRadialGradient(cx, 32, 2, cx, 32, 24);
    g.addColorStop(0, teinte[0]);
    g.addColorStop(0.75, teinte[1]);
    g.addColorStop(1, '#120b06');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(cx, 32, 17, 25, 0, 0, 7);
    x.fill();
    x.fillStyle = '#050302';
    x.beginPath();
    x.ellipse(cx, 32, 3.6, 18, 0, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: t,
    roughness: 0.12,
    metalness: 0,
    emissive: 0xffffff,
    emissiveMap: t,
    emissiveIntensity: 0.22,
  });
}
const E = new THREE.Euler(0, 0, 0, 'YXZ');

export class Bete {
  constructor(D, { echelle = 1 } = {}) {
    const yx = YEUX[D.nom] ?? YEUX.raptor,
      iris = [yx[1], yx[2]];
    this.D = D;
    this.objet = new THREE.Group();
    this.corps = new THREE.Group();
    this.objet.add(this.corps);
    this.objet.scale.setScalar(echelle);
    this.ech = echelle;
    const os = D.os.map(([n]) => {
        const b = new THREE.Bone();
        b.name = n;
        return b;
      }),
      P = D.os.map((o) => new THREE.Vector3(-o[2][2], o[2][1], o[2][0]));
    this.repos = {};
    D.os.forEach(([n, par], i) => {
      this.repos[n] = P[i];
      if (par >= 0) {
        os[par].add(os[i]);
        os[i].position.subVectors(P[i], P[par]);
      } else os[i].position.copy(P[i]);
    });
    this.o = Object.fromEntries(os.map((b) => [b.name, b]));
    this.corps.add(os[0]);
    os[0].updateMatrixWorld(true);
    this.os = os;
    this.base = Object.fromEntries(os.map((b) => [b.name, b.position.clone()]));
    const sk = new THREE.Skeleton(os);
    this.pres = new THREE.SkinnedMesh(D.g0, D.mat);
    this.loin = new THREE.SkinnedMesh(D.g1, D.mat1);
    for (const m of [this.pres, this.loin]) {
      m.bind(sk, new THREE.Matrix4());
      m.frustumCulled = false;
      this.corps.add(m);
    }
    this.loin.visible = false;
    const mo = matOeil(iris),
      [ox, oy, oz, r] = D.oeil,
      T = this.repos.tete;
    this.yeux = mo;
    for (const s of [1, -1]) {
      const y = new THREE.Mesh(gOeil, mo);
      y.scale.setScalar(r * 1.02);
      y.position.set(-oz * s, oy, ox).sub(T);
      y.rotation.y = s > 0 ? 0 : PI;
      this.o.tete.add(y);
      (this.oeils ??= []).push(y);
    }
    this.rOeil = r * 1.02;
    this.lueur = lueur(D, T, yx[0]);
    this.o.tete.add(this.lueur);
    this.eclat = 1;
    this.tc = 1 + Math.random() * 5;
    this.cl = 0;
    this.phase = Math.random();
    this.t = Math.random() * 50;
    this.lac = 0;
    this.rg = { yaw: 0, pitch: 0 };
    this.m = 0;
    this.vit = 0;
    this.pas = null;
    const p = D.patte.map((q) => ({ x: q[0], y: q[1] }));
    this.L = p.slice(1).map((q, i) => hypot(q.x - p[i].x, q.y - p[i].y));
    this.A = p.slice(1).map((q, i) => atan2(q.y - p[i].y, q.x - p[i].x));
    this.jp = p;
    this.H = p[0].y;
    this.yBassin = this.repos.bassin.y;
    this.cou = ['cou1', 'cou2', 'cou3', 'tete'].filter((n) => this.o[n]);
    this.queue = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].filter((n) => this.o[n]);
  }
  /* paupières : un battement toutes les quelques secondes, parfois deux */
  cligne(dt) {
    if ((this.tc -= dt) < 0) {
      this.cl = 0.17;
      this.tc = Math.random() < 0.22 ? 0.28 : 2.4 + Math.random() * 5;
    }
    this.cl = max(0, this.cl - dt);
    const o = 1 - 0.92 * sin((PI * this.cl) / 0.17);
    for (const y of this.oeils) y.scale.y = this.rOeil * o;
    this.lueur.material.uniforms.uI.value = this.eclat * o * o;
    this.yeux.emissiveIntensity = mel(0.22, 1.5, U.uNuit.value) * this.eclat;
  }
  niveau(loin) {
    this.pres.visible = !loin;
    this.loin.visible = loin;
    for (const y of this.oeils) y.visible = !loin;
  }
  rot(n, x = 0, y = 0, z = 0) {
    const b = this.o[n];
    if (b) b.quaternion.setFromEuler(E.set(x, y, z));
  }
  /* Deux os dans le plan de l'animal : renvoie les angles absolus de la cuisse et de la jambe. */
  deuxOs(hx, hy, ax, ay, l1, l2, s = 1) {
    let dx = ax - hx,
      dy = ay - hy,
      d = hypot(dx, dy);
    d = borne(d, abs(l1 - l2) * 1.02, (l1 + l2) * 0.995);
    const b = atan2(dy, dx),
      c = acos(borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const t = b + s * c,
      kx = hx + cos(t) * l1,
      ky = hy + sin(t) * l1;
    return [t, atan2(ay - ky, ax - kx)];
  }

  /* ---- Bipèdes : raptor, T-Rex, carnotaure, spinosaure ---- */
  bipede(dt, e) {
    this.cligne(dt);
    // e : v (m/s), tour (rad/s), regard {yaw, pitch}, et de 0 à 1 : tapi, gueule, saut, rugit, mord, bas
    const k = this.ech,
      H = this.H,
      v = (this.vit = vers(e.v / k, this.vit, 9, dt)),
      T = (this.t += dt),
      tapi = (this.tapi = vers(e.tapi ?? 0, this.tapi ?? 0, 4, dt)),
      saut = (this.saut = vers(e.saut ?? 0, this.saut ?? 0, 14, dt)),
      rug = (this.rug = vers(e.rugit ?? 0, this.rug ?? 0, 5, dt)),
      mord = (this.mord = vers(e.mord ?? 0, this.mord ?? 0, 16, dt)),
      sol = (this.sol = vers(e.bas ?? 0, this.sol ?? 0, e.bas > 0.3 && mord > 0.1 ? 9 : 2.6, dt)); // bas : gueule au sol
    const g = 9.81,
      fr = (v * v) / (g * H),
      Lam = max(H * 0.75, 2.3 * H * Math.pow(max(fr, 0.004), 0.3)),
      cours = doux(0.35, 1.6, fr),
      marche = doux(0.05, 0.35, (v / sqrt(g * H)) * 3),
      f = v / Lam;
    this.phase = (this.phase + f * dt) % 1;
    const ph = this.phase,
      beta = mel(0.64, 0.4, cours);
    this.cours = cours;
    const deuxPi = 2 * PI,
      bob = marche * H * mel(0.018, 0.045, cours) * -cos(4 * PI * ph + mel(0, 1.0, cours)),
      souffle = sin(T * 1.7) * 0.5 + 0.5,
      baisse = H * (0.055 * cours + 0.2 * tapi + 0.13 * sol + 0.012 * souffle * (1 - marche)) - saut * H * 0.1;
    const tang = -0.02 - 0.1 * cours - 0.06 * tapi + saut * 0.36 + rug * 0.05 - mord * 0.1 - sol * 0.3,
      lacet = marche * sin(deuxPi * ph) * mel(0.055, 0.04, cours),
      roul = marche * cos(deuxPi * ph) * mel(0.035, 0.03, cours) + borne((e.tour ?? 0) * v * 0.012, -0.22, 0.22);
    const B = this.o.bassin;
    B.position.set(marche * sin(deuxPi * ph) * H * 0.015, this.yBassin + bob - baisse, 0);
    B.quaternion.setFromEuler(E.set(-tang, lacet, roul));
    const ct = cos(tang),
      st = sin(tang);
    // pattes
    const amp = beta * Lam * 0.5 * marche,
      leve = H * mel(0.12, 0.3, cours) * marche;
    for (const [c, dec, s] of [
      ['G', 0, -1],
      ['D', 0.5, 1],
    ]) {
      const p = (ph + dec) % 1;
      let x,
        y,
        am,
        orteil = 0;
      const bx = this.jp[3].x,
        by = this.jp[3].y;
      if (p < beta) {
        const u = p / beta;
        x = amp * (1 - 2 * u);
        y = 0;
        am = mel(0.1, 0.62, u * u) * marche;
        orteil = doux(0.72, 1, u) * 0.55 * marche;
        if (u < 0.5 && this.pas && !this['pose' + c]) this.pas(s, cours);
        this['pose' + c] = true;
      } else {
        this['pose' + c] = false;
        const u = (p - beta) / (1 - beta),
          w = u * u * (3 - 2 * u);
        x = amp * (-1 + 2 * w);
        y = leve * sin(PI * Math.pow(u, 0.82));
        am = mel(0.72, 0.02, w) * marche + 0.35 * sin(PI * u) * marche;
        orteil = -mel(0.9, -0.25, w) * sin(PI * min(1, u * 1.15)) * marche;
      }
      x += bx * (1 - saut) + saut * H * (0.62 + 0.1 * dec);
      y += by + saut * H * (0.4 - 0.1 * dec);
      am = mel(am, -0.75, saut);
      orteil = mel(orteil, 0.9, saut);
      // vers le repère du bassin
      const hx = this.jp[0].x,
        hy = this.jp[0].y - this.yBassin,
        X0 = x,
        Y0 = y - B.position.y,
        X = X0 * ct + Y0 * st,
        Y = -X0 * st + Y0 * ct;
      const mr = this.A[2] + PI - am - tang,
        axx = X + cos(mr) * this.L[2],
        ayy = Y + sin(mr) * this.L[2],
        [t1, t2] = this.deuxOs(hx, hy, axx, ayy, this.L[0], this.L[1], 1),
        t3 = atan2(Y - ayy, X - axx);
      const d1 = -(t1 - this.A[0]),
        d2 = -(t2 - this.A[1]),
        d3 = -(t3 - this.A[2]),
        d4 = tang + orteil;
      this.rot('cuisse' + c, d1);
      this.rot('jambe' + c, d2 - d1);
      this.rot('meta' + c, d3 - d2);
      this.rot('pied' + c, d4 - d3);
    }
    // tronc, cou, tête : la tête reste stable pendant que le corps bouge
    const tour = (this.lac = vers(borne((e.tour ?? 0) * 0.22, -0.6, 0.6), this.lac, 4, dt));
    this.rot('dos', 0.02 + tapi * 0.02, -lacet * 0.5 + tour * 0.1);
    {
      const g = 1 + 0.022 * (souffle - 0.5) * (1 + 1.4 * cours + 2 * rug);
      this.o.thorax.scale.set(g, 1 + (g - 1) * 0.7, 1);
      this.o.cou1.scale.set(1 / g, 1 / (1 + (g - 1) * 0.7), 1);
    }
    this.rot(
      'thorax',
      -0.025 * souffle * (1 - cours) + tapi * 0.04 - rug * 0.1,
      -lacet * 0.4 + tour * 0.14,
      -roul * 0.5,
    );
    const R = this.rg;
    R.yaw = vers(
      borne(e.regard?.yaw ?? sin(T * 0.37) * 0.35 + sin(T * 0.91) * 0.12, -1.5, 1.5),
      R.yaw,
      e.regard ? 6 : 2.2,
      dt,
    );
    R.pitch = vers(borne(e.regard?.pitch ?? sin(T * 0.53) * 0.06, -0.8, 0.8), R.pitch, 5, dt);
    const face = (this.face = vers(e.face ?? 0, this.face ?? 0, 5, dt)),
      n = this.cou.length,
      bas = tapi * 0.62 + cours * 0.3 + mord * 0.3 + sol * 0.95 - rug * 0.15;
    this.cou.forEach((q, i) => {
      const a = i === n - 1;
      const w = a ? 0.34 : 0.66 / (n - 1);
      this.rot(
        q,
        (a ? -(bas - sol * 0.75 * (1 - face)) * 0.78 - face * 0.16 - tang * -0.5 : bas / (n - 1)) -
          R.pitch * w +
          (a ? sin(4 * PI * ph) * 0.02 * marche : 0) +
          rug * (a ? -0.34 : 0.1),
        R.yaw * w + tour * 0.22 + (a ? 0 : lacet * -0.1),
        a ? R.yaw * 0.1 + sin(T * 0.6) * 0.03 : 0,
      );
    });
    const ouvre = max(e.gueule ?? 0, rug, mord * 0.9);
    this.gu = vers(ouvre, this.gu ?? 0, 18, dt);
    this.rot('mach', mel((-this.D.gueule * PI) / 180 - 0.115, 0.3, this.gu)); // fermée au repos
    // queue : contrepoids, retard et balancement
    this.queue.forEach((q, i) => {
      const d = i * 0.55,
        u = (i + 1) / this.queue.length;
      this.rot(
        q,
        0.012 * sin(T * 0.8 - d) +
          0.02 * cours * sin(4 * PI * ph - d) +
          (i === 0 ? tang * 0.75 + tapi * 0.1 : -tapi * 0.012) +
          rug * 0.05,
        lacet * (i === 0 ? -1.2 : 0) +
          marche * sin(deuxPi * ph - d - 0.4) * mel(0.05, 0.035, cours) +
          (1 - marche) * 0.055 * sin(T * 0.75 - d) -
          tour * 0.2 * u -
          (e.battement ?? 0) * 0.16 * sin(T * 7 - d),
      );
    });
    // bras
    for (const [c, s] of [
      ['G', 1],
      ['D', -1],
    ]) {
      const w = marche * sin(deuxPi * ph + (s > 0 ? 0 : PI)) * 0.1;
      this.rot('bras' + c, 0.1 * cours + w - saut * 0.9 - tapi * 0.15, 0, s * (saut * 0.35));
      this.rot('avant' + c, -0.25 * cours - 0.12 * tapi - saut * 0.25);
      this.rot('main' + c, 0.18 * cours + saut * 0.5 + 0.06 * sin(T * 1.3));
    }
  }
  /* ---- Quadrupède géant ---- */
  quadrupede(dt, e) {
    this.cligne(dt);
    const k = this.ech,
      v = (this.vit = vers(e.v / k, this.vit, 3, dt)),
      T = (this.t += dt),
      H = this.H,
      fr = (v * v) / (9.81 * H),
      Lam = max(1.6, 2.0 * H * Math.pow(max(fr, 0.002), 0.3)),
      marche = doux(0.02, 0.5, v),
      beta = mel(0.72, 0.56, doux(1.5, 4.5, v));
    this.phase = (this.phase + (v / Lam) * dt) % 1;
    const ph = this.phase,
      dp = 2 * PI,
      panique = (this.pan = vers(e.panique ?? 0, this.pan ?? 0, 2, dt));
    const B = this.o.bassin,
      bob = marche * 0.05 * -cos(4 * PI * ph);
    B.position.set(marche * 0.05 * sin(dp * ph), this.yBassin + bob - 0.03, 0);
    const roul = marche * 0.022 * cos(dp * ph),
      lac = marche * 0.025 * sin(dp * ph);
    B.quaternion.setFromEuler(E.set(0.006 * sin(4 * PI * ph), lac, roul));
    const amp = beta * Lam * 0.5 * marche,
      br = this.D.bras.map((q) => ({ x: q[0], y: q[1] })),
      pt = this.jp;
    const membre = (J, noms, dec, s) => {
      const p = (ph + dec) % 1;
      let x,
        y,
        a = 0;
      if (p < beta) {
        const u = p / beta;
        x = amp * (1 - 2 * u);
        y = 0;
        a = doux(0.8, 1, u) * 0.35 * marche;
        const c = noms[0];
        if (this.pas && !this['pose' + c]) this.pas(s, 0, J[0].x);
        this['pose' + c] = true;
      } else {
        this['pose' + noms[0]] = false;
        const u = (p - beta) / (1 - beta),
          w = u * u * (3 - 2 * u);
        x = amp * (-1 + 2 * w);
        y = 0.42 * marche * sin(PI * u);
        a = -0.55 * sin(PI * u) * marche;
      }
      const l1 = hypot(J[1].x - J[0].x, J[1].y - J[0].y),
        l2 = hypot(J[2].x - J[1].x, J[2].y - J[1].y),
        a1 = atan2(J[1].y - J[0].y, J[1].x - J[0].x),
        a2 = atan2(J[2].y - J[1].y, J[2].x - J[1].x),
        [t1, t2] = this.deuxOs(J[0].x, J[0].y + bob, J[2].x + x, J[2].y + y, l1, l2, J === br ? -1 : 1);
      const d1 = -(t1 - a1),
        d2 = -(t2 - a2);
      this.rot(noms[0], d1);
      this.rot(noms[1], d2 - d1);
      this.rot(noms[2], a - d2);
    };
    membre(pt, ['cuisseG', 'jambeG', 'piedG'], 0, -1);
    membre(br, ['brasG', 'avantG', 'mainG'], 0.22, -1);
    membre(pt, ['cuisseD', 'jambeD', 'piedD'], 0.5, 1);
    membre(br, ['brasD', 'avantD', 'mainD'], 0.72, 1);
    this.rot('dos', 0, -lac, -roul * 0.5);
    this.rot('thorax', 0.01 * sin(T * 0.7), -lac * 0.5);
    this.cou.forEach((q, i) => {
      const a = i === this.cou.length - 1;
      this.rot(
        q,
        0.035 * sin(T * 0.33 - i * 0.5) +
          (a ? 0.1 * sin(T * 0.21) : 0.02 * sin(4 * PI * ph - i * 0.4) * marche) -
          panique * (a ? -0.2 : 0.07),
        0.07 * sin(T * 0.19 - i * 0.45) + 0.015 * sin(dp * ph - i * 0.5) * marche,
      );
    });
    this.gu = vers(e.gueule ?? 0, this.gu ?? 0, 3, dt);
    this.rot('mach', mel((-this.D.gueule * PI) / 180 - 0.02, 0.32, this.gu));
    this.queue.forEach((q, i) =>
      this.rot(
        q,
        0.015 * sin(T * 0.5 - i * 0.6),
        0.075 * sin(T * 0.42 - i * 0.55) * (1 + panique) + marche * 0.03 * sin(dp * ph - i * 0.5),
      ),
    );
  }
  /* ---- Ailé : battement, plané et piqué ---- */
  aile(dt, e) {
    this.cligne(dt);
    const T = (this.t += dt),
      bat = (this.bat = vers(e.bat ?? 0, this.bat ?? 0, 2.5, dt)),
      pli = (this.pli = vers(e.pli ?? 0, this.pli ?? 0, 3.5, dt));
    this.phase = (this.phase + dt * mel(0.35, 1.15, bat)) % 1;
    const a = 2 * PI * this.phase,
      A = mel(0.05, 0.62, bat),
      h = 0.12 + 0.05 * sin(T * 0.9) * (1 - bat);
    if (this.pas && bat > 0.4 && this.phase < 0.12 && !this.poseA) {
      this.pas(0, 1);
      this.poseA = true;
    }
    if (this.phase > 0.3) this.poseA = false;
    const B = this.o.bassin;
    B.position.set(0, this.yBassin - sin(a) * 0.16 * bat, 0);
    B.quaternion.setFromEuler(E.set(-0.05 - 0.04 * bat * cos(a) + pli * 0.1, 0, 0));
    for (const [c, s] of [
      ['G', 1],
      ['D', -1],
    ]) {
      const z = -s;
      this.rot('aile1' + c, 0.05 * bat * cos(a), z * pli * -0.42, z * (h + A * sin(a)) * (1 - pli * 0.35));
      this.rot('aile2' + c, 0, z * pli * 0.85, z * (-0.04 + A * 0.42 * sin(a - 0.7)));
      this.rot('aile3' + c, 0.1 * bat * cos(a - 0.5), z * pli * -1.05, z * (-0.05 + A * 0.4 * sin(a - 1.2)));
      this.rot('aile4' + c, 0, z * pli * -0.15, z * (-0.03 + A * 0.22 * sin(a - 1.7)));
      this.rot('cuisse' + c, 0.05 * sin(T * 1.1));
    }
    const R = this.rg;
    R.yaw = vers(borne(e.regard?.yaw ?? sin(T * 0.5) * 0.3, -1.2, 1.2), R.yaw, 4, dt);
    R.pitch = vers(borne(e.regard?.pitch ?? -0.1, -1, 1), R.pitch, 4, dt);
    const n = this.cou.length;
    this.cou.forEach((q, i) => {
      const w = 1 / n;
      this.rot(q, -R.pitch * w + 0.03 * sin(a - i * 0.5) * bat, R.yaw * w);
    });
    this.gu = vers(e.gueule ?? 0, this.gu ?? 0, 10, dt);
    this.rot('mach', mel((-this.D.gueule * PI) / 180, 0.28, this.gu));
  }
}
