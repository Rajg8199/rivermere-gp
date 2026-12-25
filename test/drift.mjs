// Drift check on an open plane and on the real track: angle reached, speed kept, and a clean recovery.
import { buildTrack } from '../src/track.js'; import { Race } from '../src/race.js'; import { stepPhysics } from '../src/physics.js';
const T = buildTrack(), dt = 1 / 120, plane = Object.assign(Object.create(T), { project: (x, z, i, o) => { o.i = 0; o.s = 0; o.d = 0; return o; }, surface: () => 0, slope: new Float64Array(T.n), k: new Float64Array(T.n) }); let fail = 0;
for (const tc of [true, false]) for (const v of [25, 40, 60]) for (const st of [0.5, 1]) {
  const c = { ...new Race(T, { mode: 'qualify', team: 0, tyre: 'medium', seed: 1 }).me, x: 0, z: 0, h: 0, v, vx: v, vy: 0, r: 0, ax: 0, latG: 0, slopeAlong: 0 }, inp = { steer: st, throttle: 1, brake: 0, drift: true }; let max = 0, at1 = 0, h0;
  for (let t = 0; t < 2.5; t += dt) { stepPhysics(c, inp, dt, plane, { tc }); const a = Math.abs(c.beta) * 57.3; max = Math.max(max, a); if (Math.abs(t - 1) < dt) at1 = a; } const end = Math.abs(c.beta) * 57.3, ve = c.v, turn = Math.abs(Math.atan2(c.vy, c.vx) + c.h) * 57.3 / 2.5;
  inp.drift = false; inp.steer = 0; let rec = 9; for (let t = 0; t < 2.5; t += dt) { stepPhysics(c, inp, dt, plane, { tc }); if (Math.abs(c.beta) * 57.3 > 5) rec = t; else if (rec === 9) rec = 0; }
  console.log(`tc ${tc} ${(v * 3.6).toFixed(0)} km/h stick ${st}: 1 s ${at1.toFixed(0)} deg, max ${max.toFixed(0)}, held ${end.toFixed(0)}, path ${turn.toFixed(0)} deg/s, exit ${(ve * 3.6).toFixed(0)} km/h, straight again in ${rec.toFixed(1)} s`);
  if (max > 60 || rec > 1.8 || (st === 1 && end < 14)) { fail++; console.log('FAIL drift not controllable'); }
}
process.exit(fail ? 1 : 0);
