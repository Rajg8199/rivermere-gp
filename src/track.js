import { CAR, G, clamp, smooth, latMax } from './spec.js';
import { CatmullRomCurve3, Vector3 } from 'three';
import { layout } from './tracks.js';
export const HALF = 7;
export const PIT = { entry: -400, lane0: -310, lane1: 100, exit: 215, d: 17, limit: 30 };

// where sponsor bridges cross the straights, on every circuit but the first, which has fixed ones
export function bridgeSpots(T) { const L = T.length, k = s => Math.abs(T.k[T.w(Math.round(s / T.ds))]), out = []; for (let s = 500; s < L - 500; s += 20) if (k(s) < 0.0009 && k(s - 60) < 0.0012 && k(s + 60) < 0.0012 && s - (out.at(-1) ?? -1e9) > 900 && out.length < 3) out.push(s); return out; }
export function buildTrack(def = layout('rivermere')) {
  const TRACE = def.trace, PROFILE = def.profile, LENGTH = def.length, [near, far] = def.run;
  const curve = new CatmullRomCurve3(TRACE.map(p => new Vector3(p[0] - TRACE[0][0], 0, p[1] - TRACE[0][1])), true, 'centripetal');
  curve.arcLengthDivisions = 6000;
  const n = Math.round(LENGTH / 2);
  let P = curve.getSpacedPoints(n).slice(0, n);
  for (let it = 0; it < 90; it++) P = P.map((p, i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n];
    return new Vector3((a.x + b.x + 2 * p.x) / 4, (a.y + b.y + 2 * p.y) / 4, (a.z + b.z + 2 * p.z) / 4);
  });
  // resample to exactly even spacing after smoothing
  const c2 = new CatmullRomCurve3(P, true); c2.arcLengthDivisions = n * 4;
  P = c2.getSpacedPoints(n).slice(0, n);
  let raw = 0; for (let i = 0; i < n; i++) raw += P[i].distanceTo(P[(i + 1) % n]);
  const scale = LENGTH / raw; P.forEach(p => p.multiplyScalar(scale));
  // rotate the start to the line itself, then lay the height profile over the distance
  let i0 = 0; for (let i = 1; i < n; i++) if (P[i].lengthSq() < P[i0].lengthSq()) i0 = i;
  P = P.slice(i0).concat(P.slice(0, i0));
  let H = P.map((_, i) => {
const s = i * LENGTH / n, m = PROFILE.length; let j = m - 1; while (j > 0 && PROFILE[j][0] > s) j--; if (PROFILE[j][0] > s) j = m - 1;
    const a = PROFILE[j], b = PROFILE[(j + 1) % m], gap = (b[0] - a[0] + LENGTH) % LENGTH || LENGTH, t = ((s - a[0] + LENGTH) % LENGTH) / gap;
    return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  });
  for (let it = 0; it < 6; it++) H = H.map((_, i) => { let q = 0; for (let j = -20; j <= 20; j++) q += H[(i + j + n) % n]; return q / 41; });
  P.forEach((p, i) => { p.y = H[i]; });
  const x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n), tx = new Float64Array(n), tz = new Float64Array(n), k = new Float64Array(n), slope = new Float64Array(n);
  let length = 0;
  for (let i = 0; i < n; i++) { x[i] = P[i].x; y[i] = P[i].y; z[i] = P[i].z; const q = P[(i + 1) % n]; length += Math.hypot(q.x - P[i].x, q.z - P[i].z); }
  const ds = length / n;
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, l = Math.hypot(x[b] - x[a], z[b] - z[a]);
    tx[i] = (x[b] - x[a]) / l; tz[i] = (z[b] - z[a]) / l; slope[i] = (y[b] - y[a]) / l;
  }
  const w = i => ((i % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const a = w(i - 2), b = w(i + 2);
    k[i] = Math.asin(clamp(tx[a] * tz[b] - tz[a] * tx[b], -1, 1)) / (4 * ds);
  }
  const blur = (arr, r) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j <= r; j++) s += arr[w(i + j)]; o[i] = s / (2 * r + 1); } return o; };
  const ks = blur(k, 5);
  const T = { def, scale, toWorld: (px, py) => [(px - TRACE[0][0]) * scale, (py - TRACE[0][1]) * scale], n, ds, length, x, y, z, tx, tz, k: ks, slope, w };

  // run-off and walls (positive distances from the centre line)
  let wl = new Float64Array(n).fill(near), wr = new Float64Array(n).fill(near);
  for (let i = 0; i < n; i++) for (let j = -5; j <= 32; j += 2) {
    const c = ks[w(i - j)], e = near + (far - near) * smooth(0.0035, 0.012, Math.abs(c));
    if (c > 0) wl[i] = Math.max(wl[i], e); else wr[i] = Math.max(wr[i], e);
  }
  const signed = i => { const s = i * ds; return s > length / 2 ? s - length : s; };
  T.signed = signed;
  for (let i = 0; i < n; i++) { // pit wall tapers in on the right of the main straight
    const s = signed(i);
    if (s > PIT.entry - 60 && s < PIT.exit + 40) {
      const t = smooth(PIT.entry + 20, PIT.lane0, s) * (1 - smooth(PIT.lane1, PIT.exit - 20, s));
      wr[i] = 25 + (11 - 25) * t;
    }
  }
  T.wl = blur(wl, 9); T.wr = blur(wr, 9);
  // kerbs and gravel masks
  const kerb = new Uint8Array(n), hard = new Float64Array(n);
  for (let i = 0; i < n; i++) { let m = 0; for (let j = -9; j <= 9; j++) m = Math.max(m, Math.abs(ks[w(i + j)])); hard[i] = m; kerb[i] = m > 0.0042 ? 1 : 0; }
  T.kerb = kerb;
  T.gravel = side => i => { const wall = side < 0 ? T.wl[i] : T.wr[i]; const s = signed(i); return !(side > 0 && s > PIT.entry - 80 && s < PIT.exit + 60) && wall > 21; };
  T.gravelL = Uint8Array.from({ length: n }, (_, i) => T.gravel(-1)(i)); T.gravelR = Uint8Array.from({ length: n }, (_, i) => T.gravel(1)(i));

  // minimum-curvature racing line
  const st = 5, m = Math.floor(n / st), off = new Float64Array(m), lim = HALF - 1.5;
  const at = i => { const q = Math.round(i * n / m) % n; return q; };
  const px = new Float64Array(m), pz = new Float64Array(m);
  for (let i = 0; i < m; i++) { px[i] = x[at(i)]; pz[i] = z[at(i)]; }
  for (let it = 0; it < 4000; it++) for (let i = 0; i < m; i++) {
    const a2 = (i + m - 2) % m, a = (i + m - 1) % m, b = (i + 1) % m, b2 = (i + 2) % m, q = at(i);
    const gx = (-px[a2] + 4 * px[a] + 4 * px[b] - px[b2]) / 6, gz = (-pz[a2] + 4 * pz[a] + 4 * pz[b] - pz[b2]) / 6;
    const d = (gx - x[q]) * -tz[q] + (gz - z[q]) * tx[q];
    off[i] = clamp(off[i] + 1.5 * (d - off[i]), -lim, lim);
    px[i] = x[q] - tz[q] * off[i]; pz[i] = z[q] + tx[q] * off[i];
  }
  let line = new Float64Array(n);
  for (let i = 0; i < n; i++) { const f = i * m / n, a = Math.floor(f), t = f - a; line[i] = off[a % m] * (1 - t) + off[(a + 1) % m] * t; }
  line = blur(line, 4); T.line = line;
  const lx = i => x[w(i)] - tz[w(i)] * line[w(i)], lz = i => z[w(i)] + tx[w(i)] * line[w(i)];
  let lk = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ax = lx(i) - lx(i - 4), az = lz(i) - lz(i - 4), bx = lx(i + 4) - lx(i), bz = lz(i + 4) - lz(i);
    lk[i] = Math.asin(clamp((ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz)), -1, 1)) / (4 * ds);
  }
  lk = blur(lk, 4); T.lineK = lk;
  // speed target: cornering limit plus a braking pass (no acceleration pass; power handles that)
  const profile = grip => {
    const V = new Float64Array(n), mu = CAR.mu * grip;
    for (let i = 0; i < n; i++) { const q = Math.abs(lk[i]) - mu * CAR.cl / CAR.m; V[i] = q > 1e-5 ? Math.min(105, Math.sqrt(mu * G / q)) : 105; }
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n, b = (i + 1) % n, v = V[b], lat = v * v * Math.abs(lk[a]), cap = latMax(v, mu) * 0.9;
      const dec = Math.sqrt(Math.max(0, cap * cap - lat * lat)) + CAR.cd * v * v / CAR.m;
      V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * dec * ds));
    }
    return V;
  };
  // one profile for each level of grip: on a slippery road fast corners lose far more speed than slow ones, because the wings lean on the same tyres
  const VG = [1, 0.9, 0.8, 0.7, 0.6, 0.5].map(profile); T.V = VG[0];

  T.lerpAt = (arr, s) => { const f = ((s % length) + length) % length / ds, a = Math.floor(f), t = f - a; return arr[a % n] * (1 - t) + arr[(a + 1) % n] * t; };
  T.vAt = (s, grip) => { if (grip >= 1) return T.lerpAt(T.V, s) * Math.sqrt(grip); const x = Math.min(5, (1 - grip) * 10), k = Math.min(4, Math.floor(x)), a = T.lerpAt(VG[k], s); return a + (T.lerpAt(VG[k + 1], s) - a) * (x - k); };
  T.pose = (s, d, out = {}) => {
    const f = ((s % length) + length) % length / ds, a0 = Math.floor(f), t = f - a0, a = a0 % n, b = (a + 1) % n;
    const ux = tx[a] * (1 - t) + tx[b] * t, uz = tz[a] * (1 - t) + tz[b] * t;
    out.tx = ux; out.tz = uz; out.x = x[a] * (1 - t) + x[b] * t - uz * d; out.z = z[a] * (1 - t) + z[b] * t + ux * d;
    out.y = y[a] * (1 - t) + y[b] * t; out.slope = slope[a]; return out;
  };
  // project a world point, searching near a hint index
  T.project = (px, pz, hint, out = {}) => {
    let best = 1e18, bi = 0; const r = hint < 0 ? n / 2 : 25, c = hint < 0 ? 0 : hint;
    for (let j = -r; j <= r; j++) { const i = w(c + Math.round(j)), dx = px - x[i], dz = pz - z[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } }
    const dx = px - x[bi], dz = pz - z[bi], along = dx * tx[bi] + dz * tz[bi];
    out.i = bi; out.s = ((bi * ds + along) % length + length) % length; out.d = -dx * tz[bi] + dz * tx[bi]; return out;
  };
  T.surface = (i, d) => {
    const a = Math.abs(d);
    if (a <= HALF) return 0;
    if (a <= HALF + 1.5 && kerb[i]) return 1;
    if (a > HALF + 5 && (d < 0 ? T.gravelL[i] : T.gravelR[i])) return 3;
    const s = signed(i);
    if (d > 0 && s > PIT.entry - 40 && s < PIT.exit + 20) return 0;
    return 2;
  };
  // corners: every stretch that bends hard enough, split where the bend changes hand
  T.turns = []; { let from = -1; const push = to => { let best = from, sum = 0; for (let i = from; i <= to; i++) { sum += ks[w(i)] * ds; if (Math.abs(ks[w(i)]) > Math.abs(ks[w(best)])) best = i; } if (Math.abs(sum) > 0.32) T.turns.push({ i: w(best), s: w(best) * ds, dir: Math.sign(sum), angle: Math.abs(sum) * 57.3, R: 1 / Math.abs(ks[w(best)]) }); }; let z = 0; while (Math.abs(ks[z]) > 0.0016) z++; for (let j = z; j <= z + n; j++) { const c = ks[w(j)], on = Math.abs(c) > 0.0026; if (on && from >= 0 && Math.sign(c) !== Math.sign(ks[w(from)])) { push(j - 1); from = j; } else if (on && from < 0) from = j; else if (!on && from >= 0) { push(j - 1); from = -1; } } T.turns.sort((a, b) => a.s - b.s).forEach((t, i) => { t.n = i + 1; }); T.corners = def.turns || T.turns.length; }
  // DRS zones: drawn on the map for Rivermere, otherwise the two longest flat-out runs
  if (def.drs) T.drs = def.drs.map(z => { const [a, b] = z.map(p => { const q = T.toWorld(...p); return T.project(q[0], q[1], -1, {}).s; }); return { start: a, end: b, detect: ((a - 90) % length + length) % length }; });
  else { const V = T.V, fast = []; let from = -1, z = 0; while (z < n && V[z] > 66) z++; for (let j = z; j <= z + n; j++) { const on = V[w(j)] > 70 && Math.abs(ks[w(j)]) < 0.0022; if (on && from < 0) from = j; if (!on && from >= 0) { fast.push([from * ds, (j - 1) * ds]); from = -1; } } T.drs = fast.map(([a, b]) => [a + 70, b - 40]).filter(([a, b]) => b - a > 140).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).map(([a, b]) => ({ start: a % length, end: b % length, detect: ((a - 90) % length + length) % length })); }
  T.inZone = s => T.drs.findIndex(z => z.start < z.end ? s >= z.start && s <= z.end : s >= z.start || s <= z.end);
  return T;
}
