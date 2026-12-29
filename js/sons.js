// Tous les sons sont synthétisés au chargement : aucun fichier audio.
import { sin, cos, PI, abs, min, max, exp, pow, floor, borne, mel, graine, hz, un } from './outils.js';
const FS = 32000,
  TAU = 2 * PI;
let S0 = null,
  ctx,
  maitre,
  rev,
  B = {},
  boucles = {},
  vol = 0.8;
const R = graine(41);
const blanc = () => R() * 2 - 1;
/* filtre du second ordre : coefficients de l'« Audio EQ Cookbook » de Robert Bristow-Johnson */
class Bq {
  constructor(t, f, q = 0.8) {
    this.t = t;
    this.q = q;
    this.f(f);
    this.a = this.b = this.c = this.d = 0;
  }
  f(f) {
    const w = (TAU * min(f, FS * 0.45)) / FS,
      c = cos(w),
      s = sin(w) / (2 * this.q),
      n = 1 + s;
    if (this.t === 'b') {
      this.b0 = s / n;
      this.b1 = 0;
      this.b2 = -s / n;
    } else if (this.t === 'h') {
      this.b0 = (1 + c) / 2 / n;
      this.b1 = -(1 + c) / n;
      this.b2 = this.b0;
    } else {
      this.b0 = (1 - c) / 2 / n;
      this.b1 = (1 - c) / n;
      this.b2 = this.b0;
    }
    this.a1 = (-2 * c) / n;
    this.a2 = (1 - s) / n;
    return this;
  }
  p(x) {
    const y = this.b0 * x + this.b1 * this.a + this.b2 * this.b - this.a1 * this.c - this.a2 * this.d;
    this.b = this.a;
    this.a = x;
    this.d = this.c;
    this.c = y;
    return y;
  }
}
const bas = (f, q) => new Bq('l', f, q),
  bande = (f, q) => new Bq('b', f, q),
  haut = (f, q) => new Bq('h', f, q);
