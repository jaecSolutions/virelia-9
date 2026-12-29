// Petits outils partagés : hasard à graine, bruit, interpolation.
export const { sin, cos, PI, abs, min, max, sqrt, atan2, hypot, exp, floor, random, pow, round } = Math;
export const borne = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  mel = (a, b, t) => a + (b - a) * t,
  doux = (a, b, x) => {
    x = borne((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
export const vers = (v, c, k, dt) => c + (v - c) * exp(-k * dt),
  angle = (a) => atan2(sin(a), cos(a)),
  hz = (a, b) => a + random() * (b - a),
  un = (t) => t[floor(random() * t.length)];
/* hasard à graine : mulberry32, de Tommy Ettinger (domaine public) */
export function graine(g) {
  return () => {
    g |= 0;
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const T = new Float32Array(65536);
{
  const r = graine(20261229);
  for (let i = 0; i < 65536; i++) T[i] = r();
}
const h = (i, j) => T[((i & 255) << 8) | (j & 255)];
export const alea = h;
export function bruit(x, y) {
  const i = floor(x),
    j = floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return mel(mel(h(i, j), h(i + 1, j), u), mel(h(i, j + 1), h(i + 1, j + 1), u), v);
}
export const nuage = (x, y, o = 4) => {
  let a = 0.5,
    s = 0,
    n = 0;
  for (let k = 0; k < o; k++) {
    s += a * bruit(x + k * 19.1, y + k * 7.7);
    n += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return s / n;
};
/* bruit qui se répète, pour les textures */
export function bruitT(x, y, p) {
  const i = floor(x),
    j = floor(y),
    m = (q) => ((q % p) + p) % p;
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return mel(
    mel(h(m(i), m(j) + 77), h(m(i + 1), m(j) + 77), u),
    mel(h(m(i), m(j + 1) + 77), h(m(i + 1), m(j + 1) + 77), u),
    v,
  );
}
