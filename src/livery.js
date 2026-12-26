import * as THREE from 'three';
import { rng, TEAMS } from './spec.js';
import { canvas, once } from './tex.js';
import { STRIP, ART, SHEET, NOSE, TAIL } from './bodywork.js';
import { profile } from './shape.js';
// The paint of each car, drawn on one sheet. Every painted part has two strips on it, one for each side; across is tail to nose, up is from the belly to the spine.
export const SPON = { solenne: ['Tidewell', 'Harrow & Pike', 'Lakeside 98'], halden: ['Rivermere', 'Tidewell', 'Harrow & Pike'], norrvik: ['Lakeside 98', 'Tidewell', 'Rivermere'], corvane: ['Harrow & Pike', 'Rivermere', 'Tidewell'],
  aldane: ['Fernley', 'Tidewell', 'Skerry Air'], tavora: ['Bramlow', 'Harrow & Pike', 'Rivermere'], ostrel: ['Skerry Air', 'Lakeside 98', 'Bramlow'], bellmar: ['Tidewell', 'Fernley', 'Harrow & Pike'], kestane: ['Bramlow', 'Lakeside 98', 'Fernley'], quillan: ['Tidewell', 'Skerry Air', 'Harrow & Pike'] };
export const NUM = { solenne: 7, halden: 21, norrvik: 44, corvane: 18, aldane: 5, tavora: 88, ostrel: 12, bellmar: 60, kestane: 29, quillan: 71 };
const CARBON = '#121315', WHITE = '#f1f1ee', DEEP = { solenne: '#8c0c12', norrvik: '#08248a', halden: '#b8450a', corvane: '#8fb300', aldane: '#d8b45a', tavora: '#c48f00', ostrel: '#0a5f8a', bellmar: '#d3352b', kestane: '#5a1238', quillan: '#c9c4e6' };

