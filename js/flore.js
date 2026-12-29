// Végétation : l'herbe suit le joueur (elle est calculée par la carte graphique), le reste est puisé autour de lui.
import * as THREE from './three.js';
import { sin, cos, PI, abs, min, max, hypot, floor, mel, doux, graine, bruit, bruitT, random, hz } from './outils.js';
import { embrume, U, GLSL } from './brume.js';
import { texH, texM, carte, arbres, rochers, fougeres, hauteur } from './monde.js';
export const pousseurs = Array.from({ length: 10 }, () => new THREE.Vector4(0, -999, 1, 0));
const uJ = { value: new THREE.Vector3() };
function herbe(N, R0, R1, graineN) {
  const r = graine(graineN),
    p = [],
    b = [],
    id = [],
    g = new THREE.InstancedBufferGeometry();
  for (let k = 0; k < 4; k++) {
    const y = k * 1.57 + r() * 1.2,
      o = 0.04 + r() * 0.13,
      l = r(),
      n = p.length / 3;
    for (const [x, h] of [
      [-1, 0],
      [1, 0],
      [-0.78, 0.45],
      [0.78, 0.45],
      [0, 1],
    ]) {
      p.push(x, h, l);
      b.push(y, o);
    }
    id.push(n, n + 1, n + 2, n + 2, n + 1, n + 3, n + 2, n + 3, n + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 2));
  g.setIndex(id);
  const i = new Float32Array(N * 4);
  for (let k = 0; k < N * 4; k++) i[k] = r();
  g.setAttribute('iR', new THREE.InstancedBufferAttribute(i, 4));
  g.instanceCount = N;
  const m = embrume(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), (s) => {
    Object.assign(s.uniforms, {
      uJ,
      uPous: { value: pousseurs },
      tH: { value: texH },
      tM: { value: texM },
      uR: { value: new THREE.Vector2(R0, R1) },
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `
          #include <common>
          attribute vec2 aB;
          attribute vec4 iR;
          uniform vec3 uJ;
          uniform vec4 uPous[10];
          uniform sampler2D tH, tM;
          uniform vec2 uR;
          uniform float uT;
          varying vec4 vH;
          vec3 gP;
        `,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `
          vec2 c = vec2(uR.y * 2.), w = uJ.xz + mod(iR.xy * c - uJ.xz + uR.y, c) - uR.y;
          float a = aB.x + iR.z * 6.283;
          vec2 dir = vec2(cos(a), sin(a));
          w += dir * aB.y * (1. + iR.w);
          vec2 uvG = ${carte('w')};
          vec4 m = texture2D(tM, uvG);
          float dj = distance(w, uJ.xz);
          float ht = step(iR.w * .92, m.r) * (1.02 + .62 * iR.z) * smoothstep(.12, .7, m.r),
                rs = step(iR.w, m.b * .9) * (1.35 + .75 * iR.z),
                ct = step(iR.w * .95, m.g) * (.17 + .36 * iR.z * iR.z + .10 * position.z) * (.55 + .45 * m.g);
          float h = max(max(ht, rs), ct);
          float ty = ht >= rs ? step(ct + .001, ht) : 2.;
          h *= (1. - smoothstep(uR.y * .80, uR.y * .98, dj)) *
              smoothstep(uR.x * .75, uR.x, dj + uR.x * step(uR.x, .01));
          h *= .80 + .35 * position.z;
          float g0 = texture2D(tH, uvG).r;
          vec2 pl = dir * (.10 + .34 * position.z) * h * position.y * position.y;
          float v = sin(uT * 1.25 + w.x * .33 + w.y * .23) * .5 + sin(uT * 2.9 + w.x * .9 - w.y * .6) * .22 +
              sin(uT * .45 + w.x * .07) * .5;
          pl += vec2(.8, .5) * v * (.085 * h + .012) * position.y * position.y * 1.6;
          float ec = 0.;
          for (int i = 0; i < 10; i++) {
            vec2 q = w - uPous[i].xy;
            float l = length(q), k = smoothstep(uPous[i].z, uPous[i].z * .25, l) * uPous[i].w;
            pl += q / max(l, .05) * k * h * .80 * position.y;
            ec = max(ec, k);
          }
          float lg = (ty > 1.5 ? .012 : ty > .5 ? .0105 : .0085) * (1. + .7 * iR.w) * (1. + dj * .050);
          vec2 cote = vec2(-dir.y, dir.x) * position.x * lg;
          gP = vec3(w.x + cote.x + pl.x, g0 + h * position.y * (1. - .55 * ec) - length(pl) * .22 * position.y - .02,
              w.y + cote.y + pl.y);
          if (h < .03 || m.r + m.g + m.b < .04) gP = vec3(0., -50., 0.);
          vH = vec4(position.y, ty, iR.z, h);
          vec3 objectNormal = normalize(vec3(dir.x * .32 * position.x, 1., dir.y * .32 * position.x));
        `,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed=gP;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vH;')
      .replace(
        '#include <map_fragment>',
        `
          vec3 b0 = vH.y > 1.5 ? vec3(.022, .032, .014)
              : vH.y > .5      ? vec3(.040, .037, .018)
                               : vec3(.026, .032, .012),
               b1 = vH.y > 1.5 ? vec3(.150, .172, .086)
              : vH.y > .5      ? vec3(.255, .228, .130)
                               : vec3(.130, .142, .058);
          vec3 k = mix(b0, b1, pow(max(vH.x, 0.), 1.15));
          k = mix(k, k * vec3(1.35, 1.10, .75), vH.z * .7);
          k *= .72 + .55 * vH.z;
          diffuseColor.rgb = k;
        `,
      )
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;',
      );
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}
const canevas = (w, h, f, srgb = true) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const fusion = (L) => {
  const p = [],
    n = [],
    u = [],
    c = [],
    id = [];
  let k = 0;
  for (const g of L) {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
      u.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
      const q = g.attributes.color;
      c.push(q ? q.getX(i) : 1, q ? q.getY(i) : 1, q ? q.getZ(i) : 1);
    }
    const I = g.index;
    for (let i = 0; i < I.count; i++) id.push(I.getX(i) + k);
    k += P.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(id);
  return g;
};
/* bande courbe : fronde, rameau */
function bande(pts, larg, nor) {
  const p = [],
    u = [],
    id = [],
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[max(0, i - 1)],
      b = pts[min(n - 1, i + 1)],
      t = b.clone().sub(a).normalize(),
      s = new THREE.Vector3().crossVectors(nor, t).normalize();
    for (const k of [-1, 1]) {
      p.push(pts[i].x + s.x * k * larg, pts[i].y + s.y * k * larg, pts[i].z + s.z * k * larg);
      u.push(k * 0.5 + 0.5, i / (n - 1));
    }
    if (i) {
      const q = i * 2;
      id.push(q - 2, q - 1, q, q, q - 1, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(id);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) {
    const y = abs(N.getY(i)) * 0.5 + 0.6,
      x = N.getX(i) * 0.4,
      z = N.getZ(i) * 0.4,
      l = hypot(x, y, z);
    N.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* feuillage : même lumière des deux côtés de la feuille */
const droit = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;',
  );
};
function gFougere() {
  const r = graine(5),
    L = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.399 + r() * 0.5,
      l = 0.8 + r() * 0.5,
      m = 0.55 + r() * 0.45,
      P = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      P.push(
        V(
          cos(a) * l * t * (1 - 0.12 * t),
          m * (sin(t * 2.25) * 0.95) * (0.7 + 0.3 * r()) + 0.02,
          sin(a) * l * t * (1 - 0.12 * t),
        ),
      );
    }
    L.push(bande(P, 0.135, V(-sin(a), 0, cos(a)).cross(V(cos(a), 0.3, sin(a)))));
  }
  return fusion(L);
}
function tronc(h, r0, r1, g, racines = 1, plie = 0) {
  const n = 11,
    m = 12,
    p = [],
    u = [],
    id = [];
  for (let j = 0; j <= m; j++) {
    const t = Math.pow(j / m, 1.6),
      y = t * h - 0.25,
      rr = mel(r0, r1, t) * (1 + racines * 0.9 * Math.exp(-t * h * 1.5));
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * PI,
        k =
          1 +
          (bruit(cos(a) * 2 + g, sin(a) * 2 + y * 0.5) - 0.5) * 0.34 +
          racines * Math.exp(-t * h * 1.8) * 0.38 * sin(a * 5 + g);
      p.push(cos(a) * rr * k + plie * sin(t * 2.2) * 0.5, y, sin(a) * rr * k + plie * sin(t * 1.4) * 0.4);
      u.push((i / n) * 2, y * 0.34);
    }
  }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      id.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  G.setIndex(id);
  G.computeVertexNormals();
  return G;
}
function branche(P, r0, r1) {
  const c = new THREE.CatmullRomCurve3(P),
    n = 7,
    m = 5,
    p = [],
    u = [],
    id = [],
    f = c.computeFrenetFrames(n);
  for (let i = 0; i <= n; i++) {
    const q = c.getPoint(i / n),
      r = mel(r0, r1, i / n);
    for (let k = 0; k <= m; k++) {
      const a = (k / m) * 2 * PI,
        N = f.normals[i],
        B = f.binormals[i];
      p.push(
        q.x + (N.x * cos(a) + B.x * sin(a)) * r,
        q.y + (N.y * cos(a) + B.y * sin(a)) * r,
        q.z + (N.z * cos(a) + B.z * sin(a)) * r,
      );
      u.push(k / m, i * 0.3);
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < m; k++) {
      const a = i * (m + 1) + k;
      id.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
    }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  G.setIndex(id);
  G.computeVertexNormals();
  return G;
}
function arbre(g, mort) {
  const R = graine(g),
    B = [],
    F = [],
    h = mort ? 8.5 : 20;
  B.push(tronc(h, 0.44, mort ? 0.1 : 0.2, g, 1, mort ? 0.8 : 0.25));
  if (mort)
    for (let k = 0; k < 9; k++) {
      const y = 2.2 + k * 0.66 + R() * 0.4,
        a = R() * 6.28,
        l = (1.3 + R() * 1.6) * (1 - k * 0.05),
        t = y / h,
        x0 = 0.8 * sin(t * 2.2) * 0.5,
        z0 = 0.8 * sin(t * 1.4) * 0.4,
        d = V(cos(a), 0, sin(a));
      const P = [
        V(x0, y, z0),
        V(x0, y + 0.25 + R() * 0.3, z0).addScaledVector(d, l * 0.4),
        V(x0 + R() * 0.3, y + 0.55 + R() * 0.9, z0 + R() * 0.3).addScaledVector(d, l * 0.75),
        V(x0, y + 0.5 + R() * 1.4, z0).addScaledVector(d, l),
      ];
      B.push(branche(P, 0.085 * (1.15 - t), 0.012));
      if (R() < 0.7) {
        const q = P[1].clone(),
          e = V(cos(a + 1), 0.7, sin(a + 1));
        B.push(
          branche(
            [
              q,
              q.clone().addScaledVector(e, 0.4),
              q
                .clone()
                .addScaledVector(e, 0.95)
                .add(V(0, 0.2, 0)),
            ],
            0.035,
            0.008,
          ),
        );
      }
    }
  else {
    for (let k = 0; k < 9; k++) {
      const y = 1.7 + k * 0.52 + R() * 0.5,
        a = R() * 6.28,
        l = 0.35 + R() * 0.9;
      B.push(
        branche(
          [
            V(cos(a) * 0.25, y, sin(a) * 0.25),
            V(cos(a) * (0.3 + l * 0.5), y - 0.04, sin(a) * (0.3 + l * 0.5)),
            V(cos(a) * (0.3 + l), y - 0.22 - R() * 0.2, sin(a) * (0.3 + l)),
          ],
          0.035,
          0.01,
        ),
      );
    }
    for (let k = 0; k < 34; k++) {
      const y = 3.6 + k * 0.46 + R() * 0.4,
        a = k * 2.399 + R() * 0.6,
        l = (2.1 + R() * 1.5) * (1.15 - y / 24),
        P = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        P.push(V(cos(a) * (0.2 + l * t), y + 0.35 * sin(t * 2.2) - t * t * l * 0.42, sin(a) * (0.2 + l * t)));
      }
      F.push(
        bande(
          P,
          0.62 + R() * 0.25,
          V(0, 1, 0)
            .add(V(cos(a) * 0.3, 0, sin(a) * 0.3))
            .normalize(),
        ),
      );
    }
  }
  return { bois: fusion(B), feuilles: F.length ? fusion(F) : null };
}
function rocher(g) {
  const G = new THREE.IcosahedronGeometry(1, 4),
    P = G.attributes.position,
    v = V(0, 0, 0),
    c = [],
    u = [],
    R = graine(g),
    ap = Array.from({ length: 7 }, () => [V(R() - 0.5, (R() - 0.35) * 0.9, R() - 0.5).normalize(), 0.62 + R() * 0.25]);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    let k = 1;
    for (const [d, s] of ap) {
      const t = v.dot(d);
      if (t > s) k = min(k, s / t);
    }
    k *= 0.92 + 0.22 * bruit(v.x * 2.1 + g, v.y * 2.1 + v.z * 1.7) + 0.06 * bruit(v.x * 7, v.z * 7 + v.y * 6);
    P.setXYZ(i, v.x * k * 1.12, v.y * k * 0.86, v.z * k);
  }
  const I = new THREE.BufferGeometry();
  I.setAttribute('position', P);
  I.computeVertexNormals(); // lissage : normales moyennées par position
  const mp = new Map(),
    N = I.attributes.normal,
    cl = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  for (let i = 0; i < P.count; i++) {
    const k = cl(i),
      e = mp.get(k) ?? mp.set(k, V(0, 0, 0)).get(k);
    e.x += N.getX(i);
    e.y += N.getY(i);
    e.z += N.getZ(i);
  }
  for (let i = 0; i < P.count; i++) {
    const e = mp.get(cl(i)).clone().normalize();
    N.setXYZ(i, e.x, e.y, e.z);
    const m = doux(0.35, 0.8, e.y + (bruit(P.getX(i) * 4, P.getZ(i) * 4) - 0.5) * 0.8),
      q = 0.75 + 0.5 * bruit(P.getX(i) * 5 + 3, P.getY(i) * 5);
    c.push(mel(0.17 * q, 0.075, m), mel(0.165 * q, 0.095, m), mel(0.15 * q, 0.034, m));
    u.push(P.getX(i) * 0.9 + P.getY(i) * 0.4, P.getZ(i) * 0.9 + P.getY(i) * 0.4);
  }
  I.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  I.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return I;
}

