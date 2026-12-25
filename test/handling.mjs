// Run one part with an argument (steer, keys, easy, medium, hard) or everything without one.
// Handling report: step steer, lift-off, recovery, key-driver mistakes by corner, and contact with rivals.
import { buildTrack } from '../src/track.js'; import { Race, autopilot } from '../src/race.js'; import { stepPhysics } from '../src/physics.js';
globalThis.addEventListener = () => {}; Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const { Input } = await import('../src/input.js'); const T = buildTrack(), dt = 1 / 120, turns = T.turns.map(t => ['T' + t.n, t.s]);
const near = s => turns.reduce((a, b) => Math.abs(b[1] - s) < Math.abs(a[1] - s) ? b : a)[0];
// open plane: same car, no walls or surfaces
const plane = Object.assign(Object.create(T), { project: (x, z, i, o) => { o.i = 0; o.s = 0; o.d = 0; return o; }, surface: () => 0, slope: new Float64Array(T.n), k: new Float64Array(T.n) });
const car = v => ({ ...new Race(T, { mode: 'qualify', team: 0, tyre: 'medium', seed: 1 }).me, x: 0, z: 0, h: 0, v, vx: v, vy: 0, r: 0, ax: 0, latG: 0, slopeAlong: 0, damage: 0 });
let fail = 0; const need = (ok, m) => { if (!ok) { fail++; console.log('FAIL ' + m); } };
const part = process.argv[2], want = p => !part || part === p;
if (want('steer')) {
console.log('STEP STEER  key held at speed (rise = time to 90% yaw, over = yaw overshoot, slip = body angle)');
for (const tc of [true, false]) for (const v of [25, 45, 65, 80]) {
  const c = car(v), inp = new Input(); inp.keys = new Set(['ArrowRight', 'ArrowUp']); let max = 0, rise = 0, slip = 0; const R = [];
  for (let t = 0; t < 2; t += dt) { inp.read(dt, c.v); inp.throttle = 0.5; stepPhysics(c, inp, dt, plane, { tc }); c.vx = Math.max(c.vx, v * 0.97); R.push(c.r); max = Math.max(max, c.r); slip = Math.max(slip, Math.abs(Math.atan2(c.vy, c.vx))); }
  const end = R.slice(-40).reduce((a, b) => a + b) / 40; rise = R.findIndex(r => r > end * 0.9) * dt; need(max / end < (tc ? 1.25 : 1.45), 'yaw overshoot'); need(slip < 0.35, 'step steer spins'); console.log(`  tc ${tc} ${(v * 3.6).toFixed(0)} km/h: yaw ${end.toFixed(2)} rad/s = ${(end * v / 9.81).toFixed(1)} g, rise ${rise.toFixed(2)} s, over ${((max / end - 1) * 100).toFixed(0)}%, slip ${(slip * 57.3).toFixed(1)} deg`);
}
console.log('TAP  one 0.1 s key tap: sideways drift after 1 s');
for (const v of [30, 60, 85]) { const c = car(v), inp = new Input(); for (let t = 0; t < 1; t += dt) { inp.keys = new Set(t < 0.1 ? ['ArrowRight'] : []); inp.read(dt, c.v); inp.throttle = 0.6; stepPhysics(c, inp, dt, plane, { tc: true }); } console.log(`  ${(v * 3.6).toFixed(0)} km/h: ${c.z.toFixed(2)} m, heading ${(c.h * 57.3).toFixed(1)} deg`); }
console.log('FULL THROTTLE IN A CORNER  slip angle after 1.5 s');
for (const tc of [true, false]) for (const v of [22, 35, 50]) { const c = car(v), inp = { steer: 0.7, throttle: 0, brake: 0 }; let s = 0; for (let t = 0; t < 2.3; t += dt) { if (t > 0.8) inp.throttle = 1; else c.vx = Math.max(c.vx, v); stepPhysics(c, inp, dt, plane, { tc }); s = Math.max(s, Math.abs(Math.atan2(c.vy, c.vx))); } need(s < 0.35, 'throttle spin'); console.log(`  tc ${tc} from ${(v * 3.6).toFixed(0)}: ${(s * 57.3).toFixed(0)} deg`); }
}
function keyLap(help, pace, laps = 2, race) {
  const r = race || new Race(T, { mode: 'qualify', team: 0, tyre: 'soft', seed: 1, help }), inp = new Input(), want = { steer: 0 }, spots = {}; let n = 0, off = 0, was = false, queue = [];
  while (r.me.laps.length < laps && r.t < 130 * laps) { if (n++ % 15 === 0) { autopilot(r.me, r, want, pace); const k = new Set(), dead = 0.16; if (want.steer - inp.steer > dead) k.add('ArrowRight'); else if (want.steer - inp.steer < -dead) k.add('ArrowLeft'); else if (Math.abs(want.steer) > 0.25) k.add(want.steer > 0 ? 'ArrowRight' : 'ArrowLeft'); if (want.throttle) k.add('ArrowUp'); if (want.brake) k.add('ArrowDown'); queue.push(k); inp.keys = queue.length > 1 ? queue.shift() : new Set(['ArrowUp']); }
    if (n % 2) inp.read(1 / 60, r.me.v); r.step(dt, inp); const o = Math.abs(r.me.d) > 9.1; if (o) { off += dt; if (!was) { const q = near(r.me.s); spots[q] = (spots[q] || 0) + 1; } } was = o; }
  return { laps: r.me.laps.map(x => +x.toFixed(1)), off: +off.toFixed(1), dmg: +r.me.damage.toFixed(2), spots };
}
if (want('keys')) {
console.log('KEY DRIVER  where it leaves the road'); for (const help of [0, 1, 2]) for (const p of [0.8, 0.88, 0.93]) { const q = keyLap(help, p); if (help && p < 0.85 || help === 2) need(q.laps.length === 2 && q.off < 1.5, 'key lap with help'); console.log(`  help ${help} pace ${p}:`, JSON.stringify(q)); }
}
console.log('CONTACT  player on the rivals’ pace, starting mid-grid, 3 laps');
for (const level of ['easy', 'medium', 'hard'].filter(want)) { let hits = 0, hard = 0, behind = 0, theirs = 0, dmg = 0, pos = [];
  const seeds = level !== 'hard' ? [1, 2, 3, 4] : process.argv[3] === 'more' ? [7, 8, 9, 10, 11, 12] : [1, 2, 3, 4, 5, 6]; /* a race on the hardest level can go many ways, so it takes a dozen of them to judge */ for (const seed of seeds) { const codes = ['MOR', 'DUA', 'FAR', 'YOU', 'CAS', 'VOS', 'OKA', 'LIN'], r = new Race(T, { mode: 'race', laps: 3, level, team: 0, tyre: 'medium', seed, grid: codes, help: 1 }), inp = { steer: 0, throttle: 0, brake: 0 }, pace = { easy: 0.8, medium: 0.9, hard: 0.96 }[level]; let last = -9;
    while (!r.me.done && r.t < 420) { autopilot(r.me, r, inp, pace); r.help = 0; r.tc = true; const me = r.me; let slow = 9e9; for (const o of r.cars) if (o !== me && !o.pit) { let g = o.s - me.s; if (g < -T.length / 2) g += T.length; if (g > 0 && g < 8 + me.v * 0.35 && Math.abs(o.d - me.d) < 2.3) slow = Math.min(slow, o.v + (g - 7) * 1.2); } if (me.v > slow) { inp.throttle = 0; inp.brake = Math.min(1, (me.v - slow) / 5); }
      const pre = new Map(r.cars.map(c => [c, [c.vd || 0, c.vs ?? c.v]])); r.step(dt, inp); for (const e of r.events) if (e.type === 'contact' && r.t - last > 0.6) { last = r.t; hits++; if (e.hit > 4) hard++; const o = r.cars.filter(c => c !== me).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; let g = o.s - me.s; if (g > T.length / 2) g -= T.length; if (g < 0) behind++; const sd = Math.sign(me.d - o.d), a = pre.get(o), b = pre.get(me), long = Math.abs(o.d - me.d) < 1.6; if (long ? g < 0 : a[0] * sd > -b[0] * sd) theirs++; } r.events.length = 0; }
    dmg += r.me.damage; pos.push(r.me.pos); }
  console.log(`  ${level}: ${hits} contacts, ${hard} hard, ${behind} from behind, ${theirs} caused by the rival, mean damage ${(dmg / seeds.length).toFixed(2)}, finished ${pos}`);  need(theirs <= (level === 'hard' ? 12 : 4), 'rivals cause too much contact'); }
process.exit(fail ? 1 : 0);
