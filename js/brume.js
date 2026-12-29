// La brume : un seul calcul, partagé par tous les matériaux.
// Densité selon la hauteur, nappes qui dérivent, halo des lumières.
import * as THREE from './three.js';
export const U = {
  uT: { value: 0 },
  uDens: { value: 0.085 },
  uHaut: { value: 0.075 },
  uBase: { value: 0 },
  uCoul: { value: new THREE.Color(0.255, 0.292, 0.29) },
  uJour: { value: new THREE.Color(0.62, 0.57, 0.46) },
  uSol: { value: new THREE.Vector3(-0.45, 0.28, 0.85).normalize() },
  uNuit: { value: 0 },
  uScan: { value: new THREE.Vector4(0, 0, 0, 0) },
  uScanY: { value: new THREE.Vector2(-99, 8) }, // scanner : x, z, rayon, force; hauteur du trait, finesse
  uLumP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) },
  uLumC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
};
/* Formules empruntées, détaillées dans CREDITS.md :
   bh et bn, bruit de valeur d'Inigo Quilez (MIT); halo, lumière diffusée dans la brume, d'après Miles Macklin;
   brume, brouillard selon la hauteur, d'après Inigo Quilez. */
export const GLSL = /* glsl */ `
  uniform float uT, uDens, uHaut, uBase;
  uniform vec3 uCoul, uJour, uSol;
  uniform vec4 uLumP[4];
  uniform vec3 uLumC[4];
  float bh(vec3 p) {
    p = fract(p * .3183099 + .1);
    p *= 17.;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float bn(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3. - 2. * f);
    return mix(mix(mix(bh(i), bh(i + vec3(1, 0, 0)), f.x),
                   mix(bh(i + vec3(0, 1, 0)), bh(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(bh(i + vec3(0, 0, 1)), bh(i + vec3(1, 0, 1)), f.x),
            mix(bh(i + vec3(0, 1, 1)), bh(i + vec3(1, 1, 1)), f.x), f.y),
        f.z);
  }
  vec3 coulBrume(vec3 d) {
    float s = max(dot(d, uSol), 0.);
    float h = clamp(d.y * .5 + .5, 0., 1.);
    return uCoul * mix(.66, 1.34, smoothstep(.30, .95, h)) + uJour * (pow(s, 3.) * .16 + pow(s, 14.) * .22);
  }
  vec3 halo(vec3 o, vec3 d, float t) {
    vec3 r = vec3(0.);
    for (int i = 0; i < 4; i++) {
      if (uLumP[i].w <= 0.) continue;
      vec3 q = o - uLumP[i].xyz;
      float b = dot(d, q), c = dot(q, q) + .05, s = 1. / sqrt(max(c - b * b, .02));
      float l = s * (atan((t + b) * s) - atan(b * s));
      float dm = sqrt(max(c - b * b, 0.));
      r += uLumC[i] * l * uLumP[i].w * exp(-dm * .055) * exp(-max(-b, 0.) * .035);
    }
    return r;
  }
  vec3 brume(vec3 col, vec3 o, vec3 p) {
    vec3 v = p - o;
    float t = length(v);
    vec3 d = v / max(t, 1e-4);
    float y0 = o.y - uBase, k = d.y * uHaut * t;
    float I = abs(k) < 1e-3 ? 1. : (1. - exp(-k)) / k;
    float n = bn(mix(o, p, .62) * vec3(.085, .16, .085) + vec3(uT * .045, -uT * .02, uT * .030)) * .62 +
        bn(p * vec3(.21, .34, .21) - vec3(uT * .09, uT * .03, 0.)) * .38;
    float od = uDens * t * exp(-uHaut * max(y0, -1.5)) * I * mix(.52, 1.50, n);
    float f = 1. - exp(-od - od * od * .10);
    return mix(col, coulBrume(d), f) + halo(o, d, t) * (1. - exp(-t * .16));
  }
`;
/* L'heure : 0 = fin d'après-midi, 1 = nuit. Les lumières baissent par paliers réguliers pour l'œil. */
const HJ = [
    [0.255, 0.292, 0.29],
    [0.62, 0.57, 0.46],
  ],
  HN = [
    [0.035, 0.053, 0.072],
    [0.085, 0.115, 0.155],
  ];
