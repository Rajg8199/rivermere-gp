import { CAR, G, GEARS, clamp, lerp, latMax, tyreGrip } from './spec.js';
import { leanOf } from './breakage.js';
import { HALF } from './track.js';
export { HALF };

const SURF = [ // grip, rolling drag (m/s^2 at speed): tarmac, kerb, grass, gravel
  { mu: 1, drag: 0 }, { mu: 0.95, drag: 0.2 }, { mu: 0.56, drag: 2.2 }, { mu: 0.44, drag: 7.5 },
];
export const gripOf = c => tyreGrip(c.tyre) * (1 - 0.1 * c.damage) * (c.sky ? c.sky.grip(c.tyre.c) : 1); // c.sky: the weather this car is racing in
// how much of the corner speeds the wings are worth: more downforce counts in most corners, but not in the slow ones
export const holdOf = c => gripOf(c) * (1 + ((c.car?.aero ?? 1) * (c.tune?.aero ?? 1) - 1) * 0.62);
// worn or overheated front tyres make the car push wide, tired rears make it loose. Above zero: the front pair grips better
const pair = (t, a, b) => tyreGrip({ c: t.c, wear: (t.worn[a] + t.worn[b]) / 2, t: (t.heat[a] + t.heat[b]) / 2 }), balance = t => { if (!t.heat || !t.worn) return 0; const f = pair(t, 0, 1), r = pair(t, 2, 3); return clamp((f - r) / (f + r), -0.025, 0.025); };
export function maxSteer(v, mu) { return Math.min(0.36, CAR.L * latMax(v, mu) / Math.max(v * v, 30) + 0.042); }

// Engine: share of peak power available at these revs, with a hard limiter just past 12,000
const CURVE = [[0, 0.5], [0.34, 0.56], [0.5, 0.75], [0.65, 0.89], [0.8, 0.975], [0.9, 1], [0.975, 0.99], [1.0, 0.96], [1.012, 0]];
export function powerAt(rpm) {
  const x = rpm / 12000; if (x >= 1.012) return 0; let i = 1; while (x > CURVE[i][0]) i++;
  const [a, p] = CURVE[i - 1], [b, q] = CURVE[i]; return p + (q - p) * (x - a) / (b - a);
}

// ---------------------------------------------------------------- suspension
// Body on four springs with dampers and anti-roll bars. Everything is measured from the car's resting height.
const SUS = { k: [185e3, 185e3, 165e3, 165e3], c: [7600, 7600, 6900, 6900], arb: [130e3, 70e3], m: 740, Iy: 900, Ix: 230, rideF: 0.0255, rideR: 0.0325 };
const WX = [CAR.a, CAR.a, -CAR.b, -CAR.b], WZ = [-0.8, 0.8, -0.8, 0.8];
const REST = [CAR.b, CAR.b, CAR.a, CAR.a].map(q => CAR.m * G * q / CAR.L / 2);

export function bumpAt(T, i, s, d) { // height of the ground under one wheel
  const a = Math.abs(d); let h = 0.0013 * Math.sin(s * 2.1 + d * 1.7) + 0.0019 * Math.sin(s * 0.83 + d * 0.6 + 2) + 0.0032 * Math.sin(s * 0.21 + 1.3);
  if (a > HALF) {
    if (T.kerb[i] && a < HALF + 1.5) { const u = a - HALF; h += (u < 0.5 ? u * 0.1 : u < 1.25 ? 0.05 + (u - 0.5) * 0.027 : 0.07 * (1.5 - u) * 4) + 0.011 * Math.sin(s * 2.6); }
    else { const f = T.surface(i, d); if (f === 2) h += 0.016 * Math.sin(s * 1.9 + d * 2.3) + 0.014 * Math.sin(s * 0.7 + d); else if (f === 3) h += 0.026 * Math.sin(s * 1.55 + d * 1.9) + 0.02 * Math.sin(s * 0.6 + d * 1.2) - 0.02; }
  }
  return h;
}

