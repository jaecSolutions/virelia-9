// La vallée : relief, rivière, sentier, hautes herbes, arbres, rochers et poste de recherche.
import * as THREE from './three.js';
import {
  sin,
  cos,
  PI,
  abs,
  min,
  max,
  hypot,
  floor,
  borne,
  mel,
  doux,
  graine,
  bruit,
  nuage,
  bruitT,
  alea,
} from './outils.js';
import { embrume, U, GLSL } from './brume.js';
export const LONG = 440,
  EAU = -0.62;
/* grille du relief : coin, pas et nombre de points */
const X0 = -76,
  Z0 = -24,
  PASG = 0.5,
  NX = 305,
  NZ = 969;
/* pour les shaders : où lire un point (x, z) de la vallée dans les cartes du relief (tH) et de la végétation (tM) */
export const carte = (xz) =>
  `(${xz} - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${((NX - 1) * PASG).toFixed(1)}, ${((NZ - 1) * PASG).toFixed(1)})`;
export const chemin = (z) => 13 * sin(z * 0.021) + 6 * sin(z * 0.053 + 1),
  demi = (z) => 35 + 7 * sin(z * 0.017 + 2),
  riviere = (x) => 216 + 7 * sin(x * 0.055) + 3 * sin(x * 0.13 + 1);
export const ZONES = [
  { z: 0, nom: 'Lisière' },
  { z: 72, nom: 'Hautes herbes' },
  { z: 194, nom: 'Rivière' },
  { z: 240, nom: 'Bois mort' },
  { z: 332, nom: 'Lande' },
];
export const CARCASSE = { x: chemin(288) - 13, z: 290 },
  POSTE = { x: chemin(424) + 1, z: 427 };
const dRiv = (x, z) => abs(z - riviere(x)),
  dSent = (x, z) => abs(x - chemin(z));
function relief(x, z) {
  const d = abs(x - chemin(z) * 0.6),
    w = demi(z);
  let y =
    (bruit(x * 0.03, z * 0.03) - 0.5) * 1.9 +
    (bruit(x * 0.11 + 9, z * 0.11) - 0.5) * 0.6 +
    (bruit(x * 0.37, z * 0.37 + 4) - 0.5) * 0.13;
  const s = 1 - doux(0.9, 4.2, dSent(x, z));
  y = mel(y, y * 0.5 - 0.1, s);
  const c = doux(w, w + 24, d);
  y +=
    c * c * 34 * (0.7 + 0.6 * bruit(x * 0.05, z * 0.05 + 5)) +
    doux(w - 10, w, d) * 1.5 +
    doux(6, -16, z) * 15 +
    doux(LONG - 2, LONG + 16, z) * 15;
  const r = dRiv(x, z),
    gue = 1 - doux(3, 6.5, abs(x - chemin(riviere(x)))),
    k = 1 - doux(6, 12.5, r),
    lit = mel(-2.25, -0.99, gue) + (bruit(x * 0.3, z * 0.3) - 0.5) * 0.22,
    m = 1 - doux(12, 25, r);
  y = mel(y, y * 0.3 - 0.22, m * 0.85);
  y = mel(y, lit, k);
  const p = 1 - doux(6, 12, hypot(x - POSTE.x, z - POSTE.z));
  return mel(y, 0.15, p);
}
const H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = relief(X0 + i * PASG, Z0 + j * PASG);
export function hauteur(x, z) {
  let u = borne((x - X0) / PASG, 0, NX - 1.001),
    v = borne((z - Z0) / PASG, 0, NZ - 1.001);
  const i = floor(u),
    j = floor(v);
  u -= i;
  v -= j;
  const k = j * NX + i;
  return mel(mel(H[k], H[k + 1], u), mel(H[k + NX], H[k + NX + 1], u), v);
}
export const profondeur = (x, z) => EAU - hauteur(x, z);
/* R hautes herbes, G herbe courte, B roseaux, A sentier */
const poidsZone = (z) => (z < 72 ? 0.35 * doux(18, 60, z) : z < 200 ? 1 : z < 240 ? 0.5 : z < 332 ? 0.72 : 0.62);
function masque(x, z) {
  const s = dSent(x, z),
    r = dRiv(x, z),
    n = nuage(x * 0.04 + 3, z * 0.04, 3),
    w = demi(z),
    d = abs(x - chemin(z) * 0.6),
    sec = 1 - doux(11, 15, r);
  let hautes =
    doux(0.47, 0.56, n + (poidsZone(z) - 1) * 0.3) *
    doux(1.0, 2.2, s + bruit(x * 0.5, z * 0.5) * 1.1) *
    (1 - doux(w - 4, w + 6, d)) *
    (1 - sec) *
    (1 - doux(9, 5, hypot(x - CARCASSE.x, z - CARCASSE.z))) *
    (1 - doux(16, 11, hypot(x - POSTE.x, z - POSTE.z)));
  const roseaux =
    doux(6.5, 8.5, r) * (1 - doux(12, 17, r)) * doux(0.4, 0.52, nuage(x * 0.09, z * 0.09 + 8, 2)) * doux(1.6, 3.4, s);
  const courte =
      doux(0.7, 2.2, s) *
      (z < 72 ? 0.55 : z > 240 && z < 332 ? 0.55 : 0.9) *
      doux(8, 12, r) *
      (1 - doux(w + 4, w + 16, d) * 0.6),
    sent = (1 - doux(0.6, 1.9, s + (bruit(x * 0.9, z * 0.9) - 0.5) * 0.9)) * doux(9, 12, r);
  return [hautes, courte, roseaux, sent];
}
const M = new Uint8Array(NX * NZ * 4);
for (let j = 0; j < NZ; j++)
  for (let i = 0; i < NX; i++) {
    const m = masque(X0 + i * PASG, Z0 + j * PASG);
    for (let c = 0; c < 4; c++) M[(j * NX + i) * 4 + c] = m[c] * 255;
  }
