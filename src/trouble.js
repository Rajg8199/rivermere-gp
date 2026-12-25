import { clamp, lerp } from './spec.js';
import { HALF } from './track.js';
import { stepPhysics, suspend } from './physics.js';
// When a rival's race goes wrong. Normally rivals follow the circuit by calculation; the moment one loses control it is handed
// to the same physics as the player's car, slides for real, and has to gather itself up before it can carry on.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), idle = { steer: 0, throttle: 0, brake: 0, boost: false, drift: false }, P = {};
export const FAILS = ['engine', 'gearbox', 'hydraulics'];

// Which rivals will break down, and where, is settled on the grid. Longer races ask more of the machinery.
export function planFailures(race) {
  const { rnd, laps, track } = race, n = Math.min(laps, 12); let left = 2; for (const c of [...race.cars].sort(() => rnd() - 0.5)) if (!c.isPlayer && left && rnd() < (0.015 + 0.007 * n) * c.car.frail) { c.fail = { at: track.length * (0.35 + rnd() * (n - 0.6)), kind: FAILS[rnd() * 3 | 0] }; left--; }
}

// Asked once at every corner: does this driver get it wrong, and how badly?
export function mistake(c, race) {
  const { rnd, sky } = race, wet = Math.max(sky.wet, sky.snow) * (1.3 - c.rain), T = c.tyre.t ?? 90, cold = T < 66 ? 0.5 : 0, n = race.level / 50, lvl = n < 1 ? lerp(1.35, 1, n) : lerp(1, 0.72, n - 1);
  const p = 0.0092 * lvl * (1.75 - 1.35 * c.calm) * (1 + 1.5 * (c.press || 0)) * (1 + 1.1 * c.tyre.wear + cold) * (1 + 1.1 * wet) * (race.raceT < 25 ? 1.5 : 1) * (c.attacking ? 1.35 : 1); if (rnd() > p) return null;
  const q = rnd(), busy = race.cars.some(o => o.loose), spin = 0.15 + 0.07 * wet; return q < spin && !busy ? { kind: 'spin', t: 0.2 + rnd() * 0.7 } : q < spin + 0.22 ? { kind: 'off', t: 1.5 + rnd() * 0.9, far: 4.4 + rnd() * 2.8 } : { kind: 'wide', t: 1.2 + rnd(), far: 0.5 + rnd() * 1.1 };
}

// Hand a rival over to the real physics, already rotating. Whether that ends in a wobble or a full spin is up to the physics.
export function lose(c, race, yaw, why) {
  if (c.loose || c.isPlayer || c.pit || c.gone || c.dead) return; c.loose = { phase: 'slide', t: 0, still: 0, why, hurt: c.damage, dir: Math.sign(yaw) || 1, worst: 0 }; c.rail = false; c.wild = 1; c.vx = c.v; c.vy = 0; c.r = clamp(yaw, -3.4, 3.4); c.sf = c.sr = 0; c.dr = 0; c.err = null; c.drs = c.boosting = false; c.cover = 0;
}
const back = (c, v) => { c.loose = null; c.rail = true; c.wild = 0; c.v = v; c.vd = clamp(c.vd || 0, -4, 4); c.think = 0; c.slide = c.spin = c.lock = 0; c.err = null; c.press = 0; };
// is anyone about to come past?
const clear = (c, race) => race.cars.every(o => { if (o === c || o.gone || o.pit?.lane) return true; let g = c.s - o.s; const L = race.track.length; if (g < -L / 2) g += L; if (g > L / 2) g -= L; return g < -7 || g > 26 + o.v * 2.1; });

