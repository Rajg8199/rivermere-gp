import * as THREE from 'three';
import { Kit, Shade, skin, half, sheet, patch, thick, wing, tube, lathe, block, lid, join, mirror, move, turn, from, profile, grid, curve } from './shape.js';
import { TEAMS, clamp, lerp, smooth } from './spec.js';
// The shape of the cars. x points forwards, y up, z to the right; metres, with the road at zero.
export const FX = 1.85, RX = -1.55, WR = 0.36, FZ = 0.82, RZ = 0.77, FLAP = [-2.2, 0.99, 0], LAMP = [-2.262, 0.305, 0], HEAD = [0.13, 0.83, 0], HANDS = [0.6, 0.72, 0], NOSE = 3.1, TAIL = -2.6;
// finishes: roughness, metalness, clear coat, kind (0 plain, 0.5 painted livery, 1 carbon weave)
const PAINT = [0.36, 0.22, 1, 0.5], GLOSS = [0.36, 0.15, 1, 0], WEAVE = [0.4, 0.3, 0.9, 1], MATT = [0.6, 0.15, 0.25, 1], SOFT = [0.86, 0, 0, 0], PLASTIC = [0.5, 0.05, 0.25, 0], METAL = [0.3, 1, 0, 0], GLASS = [0.03, 1, 0, 0];
const CARBON = '#17181b', BLACK = '#0b0c0e', DARK = '#040405';

// ---- the livery sheet: one strip for each side of each painted part. u runs from tail to nose, v from the bottom of the part to its spine
export const SHEET = [2048, 2560], STRIP = { hullR: [0.876, 1], hullL: [0.752, 0.876], cowlR: [0.64, 0.752], cowlL: [0.528, 0.64], podR: [0.404, 0.528], podL: [0.28, 0.404] };
// artwork for the wings, in pixels from the bottom left of the sheet: x, y, width, height, and the part of the car it covers
export const ART = { tailR: [4, 4, 470, 496, [-2.31, 0.34, -1.65, 1.035]], tailL: [482, 4, 470, 496, [-2.31, 0.34, -1.65, 1.035]], noseR: [960, 4, 520, 296, [2.2, 0.035, 2.82, 0.385]], noseL: [1488, 4, 520, 296, [2.2, 0.035, 2.82, 0.385]], flapB: [6, 512, 1010, 92], flapT: [1032, 512, 1010, 92], lip: [6, 616, 2036, 70] };
const art = (name, a, b) => { const [x, y, w, h] = ART[name]; return [(x + w * Math.min(1, Math.max(0, a))) / SHEET[0], (y + h * Math.min(1, Math.max(0, b))) / SHEET[1]]; }, onto = name => { const [x0, y0, x1, y1] = ART[name][4]; return (u, v, p) => art(name, (p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)); };
const across = x => (x - TAIL) / (NOSE - TAIL), strip = (name, x, v) => { const [a, b] = STRIP[name], m = 0.004; return [across(x), a + m + (b - a - 2 * m) * v]; };
// the same part on the left of the car: mirrored, and painted from its own strip
const other = (g, name) => { const o = mirror(g), [a] = STRIP[name + 'R'], [b] = STRIP[name + 'L']; for (let i = 1; i < o.uv.length; i += 2) o.uv[i] += b - a; return o; };

// What sets one team's car apart from another's
const STYLE = {
  solenne: { pod: 0, slope: 0, gulp: 0, fin: 1, airbox: 0, nose: 0, ears: 1, cap: 0 },
  halden: { pod: -0.03, slope: 0.35, gulp: 0.5, fin: 0.72, airbox: 0.5, nose: 0.6, ears: 0, cap: 1 },
  norrvik: { pod: 0.02, slope: 0.8, gulp: -0.2, fin: 1.1, airbox: 0.2, nose: 0.3, ears: 1, cap: 2 },
  corvane: { pod: -0.05, slope: -0.3, gulp: 0.9, fin: 0.5, airbox: 1, nose: 1, ears: 0, cap: 3 },
  aldane: { pod: 0.01, slope: 0.5, gulp: 0.2, fin: 0.85, airbox: 0.35, nose: 0.15, ears: 1, cap: 0 },
  tavora: { pod: -0.02, slope: 0.1, gulp: 0.7, fin: 0.6, airbox: 0.7, nose: 0.8, ears: 0, cap: 1 },
  ostrel: { pod: 0.015, slope: 0.65, gulp: 0, fin: 1.05, airbox: 0.1, nose: 0.45, ears: 1, cap: 2 },
  bellmar: { pod: -0.01, slope: -0.1, gulp: 0.35, fin: 0.9, airbox: 0.6, nose: 0.2, ears: 0, cap: 3 },
  kestane: { pod: -0.04, slope: 0.25, gulp: 0.6, fin: 0.7, airbox: 0.25, nose: 0.9, ears: 1, cap: 1 },
  quillan: { pod: 0, slope: 0.55, gulp: -0.1, fin: 1, airbox: 0.8, nose: 0.55, ears: 0, cap: 0 },
};

