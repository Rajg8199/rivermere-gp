import { buildTrack } from '../src/track.js'; import { Race, rivalTimes, autopilot } from '../src/race.js';
const T = buildTrack(), dt = 1 / 120, f = t => t == null ? '-' : t.toFixed(2);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (const tc of [true, false]) for (const pace of [0.86, 0.92, 0.97]) {
  const r = new Race(T, { mode: 'qualify', team: 0, tyre: 'soft', seed: 1, tc }), inp = { steer: 0, throttle: 0, brake: 0 }; let off = 0, vmax = 0, hits = 0, sl = 0;
  while (r.me.laps.length < 1 && r.t < 200) { autopilot(r.me, r, inp, pace); r.step(dt, inp); if (Math.abs(r.me.d) > 9) off += dt; vmax = Math.max(vmax, r.me.v); if (r.me.wallHit) hits++; sl = Math.max(sl, Math.abs(r.me.vy)); }
  console.log(`tc=${tc} pace ${pace}: lap ${f(r.me.laps[0])} off ${f(off)}s vmax ${f(vmax * 3.6)} walls ${hits} maxVy ${f(sl)} wear ${f(r.me.tyre.wear)}`);
  if (tc && pace < 0.95) ok(r.me.laps[0] < 110 && off < 1, 'autopilot completes a clean lap');
}
for (const level of ['easy', 'medium', 'hard']) console.log(level, rivalTimes(T, { team: 0, level, seed: 4, tyre: 'soft' }).map(q => q.code + ' ' + f(q.time)).join('  '));
for (const [laps, level] of [[3, 'medium'], [10, 'hard']]) {
  const r = new Race(T, { mode: 'race', laps, level, team: 0, tyre: 'medium', seed: 7 }), inp = { steer: 0, throttle: 0, brake: 0 }; let ev = {}, pass = 0, prev = '', bad = 0;
  const w = Date.now(); let pitted = false;
  while (!r.cars.every(c => c.done) && r.t < 1200) { autopilot(r.me, r, inp, 0.9); if (laps > 3 && r.me.laps.length === 4 && !pitted) { pitted = true; r.me.wantPit = true; } r.step(dt, inp); for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; r.events.length = 0; const o = r.order.map(c => c.code).join(); if (o !== prev) pass++; prev = o; for (const c of r.cars) if (!Number.isFinite(c.x + c.v)) bad++; }
  console.log(laps, level, 'wall ms', Date.now() - w, 'order changes', pass, ev);
  console.log(r.results().map(q => `${q.pos} ${q.car.code} ${f(q.time)} best ${f(q.best)} st${q.stops} dmg ${f(q.car.damage)} ${q.car.tyre.c} ${f(q.car.tyre.wear)}`).join('\n'));
  ok(r.cars.every(c => c.done), 'all cars finish'); ok(!bad, 'no NaN'); ok(pass > 3, 'positions change'); if (laps > 3) ok(r.me.stops === 1, 'player pit stop done');
}
process.exit(fail ? 1 : 0);
