// A sheet falling through air, as a 2D plate in its swing plane: the quasi-steady
// model of Andersen, Pesavento & Wang (2005), https://doi.org/10.1017/S002211200500594X
// SI units per metre of depth. The paper's edge-on angle is th; u and v are its
// velocity along and across the sheet; w is how fast it turns.

export type Paper = { x: number; y: number; th: number; u: number; v: number; w: number };

const RHO = 1.2;
const G = 9.81;
const CT = 1.2, CR = Math.PI, A = 1.4, B = 1, MU = 0.2;

export function sheet(chord: number, gsm: number) {
  const a = chord / 2, b = 0.002, m = (gsm / 1000) * chord;
  return {
    chord, m,
    m11: Math.PI * RHO * b * b,
    m22: Math.PI * RHO * a * a,
    inertia: (m * (a * a + b * b)) / 4 + (Math.PI * RHO * (a * a - b * b) ** 2) / 8,
    spin: Math.PI * RHO * a ** 4 * MU,
  };
}
type Sheet = ReturnType<typeof sheet>;

function rates(p: Paper, s: Sheet): Paper {
  const { th, u, v, w } = p;
  const speed = Math.hypot(u, v) || 1e-9;
  const circulation = -0.5 * CT * s.chord * u * v / speed + 0.5 * CR * s.chord ** 2 * w;
  const drag = 0.5 * RHO * s.chord * (A - B * (u * u - v * v) / (speed * speed)) * speed;
  const cos = Math.cos(th), sin = Math.sin(th);
  return {
    x: u * cos - v * sin,
    y: u * sin + v * cos,
    th: w,
    u: ((s.m + s.m22) * v * w - RHO * circulation * v - s.m * G * sin - drag * u) / (s.m + s.m11),
    v: (-(s.m + s.m11) * u * w + RHO * circulation * u - s.m * G * cos - drag * v) / (s.m + s.m22),
    w: ((s.m11 - s.m22) * u * v - s.spin * Math.abs(w) * w) / s.inertia,
  };
}

const KEYS = ["x", "y", "th", "u", "v", "w"] as const;
const plus = (p: Paper, d: Paper, h: number) =>
  Object.fromEntries(KEYS.map((k) => [k, p[k] + d[k] * h])) as Paper;

export function step(p: Paper, s: Sheet, dt: number): Paper {
  const k1 = rates(p, s), k2 = rates(plus(p, k1, dt / 2), s), k3 = rates(plus(p, k2, dt / 2), s), k4 = rates(plus(p, k3, dt), s);
  return Object.fromEntries(KEYS.map((k) => [k, p[k] + (dt / 6) * (k1[k] + 2 * k2[k] + 2 * k3[k] + k4[k])])) as Paper;
}
