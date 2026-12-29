// Fusées éclairantes : vol, rebonds, lumière qui vacille, étincelles et fumée.
import * as THREE from './three.js';
import { sin, abs, min, max, hypot, mel, doux, hz, random, exp } from './outils.js';
import { hauteur, proches, EAU } from './monde.js';
import { embrume, lumieres, U, GLSL } from './brume.js';
import { sons } from './sons.js';
const nuit = (j, n) => mel(j, n, U.uNuit.value); // l'œil s'habitue au noir : la fusée est un peu moins forte la nuit
const N = 2,
  C = new THREE.Color(1, 0.2, 0.055),
  halo = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.12, 'rgba(255,190,130,.75)');
    g.addColorStop(0.4, 'rgba(255,80,30,.18)');
    g.addColorStop(1, 'rgba(255,40,10,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })(),
  fumee = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
export class Fusees {
  constructor(J) {
    this.J = J;
    this.L = J.fusees;
    this.R = Array.from({ length: N }, () => {
      const l = new THREE.PointLight(0xff4a1c, 0, 32, 1.55),
        s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: halo,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            color: new THREE.Color(5, 3.2, 2.4),
          }),
        ),
        t = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8),
          embrume(new THREE.MeshStandardMaterial({ color: 0x8a2a14, emissive: 0xff5a20, emissiveIntensity: 2 })),
        );
      s.visible = t.visible = false;
      J.scene.add(l, s, t);
      return { l, s, t, f: null };
    });
    const n = (this.n = 150),
      g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 3);
    this.c = new Float32Array(n * 4);
    this.k = Array.from({ length: n }, () => ({ v: 0 }));
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4));
    this.pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...U, t: { value: fumee }, uH: { value: 800 } },
        vertexShader: `
          attribute vec4 aC;
          varying vec4 vC;
          varying vec3 vP;
          uniform float uH;
          void main() {
            vC = aC;
            vP = position;
            vec4 m = viewMatrix * vec4(position, 1.);
            gl_PointSize = min(aC.x * uH / max(-m.z, .2), 420.);
            gl_Position = projectionMatrix * m;
          }
        `,
        fragmentShader: `
          varying vec4 vC;
          varying vec3 vP;
          uniform sampler2D t;
          ${GLSL}
          void main() {
            vec3 v = vP - cameraPosition;
            float d = length(v);
            vec4 k = texture2D(t, gl_PointCoord);
            vec3 e = vC.w > .5 ? vec3(9., 3.6, 1.2) : uCoul * 1.1 + vec3(1.5, .32, .09) * vC.z;
            float a = vC.w > .5 ? smoothstep(.5, .2, length(gl_PointCoord - .5)) * vC.y : k.a * vC.y;
            gl_FragColor = vec4(vC.w > .5 ? e : brume(e, cameraPosition, vP), a);
          }
        `,
      }),
    );
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 7;
    J.scene.add(this.pts);
    this.i = 0;
  }
  lance(p, d) {
    const f = {
      x: p.x,
      y: p.y,
      z: p.z,
      vx: d.x * 29,
      vy: d.y * 29 + 1.6,
      vz: d.z * 29,
      t: 0,
      reste: 15,
      pose: false,
      reb: 0,
    };
    this.L.push(f);
    const libre = this.R.find((r) => !r.f) ?? this.R.reduce((a, b) => (a.f.reste < b.f.reste ? a : b));
    if (libre.f) libre.f.reste = 0;
    libre.f = f;
  }
  grain(x, y, z, vx, vy, vz, r, vie, type, rouge) {
    const k = this.k[this.i++ % this.n];
    Object.assign(k, { x, y, z, vx, vy, vz, r, v: vie, V: vie, type, rouge });
  }
  maj(dt) {
    for (const f of this.L) {
      f.t += dt;
      f.reste -= dt * (f.pose ? 1 : 0.3);
      if (!f.calme) {
        f.vy -= 9.8 * dt;
        const kx = exp(-0.22 * dt);
        f.vx *= kx;
        f.vz *= kx;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        for (const o of proches(f.x, f.z, 0.6)) {
          const dx = f.x - o.x,
            dz = f.z - o.z,
            q = hypot(dx, dz);
          if (q < o.r && f.y < hauteur(o.x, o.z) + o.h && q > 0.01) {
            const nx = dx / q,
              nz = dz / q,
              vn = f.vx * nx + f.vz * nz;
            if (vn < 0) {
              f.vx -= 1.5 * vn * nx;
              f.vz -= 1.5 * vn * nz;
            }
            f.x = o.x + nx * o.r;
            f.z = o.z + nz * o.r;
            f.vx *= 0.5;
            f.vz *= 0.5;
          }
        }
        const s = max(hauteur(f.x, f.z), EAU) + 0.05;
        if (f.y < s) {
          f.y = s;
          f.pose = true;
          f.reb++;
          if (abs(f.vy) < 1.6 || f.reb > 4) f.calme = true;
          f.vy = abs(f.vy) * 0.34;
          f.vx *= 0.42;
          f.vz *= 0.42;
          if (s < EAU + 0.1) this.J.monde.riv.userData.onde(f.x, f.z, 1);
        }
      }
      if (f.reste > 0 && (f.tb = (f.tb ?? 0) - dt) < 0) {
        f.tb = 2.6;
        const d = hypot(f.x - this.J.joueur.x, f.z - this.J.joueur.z);
        if (d < 60) sons.joue('brule', { p: f, g: 0.55 * min(1, f.reste / 2), ref: 5 });
      }
    }
    for (let i = this.L.length - 1; i >= 0; i--) if (this.L[i].reste < -4) this.L.splice(i, 1);
    for (const r of this.R) {
      const f = r.f;
      if (!f || f.reste <= 0) {
        r.l.intensity = 0;
        r.s.visible = r.t.visible = false;
        r.f = null;
        continue;
      }
      const k =
        min(1, f.t * 6) * doux(0, 2.2, f.reste) * (0.82 + 0.18 * sin(f.t * 47 + sin(f.t * 23) * 3) + hz(-0.05, 0.05));
      r.l.position.set(f.x, f.y + 0.25, f.z);
      r.l.intensity = nuit(95, 62) * k;
      r.s.visible = r.t.visible = true;
      r.s.position.set(f.x, f.y + 0.06, f.z);
      r.s.scale.setScalar(0.95 * k + 0.15);
      r.t.position.set(f.x, f.y, f.z);
      r.t.rotation.set(1.3, f.t * (f.calme ? 0 : 9), 0.3);
      lumieres.ajoute(r.l.position, C, nuit(1.25, 0.66) * k);
      if (random() < dt * 55)
        this.grain(
          f.x,
          f.y + 0.05,
          f.z,
          hz(-1.6, 1.6),
          hz(0.8, 3.6),
          hz(-1.6, 1.6),
          hz(0.01, 0.022),
          hz(0.25, 0.6),
          1,
          1,
        );
      if (random() < dt * (f.pose ? 11 : 34))
        this.grain(
          f.x + hz(-0.05, 0.05),
          f.y + 0.12,
          f.z + hz(-0.05, 0.05),
          hz(-0.15, 0.15) + 0.22,
          hz(0.7, 1.3),
          hz(-0.15, 0.15),
          0.22,
          hz(2.4, 3.8),
          0,
          1,
        );
    }
    for (let i = 0; i < this.n; i++) {
      const k = this.k[i];
      if (k.v > 0) {
        k.v -= dt;
        if (k.type) k.vy -= 7 * dt;
        else {
          k.r += dt * 0.42;
          k.vy *= exp(-0.35 * dt);
          k.vx += dt * 0.06;
        }
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.z += k.vz * dt;
        const u = k.v / k.V;
        this.p.set([k.x, k.y, k.z], i * 3);
        this.c.set(
          [k.type ? k.r : k.r * 1.4, k.type ? u : 0.26 * u * min(1, (1 - u) * 6), k.type ? 1 : u * u * 0.8, k.type],
          i * 4,
        );
      } else this.c[i * 4 + 1] = 0;
    }
    this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.aC.needsUpdate = true;
  }
  vide() {
    this.L.length = 0;
    for (const r of this.R) r.f = null;
    for (const k of this.k) k.v = 0;
  }
}