export function heure(n) {
  U.uNuit.value = n;
  HJ.forEach((j, i) => {
    const c = (i ? U.uJour : U.uCoul).value,
      g = (k) => j[k] * Math.pow(HN[i][k] / j[k], n);
    c.setRGB(g(0), g(1), g(2));
  });
}
const C = THREE.ShaderChunk;
C.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vPB;
#endif`;
C.fog_vertex = `#ifdef USE_FOG
vPB=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
#endif`;
C.fog_pars_fragment = `
  #ifdef USE_FOG
  varying vec3 vPB;
  ${GLSL}
  uniform vec3 fogColor;
  uniform float fogDensity;
  #endif
`;
C.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=brume(gl_FragColor.rgb,cameraPosition,vPB);
#endif`;
/* à appeler sur chaque matériau : branche les réglages communs */
export function embrume(m, plus) {
  m.fog = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    plus?.(s);
  };
  const cle = plus ? plus.toString() + (m.vertexColors ? 'c' : '') : '';
  m.customProgramCacheKey = () => cle;
  return m;
}
/* ciel : la même brume, vue à l'infini */
export function ciel() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: U,
    vertexShader: `
      varying vec3 vD;
      void main() {
        vD = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 vD;
      ${GLSL}
      void main() {
        vec3 d = normalize(vD);
        vec3 c = coulBrume(d);
        float n = bn(d * vec3(3., 6., 3.) + vec3(uT * .02, 0., uT * .013)) * .6 +
            bn(d * vec3(7., 13., 7.) - vec3(uT * .03, 0., 0.)) * .4;
        c *= mix(.90, 1.12, n);
        gl_FragColor = vec4(c + halo(cameraPosition, d, 70.), 1.);
      }
    `,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}
let n = 0;
export const lumieres = {
  vide() {
    n = 0;
    for (const p of U.uLumP.value) p.w = 0;
  },
  ajoute(p, c, force) {
    if (n > 3) return;
    U.uLumP.value[n].set(p.x, p.y, p.z, force);
    U.uLumC.value[n].set(c.r, c.g, c.b);
    n++;
  },
};
/* peau des bêtes : écailles fines de près, pluie qui ruisselle, reflet du ciel, trait du scanner */
export function peau(m, { det, rep = [1, 1], loin = false } = {}) {
  const d = { tDet: { value: det }, uDet: { value: new THREE.Vector2(rep[0], rep[1]) } };
  return embrume(m, (s) => {
    Object.assign(s.uniforms, d);
    const L = loin ? 'const float mouille=.5;' : 'float mouille;';
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      `
        #include <common>
        uniform sampler2D tDet;
        uniform vec2 uDet;
        uniform float uNuit;
        uniform vec4 uScan;
        uniform vec2 uScanY;
        ${L}
      `,
    );
    if (!loin)
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          C.normal_fragment_maps.replace(
            'mapN.xy *= normalScale;',
            `
              mapN.xy *= normalScale;
              {
                float pr = smoothstep(8., 1.6, length(vViewPosition));
                mapN.xy += (texture2D(tDet, vNormalMapUv * uDet).xy - .5) * 1.1 * pr;
              }
            `,
          ),
        )
        .replace(
          '#include <lights_physical_fragment>',
          `
            {
              vec2 q = vNormalMapUv * uDet;
              mouille =
                  smoothstep(.34, .66, bn(vec3(q * vec2(.55, .32), 3.)) * .62 + bn(vec3(q * vec2(2.3, 1.3), 7.)) * .38);
            }
            roughnessFactor = mix(.86, .40, mouille);
            diffuseColor.rgb *= mix(1.05, .80, mouille);
            #include <lights_physical_fragment>
          `,
        );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        {
          vec3 Vw = normalize(vPB - cameraPosition), Nw = normalize(normal * mat3(viewMatrix)), R = reflect(Vw, Nw);
          float fr = pow(clamp(1. - dot(Nw, -Vw), 0., 1.), 4.);
          outgoingLight += (coulBrume(R) + halo(vPB, R, 18.) * .35) * (.012 + .36 * fr) * (.35 + .65 * mouille) *
              mix(.10, 1., smoothstep(-.35, .30, R.y));
          if (uScan.w > 0.) {
            float q = length(vPB.xz - uScan.xy);
            if (q < uScan.z) {
              float y = vPB.y - uScanY.x;
              outgoingLight += vec3(.30, 1., .86) * uScan.w *
                  (exp(-abs(y) * uScanY.y) * .85 +
                      (y < 0. ? .055 + .05 * step(.5, fract(vPB.y * uScanY.y * .55)) : 0.));
            }
          }
        }
        #include <opaque_fragment>
      `,
    );
  });
}