const lit = (x, z, c) => {
  const i = borne(Math.round((x - X0) / PASG), 0, NX - 1),
    j = borne(Math.round((z - Z0) / PASG), 0, NZ - 1);
  return M[(j * NX + i) * 4 + c] / 255;
};
export const couvert = (x, z) => max(lit(x, z, 0), lit(x, z, 2)),
  surSentier = (x, z) => lit(x, z, 3) > 0.5;
export const texH = new THREE.DataTexture(
    new Uint16Array([...H].map(THREE.DataUtils.toHalfFloat)),
    NX,
    NZ,
    THREE.RedFormat,
    THREE.HalfFloatType,
  ),
  texM = new THREE.DataTexture(M, NX, NZ, THREE.RGBAFormat);
for (const t of [texH, texM]) {
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
}

/* ---- placements ---- */
const R = graine(77);
export const arbres = [],
  rochers = [],
  fougeres = [],
  piquets = [],
  obstacles = [];
const dansCalme = (x, z, r) => hypot(x - POSTE.x, z - POSTE.z) > r + 9 && hypot(x - CARCASSE.x, z - CARCASSE.z) > r + 5;
for (let z = -14; z < LONG + 6; z += 5)
  for (let x = -66; x < 66; x += 5) {
    const a = x + R() * 4.4,
      b = z + R() * 4.4,
      d = abs(a - chemin(b) * 0.6),
      w = demi(b),
      s = dSent(a, b),
      r = dRiv(a, b);
    if (s < 2.5 || r < 11 || !dansCalme(a, b, 0)) continue;
    let q = b < 72 ? 0.52 : b < 200 ? 0.045 : b < 240 ? 0.1 : b < 332 ? 0.26 : 0.03;
    q *= 0.5 + nuage(a * 0.05, b * 0.05 + 40, 2);
    q = max(q, doux(w - 9, w + 1, d) * 0.62);
    if (R() > q) continue;
    const mort = b > 236 && b < 336 ? R() < 0.72 : b > 190 && b < 240 ? R() < 0.6 : R() < 0.07;
    const e = mort ? 0.55 + R() * 0.55 : 0.75 + R() * 0.75;
    arbres.push({
      x: a,
      z: b,
      y: hauteur(a, b) - 0.12,
      e,
      r: 0.46 * e,
      t: mort ? 1 : 0,
      a: R() * 6.28,
      v: floor(R() * 2),
    });
  }