export function suspend(c, dt, T, dfF, dfR) {
  const u = c.sus ||= { z: 0, vz: 0, th: 0, vt: 0, ph: 0, vp: 0, b: [0, 0, 0, 0], f: [...REST], surf: [0, 0, 0, 0], travel: [0, 0, 0, 0], bottom: 0, clear: SUS.rideF };
  const e = c.h - Math.atan2(T.tz[c.i], T.tx[c.i]), ce = Math.cos(e), se = Math.sin(e), nb = [0, 0, 0, 0], vb = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const s = c.s + WX[k] * ce - WZ[k] * se, d = c.d + WX[k] * se + WZ[k] * ce;
    u.surf[k] = T.surface(c.i, d); nb[k] = lerp(u.b[k], bumpAt(T, c.i, s, d), 0.55); vb[k] = clamp((nb[k] - u.b[k]) / dt, -2.2, 2.2);
  }
  const h = dt / 2, ax = c.axr || 0, ay = c.latG || 0, rise = c.tune?.ride || 0; let stop = 0;
  for (let n = 1; n <= 2; n++) {
    const comp = [0, 0, 0, 0]; let Fz = -dfF - dfR, My = CAR.m * ax * CAR.h - CAR.a * dfF + CAR.b * dfR, Mx = -CAR.m * ay * CAR.h;
    for (let k = 0; k < 4; k++) comp[k] = lerp(u.b[k], nb[k], n / 2) - (u.z + WX[k] * u.th - WZ[k] * u.ph);
    for (let k = 0; k < 4; k++) {
      const roll = SUS.arb[k >> 1] * (comp[k] - comp[k ^ 1]) / 2, F = Math.max(0, REST[k] + SUS.k[k] * comp[k] + SUS.c[k] * (vb[k] - (u.vz + WX[k] * u.vt - WZ[k] * u.vp)) + roll), dF = F - REST[k];
      u.f[k] = F; u.travel[k] = comp[k]; Fz += dF; My += WX[k] * dF; Mx -= WZ[k] * dF;
    }
    // the plank meets the road: a very stiff stop, and sparks
    const cf = SUS.rideF + rise + u.z + 1.1 * u.th - (nb[0] + nb[1]) / 2, cr = SUS.rideR + rise + u.z - 1.3 * u.th - (nb[2] + nb[3]) / 2; u.clear = Math.min(cf, cr);
    if (cf < 0) { const F = Math.max(0, -cf * 1.3e6 - u.vz * 9e3); Fz += F; My += 1.1 * F; stop = Math.max(stop, -cf); }
    if (cr < 0) { const F = Math.max(0, -cr * 1.3e6 - u.vz * 9e3); Fz += F; My -= 1.3 * F; stop = Math.max(stop, -cr); }
    u.vz += Fz / SUS.m * h; u.vt += My / SUS.Iy * h; u.vp += Mx / SUS.Ix * h;
    u.z = clamp(u.z + u.vz * h, -0.09, 0.12); u.th = clamp(u.th + u.vt * h, -0.05, 0.05); u.ph = clamp(u.ph + u.vp * h, -0.07, 0.07);
  }
  for (let k = 0; k < 4; k++) u.b[k] = nb[k];
  u.bottom = Math.max(u.bottom * Math.exp(-dt * 14), clamp(stop / 0.003, 0, 1)); return u;
}
export const downforce = c => CAR.cl * (c.car?.aero ?? 1) * (c.tune?.aero ?? 1) * (1 - 0.18 * c.damage) * (1 - 0.12 * (c.tow || 0)) * (c.drs ? 0.9 : 1) * c.v * c.v;