function rend(d, f, g = 1) {
  const n = floor(d * FS),
    a = new Float32Array(n);
  let m = 1e-6;
  for (let i = 0; i < n; i++) {
    a[i] = f(i / FS, i);
    m = max(m, abs(a[i]));
  }
  for (let i = 0; i < n; i++) {
    const t = i / FS;
    a[i] *= (g / m) * min(1, t * 400) * min(1, (d - t) * 60);
  }
  return a;
}
const env = (t, a, d, p = 1) => (t < a ? t / a : exp((-(t - a) / d) * p));
/* voix animale : impulsions glottiques, formants, souffle et rugosité */
function voix({ d, f0, amp, form, souffle = 0.3, rug = 0, rugF = 30, sat = 1.6, g = 1, sub = 0 }) {
  const F = form.map(([f, q, a]) => [bande(f, q), a, f]),
    nb = bande(form[0][0] * 1.6, 0.7);
  let ph = 0,
    p2 = 0,
    jit = 0,
    ap = 0;
  return rend(
    d,
    (t) => {
      const u = t / d;
      jit += (blanc() * 0.06 - jit) * 0.01;
      const f = f0(u, t) * (1 + jit);
      ph += f / FS;
      p2 += (f * 0.5) / FS;
      const s = ph % 1,
        imp = pow(1 - s, 3.2) * 2 - 0.5 + sub * ((p2 % 1 < 0.5 ? 1 : -1) * 0.5),
        r = 1 - rug * (0.5 + 0.5 * sin(TAU * rugF * t + 3 * sin(TAU * 3.1 * t))),
        n = blanc(),
        a = amp(u, t);
      let x = (imp * (1 - souffle) + nb.p(n) * 3.2 * souffle) * r * a,
        y = 0;
      for (const [b, k] of F) y += b.p(x) * k;
      y = y * 2.4 + x * 0.1;
      ap += (y - ap) * 0.6;
      return Math.tanh(ap * sat);
    },
    g,
  );
}
function fabrique() {
  const S = {}; // pas du joueur
  S.pas = [0, 1, 2, 3].map((k) => {
    const a = bande(1900 + k * 260, 0.6),
      b = bande(420, 0.8),
      c = bas(120);
    return rend(
      0.34,
      (t) =>
        a.p(blanc()) * (env(t, 0.02, 0.05) + 0.6 * env(max(0, t - 0.09), 0.015, 0.05) * (t > 0.09)) * 0.8 +
        b.p(blanc()) * env(t, 0.004, 0.035) * 1.1 +
        c.p(blanc()) * env(t, 0.003, 0.05) * 5,
      0.5,
    );
  });
  S.boue = [0, 1, 2].map((k) => {
    const a = bande(760 + k * 160, 1.2),
      b = bas(180),
      h = bande(2600, 0.8);
    return rend(
      0.36,
      (t) =>
        a.p(blanc()) * env(t, 0.012, 0.06) +
        b.p(blanc()) * env(t, 0.003, 0.05) * 5 +
        h.p(blanc()) * env(max(0, t - 0.12), 0.02, 0.05) * (t > 0.12) * 0.4,
      0.55,
    );
  });
  S.eau = [0, 1, 2].map((k) => {
    const a = bande(900, 0.7),
      h = bande(3400, 0.6);
    let p = 0;
    return rend(
      0.75,
      (t) => {
        a.f(500 + 1600 * exp(-t * 6));
        p += (260 + 520 * t + k * 60) / FS;
        return (
          a.p(blanc()) * env(t, 0.02, 0.16) * 1.6 +
          h.p(blanc()) * env(t, 0.05, 0.14) * 0.8 +
          sin(TAU * p) * env(max(0, t - 0.16), 0.02, 0.07) * (t > 0.16) * 0.1
        );
      },
      0.7,
    );
  });
  S.herbe = [0, 1].map((k) => {
    const a = bande(4200 - k * 700, 0.5),
      b = haut(2200);
    return rend(
      0.6,
      (t) =>
        b.p(a.p(blanc())) * (0.5 + 0.5 * sin(TAU * (9 + k * 3) * t + 4 * sin(TAU * 2.3 * t))) * sin((PI * t) / 0.6),
      0.5,
    );
  });
  // raptor
  S.appel = [0, 1, 2].map((k) => {
    const n = 2 + (k % 2),
      T = 0.2 + k * 0.02;
    return voix({
      d: n * T + 0.12,
      f0: (u, t) => {
        const q = (t % T) / T;
        return (780 - k * 90) * (1.25 - 0.62 * q) * (1 + 0.1 * sin(TAU * 34 * t));
      },
      amp: (u, t) => {
        const q = (t % T) / T;
        return floor(t / T) < n ? pow(sin(PI * min(1, q * 1.25)), 0.7) * (q < 0.8) : 0;
      },
      form: [
        [1150, 3, 1],
        [2300, 4, 0.7],
        [3500, 5, 0.3],
      ],
      souffle: 0.22,
      rug: 0.6,
      rugF: 38,
      sat: 1.4,
      g: 0.75,
    });
  });
  S.aboie = [0, 1].map((k) =>
    voix({
      d: 0.34,
      f0: (u) => (430 - k * 50) * (1.5 - 0.8 * u),
      amp: (u) => pow(sin(PI * pow(u, 0.45)), 1.4),
      form: [
        [720, 2.4, 1],
        [1500, 3, 0.8],
        [2700, 4, 0.4],
      ],
      souffle: 0.42,
      rug: 0.55,
      rugF: 52,
      sat: 2.6,
      g: 0.9,
      sub: 0.5,
    }),
  );
  S.cri = [0, 1].map((k) =>
    voix({
      d: 1.15,
      f0: (u) => (880 + k * 110) * (0.75 + 0.75 * sin(PI * pow(u, 0.6))) * (1 + 0.05 * sin(TAU * 21 * u)),
      amp: (u) => pow(sin(PI * pow(u, 0.5)), 0.8),
      form: [
        [1500, 2.4, 1],
        [2700, 3, 0.9],
        [4100, 4, 0.5],
      ],
      souffle: 0.34,
      rug: 0.75,
      rugF: 61,
      sat: 3.2,
      g: 1,
      sub: 0.7,
    }),
  );
  S.gronde = [0, 1].map((k) =>
    voix({
      d: 1.5,
      f0: (u, t) => 27 + 7 * sin(TAU * 1.3 * t) + k * 5,
      amp: (u) => pow(sin(PI * u), 0.6),
      form: [
        [230, 2, 1],
        [610, 3, 0.7],
        [1400, 3, 0.25],
      ],
      souffle: 0.16,
      rug: 0.2,
      rugF: 9,
      sat: 2.2,
      g: 0.7,
    }),
  );
  S.siffle = [0].map(() => {
    const a = bande(3600, 0.6),
      b = bande(6200, 0.8);
    return rend(
      1.1,
      (t) =>
        (a.p(blanc()) + b.p(blanc()) * 0.7) * pow(sin(PI * min(1, t / 1.1)), 0.5) * (0.7 + 0.3 * sin(TAU * 26 * t)),
      0.5,
    );
  });
  S.piaille = voix({
    d: 0.55,
    f0: (u, t) => 1250 * (1 + 0.3 * sin(TAU * 7 * t)) * (1.1 - 0.3 * u),
    amp: (u) => sin(PI * pow(u, 0.7)),
    form: [
      [1900, 3, 1],
      [3300, 4, 0.7],
    ],
    souffle: 0.2,
    rug: 0.5,
    rugF: 44,
    sat: 1.6,
    g: 0.8,
  });
  // T-Rex adulte et juvénile
  S.rugit = voix({
    d: 3.2,
    f0: (u, t) => (62 + 74 * sin(PI * pow(u, 0.42)) - 14 * u) * (1 + 0.03 * sin(TAU * 6.5 * t)),
    amp: (u) => pow(sin(PI * pow(u, 0.4)), 0.55),
    form: [
      [190, 1.6, 1.2],
      [480, 2, 1.1],
      [980, 2.4, 0.8],
      [2100, 3, 0.45],
    ],
    souffle: 0.34,
    rug: 0.55,
    rugF: 27,
    sat: 3.6,
    g: 1,
    sub: 1.1,
  });
  S.renacle = voix({
    d: 0.8,
    f0: (u) => 70 - 22 * u,
    amp: (u) => sin(PI * pow(u, 0.35)),
    form: [
      [260, 1.4, 1],
      [720, 2, 0.7],
      [1700, 2, 0.4],
    ],
    souffle: 0.72,
    rug: 0.3,
    rugF: 33,
    sat: 2,
    g: 0.85,
    sub: 0.6,
  });
  S.jeune = voix({
    d: 1.5,
    f0: (u, t) => (320 + 300 * sin(PI * pow(u, 0.5))) * (1 + 0.05 * sin(TAU * 13 * t)),
    amp: (u) => pow(sin(PI * pow(u, 0.5)), 0.6),
    form: [
      [820, 2, 1],
      [1700, 3, 0.9],
      [3000, 3, 0.5],
    ],
    souffle: 0.3,
    rug: 0.6,
    rugF: 41,
    sat: 2.8,
    g: 0.95,
    sub: 0.7,
  });
  S.carno = voix({
    d: 1.7,
    f0: (u) => 120 + 130 * sin(PI * pow(u, 0.35)) - 40 * u,
    amp: (u) => pow(sin(PI * pow(u, 0.36)), 0.6),
    form: [
      [340, 1.8, 1.1],
      [820, 2.2, 1],
      [1750, 3, 0.6],
    ],
    souffle: 0.36,
    rug: 0.7,
    rugF: 36,
    sat: 3.4,
    g: 1,
    sub: 0.9,
  });
  S.spino = voix({
    d: 2.6,
    f0: (u, t) => (48 + 38 * sin(PI * pow(u, 0.5))) * (1 + 0.06 * sin(TAU * 4 * t)),
    amp: (u) => pow(sin(PI * pow(u, 0.55)), 0.7),
    form: [
      [150, 1.6, 1.3],
      [390, 2, 1],
      [1250, 2.4, 0.5],
    ],
    souffle: 0.42,
    rug: 0.5,
    rugF: 17,
    sat: 3,
    g: 1,
    sub: 1,
  });
  S.quetz = voix({
    d: 1.4,
    f0: (u, t) => (980 - 420 * u) * (1 + 0.12 * sin(TAU * 27 * t)),
    amp: (u) => pow(sin(PI * pow(u, 0.35)), 0.7),
    form: [
      [1300, 2.4, 1],
      [2500, 3, 0.8],
      [4200, 4, 0.4],
    ],
    souffle: 0.3,
    rug: 0.72,
    rugF: 27,
    sat: 2.6,
    g: 0.9,
    sub: 0.6,
  });
  S.sauro = [0, 1].map((k) =>
    voix({
      d: 4.4,
      f0: (u, t) => (58 + k * 13) * (1 + 0.55 * sin(PI * pow(u, 0.7))) * (1 + 0.012 * sin(TAU * 4.6 * t)),
      amp: (u) => pow(sin(PI * u), 0.8),
      form: [
        [170, 2.2, 1.2],
        [420, 3, 0.8],
        [900, 4, 0.25],
      ],
      souffle: 0.1,
      rug: 0.1,
      rugF: 11,
      sat: 1.4,
      g: 0.95,
    }),
  );
  S.lourd = [0, 1].map((k) => {
    const c = bas(95, 1),
      d = bande(420, 0.7);
    let p = 0;
    return rend(
      0.9,
      (t) => {
        p += ((46 - k * 5) * (1 - 0.25 * t)) / FS;
        return (
          sin(TAU * p) * env(t, 0.012, 0.17) * 1.3 +
          c.p(blanc()) * env(t, 0.006, 0.12) * 6 +
          d.p(blanc()) * env(t, 0.02, 0.1) * 0.45
        );
      },
      1,
    );
  });
  S.pasBete = [0, 1].map((k) => {
    const c = bas(210),
      d = bande(1500 + k * 300, 0.7);
    return rend(0.26, (t) => c.p(blanc()) * env(t, 0.004, 0.045) * 5 + d.p(blanc()) * env(t, 0.012, 0.05) * 0.8, 0.7);
  });
  S.ailes = (() => {
    const c = bas(330, 0.7),
      h = bande(1200, 0.5);
    return rend(0.8, (t) => (c.p(blanc()) * 3.2 + h.p(blanc()) * 0.4) * pow(sin(PI * min(1, t / 0.8)), 1.6), 0.9);
  })();
  // pistolet de détresse
  S.tir = (() => {
    const c = bas(500),
      h = haut(1400),
      b = bande(2400, 0.5);
    let p = 0;
    return rend(
      1.5,
      (t) => {
        p += (150 * exp(-t * 16) + 38) / FS;
        b.f(3200 * exp(-t * 1.5) + 500);
        return (
          Math.tanh(
            (sin(TAU * p) * env(t, 0.002, 0.07) * 1.5 +
              c.p(blanc()) * env(t, 0.001, 0.06) * 4 +
              h.p(blanc()) * env(t, 0.001, 0.03) * 1.2) *
              1.6,
          ) *
            0.8 +
          b.p(blanc()) * env(max(0, t - 0.03), 0.03, 0.45) * 1.1
        );
      },
      1,
    );
  })();
  S.clic = rend(
    0.12,
    (t) => bandeC.p(blanc()) * env(t, 0.001, 0.008) + (t > 0.05 ? bandeC2.p(blanc()) * env(t - 0.05, 0.001, 0.01) : 0),
    0.5,
  );
  S.brule = (() => {
    const h = haut(900),
      b = bande(3000, 0.4),
      r = bas(9);
    return rend(
      3,
      () => (b.p(blanc()) * 0.8 + h.p(blanc()) * 0.35) * (0.7 + r.p(blanc()) * 7) + (R() < 0.0016 ? blanc() * 3 : 0),
      0.6,
    );
  })();
  // joueur
  S.coeur = (() => {
    let p = 0;
    return rend(
      0.5,
      (t) => {
        const q = t < 0.2 ? t : t - 0.2;
        p += (62 - 60 * q) / FS;
        return sin(TAU * p) * env(q, 0.012, 0.045) * (t < 0.2 ? 1 : 0.7);
      },
      0.9,
    );
  })();
  S.souffleI = (() => {
    const a = bande(1500, 1.1),
      b = bande(2900, 1.4);
    return rend(0.55, (t) => (a.p(blanc()) + b.p(blanc()) * 0.6) * pow(sin((PI * t) / 0.55), 1.3), 0.45);
  })();
  S.souffleE = (() => {
    const a = bande(900, 1),
      b = bande(2100, 1.3);
    return rend(0.6, (t) => (a.p(blanc()) + b.p(blanc()) * 0.4) * pow(sin(PI * pow(t / 0.6, 0.7)), 1.4), 0.5);
  })();
  S.choc = (() => {
    const c = bas(260),
      h = bande(1800, 0.6);
    return rend(
      0.6,
      (t) =>
        Math.tanh(c.p(blanc()) * env(t, 0.002, 0.07) * 14) * 0.8 +
        h.p(blanc()) * (env(t, 0.003, 0.05) + 0.6 * env(max(0, t - 0.1), 0.03, 0.1) * (t > 0.1)) * 1.4,
      1,
    );
  })();
  S.bip = rend(
    0.22,
    (t) =>
      sin(TAU * 1480 * t) * (t < 0.08 || (t > 0.12 && t < 0.2) ? 1 : 0) * 0.6 + sin(TAU * 2960 * t) * 0.1 * (t < 0.08),
    0.35,
  );
  S.tic = rend(
    0.05,
    (t) => sin(TAU * 2350 * t) * env(t, 0.002, 0.012) + sin(TAU * 4700 * t) * env(t, 0.001, 0.006) * 0.3,
    0.5,
  );
  S.fiche = rend(
    0.9,
    (t) =>
      [
        [0, 880],
        [0.09, 1174.7],
        [0.18, 1568],
      ].reduce(
        (s, [d, f]) =>
          s + (t > d ? (sin(TAU * f * (t - d)) + 0.35 * sin(TAU * f * 2 * (t - d))) * env(t - d, 0.004, 0.2) : 0),
        0,
      ),
    0.55,
  );
  S.porte = (() => {
    const c = bas(420),
      b = bande(900, 8);
    return rend(
      1.3,
      (t) => c.p(blanc()) * env(t, 0.004, 0.1) * 4 + b.p(blanc()) * env(max(0, t - 0.1), 0.1, 0.4) * 1.5,
      0.9,
    );
  })();
  // boucles : vent, eau, bourdonnement, tension
  const boucle = (d, f, g) => {
    const n = floor(d * FS),
      x = floor(FS * 1.2),
      a = rend(d + 1.2, f, g),
      o = new Float32Array(n);
    for (let i = 0; i < n; i++) o[i] = i < x ? a[i] * Math.sqrt(i / x) + a[n + i] * Math.sqrt(1 - i / x) : a[i];
    return o;
  };
  {
    const a = bande(320, 0.5),
      b = bande(760, 0.9),
      c = bas(160);
    S.vent = boucle(
      12,
      (t) => {
        a.f(300 + 130 * sin((TAU * t) / 6) + 60 * sin((TAU * t) / 2.4));
        b.f(820 + 260 * sin((TAU * t) / 4));
        return (
          a.p(blanc()) * (1.1 + 0.5 * sin((TAU * t) / 6)) +
          b.p(blanc()) * 0.3 * (0.6 + 0.4 * sin((TAU * t) / 3)) +
          c.p(blanc()) * 0.9
        );
      },
      0.55,
    );
  }
  {
    const a = bande(900, 0.5),
      b = bande(2600, 0.5),
      c = bas(5);
    S.riviere = boucle(6, () => (a.p(blanc()) + b.p(blanc()) * 0.45) * (0.8 + c.p(blanc()) * 9), 0.5);
  }
  {
    let p = 0,
      q = 0;
    const b = bande(1900, 3);
    S.poste = boucle(
      4,
      () => {
        p += 60 / FS;
        q += 119.6 / FS;
        return Math.tanh(sin(TAU * p) * 1.6) * 0.6 + sin(TAU * q) * 0.35 + b.p(blanc()) * 0.05;
      },
      0.5,
    );
  }
  {
    let a = 0,
      b = 0,
      c = 0;
    const n = bas(240);
    S.tension = boucle(
      8,
      (t) => {
        a += 41.2 / FS;
        b += 43.65 / FS;
        c += (61.7 + 0.6 * sin((TAU * t) / 4)) / FS;
        return (
          (sin(TAU * a) + sin(TAU * b) * 0.8 + sin(TAU * c) * 0.5) * (0.75 + 0.25 * sin((TAU * t) / 2)) +
          n.p(blanc()) * 0.7
        );
      },
      0.6,
    );
  }
  return S;
}
const bandeC = bande(2600, 2),
  bandeC2 = bande(1700, 2);