for (let z = 6; z < LONG; z += 8)
  for (let x = -60; x < 60; x += 8) {
    const a = x + R() * 7,
      b = z + R() * 7,
      s = dSent(a, b),
      lande = b > 332;
    if (s < 2.6 || !dansCalme(a, b, 2) || R() > (lande ? 0.4 : dRiv(a, b) < 14 ? 0.55 : 0.2)) continue;
    const e = (lande ? 0.8 : 0.4) + R() * R() * (lande ? 1.9 : 1.6);
    rochers.push({ x: a, z: b, y: hauteur(a, b) - e * 0.28, e, r: e * 0.92, a: R() * 6.28, v: floor(R() * 3) });
  }
for (let z = -4; z < LONG; z += 2.6)
  for (let x = -52; x < 52; x += 2.6) {
    const a = x + R() * 2.6,
      b = z + R() * 2.6;
    if (dSent(a, b) < 1.5 || dRiv(a, b) < 11 || !dansCalme(a, b, -3)) continue;
    const q =
      (b < 76 ? 0.5 : b > 238 && b < 334 ? 0.22 : 0.06) * doux(0.35, 0.6, nuage(a * 0.08, b * 0.08 + 70, 2)) * 1.5;
    if (R() < q) fougeres.push({ x: a, z: b, y: hauteur(a, b) - 0.03, e: 0.55 + R() * 0.75, a: R() * 6.28 });
  }
for (let k = 10; k < 420; k += 19)
  if (dRiv(chemin(k), k) > 9) {
    const z = k === 105 ? 101 : k;
    piquets.push({ x: chemin(z) + ((k / 19) & 1 ? 1.7 : -1.7), z, a: R() * 6 });
  } // celui de 105 cachait le texte de l'accueil
for (const a of arbres) obstacles.push({ x: a.x, z: a.z, r: a.r + 0.08, h: 9 });
for (const r of rochers) if (r.e > 0.62) obstacles.push({ x: r.x, z: r.z, r: r.r * 0.92, h: r.e * 1.15 });
const CP = 6,
  GR = new Map(),
  cle = (i, j) => i * 4096 + j;
for (const o of obstacles)
  for (let i = floor((o.x - o.r) / CP); i <= floor((o.x + o.r) / CP); i++)
    for (let j = floor((o.z - o.r) / CP); j <= floor((o.z + o.r) / CP); j++) {
      const k = cle(i + 64, j + 64);
      (GR.get(k) ?? GR.set(k, []).get(k)).push(o);
    }
export function* proches(x, z, r) {
  const vus = new Set();
  for (let i = floor((x - r) / CP); i <= floor((x + r) / CP); i++)
    for (let j = floor((z - r) / CP); j <= floor((z + r) / CP); j++)
      for (const o of GR.get(cle(i + 64, j + 64)) ?? [])
        if (!vus.has(o)) {
          vus.add(o);
          yield o;
        }
}
export function pousse(p, r) {
  for (const o of proches(p.x, p.z, r + 2.5)) {
    const dx = p.x - o.x,
      dz = p.z - o.z,
      d = hypot(dx, dz),
      m = o.r + r;
    if (d < m && d > 1e-4) {
      p.x = o.x + (dx / d) * m;
      p.z = o.z + (dz / d) * m;
      p.bloc = o;
    }
  }
}
export function masqueVue(ax, az, bx, bz, h = 1.4) {
  const dx = bx - ax,
    dz = bz - az,
    l = hypot(dx, dz) || 1,
    mx = (ax + bx) / 2,
    mz = (az + bz) / 2;
  for (const o of proches(mx, mz, l / 2 + 1)) {
    if (o.h < h) continue;
    const t = ((o.x - ax) * dx + (o.z - az) * dz) / (l * l);
    if (t <= 0.04 || t >= 0.96) continue;
    if (hypot(ax + dx * t - o.x, az + dz * t - o.z) < o.r * 0.9) return true;
  }
  return false;
}
export function sousArbre(x, z) {
  for (const o of proches(x, z, 3.2)) if (o.h > 8 && hypot(o.x - x, o.z - z) < 3.4) return true;
  return false;
}