// ---------------------------------------------------------------- the player's car
export function stepPhysics(c, inp, dt, T, opt) {
  const { a, b, L } = CAR, light = 1 - (c.car?.mass ?? 1), m = CAR.m * (1 - light), v = Math.hypot(c.vx, c.vy), vx = c.vx, av = Math.max(Math.abs(vx), 0.1), dir = Math.sign(vx || 1), tow = c.tow || 0;

  // air: downforce grows as the car is pressed closer to the road and moves forward under braking
  const old = c.sus, ground = 1 + 0.05 * clamp(-(old?.z || 0) / 0.03, 0, 1) - 0.012 - (c.tune?.ride || 0) * 6, bal = clamp(CAR.aeroFront - 3 * (old?.th || 0), 0.425, 0.475);
  const wild = c.wild || 0; // 1 while a rival has lost control: the safety nets below let go
  const DF = downforce(c) * ground * (1 - 0.5 * wild), cd = CAR.cd * (c.tune?.drag ?? 1) * (1 + 0.12 * c.damage) * (1 - 0.2 * tow) * (c.drs ? 0.8 : 1);
  const u = suspend(c, dt, T, DF * bal, DF * (1 - bal)), k = 1 - Math.exp(-dt * 38);

  // grip: wheel loads from the springs, surface under each wheel, compound, wear and temperature
  const g = gripOf(c), S = u.surf.map(q => SURF[q]), lean4 = balance(c.tyre) + (c.tune?.lean || 0) + leanOf(c.lost), muF = CAR.mu * g * (1 + lean4) * (S[0].mu + S[1].mu) / 2, muR = CAR.mu * g * (1 - lean4) * (S[2].mu + S[3].mu) / 2, mu = (muF + muR) / 2;
  c.Ff = lerp(c.Ff ?? u.f[0] + u.f[1], u.f[0] + u.f[1], k); c.Fr = lerp(c.Fr ?? u.f[2] + u.f[3], u.f[2] + u.f[3], k);
  const spread = (p, q) => 1.012 - 0.05 * Math.abs(p - q) / Math.max(400, p + q); // an unevenly loaded pair grips a little less
  // drift: the rear tyres are deliberately let go; the wheels counter-steer and the stick sets the angle
  const beta = Math.atan2(c.vy, av), sliding = inp.drift && v > 11 && c.canDrive !== false ? 1 : 0; c.dr = lerp(c.dr || 0, sliding, 1 - Math.exp(-dt * (sliding ? 9 : 3.2))); if (c.dr < 0.01) c.dr = 0;
  const dr = c.dr; c.beta = beta;
  const less = light * CAR.m * G / L; // a lighter car also presses less on its tyres
  const capF = Math.max(150, muF * (c.Ff - less * b) * 0.985 * spread(u.f[0], u.f[1])), capR = Math.max(150, muR * (c.Fr - less * a) * 1.03 * spread(u.f[2], u.f[3]) * (1 - 0.08 * dr) * (1 - 0.42 * wild)); // a touch of safe understeer

  // steering: full input always asks for slightly more than the tyres have
  const steer = lerp(inp.steer * maxSteer(v, mu), clamp(beta + inp.steer * 0.2, -0.62, 0.62), dr); c.steer = steer;
  const sat = al => Math.sin(CAR.C * Math.atan(CAR.B * al));
  const af = Math.atan2(c.vy + a * c.r, av) - steer * dir, ar = Math.atan2(c.vy - b * c.r, av);
  const rel = 1 - Math.exp(-dt * (6 + v / 0.42)); c.sf = lerp(c.sf || 0, sat(af), rel); c.sr = lerp(c.sr || 0, sat(ar), Math.min(1, rel * 1.3));
  let Fyf = -capF * c.sf, Fyr = -capR * c.sr;
  const useF = Math.min(1, Math.abs(Fyf / capF)), useR = Math.min(1, Math.abs(Fyr / capR));

  // drive: torque curve, seamless-shift dip, battery boost, engine braking
  let reverse = false, brake = inp.brake, thr = c.canDrive === false ? 0 : inp.throttle;
  if (vx < 1.2 && brake > 0.3 && thr < 0.1) { c.revT = (c.revT || 0) + dt; if (c.revT > 0.35) reverse = true; } else if (vx > 0.5 || thr > 0.1) c.revT = 0;
  let P = CAR.power * (c.car?.power ?? 1) * (1 - 0.1 * c.damage) * powerAt(c.rpm || 9000) * (c.shift > 0.09 ? 0.45 : 1);
  c.boosting = !!(inp.boost && c.battery > 0.002 && thr > 0.5 && vx > 15);
  if (c.boosting) { P += CAR.boostPower; c.battery = Math.max(0, c.battery - dt / 11 / (c.car?.store ?? 1)); }
  const push = thr * Math.min(P / Math.max(v, 8), 15500); let lim = capR;
  c.spin = 0;
  if (opt.tc) lim = capR * Math.max(0.42, Math.sqrt(Math.max(0, 1 - useR * useR * 0.92))) * 0.96;
  let Fxr = push, Fxf = 0;
  if (push > lim) { c.spin = clamp((push - lim) / capR, 0, 1) * (opt.tc ? 0.25 : 1); Fxr = opt.tc ? lim : capR * lerp(0.8, 0.5, clamp(Math.abs(ar) * 5, 0, 1)); }
  if (thr < 0.05 && vx > 5) Fxr -= 950 * clamp((c.rpm || 0) / 12000, 0.2, 1);
  if (reverse) { Fxr = vx > -9 ? -4200 : 0; brake = 0; }

  // brakes with ABS: what the corner is not using is available for stopping
  c.lock = 0;
  if (brake > 0.02 && Math.abs(vx) > 0.2) {
    const bf = capF * Math.sqrt(Math.max(0.12, 1 - useF * useF * 0.7)), br = capR * Math.max(0.24, 1 - useR * useR) * (1 - clamp((Math.abs(ar) - 0.11) * (opt.tc ? 8 : 4), 0, opt.tc ? 0.9 : 0.6));
    const bite = c.car?.stop ?? 1, set = Math.min(1, 0.95 * (c.tune?.bf ?? 1)), sf = Math.min(1, set * bite), sr = Math.min(1, 0.86 * (c.tune?.br ?? 1) * bite); Fxf -= brake * bf * sf * dir; Fxr -= brake * br * sr * dir;
    if (brake > 0.95 && useF > 0.75 - 2 * Math.max(0, set - 0.95)) c.lock = 0.6;
  }
  const latF = Math.sqrt(Math.max(0.16, 1 - (Fxf / capF) ** 2)), latR = Math.sqrt(Math.max(0.1, 1 - (Fxr / capR) ** 2));
  Fyf *= latF; Fyr *= (1 - brake * (c.tune?.loose || 0)) * (opt.tc ? Math.max(latR, 0.82) : Math.max(latR, 0.72));
  c.harvest = vx > 8 && !c.boosting && c.battery < 1 && (brake > 0.1 || thr < 0.1) ? 1 : 0;
  if (vx > 8 && !c.boosting) c.battery = Math.min(1, c.battery + dt * (brake > 0.1 ? 0.085 : thr < 0.1 ? 0.03 : 0.007));

  // everything pushing on the car
  const roll = clamp(v / 12, 0.15, 1) * m / 4, wheelDrag = S.map(q => q.drag * roll), dragSum = wheelDrag[0] + wheelDrag[1] + wheelDrag[2] + wheelDrag[3];
  let Fx = Fxr + Fxf * Math.cos(steer) - Fyf * Math.sin(steer) - cd * v * vx - dir * Math.min(CAR.roll + dragSum + u.bottom * (700 + 2e6 * Math.max(0, -(c.tune?.ride || 0))), Math.abs(vx) * m * 20) - m * G * (c.slopeAlong || 0);
  if (dr > 0.05) Fx += dr * Math.abs(Math.sin(beta)) * Math.abs(Fyr) * (thr > 0.3 ? 0.62 : 0.15); // power keeps a held drift alive
  if (Math.abs(vx) < 0.4 && thr < 0.05 && !reverse) Fx = -vx * m * 8;
  const Fy = Fyf * Math.cos(steer) + Fyr;
  let Mz = a * Fyf * Math.cos(steer) - b * Fyr + dir * 0.8 * (wheelDrag[1] + wheelDrag[3] - wheelDrag[0] - wheelDrag[2]); // a wheel on the grass tugs that way
  // stability help: nudge yaw towards what the steering is asking for
  const rMax = latMax(v, mu) / Math.max(v, 4) * (1 + 1.6 * inp.brake * (c.tune?.loose || 0)), rRef = clamp(vx * Math.tan(steer) / L, -rMax, rMax);
  Mz += CAR.Iz * (opt.tc ? 11 : 6.5) * (rRef - c.r) * (v > 6 ? 1 : 0) * (1 - dr) * (1 - wild);
  if (dr > 0.05 && v > 8) { const aim = -inp.steer * (0.66 - 0.16 * clamp(v / 80, 0, 1)), rd = (Fy / m) / v + 3.4 * (beta - aim); Mz += CAR.Iz * 9 * dr * (clamp(rd, -2.4, 2.4) - c.r); }
  // catch the rear once it steps out further than the tyres can use
  const step = Math.abs(ar) - (opt.tc ? 0.15 : 0.19); if (step > 0 && v > 12 && c.r * ar < 0) Mz -= (1 - dr) * (1 - wild) * CAR.Iz * Math.min(step, 0.25) * (opt.tc ? 34 : 20) * Math.sign(c.r);

  const axb = Fx / m; c.ax = lerp(c.ax || 0, axb, 0.1); c.axr = lerp(c.axr || 0, axb, 0.35); c.latG = lerp(c.latG || 0, Fy / m, 0.12);
  let nvx = vx + (axb + c.r * c.vy) * dt, nvy = c.vy + (Fy / m - c.r * vx) * dt, nr = c.r + Mz / CAR.Iz * dt;
  const low = clamp((8 - Math.max(Math.abs(vx), wild ? v : 0)) / 5, 0, 1); // hand over to simple steering geometry when slow; a car sliding sideways is not slow
  if (low > 0) { const kr = nvx * Math.tan(steer) / L; nr = lerp(nr, kr, low * 0.35); nvy = lerp(nvy, kr * b, low * 0.35); }
  c.vx = nvx; c.vy = nvy; c.r = clamp(nr, -4.5, 4.5);
  const ch = Math.cos(c.h), sh = Math.sin(c.h);
  c.x += (nvx * ch - nvy * sh) * dt; c.z += (nvx * sh + nvy * ch) * dt; c.h += c.r * dt;

  // where are we now
  T.project(c.x, c.z, c.i, c); c.v = Math.hypot(c.vx, c.vy);
  c.surf = T.surface(c.i, c.d); if (!c.surf && u.surf.some(q => q === 1)) c.surf = 1;
  const tx = T.tx[c.i], tz = T.tz[c.i], wx = c.vx * Math.cos(c.h) - c.vy * Math.sin(c.h), wz = c.vx * Math.sin(c.h) + c.vy * Math.cos(c.h);
  c.slopeAlong = T.slope[c.i] * (Math.cos(c.h) * tx + Math.sin(c.h) * tz);
  c.vs = wx * tx + wz * tz; c.vd = -wx * tz + wz * tx;
  c.slide = clamp((Math.max(Math.abs(af), Math.abs(ar)) - 0.1) * 5, 0, 1) * clamp((v - 8) / 10, 0, 1);

  // walls: the four corners of the car meet them, so the nose stops at the wall and the tail can swing round into it
  const lean = c.h - Math.atan2(tz, tx), se = Math.sin(lean), ce = Math.cos(lean); let over = 0, px = 0, pz = 0, sg = 1, touch = 0; c.wallHit = 0; c.wallT = (c.wallT ?? 9) + dt;
  if (Math.abs(c.d) > Math.min(T.wl[c.i], T.wr[c.i]) - 3.5) for (let k = 0; k < 4; k++) { const X = k < 2 ? 2.85 : -2.3, Z = k & 1 ? 0.92 : -0.92, dk = c.d + X * se + Z * ce, o = Math.abs(dk) - (dk < 0 ? T.wl[c.i] : T.wr[c.i]) + 0.2; if (o > over) { over = o; px = X; pz = Z; sg = Math.sign(dk); touch = k; } }
  if (over > 0) {
    const nx = tz * sg, nz = -tx * sg, c2 = Math.cos(c.h), s2 = Math.sin(c.h), rx = px * c2 - pz * s2, rz = px * s2 + pz * c2, first = c.wallT > 0.35; c.wallT = 0; c.x += nx * over; c.z += nz * over; // n points back towards the track, r runs from the middle of the car to the corner that touched
    let ux = wx, uz = wz, w = c.r; const hit = -(ux * nx + uz * nz);
    if (first && hit > 0) { const keep = 1 - clamp(hit * 0.022, 0.004, 0.55), along = ux * tx + uz * tz; ux -= tx * along * (1 - keep); uz -= tz * along * (1 - keep); if (hit > 2.5) { c.damage = clamp(c.damage + (hit - 2.5) * 0.022, 0, 1); c.wallHit = hit; c.wallAt = touch; } }
    const vn = (ux - w * rz) * nx + (uz + w * rx) * nz;
    if (vn < 0) { // a push at that corner: it stops the corner, slows the car and turns it along the wall
      const rn = rx * nz - rz * nx, j = -vn * 1.2 / (1 / m + rn * rn / CAR.Iz), sx = -nz, sz = nx, rt = rx * sz - rz * sx, vt = (ux - w * rz) * sx + (uz + w * rx) * sz, f = clamp(-vt / (1 / m + rt * rt / CAR.Iz), -0.3 * j, 0.3 * j);
      ux += (nx * j + sx * f) / m; uz += (nz * j + sz * f) / m; w += (rn * j + rt * f) / CAR.Iz;
    }
    c.vx = ux * c2 + uz * s2; c.vy = -ux * s2 + uz * c2; c.r = clamp(w, -4.5, 4.5);
  }
  // wear and heat follow how hard the tyre is worked
  c.tyreWork = Math.max(useF, useR) * clamp(v / 40, 0, 1.4) + c.spin + c.lock + (c.slide || 0) * 1.2;
  const q = c.toil ||= [1, 1, 1, 1], base = 0.12, f = base + useF + (c.lock || 0), rr = base + useR + (c.spin || 0) + dr * 0.8; let sum = 0; for (let n = 0; n < 4; n++) sum += q[n] = Math.max(0.05, u.f[n] / 2600) * (n < 2 ? f : rr); for (let n = 0; n < 4; n++) q[n] *= 4 / sum;
}
// what one wheel's share of the work does to its heat and wear, over one step. worn: wear added to the set as a whole
export function corners(c, dt, worn) { const t = c.tyre, q = c.toil; if (!q || t.t === undefined) return; const T = t.heat ||= [t.t, t.t, t.t, t.t], w = t.worn ||= [t.wear, t.wear, t.wear, t.wear], k = 1 - Math.exp(-dt * 0.5); let a = 0; for (let n = 0; n < 4; n++) { T[n] += ((t.t - 30) * (0.72 + 0.28 * q[n]) + 30 - T[n]) * k; a += T[n]; w[n] += worn * q[n]; } a = t.t - a / 4; const b = t.wear - (w[0] + w[1] + w[2] + w[3]) / 4; for (let n = 0; n < 4; n++) { T[n] += a; w[n] = clamp(w[n] + b, 0, 1); } }