// q: how finely the shape is drawn, from 1 for a close-up to 0.2 for a car far away
export function shape(team, q = 1) {
  const tm = TEAMS[team], Y = STYLE[tm.paint || tm.id], L = tm.look || {}, fine = q > 0.55, some = q > 0.3, N = (n, lo = 3) => Math.max(lo, Math.round(n * q)), M = tm.main, light = tm.trim === '#ffffff', body = new Kit(), both = (g, c, f) => { if (!f) { const o = mirror(g), d = (ART[c + 'L'][0] - ART[c + 'R'][0]) / SHEET[0]; for (let i = 0; i < o.uv.length; i += 2) o.uv[i] += d; body.add(g, '#ffffff', PAINT); body.add(o, '#ffffff', PAINT); return; } body.add(g, c, f); body.add(mirror(g), c, f); };

  // ---- nose and chassis, open on top for the driver
  const rim = profile([[0.8, 0.12], [0.7, 0.17], [0.52, 0.215], [0.3, 0.235], [0.1, 0.235], [-0.04, 0.21], [-0.1, 0.18]]), open = x => smooth(0.752, 0.705, x) * smooth(-0.075, -0.03, x), nw = 1 + 0.1 * Y.nose;
  const hull = [[2.872, 0.185, 0.222, 0.05, 0.06, 0.003], [2.86, 0.158, 0.25, 0.072, 0.086, 0.004], [2.8, 0.125, 0.3, 0.09, 0.106, 0.006], [2.66, 0.11, 0.385, 0.102, 0.124, 0.008], [2.45, 0.135, 0.475, 0.112, 0.145, 0.01], [2.15, 0.185, 0.562, 0.124, 0.17, 0.012], [1.85, 0.225, 0.622, 0.14, 0.19, 0.014], [1.5, 0.235, 0.678, 0.165, 0.212, 0.014], [1.18, 0.215, 0.716, 0.195, 0.24, 0.012], [0.95, 0.19, 0.734, 0.222, 0.266, 0.008], [0.78, 0.165, 0.741, 0.245, 0.285, 0.003], [0.75, 0.16, 0.742, 0.248, 0.289, 0.001], [0.7, 0.155, 0.744, 0.254, 0.294, 0], [0.5, 0.14, 0.748, 0.272, 0.308, 0], [0.27, 0.13, 0.755, 0.284, 0.316, 0], [0.1, 0.126, 0.778, 0.285, 0.314, 0], [-0.03, 0.125, 0.806, 0.284, 0.306, 0], [-0.075, 0.125, 0.816, 0.282, 0.3, 0.004], [-0.2, 0.125, 0.822, 0.27, 0.276, 0.01], [-0.38, 0.125, 0.79, 0.25, 0.25, 0.01], [-0.62, 0.13, 0.7, 0.2, 0.22, 0.01]].map(([x, yb, yt, wb, wt, cr]) => {
    const k = open(x), s = x > 1.4 ? lerp(1, nw, smooth(1.4, 2.4, x)) : 1, r = Math.min(rim(x), wt * s * 0.82), b = wb * s, w = wt * s, deck = [[r * 0.86, yt + cr * 0.55], [r * 0.45, yt + cr * 0.9], [0, yt + cr]], tub = [[r - 0.02, yt - 0.03], [r - 0.045, 0.5], [0, 0.46]], e = Math.min(0.05, (yt - yb) * 0.22);
    return [[0, yb], [b * 0.72, yb], [b, yb + e], [(b + w) / 2 + 0.012, (yb + yt) / 2], [w, yt - e * 1.3], [w * 0.95, yt - e * 0.3], [lerp(r + (w - r) * 0.42, r + 0.014, k), yt + 0.004], ...deck.map((d, i) => [lerp(d[0], tub[i][0], k), lerp(d[1], tub[i][1], k)])].map(([z, y]) => [x, y, z]);
  });
  const hg = half(hull, N(150, 26), N(46, 12), { cap0: [1, 0, 0], uv: (u, v, p) => strip('hullR', p[0], v) }); body.add(hg, '#ffffff', PAINT); body.add(other(hg, 'hull'), '#ffffff', PAINT);

  // ---- roll hoop, air intake and engine cover
  const lift = 0.02 * Y.airbox, cowl = [
    [-0.1, [0, 0.862], [0.05, 0.863], [0.084, 0.888], [0.098, 0.95], [0.084 - 0.012 * Y.airbox, 1.012], [0.05 - 0.016 * Y.airbox, 1.053 + lift], [0, 1.065 + lift]],
    [-0.112, [0, 0.848], [0.056, 0.849], [0.096, 0.88], [0.108, 0.95], [0.092 - 0.012 * Y.airbox, 1.02], [0.054 - 0.016 * Y.airbox, 1.064 + lift], [0, 1.076 + lift]],
    [-0.18, [0, 0.77], [0.095, 0.771], [0.142, 0.815], [0.137, 0.92], [0.108, 1.016], [0.058, 1.072 + lift], [0, 1.086 + lift]],
    [-0.35, [0, 0.6], [0.17, 0.601], [0.236, 0.665], [0.2, 0.81], [0.148, 0.948], [0.072, 1.06 + lift], [0, 1.086 + lift]],
    [-0.62, [0, 0.48], [0.2, 0.481], [0.288, 0.548], [0.226, 0.71], [0.154, 0.866], [0.066, 1.012], [0, 1.05 + lift * 0.5]],
    [-0.92, [0, 0.4], [0.2, 0.401], [0.292, 0.468], [0.21, 0.605], [0.128, 0.752], [0.052, 0.9], [0, 0.938]],
    [-1.25, [0, 0.35], [0.155, 0.351], [0.226, 0.416], [0.154, 0.522], [0.09, 0.636], [0.04, 0.755], [0, 0.786]],
    [-1.6, [0, 0.33], [0.098, 0.331], [0.142, 0.385], [0.1, 0.462], [0.062, 0.545], [0.034, 0.632], [0, 0.656]],
    [-1.9, [0, 0.345], [0.064, 0.346], [0.088, 0.386], [0.08, 0.44], [0.058, 0.5], [0.034, 0.55], [0, 0.565]],
    [-2.06, [0, 0.388], [0.044, 0.39], [0.066, 0.416], [0.071, 0.456], [0.061, 0.498], [0.036, 0.527], [0, 0.536]]].map(([x, ...r]) => r.map(([z, y]) => [x, y, z]));
  const cg = half(cowl, N(112, 22), N(40, 10), { uv: (u, v, p) => strip('cowlR', p[0], v) }); body.add(cg, '#ffffff', PAINT); body.add(other(cg, 'cowl'), '#ffffff', PAINT);
  { const mouth = [cowl[0], cowl[0].map(([x, y, z]) => [x - 0.012, lerp(0.957, y, 0.9), z * 0.9]), cowl[0].map(([x, y, z]) => [x - 0.16, lerp(0.95, y, 0.74), z * 0.7])], g = half(mouth, N(12, 4), N(20, 8), { cap1: [1, 0, 0] }); both(g, DARK, MATT); }
  const spine = profile(cowl.map(r => [r[0][0], r[6][1]]));
  if (!L.cover) { const f = Y.fin, a = -0.5, b = -1.7, rows = []; for (let i = 0; i <= 8; i++) { const x = lerp(a, b, i / 8), lo = spine(x) - 0.02, hi = Math.max(lo + 0.004, lerp(spine(x), lerp(1.058, 0.84, i / 8), f)); rows.push([[x, lo, 0], [x - 0.02 * f, (lo + hi) / 2, 0], [x - 0.05 * f, hi, 0]]); } body.add(sheet(rows, N(26, 6), N(6, 2), 0.011), light ? CARBON : M, light ? WEAVE : GLOSS); }
  if (L.exhaust) pipes(L.exhaust, { body, N, fine }); else { const ex = [[0.056, 0], [0.066, -0.004], [0.069, -0.02], [0.069, -0.16]], pipe = lathe(ex, N(28, 10)), inside = lathe([[0.05, -0.16], [0.054, -0.01], [0.056, 0]], N(24, 10)), m = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-2.185, 0.462, 0); body.add(turn(pipe, m), '#4d4a48', METAL); body.add(turn({ ...inside, n: inside.n.map(v => -v), ix: inside.ix }, m), DARK, MATT); body.add(turn(lid(Array.from({ length: 16 }, (_, j) => [Math.cos(j / 8 * Math.PI) * 0.052, Math.sin(j / 8 * Math.PI) * 0.052, -0.1]), [0, 0, 1]), m), DARK, SOFT); }

  // ---- side pods: a high, wide mouth over a deep undercut, sloping down to the floor at the back
  const s = Y.slope, g0 = Y.gulp * 0.012, pw = Y.pod, pod = [
    [0.672, [0.275, 0.622 + g0], [0.42, 0.642 + g0], [0.572, 0.625 + g0], [0.61, 0.575], [0.572, 0.53 - g0], [0.42, 0.516 - g0], [0.33, 0.518 - g0], [0.275, 0.532 - g0]],
    [0.655, [0.262, 0.644 + g0], [0.42, 0.664 + g0], [0.592, 0.645 + g0], [0.638, 0.575], [0.592, 0.508 - g0], [0.42, 0.492 - g0], [0.32, 0.496 - g0], [0.262, 0.512 - g0]],
    [0.58, [0.25, 0.672 + g0], [0.43, 0.685 + g0], [0.632 + pw, 0.658], [0.69 + pw, 0.57], [0.628 + pw, 0.468], [0.42, 0.44], [0.32, 0.445], [0.25, 0.465]],
    [0.4, [0.25, 0.69], [0.445, 0.69], [0.682 + pw, 0.65 - 0.01 * s], [0.758 + pw, 0.545], [0.672 + pw, 0.392], [0.44, 0.35], [0.32, 0.355], [0.25, 0.37]],
    [0.15, [0.245, 0.692], [0.452, 0.68 - 0.012 * s], [0.708 + pw, 0.622 - 0.02 * s], [0.798 + pw, 0.5], [0.722 + pw, 0.305], [0.455, 0.245], [0.32, 0.245], [0.24, 0.26]],
    [-0.15, [0.24, 0.682], [0.445, 0.652 - 0.022 * s], [0.698 + pw, 0.575 - 0.035 * s], [0.802 + pw, 0.448 - 0.012 * s], [0.762 + pw, 0.236], [0.475, 0.17], [0.32, 0.17], [0.22, 0.18]],
    [-0.5, [0.225, 0.645], [0.418, 0.596 - 0.032 * s], [0.632 + pw * 0.7, 0.498 - 0.045 * s], [0.742 + pw * 0.7, 0.366 - 0.02 * s], [0.742 + pw * 0.7, 0.182], [0.47, 0.128], [0.32, 0.125], [0.2, 0.13]],
    [-0.85, [0.18, 0.582], [0.338, 0.518 - 0.028 * s], [0.508, 0.402 - 0.035 * s], [0.612, 0.288 - 0.012 * s], [0.626, 0.156], [0.41, 0.118], [0.28, 0.115], [0.16, 0.12]],
    [-1.18, [0.135, 0.512], [0.24, 0.436], [0.352, 0.328], [0.432, 0.24], [0.444, 0.15], [0.31, 0.118], [0.2, 0.115], [0.12, 0.12]],
    [-1.52, [0.09, 0.44], [0.152, 0.368], [0.218, 0.284], [0.264, 0.222], [0.27, 0.158], [0.2, 0.132], [0.13, 0.13], [0.08, 0.135]],
    [-1.82, [0.05, 0.37], [0.082, 0.325], [0.112, 0.272], [0.13, 0.23], [0.132, 0.186], [0.1, 0.168], [0.07, 0.166], [0.045, 0.17]]].map(([x, ...r]) => r.map(([z, y]) => [x, y, z]));
  const pg = skin(pod, N(120, 24), N(72, 16), { cap1: [-1, 0, 0], uv: (u, v, p) => strip('podR', p[0], v) }); body.add(pg, '#ffffff', PAINT); body.add(other(pg, 'pod'), '#ffffff', PAINT);
  { const mid = [0.445, 0.578], inn = (x, k, l) => pod[0].map(([, y, z]) => [x, lerp(mid[1], y, l), lerp(mid[0], z, k)]); both(skin([pod[0], inn(0.66, 0.965, 0.86), inn(0.46, 0.94, 0.78)], N(12, 4), N(48, 14), { cap1: [1, 0, 0] }), DARK, MATT); if (fine) for (let i = 0; i < 9; i++) both(tube([[0.5, 0.53, 0.3 + i * 0.036], [0.5, 0.625, 0.3 + i * 0.036]], [0.0022, 0.012], { n: 1, m: 6 }), '#26282c', MATT); }

  // ---- floor: raised tunnels at the front, a sealed edge, and the diffuser at the back
  const reach = profile([[1.44, 0.3], [1.26, 0.5], [1.06, 0.685], [0.86, 0.782], [0.66, 0.826], [0.42, 0.856], [0.1, 0.872], [-0.3, 0.87], [-0.62, 0.846], [-0.9, 0.785], [-1.1, 0.69], [-1.22, 0.57], [-1.45, 0.535], [-1.75, 0.53]]), roof = profile([[1.44, 0.322], [1.26, 0.342], [1.06, 0.335], [0.86, 0.292], [0.66, 0.212], [0.42, 0.13], [0.1, 0.104], [-0.3, 0.1], [-1.1, 0.1], [-1.45, 0.106], [-1.75, 0.115]]);
  const fx = [1.44, 1.35, 1.26, 1.16, 1.06, 0.96, 0.86, 0.76, 0.66, 0.54, 0.42, 0.26, 0.1, -0.3, -0.62, -0.9, -1.02, -1.1, -1.17, -1.22, -1.45, -1.75];
  both(sheet(fx.map(x => { const w = reach(x), y = roof(x), a = Math.min(0.17, w - 0.12); return [[x, y - 0.006, a], [x, y + 0.002, lerp(a, w, 0.35)], [x, y + 0.004, lerp(a, w, 0.72)], [x, y - 0.004, w]]; }), N(84, 18), N(14, 4), 0.014, { out: () => [0, 1, 0] }), CARBON, WEAVE);
  // the outer wall of the tunnel, with its curved top edge
  both(sheet([1.44, 1.35, 1.24, 1.08, 0.9, 0.74, 0.58, 0.44].map((x, i) => { const w = reach(x), y = roof(x), k = smooth(0.42, 0.75, x); return [[x + 0.035 * k, 0.058, w - 0.03 * k], [x + 0.012 * k, lerp(0.058, y, 0.5), w - 0.006 * k], [x, y, w]]; }), N(40, 10), N(8, 3), 0.012, { out: () => [0, 0, 1] }), CARBON, WEAVE);
  if (some) { for (const [i, z] of [0.3, 0.385, 0.47].entries()) both(sheet([0, 0.3, 0.65, 1].map(t => { const x = lerp(1.4 - i * 0.05, 0.92 - i * 0.03, t), w = z - 0.06 + (0.1 + i * 0.05) * t; return [[x, 0.058, w + 0.02], [x, 0.19, w + 0.006], [x, roof(x) - 0.004, w]]; }), N(16, 5), N(6, 3), 0.009, { out: () => [0, 0, 1] }), CARBON, WEAVE);
    both(sheet([0.3, 0.1, -0.2, -0.5, -0.75, -0.9].map((x, i) => { const w = reach(x) + 0.006, y = 0.112 + 0.014 * Math.sin(i * 1.05); return [[x, y, w - 0.055], [x - 0.012, y + 0.012, w - 0.02], [x - 0.02, y + 0.034, w + 0.008]]; }), N(30, 8), N(5, 2), 0.008, { out: () => [0, 1, 0] }), CARBON, WEAVE);
    // small fences standing on the edge of the floor
    if (fine) for (const [x, h] of [[-0.86, 0.09], [-0.93, 0.075], [-1.0, 0.06]]) both(sheet([[[x + 0.05, 0.1, reach(x) - 0.03], [x + 0.045, 0.1 + h * 0.6, reach(x) - 0.025]], [[x - 0.05, 0.1, reach(x - 0.05) - 0.012], [x - 0.055, 0.1 + h, reach(x - 0.05) - 0.004]]], 4, 3, 0.006, { out: () => [0, 0, 1] }), CARBON, WEAVE); }
  body.add(move(block(2.9, 0.03, 0.34, 0.01, 1), -0.25, 0.062, 0), '#2a211a', SOFT);
  { const rows = [[-1.24, 0.108], [-1.45, 0.128], [-1.66, 0.184], [-1.88, 0.27], [-2.06, 0.328], [-2.11, 0.338]], deck = rows.map(([x, h]) => [[x, h, 0], [x, h, 0.13], [x, h, 0.262], [x, h - 0.006 * (h / 0.3), 0.318], [x, lerp(0.09, h, 0.82), 0.342], [x, lerp(0.09, h, 0.42), 0.348], [x, 0.086, 0.35]]); both(sheet(deck, N(26, 8), N(28, 8), 0.011, { out: q => [0.2, 0.6, 1] }), CARBON, WEAVE);
    both(sheet(rows.slice(1).map(([x, h]) => { const k = h * 0.84; return [[x + 0.02, k, 0.345], [x + 0.02, k, 0.41], [x + 0.02, k - 0.012, 0.448], [x + 0.02, lerp(Math.min(0.13, k * 0.7), k, 0.6), 0.462], [x + 0.02, Math.min(0.13, k * 0.7), 0.466]]; }), N(20, 6), N(16, 6), 0.01, { out: () => [0.2, 0.6, 1] }), CARBON, WEAVE);
    if (some) for (const z of [0.115, 0.232]) both(sheet([[-1.52, 0.13], [-1.8, 0.236], [-2.1, 0.33]].map(([x, h]) => [[x, 0.1, z + 0.01], [x, h, z]]), N(10, 3), 3, 0.008, { out: () => [0, 0, 1] }), CARBON, WEAVE); }
  // gearbox and crash structure, ending in the rain light
  body.add(skin([[-1.4, 0.13, 0.16, 0.4], [-1.75, 0.1, 0.15, 0.4], [-2.05, 0.062, 0.105, 0.345], [-2.19, 0.052, 0.09, 0.318], [-2.215, 0.058, 0.1, 0.305]].map(([x, w, h, y]) => [[-w, -h], [0, -h * 1.04], [w, -h], [w * 1.08, 0], [w, h], [0, h * 1.04], [-w, h], [-w * 1.08, 0]].map(([z, v]) => [x, y + v, z])), N(20, 6), N(32, 12), { cap1: [-1, 0, 0] }), CARBON, WEAVE);
  body.add(move(block(0.05, 0.214, 0.128, 0.022, fine ? 4 : 1), -2.234, LAMP[1], 0), BLACK, PLASTIC);

  // ---- front wing: four elements that sweep back and arch up towards tall end plates
  const V = (zs, x, y, c, t, th = 0.085, cam = 0.06) => zs.map((z, i) => ({ at: [x[i], y[i], z], c: c[i], t: t[i], th, cam })), span = [0.125, 0.25, 0.42, 0.6, 0.78, 0.9, 0.945], full = z => [...z.slice(1).map(v => -v).reverse(), ...z], sym = a => [...a.slice(1).reverse(), ...a], sp = fine ? 30 : N(24, 6), pr = N(11, 4);
  const plain = !L.front, lip = (side, u, v) => side > 0 ? art('lip', u, 1 - v) : art('lip', 0.5, 0.97);
  if (plain) { const z = [0, 0.14, 0.28, 0.45, 0.63, 0.8, 0.9, 0.95]; body.add(wing(V(full(z), sym([2.975, 2.975, 2.962, 2.93, 2.875, 2.805, 2.755, 2.73]), sym([0.084, 0.08, 0.068, 0.06, 0.06, 0.066, 0.074, 0.08]), sym([0.23, 0.235, 0.25, 0.27, 0.278, 0.27, 0.255, 0.245]), sym([0.03, 0.04, 0.06, 0.075, 0.075, 0.07, 0.06, 0.06]), 0.08, 0.05), sp * 2, pr, { uv: (side, u, v) => side > 0 ? art('lip', u, 1 - v) : art('lip', 0.5, 0.97) }), '#ffffff', PAINT); }
  const flaps = [[[2.785, 2.775, 2.74, 2.69, 2.625, 2.575, 2.555], [0.118, 0.106, 0.098, 0.096, 0.1, 0.108, 0.112], [0.15, 0.158, 0.164, 0.164, 0.158, 0.148, 0.143], [0.36, 0.36, 0.35, 0.33, 0.31, 0.3, 0.3]], [[2.665, 2.642, 2.598, 2.542, 2.478, 2.432, 2.414], [0.176, 0.178, 0.176, 0.17, 0.166, 0.166, 0.168], [0.126, 0.14, 0.15, 0.15, 0.142, 0.13, 0.126], [0.5, 0.56, 0.57, 0.53, 0.47, 0.43, 0.42]], [[2.562, 2.528, 2.472, 2.412, 2.35, 2.308, 2.292], [0.222, 0.25, 0.262, 0.252, 0.232, 0.22, 0.217], [0.096, 0.118, 0.134, 0.134, 0.12, 0.108, 0.102], [0.58, 0.74, 0.8, 0.74, 0.62, 0.55, 0.53]]], deep = '#' + new THREE.Color(M).multiplyScalar(0.42).getHexString(), tint = light ? [[deep, GLOSS], [M, GLOSS], [CARBON, WEAVE]] : [[M, GLOSS], [CARBON, WEAVE], [M, GLOSS]];
  if (plain) flaps.forEach(([x, y, c, t], i) => both(wing(V(span, x, y, c, t), sp, pr), ...tint[i]));
  if (fine && plain) for (const z of [0.3, 0.5, 0.7]) { const at = (f, u) => { const g = i => profile(span.map((v, k) => [v, f[i][k]])), c = g(2)(z), t = g(3)(z); return [g(0)(z) - u * c * Math.cos(t), g(1)(z) + u * c * Math.sin(t) + 0.004, z]; }; for (const [a, b] of [[0, 1], [1, 2]]) both(tube([at(flaps[a], 0.72), at(flaps[b], 0.16)], [0.0022, 0.011], { n: 1, m: 6, lay: [1, 0.4, 0] }), '#8c9096', METAL); }
  if (plain) both(sheet([[2.79, 0.046, 0.075, 0.1], [2.7, 0.044, 0.11, 0.175], [2.56, 0.044, 0.15, 0.262], [2.4, 0.046, 0.186, 0.332], [2.27, 0.05, 0.2, 0.368], [2.235, 0.054, 0.202, 0.374]].map(([x, a, b, c], i) => [[x, a, 0.946], [x - 0.004, b, 0.956 + i * 0.001], [x - 0.012 - i * 0.004, c, 0.968 + i * 0.002]]), N(24, 6), N(10, 4), 0.009, { out: () => [0, 0, 1], uv: onto('noseR'), uv2: () => art('noseR', 0.5, 0.03) }), 'nose');
  if (plain) both(sheet([2.8, 2.66, 2.48, 2.32, 2.2].map((x, i) => [[x, 0.046, 0.925], [x, 0.043, 0.958], [x, 0.05 + i * 0.002, 0.985]]), N(14, 4), N(5, 2), 0.008, { out: () => [0, 1, 0] }), CARBON, WEAVE);
  if (some && plain) both(sheet([2.72, 2.6, 2.44, 2.3].map((x, i) => [[x, 0.12 + i * 0.03, 0.962], [x, 0.126 + i * 0.03, 0.976], [x, 0.142 + i * 0.03, 0.986]]), N(10, 4), 3, 0.006, { out: () => [0, 1, 0] }), CARBON, WEAVE);
  if (!plain) NOSEWING[L.front]({ body, both, V, full, sym, sp, pr, N, fine, some, lip, tint, flaps, span, M, deep, acc: tm.deep || M, light });
  if (some && Y.ears) both(tube([[2.02, 0.45, 0.15], [2.02, 0.45, 0.27]], [0.019, 0.034], { n: 1, m: N(16, 8) }), BLACK, PLASTIC);

  // ---- another engine cover
  if (L.cover) COVER[L.cover]?.({ body, both, V, full, sym, N, fine, some, M, spine, pod: pg, acc: tm.deep || M });

  // ---- rear wing: a hollowed main plane, end plates that lean in towards the floor, and two hoops holding it up
  if (L.rear) TAILWING[L.rear]({ body, both, V, full, sym, N, fine, some, acc: tm.deep || M }); else {
  { const z = [0, 0.2, 0.38, 0.5, 0.552], e = V(full(z), sym([-1.79, -1.79, -1.785, -1.778, -1.775]), sym([0.808, 0.812, 0.832, 0.852, 0.862]), sym([0.29, 0.29, 0.285, 0.28, 0.278]), sym([0.13, 0.13, 0.12, 0.1, 0.09]), 0.1, 0.085); body.add(wing(e, N(40, 8), N(13, 5)), CARBON, WEAVE); }
  both(sheet([[[-1.93, 0.375, 0.47], [-1.885, 0.52, 0.492], [-1.8, 0.68, 0.536], [-1.735, 0.82, 0.56], [-1.705, 0.948, 0.566]], [[-1.965, 0.365, 0.469], [-1.955, 0.52, 0.491], [-1.92, 0.685, 0.536], [-1.89, 0.835, 0.56], [-1.875, 0.978, 0.566]], [[-2.015, 0.358, 0.468], [-2.055, 0.52, 0.491], [-2.09, 0.69, 0.536], [-2.09, 0.85, 0.56], [-2.08, 1.002, 0.566]], [[-2.05, 0.352, 0.467], [-2.12, 0.52, 0.49], [-2.185, 0.69, 0.536], [-2.218, 0.86, 0.56], [-2.24, 1.022, 0.566]]], N(22, 6), N(30, 8), 0.012, { out: () => [0, 0, 1], uv: onto('tailR'), uv2: (u, v, p) => art('tailR', 0.06, (p[1] - 0.34) / 0.695) }), 'tail');
  for (const [y, x, c, t] of [[0.418, -1.86, 0.17, 0.26], [0.486, -1.98, 0.13, 0.55]]) { const z = [0, 0.12, 0.3, 0.47]; body.add(wing(V(full(z), sym([x, x, x + 0.004, x + 0.01]), sym([y + 0.03, y + 0.026, y, y - 0.004]), sym([c, c, c, c]), sym([t, t, t, t]), 0.1, 0.1), N(26, 6), N(9, 4)), CARBON, WEAVE); }
  if (some) for (const z of [0.062, -0.062]) body.add(tube([[-1.7, 0.6, z * 0.7], [-1.67, 0.74, z], [-1.66, 0.87, z], [-1.71, 0.938, z], [-1.81, 0.942, z], [-1.9, 0.884, z]], t => [0.006, lerp(0.045, 0.026, t)], { n: N(26, 8), m: 8 }), CARBON, WEAVE);
  if (some) body.add(tube([[-1.88, 0.885, 0], [-1.98, 0.93, 0], [-2.1, 0.965, 0], [-2.16, 0.98, 0]], t => { const w = 0.02 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)) + 0.004; return [w, w]; }, { n: N(14, 5), m: N(12, 6) }), BLACK, PLASTIC); }

  // ---- suspension: flattened arms, push rods, steering and drive
  const arm = (a, b, c = 0.036, h = 0.009) => both(tube([a, b], [h, c], { n: 1, m: N(12, 6), lay: [1, 0, 0] }), CARBON, WEAVE);
  arm([2.16, 0.575, 0.14], [1.885, 0.53, 0.66], 0.05); arm([1.52, 0.615, 0.19], [1.82, 0.53, 0.66], 0.05); arm([2.18, 0.31, 0.12], [1.88, 0.225, 0.66], 0.046); arm([1.5, 0.3, 0.15], [1.82, 0.225, 0.66], 0.046); arm([2.0, 0.42, 0.14], [1.98, 0.4, 0.64], 0.026); if (some) arm([1.86, 0.57, 0.17], [1.85, 0.25, 0.62], 0.02, 0.011);
  arm([-1.08, 0.5, 0.16], [-1.52, 0.52, 0.58], 0.044); arm([-1.78, 0.48, 0.08], [-1.6, 0.52, 0.58], 0.044); arm([-1.04, 0.24, 0.24], [-1.52, 0.2, 0.58], 0.042); arm([-1.86, 0.25, 0.1], [-1.6, 0.2, 0.58], 0.04); arm([-1.55, 0.36, 0.08], [-1.55, 0.36, 0.58], 0.05, 0.03); if (some) arm([-1.22, 0.26, 0.2], [-1.5, 0.49, 0.56], 0.018, 0.01);

  // ---- halo, mirrors, cameras
  { const hoop = [[-0.36, 0.69, 0.285], [-0.24, 0.752, 0.305], [-0.1, 0.822, 0.322], [0.08, 0.886, 0.322], [0.28, 0.928, 0.292], [0.46, 0.942, 0.22], [0.57, 0.944, 0.12], [0.605, 0.944, 0]], path = [...hoop, ...hoop.slice(0, -1).reverse().map(([x, y, z]) => [x, y, -z])], thickAt = t => { const e = Math.abs(t - 0.5) * 2; return [0.031 + 0.02 * smooth(0.55, 1, e), 0.024 + 0.034 * smooth(0.6, 1, e)]; };
    const [hc, hf] = haloOf(L.halo, M); body.add(tube(path, thickAt, { n: N(90, 22), m: N(20, 8), lay: [0, 1, 0] }), hc, hf); body.add(tube([[0.585, 0.944, 0], [0.66, 0.925, 0], [0.76, 0.865, 0], [0.86, 0.79, 0], [0.955, 0.722, 0]], t => [0.009 + 0.02 * Math.exp(-t * 9), 0.031 + 0.006 * t], { n: N(20, 6), m: N(16, 8) }), hc, hf);
    if (fine) body.add(sheet([[-0.02, 0.9], [0.14, 0.945], [0.3, 0.972]].map(([x, y]) => [[x, y - 0.03, 0.318 - x * 0.09], [x - 0.03, y, 0.322 - x * 0.09]]), 8, 2, 0.006, { out: () => [0, 0, 1] }), CARBON, WEAVE), body.add(mirror(sheet([[-0.02, 0.9], [0.14, 0.945], [0.3, 0.972]].map(([x, y]) => [[x, y - 0.03, 0.318 - x * 0.09], [x - 0.03, y, 0.322 - x * 0.09]]), 8, 2, 0.006, { out: () => [0, 0, 1] })), CARBON, WEAVE); }
  if (L.mirrors) MIRRORS[L.mirrors]({ both, N, fine, some, M, acc: tm.deep || M }); else { const mz = 0.525, shell = skin([[0.65, 0.012, 0.07], [0.642, 0.022, 0.08], [0.615, 0.031, 0.088], [0.585, 0.033, 0.09]].map(([x, h, w]) => [[-w, -h * 0.55], [-w * 0.93, -h * 0.94], [0, -h], [w * 0.93, -h * 0.94], [w, -h * 0.55], [w, h * 0.55], [w * 0.93, h * 0.94], [0, h], [-w * 0.93, h * 0.94], [-w, h * 0.55]].map(([z, y]) => [x, 0.812 + y + z * 0.06, mz + z])), N(12, 4), N(44, 14), { cap0: [1, 0, 0], cap1: [-1, 0, 0] }); both(shell, M, GLOSS); both(move(block(0.004, 0.052, 0.164, 0.002, 1), 0.584, 0.812, mz), '#c4ccd2', GLASS); if (some) { both(tube([[0.625, 0.785, 0.47], [0.61, 0.745, 0.38], [0.6, 0.7, 0.29]], [0.006, 0.02], { n: N(8, 3), m: 8 }), CARBON, WEAVE); both(tube([[0.62, 0.782, 0.56], [0.6, 0.7, 0.55]], [0.005, 0.016], { n: 2, m: 8 }), CARBON, WEAVE); } }
  body.add(tube([[-0.18, 1.07 + lift, 0], [-0.185, 1.142 + lift, 0]], t => [0.014, 0.034 - 0.006 * t], { n: 3, m: N(14, 6) }), BLACK, PLASTIC);
  if (some) { body.add(tube([[1.2, 0.71, 0], [1.19, 0.79, 0]], [0.005, 0.009], { n: 1, m: 8 }), BLACK, PLASTIC); body.add(tube([[1.19, 0.79, 0], [1.24, 0.792, 0]], [0.004, 0.004], { n: 1, m: 8, lay: [0, 1, 0] }), '#9a9da2', METAL); }

  // ---- inside the cockpit
  { const pad = [[0.36, 0.735, 0.205], [0.2, 0.77, 0.196], [0.04, 0.8, 0.176], [-0.045, 0.82, 0.1], [-0.062, 0.825, 0]]; body.add(tube([...pad, ...pad.slice(0, -1).reverse().map(([x, y, z]) => [x, y, -z])], t => [0.034, 0.05], { n: N(44, 12), m: N(16, 8), lay: [0, 1, 0] }), '#141518', SOFT); body.add(move(block(0.12, 0.09, 0.32, 0.02, fine ? 3 : 1), 0.755, 0.688, 0), CARBON, WEAVE); body.add(move(block(0.24, 0.3, 0.36, 0.04, fine ? 3 : 1), -0.05, 0.6, 0), '#101114', SOFT); }

  // ---- parts that move on their own
  const flap = new Kit(); if (FLAPS[L.rear]) FLAPS[L.rear]({ flap, V, full, sym, N, some }); else { const z = [0, 0.25, 0.45, 0.538], e = V(full(z), sym([0.152, 0.152, 0.152, 0.152]), sym([-0.108, -0.108, -0.1, -0.094]), sym([0.188, 0.188, 0.182, 0.178]), sym([0.62, 0.62, 0.6, 0.58]), 0.09, 0.09); flap.add(wing(e, N(36, 6), N(12, 4), { uv: (side, u, v) => side < 0 ? art('flapB', u, v) : art('flapT', 1 - u, v) }), '#ffffff', PAINT); if (some) flap.add(wing(V(full([0, 0.3, 0.537]), sym([-0.002, -0.002, -0.002]), sym([0.004, 0.006, 0.01]), sym([0.016, 0.016, 0.016]), sym([1.5, 1.5, 1.5]), 0.3, 0), N(12, 4), 4), CARBON, WEAVE); }
  return { body, flap };
}

