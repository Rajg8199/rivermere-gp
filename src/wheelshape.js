import { Kit, lathe, sheet, skin, tube, lid, join, turn, curve } from './shape.js';
import { WR } from './bodywork.js';
import { TINTS } from './shop.js';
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
// polished metals shine like metal, graphite only a little, and every other colour is lacquered paint
const SHINY = ['silver', 'gold', 'bronze'].map(k => TINTS[k][1]), finishOf = c => SHINY.includes(c) ? [0.22, 1, 0.2, 0] : c === TINTS.graphite[1] ? [0.3, 0.62, 0.7, 0] : [0.34, 0.12, 1, 0], LIP = '#cfd4d9', DARK = '#0c0d10';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }, pale = c => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55; };
// The designs that can be bought, see shop.js. Each is drawn once for one face of the wheel; its own colour is c, with the finish f. fill: how much of the wheel the design covers, for the plain shape it has from far away
const BOUGHT = {
  // five broad blades, each turned a little so that one edge lies deeper than the other
  blade: { fill: 0.82, draw({ add, q, face, c, f }) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, rows = [0.046, 0.085, 0.13, 0.172, 0.2105].map((r, j) => { const t = j / 4, b = a + 0.3 * t ** 1.5, hw = 0.37 - 0.05 * t; return [-1, -0.4, 0.3, 1].map(u => at(r, b + u * hw, face - 0.003 - 0.007 * Math.sin(Math.PI * t) - (0.01 + 0.03 * t) * (u + 1) / 2 + 0.003 * (1 - u * u))); }); add(sheet(rows, N(12, q, 4), N(7, q, 3), 0.0085, { out: () => [0, 0, 1], edge: 1 }), c, f); }
  } },
  // seven spokes, each of them forked like a Y
  split: { fill: 0.62, draw({ add, q, face, c, f }) {
    const arm = (path, size, n) => add(tube(path, size, { n: N(n, q, 3), m: N(10, q, 6), lay: [0, 0, 1], caps: false }), c, f); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; arm([at(0.036, a, face - 0.004), at(0.08, a, face - 0.009), at(0.134, a, face - 0.017)], t => [0.0165 - 0.0035 * t, 0.0135], 6); for (const s of [1, -1]) arm([at(0.114, a + s * 0.024, face - 0.015), at(0.15, a + s * 0.075, face - 0.0185), at(0.185, a + s * 0.165, face - 0.0175), at(0.2175, a + s * 0.224, face - 0.0125)], t => [0.0102 - 0.0008 * t + 0.003 * t ** 8, 0.0112], 7); }
  } },
  // twenty thin spokes, straight from the hub to the rim
  needle: { fill: 0.54, draw({ add, dish, q, face, c, f }) {
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; add(tube([at(0.04, a, face - 0.006), at(0.12, a, face - 0.0175), at(0.217, a, face - 0.012)], t => [0.005 - 0.0012 * t + 0.0022 * t ** 8, 0.0085], { n: N(7, q, 3), m: N(8, q, 5), lay: [0, 0, 1], caps: false }), c, f); } add(dish([[0.034, face - 0.0045], [0.05, face - 0.006], [0.058, face - 0.0115], [0.06, face - 0.022]]), c, f);
  } },
  // a net of spokes that cross each other, and a ring of bolts
  mesh: { fill: 0.74, draw({ add, dish, q, face, c, f }) {
    for (let i = 0; i < 18; i++) for (const s of [1, -1]) { const a = i / 18 * TAU, up = s * 0.0016; add(tube([at(0.044, a, face - 0.0085 + up), at(0.1, a + s * 0.12, face - 0.0185 + up), at(0.158, a + s * 0.255, face - 0.021 + up), at(0.2115, a + s * 0.3491, face - 0.013 + up)], t => [0.0052 - 0.001 * t, 0.0058], { n: N(8, q, 3), m: N(6, q, 5), lay: [0, 0, 1], caps: false }), c, f); }
    add(dish([[0.034, face - 0.005], [0.05, face - 0.007], [0.0565, face - 0.012], [0.058, face - 0.024]]), c, f); add(dish([[0.2035, face - 0.024], [0.206, face - 0.0125], [0.212, face - 0.0085], [0.2215, face - 0.004]]), c, f); if (q > 0.5) for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * TAU; add(tube([at(0.2135, a, face - 0.01), at(0.2135, a, face - 0.0045)], [0.0027, 0.0027], { n: 1, m: 6, lay: [1, 0, 0] }), '#d6dade', METAL); }
  } },
  // four fat spokes, set deep behind a wide polished lip
  retro: { fill: 0.7, draw({ add, dish, q, face, c, f }) {
    add(lathe([[0.2335, face - 0.0045], [0.2285, face - 0.0006], [0.2235, face - 0.0014], [0.219, face - 0.0065], [0.2125, face - 0.02], [0.2055, face - 0.036], [0.2, face - 0.05], [0.197, face - 0.066]], q > 0.8 ? 72 : 48), LIP, [0.12, 1, 0, 0]);
    const at4 = (a, r, s, z) => [Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s, z]; for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, rows = [[0.03, 0.036, 0.022], [0.07, 0.036, 0.027], [0.11, 0.0325, 0.034], [0.15, 0.036, 0.04], [0.185, 0.05, 0.0435], [0.203, 0.066, 0.045]].map(([r, w, d]) => [[-w, 0.021], [-w * 0.96, 0.007], [-w * 0.76, 0.0005], [0, -0.0022], [w * 0.76, 0.0005], [w * 0.96, 0.007], [w, 0.021], [0, 0.022]].map(([s, z]) => at4(a, r > 0.18 ? Math.sqrt(r * r - s * s * 0.85) : r, s, face - d - z))); add(skin(rows, N(15, q, 5), N(16, q, 8)), c, f); }
    add(dish([[0.03, face - 0.0185], [0.05, face - 0.0205], [0.06, face - 0.026], [0.063, face - 0.036]]), c, f); if (q > 0.5) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(tube([at(0.046, a, face - 0.024), at(0.046, a, face - 0.0165)], [0.0052, 0.0052], { n: 1, m: 6, lay: [1, 0, 0] }), '#b9bec4', METAL); }
  } },
  // curved vanes between a cone and a ring, like the fan of a jet engine
  turbo: { fill: 0.86, draw({ add, dish, q, face, c, f }) {
    add(dish([[0.03, face - 0.001], [0.07, face - 0.0035], [0.096, face - 0.0105], [0.108, face - 0.02], [0.11, face - 0.032]]), c, f); add(dish([[0.1935, face - 0.034], [0.195, face - 0.0165], [0.2, face - 0.0095], [0.21, face - 0.0065], [0.2205, face - 0.0042]]), c, f);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, rows = [0.104, 0.135, 0.167, 0.1985].map((r, j) => { const t = j / 3, b = a + 0.42 * t ** 1.2; return [[0, face - 0.0135 + 0.003 * t], [0.095, face - 0.021], [0.175, face - 0.036]].map(([u, z]) => at(r, b + u, z)); }); add(sheet(rows, N(7, q, 3), 2, 0.0026, { out: () => [0, 0, 1] }), c, f); }
  } },
  // a smooth cover with one stripe right across it
  disc: { fill: 1, draw({ add, dish, q, face, c, f }) {
    const P = [[0.024, 0.004], [0.05, 0.0025], [0.09, 0.0022], [0.13, 0.0042], [0.17, 0.0082], [0.2, 0.0115], [0.2145, 0.0118]], z = r => { let i = 0; while (i < P.length - 2 && P[i + 1][0] < r) i++; const [a, b] = [P[i], P[i + 1]]; return face - a[1] - (b[1] - a[1]) * Math.min(1, Math.max(0, (r - a[0]) / (b[0] - a[0]))); };
    add(dish(P.map(([r, d]) => [r, face - d])), c, f); add(dish([[0.2145, face - 0.0118], [0.2162, face - 0.0145], [0.218, face - 0.0145], [0.2196, face - 0.006]]), DARK, RUBBER); if (q > 0.5) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; add(tube([at(0.2, a, z(0.2) - 0.002), at(0.2, a, z(0.2) + 0.0022)], [0.0036, 0.0036], { n: 1, m: 8, lay: [1, 0, 0] }), '#8f9398', METAL); }
    const n = N(22, q, 8), bar = (lo, hi, col) => { const x = Math.sqrt(0.2118 ** 2 - hi * hi); add(sheet(Array.from({ length: n + 1 }, (_, i) => { const u = -x + 2 * x * i / n; return [lo, (lo + hi) / 2, hi].map(v => [u, v, z(Math.hypot(u, v)) + 0.0011]); }), n, 2, 0.0016, { out: () => [0, 0, 1] }), col, [0.34, 0.05, 1, 0]); }; bar(0.057, 0.091, pale(c) ? '#d3161d' : '#f1f1ed'); bar(0.0965, 0.103, pale(c) ? '#121316' : '#d3161d');
  } },
};
// kind: 0 open spokes, 1 slotted disc, 2 turbine blades, 3 smooth dish with a coloured ring, or the name of a design from the shop
export function rimShape(w, kind, colour, q = 1) {
  const k = new Kit(), h = w / 2, seg = N(72, q, 20), some = q > 0.35, face = h - 0.02, deep = h - 0.085;
  // turned parts of the bought designs face outwards. In the first four designs they face inwards, so there one looks through the near side at the far one
  const own = BOUGHT[kind], dish = pts => lathe(own && pts[0][0] < pts.at(-1)[0] ? [...pts].reverse() : pts, seg), add = (g, c, fin) => both(k, g, c, fin);
  both(k, dish([[0.2, deep - 0.02], [0.206, face - 0.03], [0.214, face - 0.012], [0.222, face - 0.004], [0.23, face - 0.002], [0.236, face - 0.008], [0.238, face - 0.026]]), CARBON, SATIN);
  if (some) both(k, dish([[0.2225, face - 0.0032], [0.2255, face - (own ? 0.0016 : 0.0024)], [0.2285, face - (own ? 0.0014 : 0.0024)]]), kind === 3 ? colour : '#8f9398', kind === 3 ? [0.4, 0.1, 0.8, 0] : METAL);
  // the brake disc behind the wheel
  both(k, lathe([[0.06, deep - 0.012], [0.07, deep - 0.004], [0.15, deep - 0.004], [0.158, deep - 0.012], [0.21, deep - 0.026]], seg), '#0e0f11', [0.7, 0.2, 0, 0]);
  if (own) {
    const f = finishOf(colour); if (some) own.draw({ add, dish, q, face, c: colour, f });
    // from far away: a plain dish in the colour the design has there, half spokes and half shadow
    else { if (kind === 'retro') add(dish([[0.2325, face - 0.0045], [0.2215, face - 0.0022], [0.202, face - 0.045]]), LIP, [0.2, 1, 0, 0]); const c = blend(DARK, colour, own.fill) /* half covered looks a good deal brighter than half as bright */, d = kind === 'retro' ? 0.04 : kind === 'disc' || kind === 'turbo' ? 0.004 : 0.014; add(dish([[0.04, face - d + 0.004], [0.12, face - d - (d > 0.01 ? 0.01 : 0)], [kind === 'disc' ? 0.2145 : 0.208, face - d - 0.006]]), c, kind === 'disc' ? f : [0.42, f[1] * 0.55, f[2] * 0.6, 0]); /* an open wheel is no flat mirror */ }
  } else if (kind === 0) { const n = 10; if (some) for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n * TAU, rows = [0.042, 0.1, 0.16, 0.206].map((r, j) => { const b = a + s * (0.05 + 0.085 * j / 3), z = face - 0.012 - 0.018 * Math.sin(j / 3 * Math.PI) + (j ? 0 : 0.004); return [at(r, b - 0.012 / r * 0.55, z - 0.016), at(r, b, z), at(r, b + 0.012 / r * 0.55, z - 0.016)]; }); both(k, sheet(rows, N(10, q, 4), 4, 0.006, { out: () => [0, 0, 1] }), '#141518', SATIN); } else both(k, lathe([[0.04, face - 0.012], [0.12, face - 0.034], [0.206, face - 0.02]], seg), '#101114', SATIN); }
  else if (kind === 2) { const n = 22; both(k, lathe([[0.05, face - 0.03], [0.12, face - 0.044], [0.206, face - 0.036]], seg), '#0d0e10', WEAVE); if (some) for (let i = 0; i < n; i++) { const a = i / n * TAU, rows = [0.056, 0.11, 0.165, 0.206].map((r, j) => { const b = a + 0.5 * (j / 3) ** 1.3; return [at(r, b, face - 0.036), at(r, b + 0.05, face - 0.008 - 0.01 * Math.sin(j / 3 * Math.PI))]; }); both(k, sheet(rows, N(10, q, 4), 2, 0.003, { out: () => [0, 0, 1] }), CARBON, WEAVE); } }
  else { const pr = kind === 1 ? [[0.045, -0.004], [0.075, -0.012], [0.079, -0.004], [0.09, -0.004], [0.096, -0.014], [0.146, -0.02], [0.151, -0.01], [0.164, -0.009], [0.17, -0.018], [0.206, -0.012]] : [[0.045, -0.002], [0.08, -0.012], [0.13, -0.026], [0.17, -0.024], [0.192, -0.012], [0.206, -0.008]]; both(k, lathe(pr.map(([r, z]) => [r, face + z]), seg), CARBON, kind === 1 ? SATIN : WEAVE); if (some && kind === 1) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; both(k, sheet([[at(0.102, a - 0.05, face - 0.0135), at(0.102, a + 0.05, face - 0.0135)], [at(0.141, a - 0.035, face - 0.018), at(0.141, a + 0.035, face - 0.018)]], 3, 3, 0.002, { out: () => [0, 0, 1] }), '#030304', RUBBER); } if (kind === 3 && some) both(k, lathe([[0.176, face - 0.0205], [0.18, face - 0.018], [0.186, face - 0.0145]], seg), colour, [0.4, 0.1, 0.8, 0]); }
  // hub and nut
  { const cap = [[0.001, face + 0.006], [0.012, face + 0.006], [0.018, face + 0.002], [0.02, face - 0.004], [0.034, face - 0.006], [0.044, face - 0.012], [0.05, face - 0.03]]; both(k, lathe(own ? cap.reverse() : cap, N(32, q, 12)), '#26272b', SATIN); } if (some) { both(k, tube([[0, 0, face - 0.006], [0, 0, face + 0.012]], [0.0165, 0.0165], { n: 1, m: 6, lay: [1, 0, 0] }), '#c79a3a', METAL); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; both(k, tube([at(0.036, a, face - 0.012), at(0.036, a, face - 0.003)], [0.0035, 0.0035], { n: 1, m: 6, lay: [1, 0, 0] }), '#8f9398', METAL); } }
  return k;
}