/* ---- textures calculées ---- */
const S = 512;
function toile(f, srgb = false) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'),
    I = x.createImageData(S, S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const v = f(i / S, j / S),
        k = (j * S + i) * 4;
      I.data[k] = v[0] * 255;
      I.data[k + 1] = v[1] * 255;
      I.data[k + 2] = v[2] * 255;
      I.data[k + 3] = 255;
    }
  x.putImageData(I, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const fT = (u, v, p, o = 4) => {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let k = 0; k < o; k++) {
    s += a * bruitT(u * p, v * p, p);
    n += a;
    a *= 0.55;
    p *= 2;
  }
  return s / n;
};
const celT = (u, v, p) => {
  const x = u * p,
    y = v * p,
    i = floor(x),
    j = floor(y);
  let a = 9,
    b = 9;
  for (let m = -1; m < 2; m++)
    for (let n = -1; n < 2; n++) {
      const q = (((i + m) % p) + p) % p,
        r = (((j + n) % p) + p) % p,
        dx = i + m + 0.1 + 0.8 * alea(q * 3 + 11, r * 5 + 7) - x,
        dy = j + n + 0.1 + 0.8 * alea(q * 7 + 101, r * 3 + 53) - y,
        d = hypot(dx, dy);
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
  return [a, b];
};
const releve = (h, f) => {
  const at = (i, j) => h[((j + S) % S) * S + ((i + S) % S)];
  return toile((u, v) => {
    const i = Math.round(u * S),
      j = Math.round(v * S);
    return [
      borne(0.5 - (at(i + 1, j) - at(i - 1, j)) * f),
      borne(0.5 - (at(i, j + 1) - at(i, j - 1)) * f),
      borne(at(i, j)),
    ];
  });
};
const champ = (f) => {
  const h = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) h[j * S + i] = f(i / S, j / S);
  return h;
};
let gTex, gGal;
function texSol() {
  return (gTex ??= releve(
    champ((u, v) => {
      const [a] = celT(u, v, 15);
      return (
        fT(u, v, 5, 6) * 0.72 +
        fT(u + 0.3, v, 48, 2) * 0.24 +
        doux(0.3, 0.12, a) * 0.1 * alea(floor(u * 15) + 3, floor(v * 15))
      );
    }),
    4.2,
  ));
}
function texGalet() {
  return (gGal ??= releve(
    champ((u, v) => {
      const [a, b] = celT(u, v, 17),
        [c, d] = celT(u + 0.37, v + 0.11, 41),
        g = doux(0.02, 0.34, b - a),
        p = doux(0.02, 0.3, d - c);
      const q = alea(floor(a * 97), floor(b * 89)) * 0.05,
        n = fT(u, v, 7, 3);
      return borne(
        g * (1 - a * a * 0.8) * doux(0.4, 0.56, n) * 0.62 + p * (1 - g * doux(0.4, 0.56, n)) * 0.34 + n * 0.2 + q,
      );
    }),
    1.9,
  ));
}

export const texEcaille = () =>
  releve(
    champ((u, v) => {
      const [a, b] = celT(u, v, 22);
      return doux(0, 0.3, b - a) * (1 - 0.35 * a) * 0.8 + fT(u, v, 9, 3) * 0.3;
    }),
    2.4,
  );