export function stepLoose(c, dt, race) {
  const T = race.track, q = c.loose; q.t += dt; const i = c.i, road = Math.atan2(T.tz[i], T.tx[i]), e = wrap(road - c.h);
  if (q.phase === 'slide') {
    const beta = Math.atan2(c.vy, Math.max(Math.abs(c.vx), 0.5)), out = Math.abs(beta) > 0.5 || Math.abs(c.r) > 1.3 || c.vx < 0; q.worst = Math.max(q.worst, Math.abs(e)); if (q.worst > 1 && !q.told) { q.told = true; race.say('spin', { car: c, why: q.why }); }
    c.wild = clamp((c.wild || 0) + dt * (out ? 1.2 : -1.25), 0, 1); const inp = { ...idle, steer: out ? 0 : clamp(beta * 3 + e * 1.4, -1, 1), brake: out ? 1 : Math.abs(e) > 0.5 && c.v < 24 ? 0.8 : q.t > 0.35 && c.v > 24 ? 0.25 : 0 }; // too far gone: both feet on the brake; pointing the wrong way: stop and turn round
    stepPhysics(c, inp, dt, T, { tc: true }); c.throttle = 0; c.brake = inp.brake; if (out && c.v > 5) c.slide = Math.max(c.slide, 0.75);
    if (c.wallHit) race.say('crash', { car: c, hit: c.wallHit });
    if (q.t > 0.45 && !out && Math.abs(beta) < 0.15 && Math.abs(c.r) < 0.45 && Math.abs(e) < (c.v < 16 ? 0.5 : 0.32) && c.vx > 2.5) return back(c, c.vx); // caught it, or came to rest facing the right way
    q.still = c.v < 1.8 ? q.still + dt : 0; if (q.still > 0.25 || q.t > 11) { q.phase = 'think'; q.t = 0; q.wait = 0.7 + race.rnd() * 1.1; c.v = c.vx = c.vy = c.r = 0; }
    return;
  }
  // from here on it is slow and careful: stopped, looking for a gap, turning round, or rolling to the side of the road
  suspend(c, dt, T, 0, 0); c.wild = 0; c.brake = 0; c.slide = c.lock = 0; c.wallHit = 0;
  const hold = () => { c.v = c.vx = c.vs = c.vy = c.vd = c.r = 0; c.spin = 0; c.throttle = 0.15; };
  const roll = (to, v, rate) => { const d = wrap(to - c.h), t = clamp(d, -rate * dt, rate * dt); c.h += t; c.r = t / dt; c.v = c.vx = v; c.vy = 0; c.x += Math.cos(c.h) * v * dt; c.z += Math.sin(c.h) * v * dt; T.project(c.x, c.z, c.i, c); const wl = T.wl[c.i] - 1.4, wr = T.wr[c.i] - 1.4; if (c.d < -wl || c.d > wr) { c.d = clamp(c.d, -wl, wr); T.pose(c.s, c.d, P); c.x = P.x; c.z = P.z; } c.surf = T.surface(c.i, c.d); c.slopeAlong = T.slope[c.i]; c.vs = v * Math.cos(d); c.vd = 0; return Math.abs(d); };
  if (q.phase === 'think') {
    hold(); if (q.t < q.wait) return; const smashed = c.damage - q.hurt > 0.4 || c.damage > 0.85, stuck = c.surf === 3 && race.rnd() < 0.3; if ((smashed || stuck) && race.outs < 3) { race.retire(c, smashed ? 'crash' : 'gravel'); q.phase = Math.abs(c.d) < 8 ? 'crawl' : 'dead'; q.side = Math.sign(c.d) || -1; q.t = 0; return; } q.phase = 'look'; q.t = 0; return;
  }
  if (q.phase === 'look') { hold(); if (clear(c, race) || q.t > 6) { q.phase = 'turn'; q.t = 0; } return; }
  if (q.phase === 'turn') { // a burst of wheelspin swings the car round, as real drivers do
    const aim = road - clamp(c.d * 0.05, -0.35, 0.35), left = roll(aim, Math.min(3.2, 0.8 + q.t * 1.6), Math.min(2.3, 0.5 + q.t * 2.2)); c.spin = left > 0.3 ? 0.9 : 0.2; c.throttle = 0.7; if (left < 0.12 || q.t > 6) { c.h = left < 0.12 ? c.h : aim; back(c, 4); } return;
  }
  if (q.phase === 'crawl') { const side = q.side, goal = side < 0 ? -(Math.min(T.wl[c.i], 12.5) - 1.5) : Math.min(T.wr[c.i], 12.5) - 1.5, near = (goal - c.d) * side; c.smoke = Math.max(c.smoke || 0, 0.5); if (near < 0.25 || q.t > 14) { q.phase = 'dead'; q.t = 0; return; } if (q.t < 0.8) return hold(); roll(road + side * 0.5, Math.min(5, q.t * 2.4), 0.9); c.throttle = 0.2; return; }
  hold(); c.throttle = 0; c.dead = true; c.rpm = 0; c.smoke = Math.max(0, (c.smoke ?? 0.6) - dt * 0.05);
}
// where a retired car is left: beside the road, on the side it is already on, never on the pit side near the entry
export const kerbside = (c, T) => { const s = T.signed(c.i), side = s > -470 && s < 260 ? -1 : Math.sign(c.d) || -1, w = side < 0 ? T.wl[c.i] : T.wr[c.i]; return side * Math.max(HALF + 1.2, Math.min(w, 13) - 1.5); };