// ==== what can be bought in the garage (shop.js). Each of these takes the place of the factory part above, or is added to it. acc is the second colour of the team
const BRASS = [0.16, 1, 0, 0], POLISH = [0.07, 1, 0, 0], haloOf = (h, M) => h === 'carbon' ? [CARBON, WEAVE] : h === 'chrome' ? ['#dfe3e7', POLISH] : h === 'gold' ? ['#dba63c', BRASS] : [h || M, GLOSS];
// the artwork of an end plate, laid over a plate of another size: name of the art, then left, bottom, right and top of the plate
const over = (name, x0, y0, x1, y1) => (u, v, p) => art(name, (p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0));
const plateF = (g, rows, zs, top) => g.both(sheet(rows.map(([x, ...ys], i) => ys.map((y, j) => [x - 0.004 * j, y, zs(i / (rows.length - 1), j / (ys.length - 1))])), g.N(24, 6), g.N(10, 4), 0.009, { out: () => [0, 0, 1], uv: over('noseR', 2.2, 0.035, 2.82, top), uv2: () => art('noseR', 0.5, 0.03) }), 'nose');
const NOSEWING = {
  // the outer ends run far back, rise and become narrower until all four elements meet in a point
  arrow(g) {
    const z = [0, 0.14, 0.28, 0.45, 0.63, 0.78, 0.88, 0.955]; g.body.add(wing(g.V(g.full(z), g.sym([2.975, 2.972, 2.946, 2.884, 2.784, 2.662, 2.55, 2.43]), g.sym([0.084, 0.079, 0.067, 0.06, 0.064, 0.09, 0.138, 0.212]), g.sym([0.23, 0.236, 0.25, 0.262, 0.25, 0.198, 0.136, 0.07]), g.sym([0.03, 0.04, 0.06, 0.085, 0.11, 0.14, 0.17, 0.2]), 0.08, 0.05), g.sp * 2, g.pr, { uv: g.lip }), '#ffffff', PAINT);
    const rows = [[[2.785, 2.768, 2.706, 2.612, 2.496, 2.396, 2.34], [0.118, 0.107, 0.1, 0.108, 0.144, 0.202, 0.248], [0.15, 0.158, 0.162, 0.152, 0.12, 0.076, 0.048], [0.36, 0.36, 0.36, 0.35, 0.33, 0.32, 0.32]], [[2.665, 2.638, 2.568, 2.472, 2.376, 2.314, 2.285], [0.176, 0.179, 0.178, 0.182, 0.211, 0.252, 0.284], [0.126, 0.14, 0.146, 0.132, 0.094, 0.056, 0.032], [0.5, 0.55, 0.56, 0.52, 0.45, 0.4, 0.38]], [[2.562, 2.526, 2.456, 2.37, 2.306, 2.272, 2.256], [0.222, 0.249, 0.262, 0.258, 0.268, 0.294, 0.314], [0.096, 0.116, 0.124, 0.104, 0.064, 0.036, 0.018], [0.58, 0.74, 0.8, 0.72, 0.6, 0.5, 0.48]]];
    rows.forEach(([x, y, c, t], i) => g.both(wing(g.V(g.span, x, y, c, t), g.sp, g.pr), ...g.tint[i])); plateF(g, [[2.462, 0.196, 0.208, 0.218], [2.4, 0.196, 0.226, 0.252], [2.34, 0.212, 0.252, 0.288], [2.285, 0.24, 0.282, 0.324], [2.234, 0.276, 0.316, 0.354]], (u, v) => 0.954 + 0.022 * v + 0.006 * u, 0.36);
  },
  // one thin plane with one thin flap above it, and low end plates
  razor(g) {
    const z = [0, 0.14, 0.28, 0.45, 0.63, 0.8, 0.9, 0.95]; g.body.add(wing(g.V(g.full(z), g.sym([2.93, 2.93, 2.922, 2.9, 2.865, 2.82, 2.79, 2.775]), g.sym([0.088, 0.086, 0.08, 0.076, 0.076, 0.078, 0.08, 0.082]), g.sym([0.165, 0.168, 0.172, 0.174, 0.172, 0.164, 0.158, 0.154]), g.sym([0.02, 0.025, 0.035, 0.04, 0.04, 0.035, 0.03, 0.03]), 0.075, 0.03), g.sp * 2, g.pr, { uv: g.lip }), '#ffffff', PAINT);
    g.both(wing(g.V(g.span, [2.79, 2.783, 2.758, 2.722, 2.678, 2.64, 2.625], [0.128, 0.128, 0.126, 0.124, 0.124, 0.125, 0.126], [0.086, 0.088, 0.09, 0.09, 0.086, 0.08, 0.078], [0.16, 0.18, 0.2, 0.2, 0.18, 0.16, 0.16], 0.075, 0.04), g.sp, g.pr), g.M, GLOSS); if (g.fine) for (const z of [0.34, 0.68]) { const k = profile([[0.34, 2.744], [0.68, 2.664]])(z); g.both(tube([[k + 0.012, 0.09, z], [k - 0.026, 0.134, z]], [0.0025, 0.013], { n: 1, m: 6, lay: [1, 0.4, 0] }), '#8c9096', METAL); }
    plateF(g, [[2.81, 0.05, 0.078, 0.1], [2.76, 0.046, 0.104, 0.158], [2.68, 0.045, 0.114, 0.184], [2.59, 0.047, 0.118, 0.192], [2.52, 0.058, 0.122, 0.188], [2.485, 0.082, 0.13, 0.172]], (u, v) => 0.948 + 0.012 * v, 0.215); g.both(sheet([2.8, 2.7, 2.6, 2.5].map((x, i) => [[x, 0.05, 0.93], [x, 0.047, 0.958], [x, 0.054 + i * 0.002, 0.98]]), g.N(12, 4), g.N(5, 2), 0.008, { out: () => [0, 1, 0] }), CARBON, WEAVE);
  },
  // five flaps, each steeper than the one in front, between end plates half as tall again
  stack(g) {
    const z = [0, 0.14, 0.28, 0.45, 0.63, 0.8, 0.9, 0.95]; g.body.add(wing(g.V(g.full(z), g.sym([2.975, 2.975, 2.966, 2.94, 2.892, 2.83, 2.785, 2.762]), g.sym([0.084, 0.08, 0.068, 0.06, 0.06, 0.064, 0.07, 0.076]), g.sym([0.215, 0.22, 0.234, 0.25, 0.258, 0.254, 0.244, 0.236]), g.sym([0.04, 0.05, 0.075, 0.095, 0.095, 0.09, 0.08, 0.08]), 0.08, 0.06), g.sp * 2, g.pr, { uv: g.lip }), '#ffffff', PAINT);
    const at = [0.125, 0.42, 0.72, 0.945], F = [[[2.8, 2.765, 2.69, 2.6], [0.112, 0.102, 0.1, 0.108], [0.128, 0.138, 0.134, 0.124], [0.42, 0.44, 0.42, 0.38]], [[2.712, 2.665, 2.594, 2.512], [0.16, 0.164, 0.164, 0.166], [0.112, 0.124, 0.12, 0.108], [0.62, 0.68, 0.64, 0.56]], [[2.638, 2.582, 2.514, 2.44], [0.206, 0.232, 0.23, 0.22], [0.1, 0.112, 0.108, 0.096], [0.8, 0.9, 0.84, 0.72]], [[2.574, 2.51, 2.446, 2.38], [0.246, 0.296, 0.292, 0.272], [0.088, 0.1, 0.096, 0.086], [0.94, 1.08, 1, 0.86]], [[2.518, 2.45, 2.39, 2.328], [0.282, 0.356, 0.348, 0.32], [0.076, 0.088, 0.084, 0.076], [1.02, 1.2, 1.12, 0.96]]], dark = [CARBON, WEAVE], hue = [g.tint[0], dark, [g.M, GLOSS], dark, [g.acc, GLOSS]];
    F.forEach(([x, y, c, t], i) => g.both(wing(g.V(at, x, y, c, t, 0.085, 0.07), Math.max(3, Math.round(g.sp * 0.8)), Math.max(3, g.pr - 2)), ...hue[i])); if (g.fine) for (const z of [0.34, 0.6]) { const p = i => { const [x, y, c, t] = F[i].map(l => profile(at.map((v, k) => [v, l[k]]))(z)); return [x - 0.5 * c * Math.cos(t), y + 0.5 * c * Math.sin(t), z]; }; g.both(tube([0, 1, 2, 3, 4].map(p), [0.0022, 0.012], { n: 8, m: 6, lay: [1, 0.4, 0] }), '#8c9096', METAL); }
    plateF(g, [[2.81, 0.046, 0.09, 0.13], [2.72, 0.044, 0.15, 0.25], [2.6, 0.044, 0.2, 0.352], [2.46, 0.046, 0.236, 0.418], [2.32, 0.05, 0.25, 0.446], [2.236, 0.056, 0.252, 0.45]], (u, v) => 0.946 + 0.026 * v, 0.455); g.both(sheet([2.8, 2.66, 2.48, 2.32, 2.24].map((x, i) => [[x, 0.046, 0.925], [x, 0.043, 0.958], [x, 0.05 + i * 0.002, 0.985]]), g.N(14, 4), g.N(5, 2), 0.008, { out: () => [0, 1, 0] }), CARBON, WEAVE);
    if (g.some) for (const y of [0.2, 0.3]) g.both(sheet([2.6, 2.48, 2.36, 2.26].map((x, i) => [[x, y + i * 0.016, 0.955], [x, y + 0.004 + i * 0.016, 0.972], [x, y + 0.014 + i * 0.016, 0.984]]), g.N(10, 4), 3, 0.006, { out: () => [0, 1, 0] }), CARBON, WEAVE);
  },
  // the factory wing drawn in a little, so that there is room for three small wings outside each end plate; two more stand on top of it, and two horns on the nose
  canard(g) {
    const k = 0.9, z = [0, 0.14, 0.28, 0.45, 0.63, 0.8, 0.9, 0.95].map(v => v * k); g.body.add(wing(g.V(g.full(z), g.sym([2.975, 2.975, 2.962, 2.93, 2.875, 2.805, 2.755, 2.73]), g.sym([0.084, 0.08, 0.068, 0.06, 0.06, 0.066, 0.074, 0.08]), g.sym([0.23, 0.235, 0.25, 0.27, 0.278, 0.27, 0.255, 0.245]), g.sym([0.03, 0.04, 0.06, 0.075, 0.075, 0.07, 0.06, 0.06]), 0.08, 0.05), g.sp * 2, g.pr, { uv: g.lip }), '#ffffff', PAINT);
    g.flaps.forEach(([x, y, c, t], i) => g.both(wing(g.V(g.span.map(v => 0.125 + (v - 0.125) * 0.89), x.map((v, j) => v + 0.026 * i * g.span[j]), y, c, t), g.sp, g.pr), ...g.tint[i])); plateF(g, [[2.79, 0.046, 0.08, 0.11], [2.7, 0.044, 0.125, 0.205], [2.56, 0.044, 0.17, 0.3], [2.4, 0.046, 0.198, 0.356], [2.29, 0.05, 0.208, 0.378], [2.256, 0.054, 0.21, 0.383]], (u, v) => 0.856 + 0.014 * v, 0.385);
    // the little wings: they curve upwards to the back and end in a turned-up lip
    [[2.76, 2.4, 0.062, 0.1], [2.7, 2.35, 0.128, 0.19], [2.62, 2.31, 0.206, 0.282]].forEach(([a, b, y0, y1], n) => g.both(sheet([0, 0.33, 0.67, 1].map(t => { const x = lerp(a, b, t), y = lerp(y0, y1, t ** 1.6), w = lerp(0.045, 0.118, Math.sqrt(t)); return [[x, y, 0.862], [x - 0.006, y + 0.002, 0.862 + w * 0.6], [x - 0.012, y + 0.006, 0.862 + w * 0.92], [x - 0.016, y + 0.028, 0.862 + w]]; }), g.N(14, 4), g.N(9, 3), 0.007, { out: () => [0, 1, 0] }), n === 1 ? CARBON : g.acc, n === 1 ? WEAVE : GLOSS));
    if (g.some) { [[2.565, 0.262, 0.105, 0.42], [2.485, 0.326, 0.09, 0.56]].forEach(([x, y, c, t], n) => g.both(wing(g.V([0.6, 0.7, 0.8, 0.864], [x + 0.03, x + 0.02, x + 0.006, x], [y - 0.006, y, y, y - 0.004], [c, c, c, c], [t, t, t, t], 0.1, 0.09), g.N(14, 4), g.N(9, 3)), n ? g.acc : CARBON, n ? GLOSS : WEAVE)); g.both(sheet([[2.62, 0.246, 0.262, 0.28], [2.54, 0.236, 0.29, 0.336], [2.46, 0.25, 0.32, 0.378], [2.4, 0.3, 0.346, 0.392]].map(([x, a, b, c]) => [[x, a, 0.6], [x, b, 0.598], [x, c, 0.596]]), g.N(10, 3), g.N(6, 3), 0.006, { out: () => [0, 0, 1] }), CARBON, WEAVE); }
    g.both(tube([[2.44, 0.452, 0.1], [2.41, 0.49, 0.165], [2.36, 0.548, 0.22], [2.285, 0.612, 0.252], [2.21, 0.655, 0.262]], t => [0.0075 - 0.003 * t, 0.052 * (1 - t) ** 0.7 + 0.008], { n: g.N(20, 5), m: g.N(12, 6), lay: [1, 0, 0] }), g.acc, GLOSS);
  },
};

