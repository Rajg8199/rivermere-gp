import { clamp, rng } from './spec.js';
import { HALF } from './track.js';
// The safety car. After a big crash it stands beside the road ahead of the leader with its lights on, picks up the field, leads it round while the wreck is cleared,
// and pulls off again. Until the green flag nobody may overtake. Nothing here draws anything, so the tests can use it.
export const PACE = 0.64, TOP = 61; // its pace in corners as a share of a racing car's, and its top speed in m/s
const EDGE = HALF + 1.5, GRID = 20, LONG = 58, SHORT = 26; // where it stands beside the road; metres between places to stand; the longest and shortest time it leads, in seconds
const wrap = (g, L) => g > L / 2 ? g - L : g < -L / 2 ? g + L : g;
export class Safety {
  constructor(race, seed) {
    const T = race.track; this.race = race; this.R = rng(seed + 4242); this.phase = null; this.calls = 0; this.t = 0; this.noDrs = -1e9; this.gapOf = new Map(); this.owed = new Map();
    this.car = { s: 0, d: 0, v: 0, vd: 0, x: 0, z: 0, h: 0, i: 0, slope: 0, shown: false, lights: false, brake: 0 };
    // places where it can stand: the road runs nearly straight, and there is room between the road and the wall. -1 left, 1 right, 0 nowhere
    this.posts = Array.from({ length: Math.floor(T.length / GRID) }, (_, n) => { let wl = 99, wr = 99, bend = 0; for (let x = -30; x <= 70; x += 10) { const i = T.w(Math.round((n * GRID + x) / T.ds)); wl = Math.min(wl, T.wl[i]); wr = Math.min(wr, T.wr[i]); bend = Math.max(bend, Math.abs(T.k[i])); } const ss = T.signed(T.w(Math.round(n * GRID / T.ds))), pits = ss > -470 && ss < 270; return bend > 0.011 ? 0 : wl > EDGE + 1.1 && (wl >= wr || pits) ? -1 : wr > EDGE + 1.1 && !pits ? 1 : 0; });
  }
  get on() { return this.phase !== null; }
  // the first place to stand at least so far ahead
  post(s, far) { const N = this.posts.length, a = Math.ceil((s + far) / GRID); for (let k = 0; k < 60; k++) { const n = ((a + k) % N + N) % N; if (this.posts[n]) return { s: n * GRID, side: this.posts[n] }; } return null; }
  // the leader, as far as the safety car is concerned: whoever is in front and still running
  get leader() { return this.race.order.find(c => !c.out && !c.done && !c.pit && !c.dead && !c.loose); }
  // how far a car is behind the safety car on the road; negative once it has gone past
  behind(c) { return wrap(this.car.s - c.s, this.race.track.length); }
  // a car is out of the race: is that worth a safety car?
  call(c, why) {
    const r = this.race, L = r.track.length, lead = this.leader; if (this.on || !lead || r.over || this.calls >= (r.laps > 5 ? 2 : 1) || r.raceT < 6 || r.laps * L - lead.total < 6200 || !(why === 'crash' ? this.R() < 0.9 : why === 'gravel' ? this.R() < 0.45 : false)) return false;
    const p = this.post(lead.s, 430 + lead.v * 1.5); if (!p) return false; const q = this.car; Object.assign(q, { s: p.s, d: p.side * EDGE, v: 0, vd: 0, shown: true, lights: true, brake: 0 }); this.place(0, true); this.phase = 'wait'; this.calls++; this.t = 0; this.wreck = c; this.gapOf.clear(); this.owed.clear(); for (const o of r.cars) if (!o.isPlayer && !o.done && !o.pit && o.tyre.wear > 0.36 && r.laps - r.lapOf(o) >= 3) o.wantPit = true; /* a stop costs least while everybody else is slow */ r.say('safety', { phase: 'out', car: c }); return true;
  }
  place(dt, snap) { const T = this.race.track, q = this.car, p = T.pose(q.s, q.d, this.P ||= {}), want = Math.atan2(p.tz, p.tx) + Math.atan2(q.vd, Math.max(q.v, 5)); q.x = p.x; q.z = p.z; q.i = Math.floor(q.s / T.ds) % T.n; q.slope = T.slope[q.i]; const old = q.h; q.h = snap ? want : q.h + Math.atan2(Math.sin(want - q.h), Math.cos(want - q.h)) * (1 - Math.exp(-dt * 7)); q.turn = dt ? Math.atan2(Math.sin(q.h - old), Math.cos(q.h - old)) / dt : 0; }
  // the speed a car may do now: near racing pace to catch up with the queue, slowly past the wreck, and at a fixed distance from the car in front
  hold(c, grip = 1) {
    const r = this.race, T = r.track, L = T.length, q = this.car; let near = 1e9, v = 0; for (const o of r.cars) { if (o === c || o.gone || o.dead || o.loose || o.out || o.pit?.lane || (this.owed.has(c) && o.isPlayer) || (c.isPlayer && this.owed.has(o))) continue; const g = wrap(o.s - c.s, L); if (g > 0 && g < near) { near = g; v = o.vs ?? o.v; } }
    if (Math.abs(q.d) < HALF + 0.4 || this.phase === 'wait') { const g = this.behind(c); if (g > 0 && g < near) { near = g; v = q.v; } }
    let top = Math.min(T.vAt(c.s + c.v * 0.06, grip) * (near > 45 ? 0.94 : 0.8), 78); const w = this.wreck; if (w && !w.gone) { const g = wrap(w.s - c.s, L); if (g > -50 && g < 230) top = Math.min(top, 34); }
    if (this.phase === 'in' && c === this.leader) top = Math.min(top, T.vAt(c.s, grip) * 0.68, 52); /* the leader holds the field together until the green flag */ return Math.max(0, Math.min(top, v + (near - 11 - c.v * 0.2) * 0.27));
  }
  step(dt) {
    const r = this.race, T = r.track, L = T.length, q = this.car; if (!this.on) { if (q.shown && q.v === 0 && r.cars.every(c => c.gone || Math.abs(wrap(c.s - q.s, L)) > 330 || !c.isPlayer)) q.shown = false; if (!q.shown || q.v === 0) return; }
    this.t += dt; const lead = this.leader, g = lead ? this.behind(lead) : 0, slow = this.phase === 'lead' ? 0.76 : 1, pace = Math.min(TOP, T.vAt(q.s + q.v * 0.25, 1) * PACE) * slow; let target = 0, want = q.d;
    if (!lead) { this.green(); return; }
    if (this.phase === 'wait') { if (g < 70 + lead.v * 3 && g > -30) { this.phase = 'lead'; this.t = 0; } else if (g <= -30 || this.t > 45) return this.finish(); }
    if (this.phase === 'lead' || this.phase === 'last') {
      target = pace * (g > 60 ? clamp(1 - (g - 60) / 240, 0.4, 1) : 1); want = T.lerpAt(T.line, (q.s + q.v * 0.4) % L);
      if (this.phase === 'lead') { const n = r.cars.filter(c => !c.out && !c.gone && !c.pit).length, tail = this.t > SHORT && r.cars.every(c => c.out || c.gone || c.pit || c.loose || (this.behind(c) > -20 && this.behind(c) < 90 + n * 19)); if (tail || this.t > LONG) { const p = this.post(q.s, 330); if (p) { this.exit = p; this.phase = 'last'; r.say('safety', { phase: 'last' }); q.lights = false; } } }
      else { const left = wrap(this.exit.s - q.s, L); target = Math.min(Math.max(target, pace * 1.08), left < 260 ? 34 : 99); if (left < 190) want = this.exit.side * EDGE; /* off the road first, and only then on the brakes */ if (Math.abs(q.d) > HALF - 1.4 && left < 190) target = Math.min(target, Math.sqrt(2 * 7 * Math.max(0, left)) + 0.4); if (Math.abs(q.d) > HALF + 0.3 && left < 190) { this.phase = 'in'; this.line = (this.exit.s + 90) % L; r.say('safety', { phase: 'in' }); } }
    } else if (this.phase === 'in' || !this.on) { const left = wrap(this.exit.s - q.s, L); target = left < 1 ? 0 : Math.sqrt(2 * 7 * Math.max(0, left)); want = this.exit.side * EDGE; if (this.on && wrap(lead.s - this.line, L) > 0) this.green(); }
    const a = clamp((target - q.v) / 0.25, -9, 6.4); q.brake = a < -1.5 ? 1 : 0; q.v = Math.max(0, q.v + a * dt); if (target === 0 && q.v < 0.4) q.v = 0; const vd = clamp((want - q.d) * 1.3, -1, 1) * Math.min(3.4, q.v * 0.14); q.vd += (vd - q.vd) * (1 - Math.exp(-dt * 4)); q.d += q.vd * dt; q.s = (q.s + q.v * dt / (1 - q.d * T.k[q.i]) + L) % L; this.place(dt, false);
    if (this.on) this.watch(dt);
  }
  green() { this.finish(); this.race.say('safety', { phase: 'green' }); }
  finish() { this.phase = null; this.car.lights = false; this.wreck = null; this.owed.clear(); this.gapOf.clear(); const lead = this.leader; this.noDrs = (lead?.total || 0) + this.race.track.length; }
  // the player went past somebody: the place has to be given back, or it costs five seconds
  watch(dt) {
    const r = this.race, me = r.me, L = r.track.length; if (me.rail || me.pit || me.done) { this.gapOf.clear(); this.owed.clear(); return; }
    for (const o of [...r.cars, this.car]) {
      if (o === me) continue; const sc = o === this.car, g = wrap(o.s - me.s, L), was = this.gapOf.get(o), slow = !sc && (o.out || o.gone || o.dead || o.loose || o.pit || (o.vs ?? o.v) < 9) || (sc && (Math.abs(o.d) > HALF + 0.3)); this.gapOf.set(o, g);
      if (slow) { this.owed.delete(o); continue; } if (was !== undefined && was > 0 && was < 60 && g <= -3) { this.owed.set(o, 0); r.say('safety', { phase: 'back', car: sc ? null : o }); } else if (g > 1.5) this.owed.delete(o);
    }
    for (const [o, t] of this.owed) { if (t > 9) { this.owed.delete(o); this.gapOf.set(o, -99); r.penalty(me, 5, 'overtaking behind the safety car'); } else this.owed.set(o, t + dt); }
  }
}
