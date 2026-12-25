import { Kit, lathe, sheet, tube, lid, join, turn, curve } from './shape.js';
import { WR } from './bodywork.js';
import * as THREE from 'three';
// Tyres and wheels, facing out along +z. The same wheel goes on either side of the car: it looks the same from both of its faces.
const CARBON = '#17181b', RUBBER = [0.85, 0, 0, 0], WEAVE = [0.38, 0.3, 0.9, 1], SATIN = [0.34, 0.55, 0.6, 0], METAL = [0.28, 1, 0, 0], N = (n, q, lo) => Math.max(lo, Math.round(n * q));
// the outline of the rubber from one bead to the other, rounded at the shoulders and slightly swollen at the sides
export function tyreShape(w, q = 1) {
  const h = w / 2, R = WR, half = [[0.232, h - 0.05], [0.236, h - 0.022], [0.248, h - 0.006], [0.272, h + 0.001], [0.3, h + 0.0005], [0.323, h - 0.005], [0.34, h - 0.016], [0.3512, h - 0.034], [0.3572, h - 0.058], [0.3592, h - 0.088], [R, h - 0.13]], pts = [...half.map(([r, z]) => [r, -z]), [R + 0.0002, 0], ...half.slice().reverse()], t = [0]; for (let i = 1; i < pts.length; i++) t.push(t[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const f = curve(t, pts), k = N(34, q, 12), rows = Array.from({ length: k + 1 }, (_, i) => f(t[t.length - 1] * i / k)); // evenly along the outline
  // u: once round the tyre; v: 0 to 1 across the tread; the sides carry the print, found from the position itself
  return lathe(rows, N(88, q, 24), (u, v, p) => [v, 0.5 + p[2] / w]);
}
const at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z], TAU = Math.PI * 2, both = (k, g, c, f) => { k.add(g, c, f); k.add(turn(g, new THREE.Matrix4().makeRotationY(Math.PI)), c, f); };
// kind: 0 open spokes, 1 slotted disc, 2 turbine blades, 3 smooth dish with a coloured ring
export function rimShape(w, kind, colour, q = 1) {
  const k = new Kit(), h = w / 2, seg = N(72, q, 20), some = q > 0.35, face = h - 0.02, deep = h - 0.085;
  both(k, lathe([[0.2, deep - 0.02], [0.206, face - 0.03], [0.214, face - 0.012], [0.222, face - 0.004], [0.23, face - 0.002], [0.236, face - 0.008], [0.238, face - 0.026]], seg), CARBON, SATIN);
  if (some) both(k, lathe([[0.2225, face - 0.0032], [0.2255, face - 0.0024], [0.2285, face - 0.0024]], seg), kind === 3 ? colour : '#8f9398', kind === 3 ? [0.4, 0.1, 0.8, 0] : METAL);
  // the brake disc behind the wheel
  both(k, lathe([[0.06, deep - 0.012], [0.07, deep - 0.004], [0.15, deep - 0.004], [0.158, deep - 0.012], [0.21, deep - 0.026]], seg), '#0e0f11', [0.7, 0.2, 0, 0]);
  if (kind === 0) { const n = 10; if (some) for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n * TAU, rows = [0.042, 0.1, 0.16, 0.206].map((r, j) => { const b = a + s * (0.05 + 0.085 * j / 3), z = face - 0.012 - 0.018 * Math.sin(j / 3 * Math.PI) + (j ? 0 : 0.004); return [at(r, b - 0.012 / r * 0.55, z - 0.016), at(r, b, z), at(r, b + 0.012 / r * 0.55, z - 0.016)]; }); both(k, sheet(rows, N(10, q, 4), 4, 0.006, { out: () => [0, 0, 1] }), '#141518', SATIN); } else both(k, lathe([[0.04, face - 0.012], [0.12, face - 0.034], [0.206, face - 0.02]], seg), '#101114', SATIN); }
  else if (kind === 2) { const n = 22; both(k, lathe([[0.05, face - 0.03], [0.12, face - 0.044], [0.206, face - 0.036]], seg), '#0d0e10', WEAVE); if (some) for (let i = 0; i < n; i++) { const a = i / n * TAU, rows = [0.056, 0.11, 0.165, 0.206].map((r, j) => { const b = a + 0.5 * (j / 3) ** 1.3; return [at(r, b, face - 0.036), at(r, b + 0.05, face - 0.008 - 0.01 * Math.sin(j / 3 * Math.PI))]; }); both(k, sheet(rows, N(10, q, 4), 2, 0.003, { out: () => [0, 0, 1] }), CARBON, WEAVE); } }
  else { const pr = kind === 1 ? [[0.045, -0.004], [0.075, -0.012], [0.079, -0.004], [0.09, -0.004], [0.096, -0.014], [0.146, -0.02], [0.151, -0.01], [0.164, -0.009], [0.17, -0.018], [0.206, -0.012]] : [[0.045, -0.002], [0.08, -0.012], [0.13, -0.026], [0.17, -0.024], [0.192, -0.012], [0.206, -0.008]]; both(k, lathe(pr.map(([r, z]) => [r, face + z]), seg), CARBON, kind === 1 ? SATIN : WEAVE); if (some && kind === 1) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; both(k, sheet([[at(0.102, a - 0.05, face - 0.0135), at(0.102, a + 0.05, face - 0.0135)], [at(0.141, a - 0.035, face - 0.018), at(0.141, a + 0.035, face - 0.018)]], 3, 3, 0.002, { out: () => [0, 0, 1] }), '#030304', RUBBER); } if (kind === 3 && some) both(k, lathe([[0.176, face - 0.0205], [0.18, face - 0.018], [0.186, face - 0.0145]], seg), colour, [0.4, 0.1, 0.8, 0]); }
  // hub and nut
  both(k, lathe([[0.001, face + 0.006], [0.012, face + 0.006], [0.018, face + 0.002], [0.02, face - 0.004], [0.034, face - 0.006], [0.044, face - 0.012], [0.05, face - 0.03]], N(32, q, 12)), '#26272b', SATIN); if (some) { both(k, tube([[0, 0, face - 0.006], [0, 0, face + 0.012]], [0.0165, 0.0165], { n: 1, m: 6, lay: [1, 0, 0] }), '#c79a3a', METAL); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; both(k, tube([at(0.036, a, face - 0.012), at(0.036, a, face - 0.003)], [0.0035, 0.0035], { n: 1, m: 6, lay: [1, 0, 0] }), '#8f9398', METAL); } }
  return k;
}