// the hinge line of the flap must stay where it is (FLAP), or the DRS would swing it round the wrong point
const upright = (g, x = -1.88, y = 0.885) => { if (g.some) g.body.add(tube([[x, y, 0], [(x - 2.1) / 2, y + 0.045, 0], [-2.1, 0.965, 0], [-2.16, 0.98, 0]], t => { const w = 0.02 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)) + 0.004; return [w, w]; }, { n: g.N(14, 5), m: g.N(12, 6) }), BLACK, PLASTIC); };
const plateR = (g, rows, box) => g.both(sheet(rows, g.N(22, 6), g.N(30, 8), 0.012, { out: () => [0, 0, 1], uv: box ? over('tailR', ...box) : onto('tailR'), uv2: (u, v, p) => art('tailR', 0.06, (p[1] - 0.34) / 0.695) }), 'tail');
const beams = (g, list, w = 0.47) => { for (const [y, x, c, t] of list) g.body.add(wing(g.V(g.full([0, w * 0.26, w * 0.64, w]), g.sym([x, x, x + 0.004, x + 0.01]), g.sym([y + 0.03, y + 0.026, y, y - 0.004]), g.sym([c, c, c, c]), g.sym([t, t, t, t]), 0.1, 0.1), g.N(26, 6), g.N(9, 4)), CARBON, WEAVE); }, BEAMS = [[0.418, -1.86, 0.17, 0.26], [0.486, -1.98, 0.13, 0.55]];
const hoops = g => { if (g.some) for (const z of [0.062, -0.062]) g.body.add(tube([[-1.7, 0.6, z * 0.7], [-1.67, 0.74, z], [-1.66, 0.87, z], [-1.71, 0.938, z], [-1.81, 0.942, z], [-1.9, 0.884, z]], t => [0.006, lerp(0.045, 0.026, t)], { n: g.N(26, 8), m: 8 }), CARBON, WEAVE); };
// a flat arm bent in its own plane: path in x and y, depth(t) from edge to edge
const bent = (g, path, z, depth, th) => { const f = curve(path.map((_, i) => i), path), n = g.N(40, 8), last = path.length - 1; return sheet(Array.from({ length: n + 1 }, (_, i) => { const u = last * i / n, [x, y] = f(u), [ax, ay] = f(Math.max(0, u - 0.02)), [bx, by] = f(Math.min(last, u + 0.02)), l = Math.hypot(bx - ax, by - ay), d = depth(i / n) / 2, nx = -(by - ay) / l * d, ny = (bx - ax) / l * d; return [[x - nx, y - ny, z], [x, y, z * 1.002], [x + nx, y + ny, z]]; }), n, g.N(6, 2), th, { out: () => [0, 0, Math.sign(z)] }); };
const TAILWING = {
  // the main plane hangs down in the middle and all but disappears towards the end plates
  spoon(g) {
    const z = [0, 0.13, 0.26, 0.38, 0.47, 0.552]; g.body.add(wing(g.V(g.full(z), g.sym([-1.776, -1.778, -1.792, -1.824, -1.868, -1.912]), g.sym([0.782, 0.788, 0.822, 0.872, 0.908, 0.93]), g.sym([0.3, 0.297, 0.272, 0.22, 0.165, 0.118]), g.sym([0.07, 0.075, 0.09, 0.1, 0.09, 0.07]), 0.1, 0.095), g.N(46, 10), g.N(13, 5)), CARBON, WEAVE);
    plateR(g, [[[-1.93, 0.375, 0.47], [-1.885, 0.52, 0.492], [-1.81, 0.68, 0.536], [-1.8, 0.82, 0.56], [-1.83, 0.93, 0.566]], [[-1.965, 0.365, 0.469], [-1.955, 0.52, 0.491], [-1.925, 0.685, 0.536], [-1.93, 0.835, 0.56], [-1.95, 0.972, 0.566]], [[-2.015, 0.358, 0.468], [-2.055, 0.52, 0.491], [-2.09, 0.69, 0.536], [-2.1, 0.85, 0.56], [-2.1, 1.002, 0.566]], [[-2.05, 0.352, 0.467], [-2.12, 0.52, 0.49], [-2.185, 0.69, 0.536], [-2.218, 0.86, 0.56], [-2.24, 1.022, 0.566]]]); beams(g, BEAMS); hoops(g); upright(g, -1.9, 0.852);
  },
  // a single thin blade between small end plates, and only one beam wing
  razor(g) {
    const z = [0, 0.2, 0.38, 0.5, 0.552]; g.body.add(wing(g.V(g.full(z), g.sym([-1.872, -1.872, -1.87, -1.868, -1.866]), g.sym([0.9, 0.901, 0.904, 0.908, 0.91]), g.sym([0.192, 0.192, 0.19, 0.188, 0.186]), g.sym([0.05, 0.05, 0.045, 0.04, 0.04]), 0.075, 0.03), g.N(40, 8), g.N(13, 5)), CARBON, WEAVE);
    plateR(g, [[[-1.95, 0.375, 0.47], [-1.93, 0.52, 0.492], [-1.905, 0.68, 0.536], [-1.862, 0.82, 0.56], [-1.835, 0.925, 0.566]], [[-1.98, 0.365, 0.469], [-1.98, 0.52, 0.491], [-1.985, 0.685, 0.536], [-1.97, 0.835, 0.56], [-1.955, 0.95, 0.566]], [[-2.015, 0.358, 0.468], [-2.045, 0.52, 0.491], [-2.075, 0.69, 0.536], [-2.09, 0.85, 0.56], [-2.095, 0.978, 0.566]], [[-2.04, 0.352, 0.467], [-2.09, 0.52, 0.49], [-2.145, 0.69, 0.536], [-2.19, 0.86, 0.56], [-2.225, 0.995, 0.566]]]); beams(g, BEAMS.slice(0, 1)); hoops(g); upright(g, -1.93, 0.915);
  },
  // nothing below the wing: two broad arms rise in front of it and take hold of it from above, and the end plates are only as tall as the wing
  swan(g) {
    const z = [0, 0.2, 0.38, 0.5, 0.552]; g.body.add(wing(g.V(g.full(z), g.sym([-1.79, -1.79, -1.785, -1.778, -1.775]), g.sym([0.808, 0.812, 0.832, 0.852, 0.862]), g.sym([0.29, 0.29, 0.285, 0.28, 0.278]), g.sym([0.13, 0.13, 0.12, 0.1, 0.09]), 0.1, 0.085), g.N(40, 8), g.N(13, 5)), CARBON, WEAVE);
    plateR(g, [[[-1.735, 0.83, 0.562], [-1.715, 0.87, 0.565], [-1.705, 0.91, 0.567], [-1.71, 0.955, 0.568]], [[-1.84, 0.788, 0.56], [-1.84, 0.85, 0.563], [-1.84, 0.92, 0.567], [-1.84, 0.988, 0.568]], [[-2.05, 0.776, 0.56], [-2.055, 0.85, 0.563], [-2.06, 0.93, 0.567], [-2.065, 1.012, 0.568]], [[-2.2, 0.83, 0.561], [-2.22, 0.89, 0.564], [-2.234, 0.95, 0.567], [-2.244, 1.028, 0.568]]], [-2.36, 0.44, -1.66, 1.045]); beams(g, BEAMS, 0.3);
    for (const s of [1, -1]) g.body.add(bent(g, [[-1.955, 0.45], [-1.832, 0.548], [-1.728, 0.676], [-1.678, 0.822], [-1.696, 0.945], [-1.778, 1.01], [-1.876, 0.978], [-1.915, 0.872]], 0.22 * s, t => 0.098 - 0.03 * t + 0.012 * Math.sin(Math.PI * t), 0.017), g.acc, GLOSS); if (g.some) for (const s of [1, -1]) g.body.add(sheet([[[-1.93, 0.4, 0.3 * s], [-1.93, 0.46, 0.3 * s]], [[-2.05, 0.4, 0.3 * s], [-2.05, 0.51, 0.3 * s]]], 4, 3, 0.008, { out: () => [0, 0, s] }), CARBON, WEAVE); upright(g);
  },
  // three planes. The tall end plates are open at the front: four slats with air between them
  stack(g) {
    const z = [0, 0.2, 0.38, 0.5, 0.552]; for (const [x, y, c, t] of [[[-1.776, -1.776, -1.776, -1.776, -1.776], [0.786, 0.788, 0.798, 0.81, 0.816], [0.268, 0.268, 0.264, 0.26, 0.258], [0.13, 0.13, 0.12, 0.11, 0.1]], [[-1.842, -1.842, -1.84, -1.838, -1.836], [0.886, 0.888, 0.894, 0.9, 0.904], [0.212, 0.212, 0.21, 0.206, 0.204], [0.26, 0.26, 0.25, 0.24, 0.23]]]) g.body.add(wing(g.V(g.full(z), g.sym(x), g.sym(y), g.sym(c), g.sym(t), 0.1, 0.085), g.N(40, 8), g.N(13, 5)), CARBON, WEAVE);
    plateR(g, [[[-1.93, 0.375, 0.47], [-1.885, 0.52, 0.492], [-1.8, 0.68, 0.536], [-1.745, 0.79, 0.556], [-1.72, 0.868, 0.563]], [[-1.965, 0.365, 0.469], [-1.955, 0.52, 0.491], [-1.92, 0.685, 0.536], [-1.905, 0.79, 0.556], [-1.9, 0.872, 0.563]], [[-2.015, 0.358, 0.468], [-2.055, 0.52, 0.491], [-2.075, 0.69, 0.536], [-2.052, 0.85, 0.56], [-2.03, 1.066, 0.566]], [[-2.05, 0.352, 0.467], [-2.12, 0.52, 0.49], [-2.185, 0.69, 0.536], [-2.218, 0.88, 0.56], [-2.245, 1.092, 0.566]]], [-2.31, 0.34, -1.65, 1.105]);
    for (let i = 0; i < 4; i++) { const y = 0.9 + i * 0.044, a = -1.712 - i * 0.004, b = -1.918 - (y + 0.013 - 0.872) * 0.67; if (g.some || i % 2) g.both(sheet([[[a, y, 0.566], [a, y + 0.026, 0.569]], [[(a + b) / 2, y + 0.003, 0.5655], [(a + b) / 2, y + 0.03, 0.5675]], [[b, y + 0.008, 0.565], [b, y + 0.035, 0.566]]], g.N(12, 4), 3, 0.009, { out: () => [0, 0, 1], uv: over('tailR', -2.31, 0.34, -1.65, 1.105) }), 'tail'); } if (g.some) g.both(sheet([[[-1.7, 0.862, 0.563], [-1.7, 0.96, 0.567], [-1.712, 1.062, 0.569]], [[-1.728, 0.866, 0.563], [-1.728, 0.962, 0.567], [-1.738, 1.066, 0.569]]], 3, g.N(12, 4), 0.011, { out: () => [0, 0, 1], uv: over('tailR', -2.31, 0.34, -1.65, 1.105) }), 'tail'); beams(g, BEAMS); hoops(g);
    if (g.some) g.body.add(tube([[-1.93, 0.95, 0], [-2.0, 0.995, 0], [-2.1, 1.02, 0], [-2.16, 1.03, 0]], t => { const w = 0.018 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)) + 0.004; return [w, w]; }, { n: g.N(14, 5), m: g.N(12, 6) }), BLACK, PLASTIC);
  },
};
// the flap that DRS opens, measured from FLAP. Where a wing is not listed, the factory flap fits
const paintFlap = (side, u, v) => side < 0 ? art('flapB', u, v) : art('flapT', 1 - u, v), gurney = (g, ys) => { if (g.some) g.flap.add(wing(g.V(g.full([0, 0.3, 0.537]), g.sym([-0.002, -0.002, -0.002]), g.sym(ys), g.sym([0.016, 0.016, 0.016]), g.sym([1.5, 1.5, 1.5]), 0.3, 0), g.N(12, 4), 4), CARBON, WEAVE); };
const FLAPS = {
  spoon(g) { g.flap.add(wing(g.V(g.full([0, 0.13, 0.26, 0.38, 0.47, 0.538]), g.sym([0.146, 0.146, 0.146, 0.143, 0.137, 0.13]), g.sym([-0.148, -0.143, -0.12, -0.088, -0.068, -0.058]), g.sym([0.21, 0.207, 0.192, 0.17, 0.154, 0.144]), g.sym([0.8, 0.785, 0.7, 0.565, 0.475, 0.43]), 0.09, 0.09), g.N(40, 8), g.N(12, 4), { uv: paintFlap }), '#ffffff', PAINT); gurney(g, [0.004, 0.005, 0.008]); },
  razor(g) { g.flap.add(wing(g.V(g.full([0, 0.25, 0.45, 0.538]), g.sym([0.124, 0.124, 0.123, 0.122]), g.sym([-0.052, -0.052, -0.05, -0.048]), g.sym([0.136, 0.136, 0.135, 0.133]), g.sym([0.4, 0.4, 0.39, 0.37]), 0.08, 0.05), g.N(36, 6), g.N(12, 4), { uv: paintFlap }), '#ffffff', PAINT); },
  stack(g) { g.flap.add(wing(g.V(g.full([0, 0.25, 0.45, 0.538]), g.sym([0.148, 0.148, 0.148, 0.148]), g.sym([-0.034, -0.034, -0.03, -0.026]), g.sym([0.178, 0.178, 0.176, 0.174]), g.sym([0.66, 0.66, 0.64, 0.62]), 0.09, 0.09), g.N(36, 6), g.N(12, 4), { uv: paintFlap }), '#ffffff', PAINT); gurney(g, [0.079, 0.079, 0.079]); },
};

