import { clamp, lerp } from './spec.js';
// Records where every car was, twenty times a second, and picks the moments worth showing again.
const KEYS = ['x', 'z', 'h', 's', 'd', 'v', 'steer', 'brake', 'throttle', 'rpm', 'gear', 'slide', 'spin', 'surf', 'latG', 'slopeAlong', 'battery', 'smoke', 'lock', 'lost'], K = KEYS.length + 7, RATE = 1 / 20, COMP = ['soft', 'medium', 'hard', 'wet', 'inter'], turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export class Tape {
  constructor(race) { this.race = race; this.n = race.cars.length; this.t = []; this.f = []; this.w = []; this.next = 0; this.marks = []; this.lead = []; }
  record() {
    const r = this.race; if (r.t < this.next) return; this.next = r.t + RATE - 1e-6; const a = new Float32Array(this.n * K);
    r.cars.forEach((c, i) => { const o = i * K, u = c.sus; for (let k = 0; k < KEYS.length; k++) a[o + k] = c[KEYS[k]] || 0; a.set([u?.z || 0, u?.th || 0, u?.ph || 0, c.drs ? 1 : 0, c.gone ? 1 : 0, COMP.indexOf(c.tyre.c), c.pit ? 1 : 0], o + KEYS.length); }); this.t.push(r.t); this.f.push(a); this.w.push(r.sky.now); { const q = r.safety?.car; if (q) this.lead.push([q.x, q.z, q.h, q.s, q.v, q.slope, q.shown, q.lights, q.brake]); }
  }
  // kind: start | pass | hit | spin | miss | drift | out | finish; weight decides what makes the cut
  mark(kind, text, weight, car = this.race.me) { this.marks.push({ kind, text, weight, car, t: this.race.t, lap: Math.max(1, Math.min(this.race.laps, this.race.lapOf(car) + 1)) }); }
  // up to n moments in the order they happened, never overlapping, never the same one twice
  best(n = 5) {
    const pad = { start: [0.6, 5.4], pass: [3, 2.2], hit: [2.4, 2], drift: [3.2, 0.8], out: [2.4, 3], miss: [2.8, 2.8], spin: [2.2, 3.4], finish: [3.4, 2.4] }, out = []; for (const m of [...this.marks].sort((a, b) => b.weight - a.weight)) { if (out.some(o => o.text === m.text) || out.filter(o => o.kind === m.kind).length > 1) continue; const [a, b] = pad[m.kind], c = { ...m, from: Math.max(this.t[0] ?? 0, m.t - a), to: Math.min(this.t.at(-1) ?? 0, m.t + b) }; for (const o of out) if (c.from < o.to + 0.3 && c.to > o.from - 0.3) { if (c.t < o.t) c.to = Math.min(c.to, o.from - 0.3); else c.from = Math.max(c.from, o.to + 0.3); } if (c.to - c.from < 2.2 || c.t < c.from || c.t > c.to) continue; out.push(c); // a neighbour is shortened rather than dropped, as long as the moment itself is still in it
      if (out.length === n) break; } return out.sort((a, b) => a.t - b.t);
  }
  // puts every car, and the weather, back to where it was at time t
  show(t) {
    const T = this.t, L = this.race.track.length; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= t) lo = m; else hi = m - 1; } const j = Math.min(lo + 1, T.length - 1), A = this.f[lo], B = this.f[j], q = j === lo ? 0 : clamp((t - T[lo]) / (T[j] - T[lo]), 0, 1); { const a = this.w[lo], b = this.w[j]; this.race.sky.now = a.map((v, i) => i < 3 ? lerp(v, b[i], q) : v); }
    { const s = this.race.safety?.car, a = this.lead[lo], b = this.lead[j]; if (s && a) { let ds = b[3] - a[3]; if (ds < -L / 2) ds += L; if (ds > L / 2) ds -= L; Object.assign(s, { x: lerp(a[0], b[0], q), z: lerp(a[1], b[1], q), h: turn(a[2], b[2], q), s: (a[3] + ds * q + L) % L, v: a[4], slope: a[5], shown: a[6], lights: a[7], brake: a[8], turn: 0 }); } }
    this.race.cars.forEach((c, i) => { const o = i * K, g = k => lerp(A[o + k], B[o + k], q), e = KEYS.length; KEYS.forEach((k, w) => { c[k] = g(w); }); c.px = c.pz = c.ph = undefined; c.h = turn(A[o + 2], B[o + 2], q); let ds = B[o + 3] - A[o + 3]; if (ds < -L / 2) ds += L; if (ds > L / 2) ds -= L; c.s = (A[o + 3] + ds * q + L) % L; c.gear = Math.round(A[o + 10]); c.surf = Math.round(A[o + 13]); c.lost = A[o + KEYS.indexOf('lost')] | 0; c.vx = c.v; c.vy = 0; c.i = Math.floor(c.s / this.race.track.ds) % this.race.track.n;
      c.sus = { ...(c.sus || {}), z: g(e), th: g(e + 1), ph: g(e + 2), b: [0, 0, 0, 0], surf: [c.surf, c.surf, c.surf, c.surf], bottom: 0, vz: 0 }; c.drs = A[o + e + 3] > 0.5; c.gone = A[o + e + 4] > 0.5; c.tyre.c = COMP[A[o + e + 5]] || c.tyre.c; c.pit = A[o + e + 6] > 0.5 ? { phase: 'lane', lane: true } : null; c.boosting = false; c.wallHit = 0; });
  }
}