export function planter(scene, q) {
  const G = [herbe(floor(13000 * q), 0, 8.5, 1), herbe(floor(25000 * q), 7.5, 22, 2)];
  scene.add(...G);
  const ecorce = canevas(256, 512, (x, w, h) => {
    const I = x.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const n = bruitT((i / w) * 24, (j / h) * 7, 24) * 0.6 + bruitT((i / w) * 48 + 0.3, (j / h) * 16, 48) * 0.4,
          f = doux(0.3, 0.62, n),
          k = (j * w + i) * 4,
          l = 0.35 + 0.65 * f + (bruitT((i / w) * 8, (j / h) * 8, 8) - 0.5) * 0.25;
        I.data[k] = 98 * l;
        I.data[k + 1] = 84 * l;
        I.data[k + 2] = 68 * l;
        I.data[k + 3] = 255;
      }
    x.putImageData(I, 0, 0);
  });
  ecorce.wrapS = ecorce.wrapT = THREE.RepeatWrapping;
  const relE = canevas(
    256,
    512,
    (x, w, h) => {
      const n = (i, j) =>
          doux(
            0.3,
            0.62,
            bruitT((((i + w) % w) / w) * 24, (((j + h) % h) / h) * 7, 24) * 0.6 +
              bruitT((((i + w) % w) / w) * 48 + 0.3, (((j + h) % h) / h) * 16, 48) * 0.4,
          ),
        I = x.createImageData(w, h);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const k = (j * w + i) * 4;
          I.data[k] = 128 - (n(i + 1, j) - n(i - 1, j)) * 210;
          I.data[k + 1] = 128 + (n(i, j + 1) - n(i, j - 1)) * 160;
          I.data[k + 2] = 235;
          I.data[k + 3] = 255;
        }
      x.putImageData(I, 0, 0);
    },
    false,
  );
  relE.wrapS = relE.wrapT = THREE.RepeatWrapping;
  const aiguilles = canevas(256, 512, (x, w, h) => {
    const R = graine(9);
    x.lineCap = 'round';
    x.strokeStyle = '#3a3020';
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(w / 2, 0);
    x.lineTo(w / 2, h);
    x.stroke();
    for (let k = 0; k < 46; k++) {
      const y = (k / 46) * h,
        s = k & 1 ? 1 : -1,
        L = w * 0.47 * (1 - 0.55 * Math.pow(1 - y / h, 3)) * (0.6 + 0.4 * R()) * (y > h * 0.02 ? 1 : 0.4),
        X = w / 2;
      for (let j = 0; j < 26; j++) {
        const t = j / 26,
          ax = X + s * L * t,
          ay = y - t * 26 + t * t * 12,
          g = 60 + R() * 46;
        x.strokeStyle = `rgb(${g * 0.62},${g * 0.8},${g * 0.4})`;
        x.lineWidth = 2.1;
        for (const c of [-1, 1]) {
          x.beginPath();
          x.moveTo(ax, h - ay);
          x.lineTo(ax + s * (7 + R() * 5), h - ay + c * (13 + R() * 7) * (1 - t * 0.5));
          x.stroke();
        }
      }
    }
  });
  const feuille = canevas(128, 512, (x, w, h) => {
    const R = graine(3);
    x.strokeStyle = '#4d5a2a';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(w / 2, h);
    x.lineTo(w / 2, 0);
    x.stroke();
    for (let k = 0; k < 40; k++) {
      const t = k / 40,
        y = h - t * h * 0.97,
        L = w * 0.48 * sin(PI * mel(0.24, 1, t)) * (0.85 + 0.15 * R()),
        g = 74 + R() * 34;
      for (const s of [-1, 1]) {
        x.fillStyle = `rgb(${g * 0.66},${g},${g * 0.38})`;
        x.beginPath();
        x.moveTo(w / 2, y + 5);
        x.quadraticCurveTo(w / 2 + s * L * 0.5, y - 13, w / 2 + s * L, y - 13 - L * 0.22);
        x.quadraticCurveTo(w / 2 + s * L * 0.5, y + 6, w / 2, y + 7);
        x.fill();
      }
    }
  });
  const mB = embrume(new THREE.MeshStandardMaterial({ map: ecorce, normalMap: relE, roughness: 0.95 })),
    mM = embrume(new THREE.MeshStandardMaterial({ map: ecorce, normalMap: relE, roughness: 0.95, color: 0xb9b2a6 })),
    mF = embrume(
      new THREE.MeshLambertMaterial({ map: aiguilles, alphaTest: 0.42, side: THREE.DoubleSide, color: 0xb8bfa8 }),
      droit,
    ),
    mG = embrume(
      new THREE.MeshLambertMaterial({ map: feuille, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xe2e2c8 }),
      droit,
    ),
    mR = embrume(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.93,
        normalMap: relE,
        normalScale: new THREE.Vector2(0.5, 0.5),
      }),
    );
  const T = [arbre(11, 0), arbre(23, 0), arbre(31, 1), arbre(47, 1)],
    lots = [];
  const lot = (L, g, m, max_, sel, rayon, fin) => {
    const o = new THREE.InstancedMesh(g, m, max_);
    o.frustumCulled = false;
    o.count = 0;
    scene.add(o);
    lots.push({ L: L.filter(sel), o, rayon, fin });
  };
  T.forEach((a, i) => {
    const s = (k) => k.t * 2 + k.v === i;
    lot(arbres, a.bois, i > 1 ? mM : mB, 190, s, 46, 1);
    if (a.feuilles) lot(arbres, a.feuilles, mF, 190, s, 40, 1);
  });
  [1, 2, 3].forEach((g, i) => lot(rochers, rocher(g * 13), mR, 90, (k) => k.v === i, 44, 0));
  lot(fougeres, gFougere(), mG, 420, () => true, 27, 0);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    up = V(0, 1, 0),
    P = V(0, 0, 0),
    E = V(1, 1, 1);
  let der = null;
  /* nappes de brume et poussières qui flottent */
  const tn = canevas(128, 128, (x, w, h) => {
    const I = x.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const r = hypot(i / w - 0.5, j / h - 0.5) * 2,
          a =
            doux(1, 0.15, r) *
            doux(0.3, 0.75, bruit(i * 0.045, j * 0.06) * 0.65 + bruit(i * 0.12 + 5, j * 0.15) * 0.35),
          k = (j * w + i) * 4;
        I.data[k] = I.data[k + 1] = I.data[k + 2] = 255;
        I.data[k + 3] = a * 255;
      }
    x.putImageData(I, 0, 0);
  });
  const nappes = Array.from({ length: 16 }, () => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...U, t: { value: tn }, tH: { value: texH }, uA: { value: 0 } },
      vertexShader: `
        varying vec2 vU;
        varying vec3 vP;
        void main() {
          vU = uv;
          vP = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
        }
      `,
      fragmentShader: `
        varying vec2 vU;
        varying vec3 vP;
        uniform sampler2D t, tH;
        uniform float uA;
        ${GLSL}
        void main() {
          vec3 v = vP - cameraPosition;
          float d = length(v), h = texture2D(tH, ${carte('vP.xz')}).r;
          float a = texture2D(t, vU).a * uA * smoothstep(2.2, 6.5, d) * smoothstep(.0, 1.1, vP.y - h);
          vec3 c = coulBrume(v / d) * 1.10 + halo(cameraPosition, v / d, d) * .5;
          gl_FragColor = vec4(c, a);
        }
      `,
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    o.renderOrder = 5;
    o.userData = { x: 0, z: 1e5, y: 0, v: hz(0.15, 0.5), s: hz(7, 13), p: random() * 6 };
    scene.add(o);
    return o;
  });
  const np = 260,
    pp = new Float32Array(np * 3);
  for (let i = 0; i < np * 3; i++) pp[i] = random() * 14;
  const gp = new THREE.BufferGeometry();
  gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(
    gp,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...U, uJ },
      vertexShader: `
        uniform vec3 uJ;
        uniform float uT;
        varying float vA;
        void main() {
          vec3 p = position +
              vec3(sin(uT * .3 + position.y * 3.) * .6 + uT * .10, sin(uT * .22 + position.x * 2.) * .4 - uT * .03,
                  cos(uT * .27 + position.z) * .6);
          vec3 c = vec3(14., 6., 14.);
          vec3 w = uJ + mod(p - uJ + c * .5, c) - c * .5;
          vec4 m = viewMatrix * vec4(w, 1.);
          vA = smoothstep(7., 2., -m.z) * smoothstep(.3, 1.2, -m.z);
          gl_PointSize = min(26. / max(-m.z, .3), 7.);
          gl_Position = projectionMatrix * m;
        }
      `,
      fragmentShader: `
        varying float vA;
        uniform vec3 uCoul;
        void main() {
          float r = length(gl_PointCoord - .5);
          gl_FragColor = vec4(uCoul * 2.2, vA * smoothstep(.5, .1, r) * .34);
        }
      `,
    }),
  );
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  scene.add(pts);
  return {
    herbes: G,
    qualite(k) {
      G[0].geometry.instanceCount = floor(13000 * q * k);
      G[1].geometry.instanceCount = floor(25000 * q * k);
    },
    maj(p, cam, dt) {
      uJ.value.copy(p);
      if (!der || hypot(p.x - der.x, p.z - der.z) > 2.5) {
        der = { x: p.x, z: p.z };
        for (const l of lots) {
          let n = 0;
          const o = l.o,
            m = o.instanceMatrix.count;
          for (const k of l.L) {
            if (n >= m) break;
            if (abs(k.z - p.z) > l.rayon || hypot(k.x - p.x, k.z - p.z) > l.rayon) continue;
            M.compose(P.set(k.x, k.y, k.z), Q.setFromAxisAngle(up, k.a), E.setScalar(k.e));
            o.setMatrixAt(n++, M);
          }
          o.count = n;
          o.instanceMatrix.needsUpdate = true;
        }
      }
      for (const o of nappes) {
        const u = o.userData;
        u.x += u.v * dt;
        const d = hypot(u.x - p.x, u.z - p.z);
        if (d > 26) {
          const a = random() * 6.28,
            r = hz(9, 23);
          u.x = p.x + cos(a) * r;
          u.z = p.z + sin(a) * r;
          u.y = hauteur(u.x, u.z) + hz(0.4, 1.3);
          u.n = 0;
        }
        u.n = min(1, (u.n ?? 0) + dt * 0.25);
        o.position.set(u.x, u.y, u.z);
        o.scale.set(u.s, u.s * 0.34, 1);
        o.quaternion.copy(cam.quaternion);
        o.material.uniforms.uA.value = 0.3 * u.n * (1 - doux(17, 25, d)) * (0.75 + 0.25 * sin(U.uT.value * 0.2 + u.p));
      }
    },
  };
}