// how high a skin lies at a point, looking down on it from above
const surface = (g, x0, x1) => { const { p, ix } = g, T = []; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; if (Math.max(p[a], p[b], p[c]) < x0 || Math.min(p[a], p[b], p[c]) > x1) continue; const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2], d = ux * vz - vx * uz; if (Math.abs(d) > 1e-9) T.push([p[a], p[a + 1], p[a + 2], ux, p[b + 1] - p[a + 1], uz, vx, p[c + 1] - p[a + 1], vz, d]); } return (x, z) => { let y = -1; for (const [ax, ay, az, ux, uy, uz, vx, vy, vz, d] of T) { const u = ((x - ax) * vz - vx * (z - az)) / d, v = (ux * (z - az) - (x - ax) * uz) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000002) y = Math.max(y, ay + u * uy + v * vy); } return y; }; };
// a fin that stands on the spine. top: [x, height] from front to back; it runs down a little deeper than the skin
const finOn = (g, top) => sheet(top.map(([x, y]) => { const lo = Math.min(g.spine(x) - 0.02, y - 0.004); return [[x, lo, 0], [x, (lo + y) / 2, 0], [x, y, 0]]; }), g.N(26, 6), g.N(8, 3), 0.012);
const COVER = {
  // a fin as tall as the roll hoop, all the way back to the rear wing; its end carries the second colour
  shark(g) { g.body.add(finOn(g, [[-0.52, 1.056], [-0.7, 1.064], [-0.9, 1.066], [-1.1, 1.064], [-1.32, 1.058]]), g.M, GLOSS); g.body.add(finOn(g, [[-1.32, 1.058], [-1.48, 1.052], [-1.62, 1.041], [-1.7, 1.016], [-1.738, 0.962]]), g.acc, GLOSS); },
  // a lower fin with two small wings on its end, joined at the tips
  twing(g) {
    g.body.add(finOn(g, [[-0.56, 1.05], [-0.76, 1.036], [-0.98, 1.02], [-1.2, 1.008], [-1.38, 1.004], [-1.48, 1.0], [-1.535, 0.93]]), g.M, GLOSS); const w = (z, x, y, c, t) => g.body.add(wing(g.V(g.full(z), g.sym(x), g.sym(y), g.sym(c), g.sym(t), 0.09, 0.06), g.N(26, 6), g.N(9, 4)), g.acc, GLOSS); w([0, 0.11, 0.22, 0.31], [-1.335, -1.345, -1.374, -1.406], [1.004, 1.004, 0.998, 0.986], [0.136, 0.132, 0.114, 0.092], [0.17, 0.17, 0.15, 0.12]); if (!g.some) return; w([0, 0.11, 0.22, 0.31], [-1.42, -1.426, -1.444, -1.462], [0.93, 0.93, 0.926, 0.918], [0.1, 0.098, 0.088, 0.076], [0.24, 0.24, 0.22, 0.18]);
    g.both(sheet([[[-1.392, 0.965, 0.31], [-1.398, 1.0, 0.312]], [[-1.45, 0.908, 0.31], [-1.45, 1.004, 0.312]], [[-1.55, 0.918, 0.31], [-1.525, 1.01, 0.312]]], g.N(8, 3), 3, 0.006, { out: () => [0, 0, 1] }), CARBON, WEAVE);
  },
  // the factory spine, and seven slots across the top of each side pod: a dark opening under the raised edge of a carbon slat
  gills(g) {
    g.body.add(finOn(g, [[-0.6, 1.045], [-0.8, 1.0], [-1.0, 0.945], [-1.2, 0.885], [-1.4, 0.82], [-1.56, 0.745]]), CARBON, WEAVE); if (!g.some) return; const top = surface(g.pod, -0.75, 0.3), edge = profile([[0.2, 0.6], [-0.1, 0.595], [-0.35, 0.55], [-0.6, 0.485]]), slat = [], slot = [];
    for (let i = 0; i < 7; i++) { const x = 0.13 - i * 0.112, z1 = edge(x), zs = [0, 0.25, 0.5, 0.75, 1].map(k => lerp(0.31, z1, k)), up = (dx, h) => (z, k) => { const X = x - dx - 0.05 * ((k / 4) ** 2), e = Math.sin(Math.PI * (0.06 + 0.88 * k / 4)); return [X, top(X, z) + (h > 0.004 ? h * Math.min(1, e * 1.6) : h), z]; }; const rows = [zs.map(up(0, 0.001)), zs.map(up(0.032, 0.014)), zs.map(up(0.062, 0.03))]; slat.push(g.fine ? sheet(rows, g.N(6, 3), g.N(10, 4), 0.005, { out: () => [0, 1, 0] }) : grid(rows, { out: () => [0, 1, 0] })); slot.push(grid([zs.map(up(0.03, 0.0035)), zs.map(up(0.06, 0.0035)), zs.map(up(0.088, 0.0035))], { out: () => [0, 1, 0] })); }
    g.both(join(slat), CARBON, WEAVE); g.both(join(slot), DARK, SOFT);
  },
};
const MIRRORS = {
  // twice as wide as they are deep, with a small wing over each. The glass stays where the picture of the road behind is shown (mirrors.js)
  blade({ both, N, fine, some, M, acc }) {
    const mz = 0.548, shell = skin([[0.722, 0.003, 0.1], [0.708, 0.0075, 0.107], [0.67, 0.0165, 0.113], [0.628, 0.0245, 0.116], [0.585, 0.0295, 0.115]].map(([x, h, w]) => [[-w, 0], [-w * 0.985, -h * 0.82], [-w * 0.84, -h], [0, -h], [w * 0.84, -h], [w * 0.985, -h * 0.82], [w, 0], [w * 0.985, h * 0.82], [w * 0.84, h], [0, h], [-w * 0.84, h], [-w * 0.985, h * 0.82]].map(([z, y]) => [x, 0.812 + y, mz + z])), N(14, 4), N(44, 16), { cap0: [1, 0, 0], cap1: [-1, 0, 0] }); both(shell, M, GLOSS); both(move(block(0.004, 0.052, 0.164, 0.002, 1), 0.584, 0.812, 0.525), '#c4ccd2', GLASS); if (!some) return;
    const V = zs => zs.map((z, i) => ({ at: [[0.652, 0.65, 0.644][i], [0.874, 0.878, 0.874][i], z], c: [0.058, 0.06, 0.054][i], t: 0.06, th: 0.09, cam: 0.05 })); both(wing(V([0.448, 0.548, 0.656]), N(14, 4), N(8, 4)), acc, GLOSS); for (const z of [0.472, 0.632]) both(sheet([[[0.638, 0.832, z], [0.63, 0.878, z]], [[0.605, 0.836, z], [0.603, 0.876, z]]], 2, 2, 0.005, { out: () => [0, 0, 1] }), CARBON, WEAVE);
    both(tube([[0.625, 0.79, 0.468], [0.61, 0.748, 0.38], [0.6, 0.7, 0.29]], [0.0045, 0.017], { n: N(8, 3), m: 8 }), CARBON, WEAVE); both(tube([[0.622, 0.785, 0.58], [0.6, 0.7, 0.55]], [0.0045, 0.014], { n: 2, m: 8 }), CARBON, WEAVE);
  },
  // polished pods, pointed at the front, each on one bent arm
  bullet({ both, N, some }) {
    const mz = 0.5265, ring = ([x, w, h]) => Array.from({ length: 12 }, (_, j) => { const a = j / 6 * Math.PI; return [x, 0.812 + Math.sin(a) * h, mz + Math.cos(a) * w]; }); both(skin([[0.748, 0.008, 0.005], [0.741, 0.029, 0.017], [0.718, 0.056, 0.031], [0.682, 0.078, 0.0415], [0.64, 0.092, 0.048], [0.606, 0.096, 0.05], [0.586, 0.095, 0.049]].map(ring), N(18, 6), N(40, 14), { cap0: [1, 0, 0] }), '#d8dde2', POLISH); both(lid(ring([0.587, 0.094, 0.0485]), [-1, 0, 0]), BLACK, PLASTIC); both(move(block(0.004, 0.047, 0.158, 0.002, 1), 0.584, 0.812, 0.525), '#c4ccd2', GLASS);
    if (some) both(tube([[0.65, 0.772, 0.52], [0.645, 0.735, 0.47], [0.625, 0.712, 0.38], [0.605, 0.698, 0.29]], [0.0065, 0.02], { n: N(14, 4), m: 8 }), CARBON, WEAVE);
  },
};
// the end of the exhaust reaches further back than the factory one, so that it can be seen between the beam wings. PIPE is the middle of its mouth. Hot titanium turns straw yellow, then violet, then blue towards the tip
export const PIPE = [-2.262, 0.466, 0];
const HEAT = [[0, '#6f9bff'], [0.03, '#8a72f2'], [0.056, '#c274cf'], [0.084, '#e6a273'], [0.112, '#dcc088'], [0.145, '#b3ada5'], [0.24, null]];
function pipes(kind, { body, N, fine }) {
  const twin = kind === 'twin', wide = kind === 'flame' ? 0.013 : 0, r = twin ? 0.043 : 0.057, tone = [0.3, 0.8, 0.3, 0];
  for (const z of twin ? [0.0465, -0.0465] : [0]) {
    const m = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(PIPE[0], PIPE[1], z), out = u => r + 0.006 + wide * Math.exp(-u * 24), bands = twin ? [[0, '#a5a09a'], [0.24, null]] : HEAT; body.add(turn(lathe([[out(0.004), -0.004], [r + 0.003 + wide, 0.0015], [r - 0.004 + wide, 0]], N(28, 12)), m), bands[0][1], tone);
    for (let i = 0; i < bands.length - 1; i++) { const a = bands[i][0] || 0.004, b = bands[i + 1][0], n = fine && wide ? 3 : 1; body.add(turn(lathe(Array.from({ length: n + 1 }, (_, j) => { const u = lerp(b, a, j / n); return [out(u), -u]; }), N(28, 12)), m), bands[i][1], tone); }
    body.add(turn(lathe([[r - 0.004 + wide, 0], [r - 0.008, -0.03], [r - 0.012, -0.115]], N(24, 12)), m), kind === 'flame' ? '#9a3a18' : '#2c2a29', [0.62, 0.35, 0, 0]); body.add(turn(lid(Array.from({ length: 16 }, (_, j) => [Math.cos(j / 8 * Math.PI) * (r - 0.011), Math.sin(j / 8 * Math.PI) * (r - 0.011), -0.105]), [0, 0, 1]), m), DARK, SOFT);
  }
}

