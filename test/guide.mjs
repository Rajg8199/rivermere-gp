// The racing line on the road: a driver whose feet know nothing but its colours must get round every circuit, both ways, without leaving the road.
import { buildTrack } from '../src/track.js'; import { TRACKS, layout } from '../src/tracks.js'; import { Race, autopilot } from '../src/race.js'; import { advise, STRIDE } from '../src/advice.js';
let bad = 0; const ok = (name, good, note = '') => { if (!good) bad++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${note ? '  ' + note : ''}`); }, dt = 1 / 120, sky = process.argv[2] || 'dry', only = process.argv[3];
for (const id of Object.keys(TRACKS)) if (!only || id === only) for (const rev of [false, true]) {
  const T = buildTrack(layout(id, rev)), r = new Race(T, { mode: 'trial', team: 0, tyre: sky === 'dry' ? 'soft' : 'wet', seed: 1, help: 1, sky }), inp = { steer: 0, throttle: 0, brake: 0, boost: false, drift: false, drs: false }, want = { ...inp }, see = new Float32Array(112); let off = 0, hits = 0, red = 0, late = 0;
  while (r.me.laps.length < 2 && r.t < 330) {
    autopilot(r.me, r, want, 0.9); const c = r.me; advise(c, T, 0.92, see); const q = see[Math.min(100, Math.round((3 + c.v * 0.22) / STRIDE))]; // looks a fifth of a second ahead, as people do
    inp.steer = want.steer; inp.throttle = q < 0.3 ? 1 : q < 0.6 ? 0.45 : 0; inp.brake = q > 0.6 ? Math.min(1, (q - 0.45) * 2.2) : 0; red += inp.brake > 0 ? dt : 0; r.step(dt, inp); r.events.length = 0; if (Math.abs(c.d) > 9.1) off += dt; if (c.wallHit > 1.5) hits++; if (c.v > T.vAt(c.s, 1) * 1.12) late += dt;
  }
  const best = Math.min(...r.me.laps); ok(`${T.def.name}${rev ? ', reverse' : ''}, ${sky}: driven by the colours alone`, r.me.laps.length === 2 && off < 1.5 && hits < 2, `best ${best.toFixed(1)} s, off the road ${off.toFixed(1)} s, braking ${(red / r.t * 100).toFixed(0)}% of the time`);
}
{ const T = buildTrack(layout('rivermere')), c = { s: 0, v: 20, vs: 20, damage: 0, tyre: { c: 'soft', wear: 0, t: 95 }, car: {} }, a = advise(c, T, 0.92); let first = -1; const fast = advise({ ...c, v: 85, vs: 85 }, T, 0.92); const at = l => l.findIndex(q => q > 0.6); ok('a slow car is told to accelerate', a[2] < 0.1); let s = 0; for (; s < T.length; s += 10) { const x = advise({ ...c, s, v: 85, vs: 85 }, T, 0.92), y = advise({ ...c, s, v: 45, vs: 45 }, T, 0.92); if (at(x) > 4 && at(y) > at(x) + 6) { first = s; break; } } ok('the braking point moves closer to the corner for a slower car', first >= 0, `for example at ${first} m`); }
process.exit(bad ? 1 : 0);