export const sons = {
  pret: false,
  prepare() {
    S0 ??= fabrique();
  },
  async demarre() {
    if (ctx) {
      if (ctx.state !== 'running') await ctx.resume?.();
      return;
    }
    ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
    maitre = ctx.createGain();
    maitre.gain.value = vol;
    const cp = ctx.createDynamicsCompressor();
    cp.threshold.value = -14;
    cp.ratio.value = 5;
    maitre.connect(cp).connect(ctx.destination);
    rev = ctx.createConvolver();
    const n = floor(ctx.sampleRate * 2.6),
      im = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = im.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / ctx.sampleRate;
        y += (Math.random() * 2 - 1 - y) * mel(0.55, 0.1, min(1, t / 1.6));
        d[i] = y * exp(-t * 2.5) * (t > 0.02 ? 1 : 0) * (1 + 2 * exp(-pow((t - 0.32) * 18, 2)));
      }
    }
    rev.buffer = im;
    const rg = ctx.createGain();
    rg.gain.value = 0.55;
    rev.connect(rg).connect(maitre);
    const S = S0 ?? fabrique(),
      buf = (a) => {
        const b = ctx.createBuffer(1, a.length, FS);
        b.getChannelData(0).set(a);
        return b;
      };
    for (const k in S) B[k] = Array.isArray(S[k]) ? S[k].map(buf) : [buf(S[k])];
    this.pret = true;
    for (const [k, g] of [
      ['vent', 0.42],
      ['tension', 0],
    ])
      this.boucle(k, g);
    this.boucle('riviere', 0.0, [0, -0.6, 212], 9);
    this.boucle('poste', 0.0, null);
    S0 = null;
  },
  volume(v) {
    vol = v;
    if (maitre) maitre.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  },
  boucle(k, g, pos, ref = 5) {
    const s = ctx.createBufferSource();
    s.buffer = B[k][0];
    s.loop = true;
    const a = ctx.createGain();
    a.gain.value = g;
    s.connect(a);
    let p = null;
    if (pos) {
      p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.refDistance = ref;
      p.rolloffFactor = 1.5;
      p.positionX.value = pos[0];
      p.positionY.value = pos[1];
      p.positionZ.value = pos[2];
      a.connect(p).connect(maitre);
    } else a.connect(maitre);
    s.start();
    boucles[k] = { s, a, p };
    return boucles[k];
  },
  regle(k, g, pos, tc = 0.25) {
    const b = boucles[k];
    if (!b) return;
    b.a.gain.setTargetAtTime(g, ctx.currentTime, tc);
    if (pos && b.p) {
      b.p.positionX.value = pos[0];
      b.p.positionY.value = pos[1];
      b.p.positionZ.value = pos[2];
    }
  },
  ecoute(c) {
    if (!ctx) return;
    const l = ctx.listener,
      e = c.matrixWorld.elements;
    if (l.positionX) {
      l.positionX.value = e[12];
      l.positionY.value = e[13];
      l.positionZ.value = e[14];
      l.forwardX.value = -e[8];
      l.forwardY.value = -e[9];
      l.forwardZ.value = -e[10];
      l.upX.value = e[4];
      l.upY.value = e[5];
      l.upZ.value = e[6];
    } else {
      l.setPosition(e[12], e[13], e[14]);
      l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
  },
  /* joue un son; avec une position, il est placé dans l'espace, étouffé et réverbéré par la distance */
  joue(k, { g = 1, p, ref = 4, v = 0.06, d = 0, r = 0.35 } = {}) {
    if (!this.pret || ctx.state !== 'running') return;
    const s = ctx.createBufferSource();
    s.buffer = un(B[k]);
    s.playbackRate.value = (this.ton ?? 1) * hz(1 - v, 1 + v);
    const a = ctx.createGain();
    a.gain.value = g;
    s.connect(a);
    if (p) {
      const l = ctx.listener,
        D = Math.hypot(p.x - (l.positionX?.value ?? 0), p.z - (l.positionZ?.value ?? 0)),
        f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = borne(15000 * exp(-D / 26), 620, 15000);
      const q = ctx.createPanner();
      q.panningModel = 'HRTF';
      q.distanceModel = 'inverse';
      q.refDistance = ref;
      q.rolloffFactor = 1.15;
      q.positionX.value = p.x;
      q.positionY.value = p.y ?? 1;
      q.positionZ.value = p.z;
      a.connect(f).connect(q);
      q.connect(maitre);
      const w = ctx.createGain();
      w.gain.value = r * borne(D / 22, 0.15, 1) * borne((ref / max(ref, D)) * 2.2, 0, 1);
      f.connect(w).connect(rev);
    } else {
      a.connect(maitre);
      if (r > 0.35) {
        const w = ctx.createGain();
        w.gain.value = r;
        a.connect(w).connect(rev);
      }
    }
    s.start(ctx.currentTime + d);
    return s;
  },
  pause(b) {
    if (ctx) b ? ctx.suspend() : ctx.resume();
  },
};