// ---- driver, steering wheel and the bar of the roof camera, shared by every car
export function driverShape(team, q = 1) {
  const tm = TEAMS[team], light = tm.trim === '#ffffff', M = tm.main, k = new Kit(), N = (n, lo = 4) => Math.max(lo, Math.round(n * q)), [x, y] = HEAD, L = tm.look || {}, S = L.suit || M, glove = L.suit || (light ? M : '#2a2c31');
  const vz = new THREE.SphereGeometry(0.1405, N(30, 10), N(12, 5), Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.35, Math.PI * 0.2); vz.scale(1.12, 1, 0.96); vz.rotateY(Math.PI); vz.translate(x, y, 0); k.add(from(vz), L.visor || '#0a0d14', L.visor ? [0.07, 0.94, 1, 0] : [0.06, 0.6, 1, 0]);
  k.add(tube([[x - 0.05, 0.62, 0.17], [x - 0.02, 0.665, 0.09], [x - 0.02, 0.672, 0], [x - 0.02, 0.665, -0.09], [x - 0.05, 0.62, -0.17]], [0.1, 0.075], { n: N(16, 6), m: N(14, 8), lay: [0, 1, 0] }), S, SOFT); k.add(tube([[x - 0.08, 0.71, 0.11], [x + 0.05, 0.722, 0.1], [x + 0.09, 0.722, 0], [x + 0.05, 0.722, -0.1], [x - 0.08, 0.71, -0.11]], [0.022, 0.016], { n: N(16, 6), m: 8, lay: [0, 1, 0] }), '#17181b', PLASTIC);
  for (const s of [1, -1]) { k.add(tube([[x + 0.02, 0.625, s * 0.2], [x + 0.17, 0.575, s * 0.235], [x + 0.33, 0.62, s * 0.19], [HANDS[0] - 0.05, 0.7, s * 0.14]], t => [0.046 - 0.014 * t, 0.046 - 0.014 * t], { n: N(18, 6), m: N(12, 8), lay: [0, 1, 0] }), S, SOFT); k.add(tube([[x + 0.055, 0.7, s * 0.05], [x + 0.1, 0.62, s * 0.075], [x + 0.12, 0.52, s * 0.085]], [0.022, 0.003], { n: 6, m: 8 }), '#c8c9c6', SOFT); }
  const w = new Kit(), wp = (g, c, f) => w.add(g, c, f); wp(move(block(0.026, 0.12, 0.17, 0.012, 3), 0, 0, 0), '#141518', [0.42, 0.25, 0.7, 1]);
  for (const s of [1, -1]) { wp(tube([[0.004, 0.066, s * 0.075], [0.002, 0.07, s * 0.112], [0, 0.03, s * 0.138], [0, -0.03, s * 0.137], [0.002, -0.07, s * 0.11], [0.004, -0.06, s * 0.075]], [0.0145, 0.0165], { n: N(24, 8), m: N(12, 6) }), '#1d1e22', SOFT); const palm = from(new THREE.CapsuleGeometry(0.03, 0.045, N(6, 3), N(14, 6)).rotateX(s * 0.2).translate(-0.008, 0, s * 0.144)); wp(palm, glove, SOFT); for (let i = 0; i < 4; i++) wp(from(new THREE.CapsuleGeometry(0.0108, 0.036, N(4, 2), N(10, 5)).rotateZ(1.4).translate(0.016, 0.034 - i * 0.022, s * 0.134)), glove, SOFT); wp(from(new THREE.CapsuleGeometry(0.0115, 0.034, N(4, 2), N(10, 5)).rotateX(s * 1.1).translate(-0.02, 0.034, s * 0.112)), glove, SOFT); }
  const knob = (z, v, c, r = 0.0085) => { const g = new THREE.CylinderGeometry(r, r * 1.15, 0.012, N(14, 6)); g.rotateZ(Math.PI / 2); g.translate(-0.018, v, z); wp(from(g), c, PLASTIC); };
  if (q > 0.7) { for (const s of [1, -1]) { knob(s * 0.066, 0.036, ['#d6322b', '#3fae5a'][s > 0 ? 0 : 1], 0.0068); knob(s * 0.066, 0.016, ['#2f7fd6', '#e9b92a'][s > 0 ? 0 : 1], 0.0068); knob(s * 0.066, -0.006, ['#f2f2f0', '#e4611f'][s > 0 ? 0 : 1], 0.0068); knob(s * 0.046, -0.04, '#3a3d42', 0.0125); knob(s * 0.046, -0.04, ['#d6322b', '#2f7fd6'][s > 0 ? 0 : 1], 0.005); } knob(0, -0.042, '#3a3d42', 0.0125); for (const s of [1, -1]) wp(tube([[0.022, 0.03, s * 0.06], [0.03, 0.034, s * 0.12]], [0.018, 0.003], { n: 2, m: 8 }), '#8c9096', METAL); }
  return { driver: k, wheel: w };
}
export const camBar = q => new Kit().add(tube([[-0.185, 1.15, -0.13], [-0.185, 1.156, -0.06], [-0.185, 1.156, 0.06], [-0.185, 1.15, 0.13]], t => { const e = Math.abs(t - 0.5) * 2; return [0.014 + 0.003 * (1 - e), 0.034 - 0.008 * e * e]; }, { n: q > 0.7 ? 16 : 6, m: q > 0.7 ? 16 : 8 }), '#ffffff', PLASTIC);