// Paint schemes of the six teams that join the bigger grids. area fills a shape and band a stripe; both take [metres from the middle of the car, share of the way up]
const OWN = {
  // dark green all over, a white spear along the side and a thin gold line under it
  aldane({ area, band, M, Tr, deep }) {
    area('hull', M, [[NOSE, 0.24, 1], [2.7, 0.2], [2.2, 0.26], [1.6, 0.4], [1.0, 0.47], [0.4, 0.5], [-0.7, 0.5, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); area('cowl', M, [[0.1, 0.1, 1], [-0.5, 0.16], [-1.2, 0.3], [-2.3, 0.44, 1], [-2.3, 1.05, 1], [0.1, 1.05, 1]]); area('pod', M, [[0.8, 0.07, 1], [0.1, 0.09], [-1.0, 0.14, 1], [-0.86, 0.5, 1], [0.8, 0.5, 1]]);
    band('hull', Tr, [[2.95, 0.74], [2.3, 0.77], [1.6, 0.8], [0.9, 0.815]], [[2.95, 0.6], [2.3, 0.69], [1.6, 0.76], [0.9, 0.806]]); band('hull', deep, [[2.95, 0.58], [2.3, 0.675], [1.6, 0.75], [0.9, 0.8]], [[2.95, 0.55], [2.3, 0.652], [1.6, 0.735], [0.9, 0.792]]);
    band('pod', Tr, [[0.62, 0.196], [0.1, 0.23], [-0.45, 0.33], [-0.95, 0.5]], [[0.62, 0.176], [0.1, 0.19], [-0.45, 0.25], [-1.02, 0.4]]); band('pod', deep, [[0.62, 0.168], [0.1, 0.178], [-0.45, 0.232], [-1.02, 0.37]], [[0.62, 0.158], [0.1, 0.164], [-0.45, 0.212], [-1.02, 0.335]]);
    band('cowl', Tr, [[-0.55, 0.985], [-1.0, 0.95], [-1.6, 0.86], [-2.25, 0.76]], [[-0.7, 0.95], [-1.0, 0.905], [-1.6, 0.79], [-2.25, 0.67]]); band('cowl', deep, [[-0.75, 0.925], [-1.0, 0.885], [-1.6, 0.77], [-2.25, 0.645]], [[-0.78, 0.905], [-1.0, 0.865], [-1.6, 0.745], [-2.25, 0.615]]);
  },
  // yellow in front, then slanted bars that thin out towards a black tail
  tavora({ area, band, M }) {
    area('hull', M, [[NOSE, 0.3, 1], [2.6, 0.27], [2.0, 0.4], [1.62, 0.5, 1], [1.12, 1.05, 1], [NOSE, 1.05, 1]]); for (const [x, w] of [[1.42, 0.17], [1.1, 0.1]]) area('hull', M, [[x, 0.52, 1], [x - w, 0.54, 1], [x - w - 0.42, 1.05, 1], [x - 0.42, 1.05, 1]]); band('hull', M, [[0.76, 0.79], [0.2, 0.765], [-0.65, 0.775]], [[0.76, 0.745], [0.2, 0.735], [-0.65, 0.742]]);
    area('pod', M, [[0.8, 0.08, 1], [0.34, 0.1, 1], [-0.02, 0.52, 1], [0.8, 0.52, 1]]); for (const [x, w] of [[0.2, 0.2], [-0.1, 0.13], [-0.32, 0.07]]) area('pod', M, [[x, 0.11, 1], [x - w, 0.12, 1], [x - w - 0.36, 0.52, 1], [x - 0.36, 0.52, 1]]);
    area('cowl', M, [[0.1, 0.84, 1], [-0.35, 0.88], [-0.75, 0.92], [-1.1, 1.05, 1], [0.1, 1.05, 1]]); for (const [x, w] of [[-1.25, 0.12], [-1.5, 0.18], [-1.82, 0.46]]) area('cowl', M, [[x, 0.36, 1], [x - w, 0.38, 1], [x - w - 0.2, 0.86, 1], [x - 0.2, 0.9, 1]]);
  },
  // sky blue over white, meeting in one long wave
  ostrel({ area, band, M, Tr, deep }) {
    area('hull', Tr, [[NOSE, 0.22, 1], [2.6, 0.2], [2.0, 0.3], [1.4, 0.42], [0.8, 0.5], [0.3, 0.52], [-0.7, 0.52, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); area('hull', M, [[NOSE, 0.62, 1], [2.75, 0.6], [2.35, 0.66], [1.95, 0.71], [1.5, 0.67], [1.05, 0.62], [0.5, 0.64], [-0.7, 0.68, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); band('hull', deep, [[NOSE, 0.62], [2.75, 0.6], [2.35, 0.66], [1.95, 0.71], [1.5, 0.67], [1.05, 0.62], [0.5, 0.64]], [[NOSE, 0.585], [2.75, 0.565], [2.35, 0.63], [1.95, 0.685], [1.5, 0.645], [1.05, 0.6], [0.5, 0.63]]);
    area('pod', Tr, [[0.8, 0.08, 1], [0.1, 0.1], [-1.0, 0.15, 1], [-0.86, 0.5, 1], [0.8, 0.5, 1]]); area('pod', M, [[0.8, 0.27, 1], [0.45, 0.25], [0.05, 0.2], [-0.35, 0.21], [-0.7, 0.3], [-0.98, 0.5, 1], [0.8, 0.5, 1]]); band('pod', deep, [[0.8, 0.27], [0.45, 0.25], [0.05, 0.2], [-0.35, 0.21], [-0.7, 0.3], [-0.98, 0.5]], [[0.8, 0.255], [0.45, 0.235], [0.05, 0.182], [-0.35, 0.19], [-0.74, 0.275], [-1.04, 0.5]]);
    area('cowl', Tr, [[0.1, 0.1, 1], [-0.6, 0.2], [-1.3, 0.34], [-2.3, 0.44, 1], [-2.3, 1.05, 1], [0.1, 1.05, 1]]); area('cowl', M, [[0.1, 0.5, 1], [-0.4, 0.52], [-0.9, 0.62], [-1.4, 0.7], [-1.9, 0.66], [-2.3, 0.6, 1], [-2.3, 1.05, 1], [0.1, 1.05, 1]]); band('cowl', deep, [[0.1, 0.5], [-0.4, 0.52], [-0.9, 0.62], [-1.4, 0.7], [-1.9, 0.66], [-2.3, 0.6]], [[0.1, 0.47], [-0.4, 0.485], [-0.9, 0.585], [-1.4, 0.665], [-1.9, 0.63], [-2.3, 0.57]]);
  },
  // white with one broad red sash across the shoulders
  bellmar({ area, band, M, deep }) {
    area('hull', M, [[NOSE, 0.26, 1], [2.7, 0.22], [2.2, 0.32], [1.6, 0.46], [1.0, 0.52], [0.4, 0.54], [-0.7, 0.54, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); area('hull', deep, [[2.3, 1.05, 1], [1.95, 0.86], [1.5, 0.72], [1.05, 0.62], [0.7, 0.56, 1], [0.24, 0.56, 1], [0.62, 0.64], [1.05, 0.76], [1.42, 0.9], [1.7, 1.05, 1]]); area('hull', deep, [[NOSE, 0.26, 1], [2.86, 0.24], [2.78, 0.6], [2.84, 1.05, 1], [NOSE, 1.05, 1]]);
    area('pod', M, [[0.8, 0.09, 1], [0.1, 0.11], [-1.0, 0.16, 1], [-0.86, 0.5, 1], [0.8, 0.5, 1]]); area('pod', deep, [[0.34, 0.5, 1], [0.02, 0.36], [-0.3, 0.24], [-0.62, 0.16], [-1.0, 0.155, 1], [-1.0, 0.19, 1], [-0.72, 0.24], [-0.46, 0.34], [-0.22, 0.5, 1]]);
    area('cowl', M, [[0.1, 0.12, 1], [-0.6, 0.2], [-1.3, 0.34], [-2.3, 0.46, 1], [-2.3, 1.05, 1], [0.1, 1.05, 1]]); band('cowl', deep, [[-1.05, 1.04], [-1.35, 0.92], [-1.8, 0.8], [-2.3, 0.72]], [[-0.98, 0.9], [-1.35, 0.78], [-1.8, 0.66], [-2.3, 0.58]]); band('cowl', CARBON, [[-1.0, 0.86], [-1.35, 0.745], [-1.8, 0.63], [-2.3, 0.55]], [[-1.0, 0.83], [-1.35, 0.715], [-1.8, 0.6], [-2.3, 0.52]]);
  },
  // pink, with a plum tail that begins behind a slanted white line
  kestane({ area, band, M, Tr, deep }) {
    area('hull', M, [[NOSE, 0.28, 1], [2.7, 0.25], [2.2, 0.36], [1.6, 0.5], [1.0, 0.57], [0.4, 0.59], [-0.7, 0.59, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); band('hull', Tr, [[2.6, 1.04], [2.42, 0.84], [2.1, 0.74], [1.6, 0.7], [0.95, 0.7]], [[2.44, 1.04], [2.3, 0.8], [2.02, 0.7], [1.6, 0.675], [0.95, 0.688]]); area('hull', deep, [[2.3, 1.05, 1], [2.2, 0.87], [1.9, 0.79], [1.5, 0.77], [0.8, 0.79], [0.8, 1.05, 1]]);
    area('pod', M, [[0.8, 0.09, 1], [0.1, 0.11], [-0.36, 0.13, 1], [0.0, 0.5, 1], [0.8, 0.5, 1]]); area('pod', Tr, [[-0.36, 0.13, 1], [-0.45, 0.135, 1], [-0.1, 0.5, 1], [0.0, 0.5, 1]]); area('pod', deep, [[-0.52, 0.138, 1], [-1.0, 0.16, 1], [-0.86, 0.5, 1], [-0.17, 0.5, 1]]);
    area('cowl', M, [[0.1, 0.55, 1], [-0.55, 0.56, 1], [-0.95, 1.05, 1], [0.1, 1.05, 1]]); area('cowl', Tr, [[-0.55, 0.56, 1], [-0.65, 0.555, 1], [-1.07, 1.05, 1], [-0.95, 1.05, 1]]); area('cowl', deep, [[-0.72, 0.4, 1], [-1.4, 0.42], [-2.3, 0.48, 1], [-2.3, 1.05, 1], [-1.14, 1.05, 1], [-0.72, 0.55, 1]]); band('cowl', M, [[-1.35, 0.93], [-1.75, 0.83], [-2.3, 0.75]], [[-1.32, 0.86], [-1.75, 0.76], [-2.3, 0.68]]);
  },
  // violet with a pale zigzag from the cockpit to the tail
  quillan({ area, band, M, deep }) {
    area('hull', M, [[NOSE, 0.26, 1], [2.7, 0.24], [2.2, 0.34], [1.6, 0.47], [1.0, 0.54], [0.4, 0.56], [-0.7, 0.56, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]); area('hull', deep, [[2.86, 0.6, 1], [1.9, 0.74, 1], [2.02, 0.81, 1], [0.8, 0.8, 1], [1.72, 0.715, 1], [1.62, 0.655, 1]]);
    area('pod', M, [[0.8, 0.08, 1], [0.1, 0.1], [-1.0, 0.15, 1], [-0.86, 0.5, 1], [0.8, 0.5, 1]]); area('pod', deep, [[0.62, 0.16, 1], [-0.12, 0.23, 1], [-0.02, 0.3, 1], [-1.0, 0.46, 1], [-0.32, 0.275, 1], [-0.42, 0.205, 1]]);
    area('cowl', M, [[0.1, 0.14, 1], [-0.6, 0.22], [-1.3, 0.35], [-2.3, 0.46, 1], [-2.3, 1.05, 1], [0.1, 1.05, 1]]); area('cowl', deep, [[-0.7, 0.98, 1], [-1.5, 0.79, 1], [-1.42, 0.7, 1], [-2.3, 0.52, 1], [-2.3, 0.6, 1], [-1.66, 0.7, 1], [-1.74, 0.8, 1]]);
  },
};
// where the names go on those cars: on the side pod (part, metres, height, size, colour, turn), on the engine cover (metres, height, colour), and the colours of the number and the badge on the nose
const SAY = {
  aldane: ['pod', -0.02, 0.36, 40, WHITE, 0.1, -0.95, 0.62, WHITE, WHITE, WHITE], tavora: ['pod', 0.36, 0.24, 30, CARBON, 0.02, -0.62, 0.62, WHITE, CARBON, CARBON], ostrel: ['pod', 0.1, 0.36, 40, WHITE, 0.04, -0.62, 0.8, WHITE, WHITE, WHITE], bellmar: ['pod', 0.34, 0.27, 28, CARBON, 0.02, -0.62, 0.62, CARBON, WHITE, WHITE], kestane: ['pod', 0.33, 0.3, 34, WHITE, 0.02, -1.45, 0.62, WHITE, WHITE, WHITE], quillan: ['pod', 0.3, 0.38, 34, WHITE, 0.02, -0.72, 0.62, WHITE, WHITE, WHITE],
};

// ---- decals from the shop, laid over any paint. put(part, shapes, colour) sticks shapes on both sides of the car; a shape is a list of [metres, share of the way up, 1 for a sharp corner]
// how many metres the whole height of each strip stands for, and which way is up on it: the side pod is painted from its top edge downwards
const TALL = { hull: profile([[2.8, 0.2], [2.6, 0.42], [2.4, 0.56], [2.2, 0.62], [2, 0.66], [1.6, 0.76], [1, 0.95]]), cowl: profile([[-0.2, 0.7], [-0.6, 0.94], [-1, 0.85], [-1.4, 0.58], [-1.8, 0.38], [-2.1, 0.26]]), pod: profile([[0.6, 1.22], [0.3, 1.77], [0, 1.94], [-0.4, 1.83], [-0.8, 1.58], [-1.2, 1.09], [-1.6, 0.7]]) }, UP = { hull: 1, cowl: 1, pod: -1 };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }, apart = (a, b) => { const A = rgb(a), B = rgb(b); return Math.hypot(...A.map((v, i) => (v - B[i]) / 255)); }, bright = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
// a round outline of the given size in metres round a point, r(i, angle) says how far out each of its n points lies
const round = (part, x, v, n, r, sharp = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, d = r(i, a); return [x + Math.cos(a) * d, v + UP[part] * Math.sin(a) * d / TALL[part](x), ...(sharp ? [1] : [])]; });
const star = (part, x, v, size, turn) => Array.from({ length: 10 }, (_, i) => { const a = turn + i / 10 * Math.PI * 2, d = i % 2 ? size * 0.42 : size; return [x + Math.sin(a) * d, v + UP[part] * Math.cos(a) * d / TALL[part](x), 1]; });
// a flame: tongues that end at the points of tips, joined by round hollows; from: where it starts
const fire = (from, top, bottom, tips, hollows) => { const p = [[from, top, 1]]; tips.forEach(([x, v], i) => { const [hx, hv] = hollows[i - 1] || [from, top], [nx, nv] = hollows[i] || [from, bottom], bow = (nv - hv) * 0.16; p.push([hx + (x - hx) * 0.52, hv + (v - hv) * 0.3 - bow], [x, v, 1], [nx + (x - nx) * 0.52, nv + (v - nv) * 0.3 - bow * 0.4]); if (hollows[i]) p.push(hollows[i]); }); p.push([from, bottom, 1]); return p; };
const DECALS = {
  // two stripes along the top, with a gap for the number and the badge on the nose
  stripes({ put, badge }) {
    const near = profile([[2.86, 0.915], [2.8, 0.935], [2.7, 0.943], [2.5, 0.951], [2.3, 0.953], [0.77, 0.953]]), far = profile([[2.86, 0.76], [2.8, 0.785], [2.7, 0.81], [2.5, 0.84], [2.3, 0.848], [2, 0.846], [1.4, 0.842], [0.9, 0.834], [0.77, 0.848]]), spine = profile([[-0.12, 0.952], [-0.4, 0.963], [-0.6, 0.96], [-0.9, 0.948], [-1.2, 0.935], [-1.5, 0.922], [-1.8, 0.918], [-2.06, 0.924]]), edge = profile([[-0.12, 0.832], [-0.2, 0.848], [-0.4, 0.884], [-0.6, 0.874], [-0.9, 0.838], [-1.2, 0.772], [-1.5, 0.68], [-1.8, 0.62], [-2.06, 0.6]]);
    const run = (part, a, b, f, g) => { const n = Math.max(3, Math.round(Math.abs(a - b) / 0.12)), x = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), end = i => i === 0 || i === n ? [1] : []; return [...x.map((q, i) => [q, f(q), ...end(i)]), ...x.map((q, i) => [q, g(q), ...end(i)]).reverse()]; };
    put('hull', [run('hull', 2.86, 2.765, near, far), run('hull', 2.47, badge + 0.1, near, far), run('hull', badge - 0.1, 0.785, near, far)]); put('cowl', [run('cowl', -0.12, -2.06, spine, edge)]);
  },
  // stars over the back of the car, larger towards the tail
  stars({ put }) {
    const some = (part, x0, x1, v0, v1, n, seed, lo, hi) => { const q = rng(seed), l = []; for (let k = 0; k < 900 && l.length < n; k++) { const t = q(), x = x0 + (x1 - x0) * t, v = v0 + (v1 - v0) * q(), r = (lo + (hi - lo) * t) * (0.62 + 0.6 * q()), room = l.every(o => Math.hypot(o[0] - x, (o[1] - v) * TALL[part](x)) > (o[2] + r) * 1.02); if (room) l.push([x, v, r, (q() - 0.5) * 0.9]); } return l.map(([x, v, r, a]) => star(part, x, v, r, a)); };
    put('cowl', some('cowl', -0.62, -2.02, 0.5, 0.93, 26, 5, 0.034, 0.085)); put('pod', some('pod', 0.12, -1.42, 0.13, 0.44, 30, 9, 0.03, 0.1));
  },
  // the finishing flag along the side pods. Towards the front it breaks up
  check({ put }) {
    const size = 0.088, l = [], lean = 0.42; for (let i = -1; i < 17; i++) { const x = -0.02 - i * size, h = size / TALL.pod(Math.min(0, x)); for (let j = 0; j < 7; j++) { if ((i + j) % 2) continue; const k = i < 4 ? 0.5 + 0.1 * (i + 1) : 1, d = size * (1 - k) / 2, y = 0.142 + j * h, X = q => x - lean * (q - 0.142) * TALL.pod(Math.min(0, x)) * 0.55; if (y + h > 0.492) continue; const a = y + h * (1 - k) / 2, b = y + h * (1 + k) / 2; l.push([[X(a) - d, a, 1], [X(a) - size + d, a, 1], [X(b) - size + d, b, 1], [X(b) - d, b, 1]]); } } put('pod', l);
  },
  // as if somebody had thrown a bucket of paint at the side: one large splash with drops flying off it backwards
  splash({ put }) {
    const blot = (part, x, v, size, n, seed) => { const q = rng(seed), far = [], main = round(part, x, v, n, (i, a) => { const back = 0.5 - 0.5 * Math.cos(a), out = i % 2 ? 0.52 + 0.16 * q() : 0.86 + (0.35 + 0.95 * back) * q(); if (!(i % 2) && q() < 0.75) far.push([a, out]); return size * out; }), drops = far.flatMap(([a, out]) => { const n = 1 + (q() * 2.6 | 0); return Array.from({ length: n }, (_, k) => { const d = size * (out + 0.16 + k * 0.17 + q() * 0.12), r = size * (0.085 - k * 0.018) * (0.7 + 0.7 * q()), X = x + Math.cos(a) * d, V = v + UP[part] * Math.sin(a) * d / TALL[part](x); return Array.from({ length: 9 }, (_, i) => { const b = i / 9 * Math.PI * 2, l = r * (1 + 0.75 * Math.max(0, Math.cos(b - a)) ** 3); return [X + Math.cos(b) * l, V + UP[part] * Math.sin(b) * l / TALL[part](x)]; }); }); }); return [main, ...drops]; };
    put('pod', [...blot('pod', -0.2, 0.3, 0.26, 24, 12), ...blot('pod', -0.98, 0.29, 0.13, 16, 31)]); put('cowl', [...blot('cowl', -1.06, 0.7, 0.15, 20, 8), ...blot('cowl', -1.68, 0.66, 0.08, 14, 5)]);
  },
  // a wide open mouth full of teeth on each side of the nose, and an eye above it
  teeth({ put, c }) {
    const up = profile([[2.74, 0.5], [2.6, 0.545], [2.45, 0.562], [2.25, 0.555], [2.05, 0.56], [1.88, 0.592], [1.78, 0.622]]), low = profile([[2.74, 0.47], [2.6, 0.43], [2.45, 0.385], [2.25, 0.35], [2.05, 0.375], [1.88, 0.5], [1.78, 0.622]]), xs = Array.from({ length: 17 }, (_, i) => 2.74 - 0.96 * i / 16), mouth = o => [...xs.map((x, i) => [x + (i === 0 ? o : i === 16 ? -o * 2 : 0), up(x) + o / TALL.hull(x), ...(i % 16 ? [] : [1])]), ...xs.slice(1, -1).reverse().map(x => [x, low(x) - o / TALL.hull(x)])];
    put('hull', [mouth(0.02)], c); put('hull', [mouth(0)], '#4a0a10', 0); const row = [], step = 0.082; for (let i = 0; i < 10; i++) { const a = 2.7 - i * step, b = a - step * 0.96, m = (a + b) / 2 - 0.012, gap = x => up(x) - low(x); row.push([[a, up(a), 1], [m, up(m) - gap(m) * 0.45, 1], [b, up(b), 1]]); const a2 = a - step * 0.5, b2 = b - step * 0.5, m2 = m - step * 0.5; if (b2 > 1.84) row.push([[a2, low(a2), 1], [m2, low(m2) + gap(m2) * 0.36, 1], [b2, low(b2), 1]]); } put('hull', row.filter(t => t[2][0] > 1.8), c, 0);
    put('hull', [[[2.41, 0.612, 1], [2.33, 0.6], [2.22, 0.606], [2.14, 0.668, 1], [2.26, 0.672], [2.36, 0.65]]], c); put('hull', [round('hull', 2.262, 0.634, 10, () => 0.0165)], bright(c) > 0.4 ? '#0b0c0e' : '#f1f1ed', 0);
  },
  // hot-rod flames that start at the mouth of the side pod and in front of the engine cover, and lick back to the tail. Their heart burns in another shade
  flames({ put, c, M }) {
    const warm = rgb(c)[0] > rgb(c)[2] + 60, heart = bright(c) > 0.7 ? blend(c, apart(c, M) > 0.3 ? M : '#ff7a0a', 0.45) : warm ? blend(c, '#ffe066', 0.6) : blend(c, '#ffffff', 0.4);
    const pod = [0.76, 0.02, 0.52, [[-0.36, 0.062], [-0.98, 0.135], [-0.3, 0.198], [-1.36, 0.262], [-0.5, 0.33], [-1.16, 0.392], [-0.56, 0.455]], [[0.4, 0.096], [0.12, 0.166], [0.42, 0.228], [0.1, 0.297], [0.4, 0.36], [0.16, 0.424]]], cowl = [0.12, 0.9, 0.36, [[-1.06, 0.85], [-2.1, 0.76], [-1.12, 0.675], [-2.04, 0.585], [-1.2, 0.5], [-1.8, 0.43]], [[-0.36, 0.805], [-0.62, 0.72], [-0.4, 0.63], [-0.66, 0.545], [-0.42, 0.462]]];
    // the heart: the same tongues, thinner and shorter, each from a little in front of its two hollows
    const inner = ([from, top, bottom, tips, hollows]) => tips.map(([x, v], i) => { const a = hollows[i - 1] || [from, top], b = hollows[i] || [from, bottom], h = Math.min(a[0], b[0], from - 0.3), u = Math.abs(b[1] - a[1]) * 0.24, m = (a[1] + b[1]) / 2 * 0.5 + v * 0.5, end = h + (x - h) * 0.62, way = (end - h) / 2; return [[h + 0.2, m, 1], [h + 0.06, m + u * 0.8], [h + way, v * 0.6 + m * 0.4 + u * 0.55], [end, v, 1], [h + way, v * 0.6 + m * 0.4 - u * 0.75], [h + 0.06, m - u * 0.8]]; });
    for (const [part, f] of [['pod', pod], ['cowl', cowl]]) { put(part, [fire(...f)], c); put(part, inner(f), heart, 0); }
  },
};

export function drawLivery(tm, font, scale = 1, test = false) {
  const [W, H] = SHEET, id = tm.paint || tm.id; return canvas(W * scale, H * scale, g => { // a team of the player's own borrows one of the paint schemes
    g.scale(scale, scale); const X = x => (x - TAIL) / (NOSE - TAIL) * W, { main: M, trim: Tr } = tm, light = Tr === '#ffffff', arrow = id === 'solenne' || id === 'norrvik', deep = tm.deep || DEEP[id], [s1, s2, s3] = SPON[id], n = String(tm.num || NUM[id]);
    const Y = (part, side, v) => { const [a, b] = STRIP[part + side], m = 0.004; return H * (1 - (a + m + (b - a - 2 * m) * v)); }, both = f => { f('R'); f('L'); }, face = (px, w = 850, wide = 'expanded', style = 'italic') => { g.font = `${style} ${w} ${px}px ${font}`; g.fontStretch = wide; };
    const inside = (part, s, f) => { g.save(); g.beginPath(); g.rect(0, Y(part, s, 1.03), W, Y(part, s, -0.03) - Y(part, s, 1.03)); g.clip(); f(); g.restore(); };
    // a shape through [x, v] points with smooth sides; a third value keeps a sharp corner
    const trace = q => { const L = q.length; g.beginPath(); q.forEach(([x, y], i) => { if (!i) { g.moveTo(x, y); return; } const a = q[i - 1], z = q[(i - 2 + L) % L], b = q[(i + 1) % L], t0 = a[2] ? [0, 0] : [(x - z[0]) / 6, (y - z[1]) / 6], t1 = q[i][2] ? [0, 0] : [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; g.bezierCurveTo(a[0] + t0[0], a[1] + t0[1], x - t1[0], y - t1[1], x, y); }); g.closePath(); g.fill(); };
    const area = (part, c, p) => both(s => inside(part, s, () => { g.fillStyle = c; trace(p.map(([x, v, e]) => [X(x), Y(part, s, v), e])); })), band = (part, c, top, bottom) => area(part, c, [...top.map((p, i) => i === 0 || i === top.length - 1 ? [...p, 1] : p), ...[...bottom].reverse().map((p, i) => i === 0 || i === bottom.length - 1 ? [...p, 1] : p)]);
    const line = (part, p, c = 'rgba(0,0,0,.5)', w = 2) => both(s => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, v], i) => i ? g.lineTo(X(x), Y(part, s, v)) : g.moveTo(X(x), Y(part, s, v))); g.stroke(); });
    const text = (part, x, v, t, px, c, { w = 800, tall = 1, turn = 0, style = 'italic', wide = 'semi-expanded' } = {}) => both(s => inside(part, s, () => { g.translate(X(x), Y(part, s, v)); g.scale(s === 'L' ? -1 : 1, part === 'pod' ? -tall : tall); g.rotate(turn); face(px, w, wide, style); g.textAlign = 'center'; g.textBaseline = 'middle'; const d = DECALS[tm.look?.decal] && (tm.look.decalC || WHITE); /* a name that lies on a decal about as bright as itself gets a dark or a pale line round it */ if (d && Math.abs(bright(d) - bright(c)) < 0.36) { g.strokeStyle = bright(c) > 0.42 ? CARBON : WHITE; g.lineWidth = px * 0.2; g.lineJoin = 'round'; g.strokeText(t, 0, 0); } g.fillStyle = c; g.fillText(t, 0, 0); }));
    // lettering across the top of the nose, read from the front; each side of the car carries its half of it
    const crown = (part, x, t, px, c) => both(s => inside(part, s, () => { g.transform(0, s === 'L' ? 1 : -1, 1, 0, X(x), Y(part, s, 1)); g.fillStyle = c; face(px, 850, 'expanded', ''); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); }));
    g.fillStyle = CARBON; g.fillRect(0, 0, W, H);
    if (test) { const hue = { hull: 0, cowl: 120, pod: 220 }; for (const p of ['hull', 'cowl', 'pod']) { for (let i = 0; i < 20; i++) { both(s => { g.fillStyle = `hsl(${hue[p]} 80% ${i % 2 ? 40 : 65}%)`; g.fillRect(0, Y(p, s, (i + 1) / 20), W, Y(p, s, i / 20) - Y(p, s, (i + 1) / 20) + 1); }); for (const x of [1.9, -0.1, -1]) text(p, x - i * 0.035, (i + 0.5) / 20, String(i), 15, '#fff', { style: '' }); } for (let x = -2.5; x < 3; x += 0.25) line(p, [[x, 0], [x, 1]], x % 1 ? 'rgba(0,0,0,.6)' : '#fff', 2); } return; }

    // ---- main colours
    if (OWN[id]) OWN[id]({ area, band, M, Tr, deep });
    else if (arrow) {
      area('hull', M, [[NOSE, 0.3, 1], [2.72, 0.28], [2.45, 0.32], [2.1, 0.46], [1.75, 0.6], [1.35, 0.665], [0.9, 0.675], [0.62, 0.68, 1], [0.62, 0.62], [0.2, 0.6], [-0.7, 0.6, 1], [-0.7, 1.05, 1], [NOSE, 1.05, 1]]);
      area('cowl', M, [[0.1, -0.1, 1], [-0.3, -0.1, 1], [-0.55, 0.12], [-0.8, 0.32], [-1.15, 0.46], [-1.6, 0.5], [-2.3, 0.56, 1], [-2.3, 0.72, 1], [-1.8, 0.78], [-1.3, 0.92], [-1.0, 1.05, 1], [0.1, 1.05, 1]]);
      area('pod', M, [[0.8, -0.05, 1], [-0.74, -0.05, 1], [-0.66, 0.08], [-0.46, 0.2, 1], [-0.62, 0.32], [-0.92, 0.5, 1], [0.8, 0.5, 1]]);
      // white lines: a chevron on the nose, a sweep across the pod, and one down the engine cover
      band('hull', Tr, [[2.46, 1.04], [2.3, 0.905], [2.05, 0.845], [1.6, 0.805], [1.05, 0.785]], [[2.2, 1.04], [2.12, 0.93], [1.95, 0.872], [1.6, 0.826], [1.05, 0.794]]);
      band('pod', Tr, [[0.5, 0.155], [0.24, 0.215], [0.06, 0.31], [-0.08, 0.5]], [[0.5, 0.147], [0.1, 0.18], [-0.32, 0.262], [-0.62, 0.36], [-0.88, 0.5]]);
      band('pod', deep, [[0.42, 0.146], [0.08, 0.166], [-0.32, 0.246], [-0.64, 0.352], [-0.92, 0.5]], [[0.42, 0.142], [0.06, 0.148], [-0.34, 0.215], [-0.68, 0.335], [-0.98, 0.5]]);
      band('cowl', Tr, [[-0.2, 0.58], [-0.5, 0.545], [-0.85, 0.53], [-1.3, 0.565], [-1.95, 0.62]], [[-0.2, 0.555], [-0.5, 0.48], [-0.85, 0.44], [-1.3, 0.5], [-1.95, 0.575]]);
      if (id === 'norrvik') { area('hull', Tr, [[NOSE, 0.36, 1], [2.72, 0.4], [2.52, 0.66], [2.36, 1.04, 1], [NOSE, 1.04, 1]]); band('cowl', Tr, [[-0.75, 0.96], [-1.05, 0.88], [-1.5, 0.79], [-2.1, 0.72]], [[-0.85, 0.9], [-1.12, 0.83], [-1.5, 0.745], [-2.1, 0.685]]); }
    } else if (id === 'halden') {
      area('hull', M, [[NOSE, 0.34, 1], [2.72, 0.32], [2.45, 0.42], [2.1, 0.58], [1.7, 0.7], [1.2, 0.735], [0.3, 0.74, 1], [0.3, 1.05, 1], [NOSE, 1.05, 1]]); area('hull', CARBON, [[2.2, 1.05, 1], [1.75, 0.93], [1.2, 0.9], [0.72, 0.905, 1], [0.72, 1.05, 1]]);
      area('pod', M, [[0.75, 0.05, 1], [0.35, 0.11], [-0.3, 0.2], [-0.72, 0.3, 1], [-0.2, 0.5, 1], [0.12, 0.505], [0.46, 0.47], [0.75, 0.42, 1]]); area('pod', CARBON, [[-0.62, 0.25, 1], [-0.54, 0.24, 1], [-0.02, 0.52, 1], [-0.14, 0.52, 1]]);
      area('cowl', M, [[0.1, 0.72, 1], [-0.25, 0.8], [-0.55, 0.88], [-0.82, 1.05, 1], [0.1, 1.05, 1]]); area('cowl', M, [[-0.62, 0.55, 1], [-1.1, 0.6], [-1.6, 0.68], [-2.3, 0.74, 1], [-2.3, 0.46, 1], [-1.6, 0.4], [-1.05, 0.44]]);
    } else {
      area('hull', M, [[NOSE, 0.4, 1], [2.72, 0.38], [2.45, 0.48], [2.1, 0.64], [1.7, 0.735], [1.2, 0.755], [0.3, 0.755, 1], [0.3, 0.865, 1], [1.0, 0.865], [1.45, 0.9], [1.85, 1.05, 1], [NOSE, 1.05, 1]]);
      area('pod', M, [[0.75, 0.09, 1], [0.3, 0.13], [-0.4, 0.175], [-1.0, 0.24, 1], [-0.68, 0.36, 1], [-0.1, 0.36], [0.35, 0.34], [0.75, 0.4, 1]]);
      band('cowl', M, [[0.1, 1.04], [-0.4, 1.04], [-0.72, 1.0], [-1.15, 0.9], [-1.6, 0.8], [-2.2, 0.74]], [[0.1, 0.8], [-0.35, 0.87], [-0.72, 0.84], [-1.15, 0.7], [-1.6, 0.58], [-2.2, 0.54]]);
    }
    // the cockpit is open: everything inside the rim is dark
    area('hull', '#0c0d0f', [[0.765, 0.835, 1], [0.7, 0.81], [0.5, 0.79], [0.25, 0.782], [0.0, 0.787], [-0.09, 0.82, 1], [-0.09, 1.05, 1], [0.765, 1.05, 1]]);

    // ---- a decal from the shop. It gets a thin line round it, stronger where its colour is close to the paint
    const L = tm.look; if (DECALS[L?.decal]) { const c = L.decalC || WHITE, line = bright(c) > 0.42 ? '10,11,13' : '241,241,238', close = Math.min(apart(c, M), apart(c, CARBON) * 1.2) < 0.42, put = (part, shapes, col = c, edge = close ? 6.5 : 4) => both(s => inside(part, s, () => { const go = q => trace(q.map(([x, v, e]) => [X(x), Y(part, s, v), e])); if (edge) { g.strokeStyle = g.fillStyle = `rgba(${line},${close ? 0.95 : 0.6})`; g.lineWidth = edge; g.lineJoin = 'round'; for (const q of shapes) { go(q); g.stroke(); } } g.fillStyle = col; for (const q of shapes) go(q); })); DECALS[L.decal]({ put, c, M, badge: OWN[id] ? 1.62 : 1.78 }); }

    // ---- names and numbers
    const on = light ? WHITE : CARBON, S = SAY[id]; if (S) { const [, x, v, px, c, turn, x3, v3, c3, cn, cr] = tm.paint ? S.map((q, i) => [4, 8, 9, 10].includes(i) ? on : q) : S; text('pod', x, v, s1, px, c, { wide: 'expanded', turn }); text('cowl', x3, v3, s3, 34, c3, { turn: 0.1 }); text('hull', 1.02, 0.41, s2, 31, WHITE); crown('hull', 2.62, n, 78, cn); crown('hull', 1.62, 'R', 44, cr); }
    else { text('pod', arrow ? -0.9 : id === 'halden' ? 0.16 : -0.02, arrow ? 0.315 : id === 'halden' ? 0.31 : 0.24, s1, arrow ? 40 : id === 'halden' ? 44 : 37, on, { wide: 'expanded', turn: arrow ? 0.1 : 0.04 }); if (!arrow) text('pod', -0.97, id === 'halden' ? 0.32 : 0.36, s2, 30, WHITE, { turn: 0.08 }); text('cowl', -0.62, arrow ? 0.755 : 0.66, s3, arrow ? 34 : 36, WHITE, { turn: 0.1 });
    text('hull', 1.07, 0.545, s2, 33, WHITE); text('hull', 0.86, 0.36, 'R', 22, WHITE); crown('hull', 2.62, n, 78, light ? (id === 'norrvik' ? M : WHITE) : CARBON); crown('hull', 1.78, 'R', 44, light ? WHITE : id === 'halden' ? M : CARBON); }

    // ---- panel lines, fasteners and cooling slots
    line('hull', [[1.0, 0.12], [0.99, 1]]); line('hull', [[2.33, 0.05], [2.33, 1]]); line('hull', [[1.0, 0.6], [2.33, 0.52]], 'rgba(0,0,0,.35)', 1.6); line('cowl', [[-0.4, 0.05], [-0.42, 1]]); line('cowl', [[-1.62, 0.05], [-1.66, 1]]); line('cowl', [[-0.42, 0.7], [-1.64, 0.66]], 'rgba(0,0,0,.4)', 1.6); line('pod', [[0.48, 0], [0.48, 0.6]]); line('pod', [[-0.92, 0], [-0.86, 0.55]]); line('pod', [[0.48, 0.1], [-0.9, 0.08]], 'rgba(0,0,0,.4)', 1.6);
    both(s => { g.fillStyle = 'rgba(8,8,10,.6)'; const dot = (p, x, v) => { g.beginPath(); g.arc(X(x), Y(p, s, v), 2.3, 0, 7); g.fill(); }; for (let i = 0; i < 12; i++) { dot('hull', 1.03, 0.16 + i * 0.07); dot('hull', 2.36, 0.12 + i * 0.075); dot('cowl', -0.44, 0.1 + i * 0.075); dot('cowl', -0.52 - i * 0.095, 0.685 - i * 0.003); if (i < 9) { dot('pod', 0.45, 0.04 + i * 0.05); dot('pod', 0.36 - i * 0.14, 0.092 - i * 0.002); } } });
    both(s => { for (let i = 0; i < 9; i++) { const x = -0.5 - i * 0.06, a = 0.03 + i * 0.002, b = 0.1 - i * 0.003; g.lineCap = 'round'; for (const [dx, c, w] of [[0, 'rgba(0,0,0,.92)', 8], [-5, 'rgba(255,255,255,.2)', 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X(x) + dx, Y('pod', s, a)); g.lineTo(X(x - 0.035) + dx, Y('pod', s, b)); g.stroke(); } } g.lineCap = 'butt'; });

    // ---- wings: what the car behind sees, the side that faces up, the front lip and the end plates
    const panel = (name, c, f) => { const [x, y, w, h] = ART[name]; g.save(); g.beginPath(); g.rect(x - 3, H - y - h - 3, w + 6, h + 6); g.clip(); g.fillStyle = c; g.fillRect(x - 3, H - y - h - 3, w + 6, h + 6); g.translate(x, H - y - h); f?.(w, h); g.restore(); }, name = (t, x, y, px, c, w = 850) => { g.fillStyle = c; face(px, w); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
    panel('flapB', CARBON, (w, h) => { name(tm.name.toUpperCase(), w / 2, h * 0.4, 66, WHITE); g.fillStyle = M; g.fillRect(0, 0, w, 5); }); panel('flapT', M, (w, h) => name(s1.toUpperCase(), w / 2, h * 0.52, 66, light ? WHITE : CARBON));
    panel('lip', light ? M : CARBON, (w, h) => { g.fillStyle = CARBON; g.fillRect(0, 0, w, h * 0.3); g.fillRect(w * 0.43, 0, w * 0.14, h); if (!light) { g.fillStyle = M; for (const x of [0, w * 0.6]) g.fillRect(x, h * 0.62, w * 0.4, h * 0.38); } });
    for (const s of ['R', 'L']) {
      const flip = (w, f) => { if (s === 'L') { g.translate(w, 0); g.scale(-1, 1); } f(); }, shape = (c, p, w, h) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a * w, b * h) : g.moveTo(a * w, b * h)); g.closePath(); g.fill(); };
      // here across is always tail to nose, so only the lettering has to be turned round
      panel('tail' + s, light ? M : id === 'halden' ? M : CARBON, (w, h) => { shape(CARBON, [[0, 0.72], [1, 0.52], [1, 1], [0, 1]], w, h); shape(light ? Tr : deep, [[0, 0.66], [1, 0.46], [1, 0.52], [0, 0.72]], w, h); if (id === 'corvane') shape(M, [[0, 0], [1, 0], [1, 0.12], [0, 0.2]], w, h); g.save(); g.translate(w * 0.42, h * 0.3); if (s === 'L') g.scale(-1, 1); name(n, 0, 0, 150, light ? WHITE : id === 'halden' ? CARBON : M); g.restore(); });
      panel('nose' + s, CARBON, (w, h) => { shape(M, [[0.06, 0.1], [0.55, 0.42], [0.94, 0.78], [0.94, 0.86], [0.06, 0.86]], w, h); shape(light ? Tr : CARBON, [[0.06, 0.62], [0.5, 0.74], [0.94, 0.8], [0.94, 0.86], [0.06, 0.74]], w, h); g.save(); g.translate(w * 0.32, h * 0.47); if (s === 'L') g.scale(-1, 1); name(s2, 0, 0, 34, light ? WHITE : CARBON, 800); g.restore(); });
    }
    // a fine film of dust that builds towards the back
    const q = rng(id.length * 7 + 3); for (let i = 0; i < 2600; i++) { const x = q(), y = q() * H * 0.72, f = (1 - x) * 0.5 + 0.1; g.fillStyle = q() < 0.5 ? `rgba(20,18,16,${0.07 * f})` : `rgba(190,175,150,${0.045 * f})`; g.fillRect(x * W, y, 3 + q() * 22, 1 + q() * 1.4); }
  });
}
export const livery = (tm, font, scale = 1, test) => { const t = new THREE.CanvasTexture(drawLivery(tm, font, scale, test)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return once(t); };