/* ---- sol ---- */
function maillageSol() {
  const grp = new THREE.Group(),
    t = texSol(),
    mat = embrume(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 }), (s) => {
      s.uniforms.tS = { value: t };
      s.uniforms.tG = { value: texGalet() };
      s.uniforms.tM = { value: texM };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vS;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vS; uniform sampler2D tS,tM,tG; float gMouille,gBord;`,
        )
        .replace(
          '#include <map_fragment>',
          `
            vec4 m = texture2D(tM, ${carte('vS.xz')});
            vec3 a = texture2D(tS, vS.xz * .31).xyz, b = texture2D(tS, vS.zx * .073 + .37).xyz,
                 c = texture2D(tS, vS.xz * 1.7).xyz;
            float n = a.z * .55 + b.z * .45;
            vec3 terre = mix(vec3(.058, .043, .028), vec3(.128, .098, .064), n * .75 + c.z * .35),
                 mousse = mix(vec3(.030, .040, .016), vec3(.085, .092, .036), n),
                 paille = mix(vec3(.075, .066, .034), vec3(.165, .142, .078), c.z * .6 + n * .4);
            float herbe = clamp(m.g + m.r * .8, 0., 1.);
            vec3 k = mix(terre, mix(mousse, paille, smoothstep(.42, .66, b.z + m.r * .10)),
                herbe * smoothstep(.22, .55, n + herbe * .35));
            vec3 boue = mix(vec3(.050, .038, .026), vec3(.110, .086, .060), a.z * .7 + c.z * .3);
            k = mix(k, boue, m.a * smoothstep(.15, .5, n + m.a * .45));
            float bord = smoothstep(.55, -.35, vS.y - (${EAU.toFixed(2)}));
            vec3 gl = texture2D(tG, vS.xz * .36).xyz;
            vec3 galet = mix(vec3(.026, .026, .022), mix(vec3(.105, .100, .086), vec3(.165, .150, .120), b.z),
                smoothstep(.12, .70, gl.z));
            gBord = smoothstep(.35, .75, bord + (gl.z - .4) * .5);
            k = mix(k, galet, gBord);
            gMouille = max(bord, m.a * smoothstep(.55, .30, n) * .8);
            k *= mix(1., .58, gMouille);
            diffuseColor.rgb = k;
          `,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.34,gMouille);')
        .replace(
          '#include <normal_fragment_maps>',
          `
            {
              vec3 a = texture2D(tS, vS.xz * .31).xyz, c = texture2D(tS, vS.xz * 1.7).xyz;
              vec2 g = (a.xy - .5) * 1.25 + (c.xy - .5) * .75;
              g = mix(g * mix(1., .55, gMouille), (texture2D(tG, vS.xz * .36).xy - .5) * 1.5, gBord);
              vec3 w = normalize(vec3(g.x, 1., g.y));
              normal = normalize(normal + mat3(viewMatrix) * vec3(w.x, 0., w.z) * .8);
            }
          `,
        );
    });
  const L = 48;
  for (let b = 0; b < NZ - 1; b += L) {
    const nz = min(L, NZ - 1 - b),
      p = [],
      id = [],
      nn = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i < NX; i += 2) {
        const x = X0 + i * PASG,
          z = Z0 + (b + j) * PASG,
          y = H[(b + j) * NX + i],
          e = 0.5;
        p.push(x, y, z);
        const gx = (hauteur(x + e, z) - hauteur(x - e, z)) / (2 * e),
          gz = (hauteur(x, z + e) - hauteur(x, z - e)) / (2 * e),
          l = 1 / Math.hypot(gx, 1, gz);
        nn.push(-gx * l, l, -gz * l);
      }
    const W = (NX + 1) / 2;
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < W - 1; i++) {
        const a = j * W + i;
        id.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    g.setIndex(id);
    const o = new THREE.Mesh(g, mat);
    o.userData.z = Z0 + (b + nz / 2) * PASG;
    grp.add(o);
  }
  return grp;
}
function eau() {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...U,
      tS: { value: texSol() },
      tH: { value: texH },
      uOnde: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, -9)) },
    },
    vertexShader: `
      varying vec3 vP;
      void main() {
        vP = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 vP;
      uniform sampler2D tS, tH;
      uniform vec4 uOnde[4];
      ${GLSL}
      void main() {
        float h = texture2D(tH, ${carte('vP.xz')}).r;
        float pr = vP.y - h;
        if (pr < .0) discard;
        vec2 c = vec2(uT * .055, uT * .012);
        vec2 g =
            (texture2D(tS, vP.xz * .11 + c).xy - .5) * .9 + (texture2D(tS, vP.zx * .27 - c * 1.7).xy - .5) * .6;
        for (int i = 0; i < 4; i++) {
          float a = uT - uOnde[i].w;
          if (a < 0. || a > 3.5) continue;
          vec2 q = vP.xz - uOnde[i].xy;
          float r = length(q), e = r - a * 1.5;
          g += q / max(r, .1) * sin(e * 7.) * exp(-e * e * 3.) * uOnde[i].z * (1. - a / 3.5);
        }
        vec3 N = normalize(vec3(g.x * .52, 1., g.y * .52)), V = normalize(cameraPosition - vP),
             R = reflect(-V, N);
        R.y = abs(R.y);
        float f = .05 + .95 * pow(clamp(1. - dot(N, V), 0., 1.), 2.9);
        vec3 refl = coulBrume(R) + halo(vP, R, 30.) * .8;
        vec3 fond = mix(vec3(.030, .036, .026), vec3(.010, .016, .014), smoothstep(.1, 1.1, pr));
        float ec =
            smoothstep(.10, .0, pr) * (.4 + .6 * smoothstep(.42, .60, texture2D(tS, vP.xz * .7 + c * 2.).z));
        float sc = pow(max(dot(R, uSol), 0.), 60.) * .5;
        fond *= min(1., uCoul.g * 3.42);
        vec3 k = mix(fond * 1.5, refl, clamp(f, 0., 1.)) + ec * uCoul * .9 + uJour * sc;
        float al = clamp(smoothstep(.0, .26, pr) * .80 + smoothstep(.2, .9, pr) * .2 + f * .5, 0., 1.);
        gl_FragColor = vec4(brume(k, cameraPosition, vP), al);
      }
    `,
  });
  const g = new THREE.PlaneGeometry(150, 34, 1, 1).rotateX(-PI / 2);
  const o = new THREE.Mesh(g, m);
  o.position.set(0, EAU, 216);
  o.renderOrder = 2;
  let k = 0;
  o.userData.onde = (x, z, f) => {
    m.uniforms.uOnde.value[k++ % 4].set(x, z, f, U.uT.value);
  };
  return o;
}
/* ---- objets fabriqués ---- */
export const matiere = (c, r = 0.8, mt = 0, plus = {}) =>
  embrume(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, ...plus }));
export const boite = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};
const tige = (r0, r1, h, m, x = 0, y = 0, z = 0, n = 8) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  o.position.set(x, y, z);
  return o;
};
function panneau(l, w, h, f = '#1d2a26', t = '#d9d3c2') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = round2((512 * h) / w);
  const x = c.getContext('2d');
  x.fillStyle = f;
  x.fillRect(0, 0, 512, c.height);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${90 + Math.random() * 60},${50 + Math.random() * 30},30,${Math.random() * 0.16})`;
    x.fillRect(Math.random() * 512, Math.random() * c.height, Math.random() * 26, Math.random() * 5);
  }
  x.fillStyle = t;
  x.textAlign = 'center';
  l.forEach(([s, p, y]) => {
    const F = (q) => `700 ${q}px "Barlow Condensed","Arial Narrow",sans-serif`;
    x.font = F(p);
    const L = x.measureText(s).width;
    if (L > 456) x.font = F((p * 456) / L);
    x.fillText(s, 256, y);
  });
  const k = new THREE.CanvasTexture(c);
  k.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    embrume(new THREE.MeshStandardMaterial({ map: k, roughness: 0.8, side: THREE.DoubleSide })),
  );
}
const round2 = (v) => Math.max(64, Math.round(v));
function poste() {
  const g = new THREE.Group(),
    tole = matiere(0x5a615b, 0.62, 0.35),
    rouille = matiere(0x5b3a26, 0.9, 0.1),
    sombre = matiere(0x1c1f1e, 0.8),
    clair = matiere(0x8d8f86, 0.7),
    y0 = 0.75;
  g.position.set(POSTE.x, 0.15, POSTE.z);
  g.add(
    boite(6.4, 2.7, 3.2, tole, 0, y0 + 1.35, 1.4),
    boite(6.9, 0.14, 3.8, rouille, 0, y0 + 2.78, 1.4),
    boite(6.6, 0.16, 4.6, rouille, 0, y0 - 0.06, 0.8),
  );
  for (let i = 0; i < 17; i++) g.add(boite(0.07, 2.6, 0.06, clair, -3.1 + i * 0.387, y0 + 1.33, -0.22));
  for (const x of [-3, 0, 3]) for (const z of [-1.2, 2.8]) g.add(boite(0.22, 0.9, 0.22, sombre, x, 0.35, z));
  for (let i = 0; i < 4; i++) g.add(boite(1.5, 0.07, 0.34, rouille, 1.4, 0.1 + i * 0.19, -2.7 + i * 0.34));
  g.add(
    boite(1.12, 2.1, 0.1, sombre, 1.4, y0 + 1.06, -0.25),
    boite(0.98, 1.98, 0.08, matiere(0x7a4a2a, 0.7, 0.2), 1.4, y0 + 1.02, -0.31),
  );
  const vit = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.8),
    embrume(new THREE.MeshStandardMaterial({ color: 0x201808, emissive: 0xffb45a, emissiveIntensity: 2.6 })),
  );
  vit.position.set(-1.5, y0 + 1.55, -0.26);
  vit.rotation.y = PI;
  g.add(
    vit,
    boite(1.66, 0.07, 0.08, sombre, -1.5, y0 + 1.97, -0.29),
    boite(1.66, 0.07, 0.08, sombre, -1.5, y0 + 1.13, -0.29),
    boite(0.05, 0.84, 0.06, sombre, -1.5, y0 + 1.55, -0.3),
  );
  for (const [x, z] of [
    [-3.9, 2.2],
    [-3.1, 2.2],
    [-3.5, 2.95],
  ])
    g.add(tige(0.05, 0.06, 13, clair, x, 6.5, z, 6));
  for (let i = 0; i < 9; i++) {
    const b = boite(1.0, 0.035, 0.035, clair, -3.5, 1.2 + i * 1.4, 2.35);
    b.rotation.z = i & 1 ? 0.7 : -0.7;
    g.add(b);
  }
  const feu = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 8),
    embrume(new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 6 })),
  );
  feu.position.set(-3.5, 13.1, 2.4);
  g.add(feu);
  const p = panneau(
    [
      ['HELIXGEN', 118, 128],
      ['POSTE DE RECHERCHE', 52, 200],
    ],
    2.1,
    1,
  );
  p.position.set(-1.5, y0 + 2.52, -0.36);
  p.rotation.y = PI;
  p.scale.setScalar(0.82);
  g.add(p);
  for (const [x, z, s] of [
    [3.9, -1.4, 0.8],
    [4.4, -0.5, 0.62],
    [3.85, -0.55, 0.5],
  ]) {
    const b = boite(s, s, s, matiere(0x5a5136, 0.9), x, s / 2, z);
    b.rotation.y = x * 3;
    g.add(b);
  }
  const lampe = new THREE.PointLight(0xffb060, 16, 15, 1.8);
  lampe.position.set(1.4, y0 + 2.5, -1.3);
  g.add(lampe);
  obstacles.push({ x: POSTE.x, z: POSTE.z + 1.6, r: 3.0, h: 4 });
  return { g, feu, lampe, porte: { x: POSTE.x + 1.4, z: POSTE.z - 0.7 } };
}
function carcasse() {
  const g = new THREE.Group(),
    os = matiere(0xb9ab8e, 0.85),
    ch = matiere(0x4a1a14, 0.55);
  g.position.set(CARCASSE.x, hauteur(CARCASSE.x, CARCASSE.z), CARCASSE.z);
  g.rotation.y = 0.7;
  for (let i = 0; i < 9; i++)
    for (const s of [1, -1]) {
      const r = 0.95 * sin((PI * (i + 2)) / 12) + 0.15,
        c = new THREE.CatmullRomCurve3(
          [0, 0.25, 0.5, 0.75, 1].map(
            (t) => new THREE.Vector3(s * r * sin(t * 2.4), 1.0 + r * 0.78 * cos(t * 2.4) - 0.35 * t, 0),
          ),
        );
      const o = new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.035 + 0.02 * sin(i), 6), os);
      o.position.z = -1.7 + i * 0.42;
      o.rotation.y = s * 0.12;
      if ((i * 7 + (s > 0 ? 3 : 0)) % 8 !== 1) g.add(o);
    }
  for (let i = 0; i < 20; i++) {
    const v = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), os);
    v.position.set(0.05 * sin(i), 1.62 - Math.pow(abs(i - 7) / 9, 2) * 0.75, -2.9 + i * 0.36);
    v.scale.set(1, 1.5, 1);
    g.add(v);
  }
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), ch),
    P = m.geometry.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const k = 0.8 + bruit(P.getX(i) * 3 + 9, P.getZ(i) * 3) * 0.5;
    P.setXYZ(i, P.getX(i) * 0.85 * k, P.getY(i) * 0.42 * k, P.getZ(i) * 2.1 * k);
  }
  m.geometry.computeVertexNormals();
  m.position.y = 0.28;
  g.add(m);
  obstacles.push({ x: CARCASSE.x, z: CARCASSE.z, r: 1.5, h: 1 });
  return g;
}
export function batir(scene) {
  const sol = maillageSol(),
    riv = eau(),
    ps = poste();
  scene.add(sol, riv, ps.g, carcasse());
  const e = new THREE.Group(),
    bois = matiere(0x4a3b2a, 0.95);
  e.add(boite(0.13, 2.3, 0.13, bois, -1.05, 1.1, 0), boite(0.13, 2.1, 0.13, bois, 1.05, 1.0, 0.04));
  const p = panneau(
    [
      ['FOG VALLEY', 104, 118],
      ['ZONE 03  ·  ACCÈS INTERDIT', 40, 186],
      ['Restez silencieux', 36, 236],
    ],
    2.3,
    1.15,
    '#2a1c14',
    '#d8c9a4',
  );
  p.position.set(0, 1.62, -0.09);
  p.rotation.set(0, PI, 0.035);
  e.add(p);
  e.position.set(chemin(13) + 2.9, hauteur(chemin(13) + 2.9, 13), 13);
  e.rotation.y = -0.28;
  scene.add(e);
  const gp = new THREE.CylinderGeometry(0.035, 0.045, 1.15, 6).translate(0, 0.5, 0),
    gt = new THREE.CylinderGeometry(0.048, 0.048, 0.16, 8).translate(0, 0.98, 0),
    ip = new THREE.InstancedMesh(gp, bois, piquets.length),
    it = new THREE.InstancedMesh(
      gt,
      embrume(
        new THREE.MeshStandardMaterial({
          color: 0xff6a1a,
          emissive: 0xff5a10,
          emissiveIntensity: 0.55,
          roughness: 0.5,
        }),
      ),
      piquets.length,
    ),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    E = new THREE.Euler();
  piquets.forEach((k, i) => {
    m.compose(
      new THREE.Vector3(k.x, hauteur(k.x, k.z), k.z),
      q.setFromEuler(E.set(sin(k.a) * 0.12, k.a, cos(k.a) * 0.12)),
      new THREE.Vector3(1, 1, 1),
    );
    ip.setMatrixAt(i, m);
    it.setMatrixAt(i, m);
  });
  ip.frustumCulled = it.frustumCulled = false;
  scene.add(ip, it);
  return {
    sol,
    riv,
    poste: ps,
    maj(cz, t) {
      for (const c of sol.children) c.visible = abs(c.userData.z - cz) < 70;
      riv.visible = abs(cz - 216) < 62;
      const b = t % 1.6 < 0.45 ? 1 : 0.05;
      ps.feu.material.emissiveIntensity = 7 * b;
      ps.clign = b;
    },
  };
}