// ---- what turns with the front wheels but does not spin: brake duct, drum and the blade that guides air over the tyre
export function hubShape(front, side, q = 1) {
  const k = new Kit(), N = (n, lo = 4) => Math.max(lo, Math.round(n * q)), w = front ? 0.3 : 0.4, inner = -w / 2, z = v => side * v, fix = g => side < 0 ? mirror(g) : g;
  // outside is +z here; the car side of the wheel is at negative z
  const drum = lathe([[0.001, inner - 0.012], [0.19, inner - 0.012], [0.222, inner - 0.002], [0.228, inner + 0.03], [0.228, w / 2 - 0.09]], N(40, 14)); k.add(fix(drum), CARBON, WEAVE);
  if (front) { const R = 0.392, rows = [22, 45, 70, 95, 118, 140, 158].map((d, i) => { const a = d / 57.3, t = i / 6, wd = 0.02 + 0.066 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.06)); return [[Math.cos(a) * (R - 0.045), Math.sin(a) * (R - 0.045), inner - 0.028], [Math.cos(a) * (R - 0.004), Math.sin(a) * (R - 0.004), inner - 0.02], [Math.cos(a) * R, Math.sin(a) * R, inner - 0.004 + wd * 0.5], [Math.cos(a) * (R + 0.002), Math.sin(a) * (R + 0.002), inner + wd]]; }); k.add(fix(sheet(rows, N(34, 8), N(8, 4), 0.007, { out: p => [p[0], p[1], 0] })), CARBON, WEAVE);
    k.add(fix(sheet([100, 118, 136, 154].map(d => { const a = d / 57.3; return [0.2, 0.28, 0.35].map(r => [Math.cos(a) * r, Math.sin(a) * r, inner - 0.026]); }), N(12, 4), 5, 0.007, { out: () => [0, 0, -1] })), CARBON, WEAVE);
    k.add(fix(skin([[0.245, 0.022, 0.05, 0.04], [0.2, 0.026, 0.06, 0.03], [0.1, 0.028, 0.07, 0.02], [0.0, 0.02, 0.07, 0.01]].map(([x, a, b, y]) => [[-a, 0], [-a * 0.75, -b * 0.75], [0, -b], [a * 0.75, -b * 0.75], [a, 0], [a * 0.75, b * 0.75], [0, b], [-a * 0.75, b * 0.75]].map(([u, v]) => [x, y + v, inner - 0.034 + u])), N(16, 4), N(28, 10), { cap0: [1, 0, 0] })), BLACK, WEAVE);
  } else for (const [y, c] of [[0.17, 0.12], [0.06, 0.14], [-0.06, 0.14], [-0.17, 0.12]]) k.add(fix(wing([{ at: [c / 2, y, inner - 0.075], c, t: 0.25, th: 0.08, cam: 0.08 }, { at: [c / 2, y, inner - 0.004], c, t: 0.25, th: 0.08, cam: 0.08 }], 1, N(8, 4))), CARBON, WEAVE);
  return k;
}
export { Shade };
