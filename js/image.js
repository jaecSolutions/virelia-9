// Dernière passe : éclat des lumières, étalonnage, vignette, grain et douleur.
import * as THREE from './three.js';
/* aces : courbe de Stephen Hill, tirée de Baking Lab (MIT, © 2016 MJP), voir CREDITS.md */
export class Image_ {
  constructor(r) {
    this.r = r;
    const o = { type: THREE.HalfFloatType, depthBuffer: true, samples: 4 };
    this.a = new THREE.WebGLRenderTarget(4, 4, o);
    const p = { type: THREE.HalfFloatType, depthBuffer: false };
    this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, p));
    this.c = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, p));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.q.frustumCulled = false;
    this.s = new THREE.Scene();
    this.s.add(this.q);
    const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      M = (f, un) =>
        new THREE.ShaderMaterial({
          vertexShader: V,
          fragmentShader: 'varying vec2 u; ' + f,
          uniforms: un,
          depthTest: false,
          depthWrite: false,
        });
    this.clair = M(
      `
        uniform sampler2D t;
        uniform vec2 p;
        void main() {
          vec3 c = vec3(0.);
          for (int i = -1; i < 2; i++)
            for (int j = -1; j < 2; j++)
              c += min(texture2D(t, u + vec2(i, j) * p * 1.5).rgb, vec3(12.));
          c /= 9.;
          float l = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(c * smoothstep(.75, 2.2, l), 1.);
        }
      `,
      { t: { value: null }, p: { value: new THREE.Vector2() } },
    );
    this.flou = M(
      `
        uniform sampler2D t;
        uniform vec2 d;
        void main() {
          vec3 c = texture2D(t, u).rgb * .227;
          c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316;
          c += (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * .0703;
          gl_FragColor = vec4(c, 1.);
        }
      `,
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    this.fin = M(
      `
        uniform sampler2D t, b1, b2;
        uniform float uE, uT, uD, uN, uV, uF;
        uniform vec2 p;
        float h(vec2 q) {
          return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
        }
        vec3 aces(vec3 x) {
          x = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * x;
          vec3 a = x * (x + .0245786) - .000090537, b = x * (.983729 * x + .4329510) + .238081;
          return clamp(
              mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0.,
              1.);
        }
        void main() {
          vec2 c = u - .5;
          float r = dot(c, c);
          vec2 q = u;
          float ab = (.0011 + uD * .006 + uF * .004) * r * 4.;
          vec3 k;
          k.r = texture2D(t, q + c * ab).r;
          k.g = texture2D(t, q).g;
          k.b = texture2D(t, q - c * ab).b;
          if (uF > .01) {
            vec3 f = vec3(0.);
            for (int i = 0; i < 8; i++) {
              float a = float(i) * .785;
              f += texture2D(t, q + vec2(cos(a), sin(a)) * uF * .010).rgb;
            }
            k = mix(k, f / 8., min(1., uF));
          }
          k += texture2D(b1, u).rgb * .34 + texture2D(b2, u).rgb * .42;
          k *= uE;
          k = aces(k * 1.15);
          float l = dot(k, vec3(.2126, .7152, .0722));
          k = mix(k, k * vec3(.93, 1.01, 1.05), 1. - smoothstep(0., .5, l));
          k = mix(vec3(l), k, 1.06);
          k *= 1. - smoothstep(.10, .62, r) * uV;
          k = mix(k, vec3(.30, .012, .008) * (.35 + l), smoothstep(.06, .46, r) * uD * .85);
          k = mix(k, vec3(l) * vec3(1.1, .86, .82), uD * .35);
          k = mix(k * 12.92, 1.055 * pow(max(k, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, k));
          k += (h(u * p + fract(uT) * 61.) - .5) * .026;
          gl_FragColor = vec4(k * (1. - uN), 1.);
        }
      `,
      {
        t: { value: null },
        b1: { value: null },
        b2: { value: null },
        uE: { value: 1.3 },
        uT: { value: 0 },
        uD: { value: 0 },
        uN: { value: 1 },
        uV: { value: 0.62 },
        uF: { value: 0 },
        p: { value: new THREE.Vector2() },
      },
    );
  }
  taille(w, h) {
    this.a.setSize(w, h);
    const a = Math.max(2, w >> 2),
      b = Math.max(2, h >> 2);
    this.b.forEach((t) => t.setSize(a, b));
    this.c.forEach((t) => t.setSize(Math.max(2, a >> 2), Math.max(2, b >> 2)));
    this.w = w;
    this.h = h;
  }
  passe(m, vers) {
    this.q.material = m;
    this.r.setRenderTarget(vers);
    this.r.render(this.s, this.cam);
  }
  rend(scene, cam) {
    const { r, a, b, c } = this;
    r.setRenderTarget(a);
    r.render(scene, cam);
    const f = (T, s) => {
      const u = this.flou.uniforms;
      for (let i = 0; i < s; i++) {
        u.t.value = T[0].texture;
        u.d.value.set(1 / T[0].width, 0);
        this.passe(this.flou, T[1]);
        u.t.value = T[1].texture;
        u.d.value.set(0, 1 / T[0].height);
        this.passe(this.flou, T[0]);
      }
    };
    this.clair.uniforms.t.value = a.texture;
    this.clair.uniforms.p.value.set(1 / this.w, 1 / this.h);
    this.passe(this.clair, b[0]);
    f(b, 1);
    this.clair.uniforms.t.value = b[0].texture;
    this.flou.uniforms.t.value = b[0].texture;
    this.flou.uniforms.d.value.set(1 / b[0].width, 0);
    this.passe(this.flou, c[0]);
    f(c, 2);
    const u = this.fin.uniforms;
    u.t.value = a.texture;
    u.b1.value = b[0].texture;
    u.b2.value = c[0].texture;
    u.p.value.set(this.w, this.h);
    this.passe(this.fin, null);
  }
}
