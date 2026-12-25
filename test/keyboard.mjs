// A driver with only on/off keys, deciding 8 times a second with a reaction delay.
import { buildTrack } from '../src/track.js'; import { TRACKS, layout } from '../src/tracks.js'; import { rivalTimes } from '../src/race.js'; import { Race, autopilot } from '../src/race.js'; import { clamp } from '../src/spec.js';
globalThis.addEventListener = () => {}; Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const { Input } = await import('../src/input.js'); const T = buildTrack(), dt = 1 / 120; let bad = 0;
const where = process.argv[2] ? Object.keys(TRACKS).flatMap(id => [[id, false], [id, true]]) : []; // with a weather as argument: every circuit, both ways, in that weather
for (const help of where.length ? [] : [0, 1, 2]) for (const pace of [0.8, 0.88, 0.93]) {
  const r = new Race(T, { mode: 'qualify', team: 0, tyre: 'soft', seed: 1, help }), inp = new Input(), want = { steer: 0 }; let n = 0, off = 0, hits = 0, queue = [];
  while (r.me.laps.length < 2 && r.t < 260) {
    if (n++ % 15 === 0) { autopilot(r.me, r, want, pace); const k = new Set(), dead = 0.16; if (want.steer - inp.steer > dead) k.add('ArrowRight'); else if (want.steer - inp.steer < -dead) k.add('ArrowLeft'); else if (Math.abs(want.steer) > 0.25) k.add(want.steer > 0 ? 'ArrowRight' : 'ArrowLeft'); if (want.throttle) k.add('ArrowUp'); if (want.brake) k.add('ArrowDown'); if (want.boost) k.add('ShiftLeft'); queue.push(k); inp.keys = queue.length > 1 ? queue.shift() : new Set(['ArrowUp']); }
    if (n % 2) inp.read(1 / 60, r.me.v); r.step(dt, inp); if (Math.abs(r.me.d) > 9.1) off += dt; if (r.me.wallHit) hits++;
  }
  const l = r.me.laps.map(x => x.toFixed(2)); console.log(`keys help=${help} pace ${pace}: laps ${l} off ${off.toFixed(1)}s walls ${hits} dmg ${r.me.damage.toFixed(2)}`); if (help && pace < 0.85 && (r.me.laps.length < 2 || off > 3)) bad++;
}
for (const [id, rev] of where) {
  const T = buildTrack(layout(id, rev)), sky = process.argv[2], tyre = sky === 'dry' ? 'soft' : 'wet', r = new Race(T, { mode: 'trial', team: 0, tyre, seed: 1, help: 1, sky }), inp = new Input(), want = { steer: 0 }; let n = 0, off = 0, hits = 0, spins = 0, was = false, queue = [];
  while (r.me.laps.length < 2 && r.t < 330) {
    if (n++ % 15 === 0) { autopilot(r.me, r, want, sky === 'dry' ? 0.84 : 0.8 - 0.016 * Math.min(6, Math.abs(r.me.d - T.lerpAt(T.line, r.me.s + r.me.v * 0.4)))); // on a slippery road a careful driver slows down when off the ideal line
      const k = new Set(), dead = 0.16; if (want.steer - inp.steer > dead) k.add('ArrowRight'); else if (want.steer - inp.steer < -dead) k.add('ArrowLeft'); else if (Math.abs(want.steer) > 0.25) k.add(want.steer > 0 ? 'ArrowRight' : 'ArrowLeft'); if (want.throttle) k.add('ArrowUp'); if (want.brake) k.add('ArrowDown'); queue.push(k); inp.keys = queue.length > 1 ? queue.shift() : new Set(['ArrowUp']); }
    if (n % 2) inp.read(1 / 60, r.me.v); r.step(dt, inp); r.events.length = 0; if (Math.abs(r.me.d) > 9.1) off += dt; if (r.me.wallHit > 1.5) hits++; const sp = Math.abs(r.me.beta || 0) > 0.9; if (sp && !was) spins++; was = sp;
  }
  const best = Math.min(...r.me.laps), ai = rivalTimes(T, { team: 0, level: 'medium', seed: 4, tyre, sky })[3].time, ok = r.me.laps.length === 2 && off < 6 && spins < 2; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${T.def.name}, ${sky}: best ${best.toFixed(1)} s, medium rival ${ai.toFixed(1)} s, off the road ${off.toFixed(1)} s, walls ${hits}, spins ${spins}`);
}
process.exit(bad ? 1 : 0);