// Tyre temperature: worked tyres heat up, air cools them. 80 to 112 degrees is the happy range.
export function heatTyre(c, dt) { const t = c.tyre; t.t ??= 88; const damp = c.sky ? Math.max(c.sky.wet, c.sky.snow) : 0; t.t = clamp(t.t + dt * (2.9 * (t.c === 'wet' ? 1.35 - 0.45 * damp : t.c === 'inter' ? 1.17 - 0.29 * damp : 1 - 0.12 * damp) * Math.min(2.6, c.tyreWork || 0) - (t.t - 30) * 0.034), 30, 145); }

export function gearbox(c, dt, manual = false, ask = 0) {
  const v = Math.max(0, c.vx ?? c.v), top = 7;
  c.gear = c.gear ?? 0; c.shift = Math.max(0, (c.shift || 0) - dt);
  const at = g => v / GEARS[g] * 12000, rpm = at(c.gear), up = 0.09 + 0.05 * (c.car?.shift ?? 1); // the engine is cut until 0.09 s are left
  if (manual) {
    if (ask > 0 && c.gear < top) { c.gear++; c.shift = up; c.shifted = 1; }
    else if (ask < 0 && c.gear > 0) { if (at(c.gear - 1) < 12900) { c.gear--; c.shift = 0.1; c.shifted = -1; } else c.refused = 1; } // would over-rev the engine
  } else if (rpm > 11700 && c.gear < top && !c.shift) { c.gear++; c.shift = up; c.shifted = 1; }
  else if (c.gear > 0 && at(c.gear - 1) < 10200 && !c.shift) { c.gear--; c.shift = 0.1; c.shifted = -1; }
  const clutch = c.gear === 0 && (c.throttle || 0) > 0.4 ? 8800 : 4000; // the clutch slips off the line to keep the engine in its power
  const target = Math.min(12250, Math.max(clutch, at(c.gear)) + (c.spin || 0) * 1800);
  c.rpm = lerp(c.rpm || 4000, target, 1 - Math.exp(-dt * 22));
}
