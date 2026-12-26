import { CAR, TEAMS, G, clamp, tyreGrip } from './spec.js';
import { stepPhysics, gearbox, heatTyre, downforce } from './physics.js';
import { HALF } from './track.js';
// What each team's car can really do, measured by driving it: the same physics as in a race, on a long, flat, dead straight road with fresh soft tyres.
const N = 5000, DS = 2, zero = new Float64Array(N), ones = new Float64Array(N).fill(1), wide = new Float64Array(N).fill(40);
const ROAD = { n: N, ds: DS, length: N * DS, x: Float64Array.from({ length: N }, (_, i) => i * DS), y: zero, z: zero, tx: ones, tz: zero, slope: zero, wl: wide, wr: wide, kerb: new Uint8Array(N), surface: (i, d) => Math.abs(d) > HALF ? 2 : 0, project(x, z, h, o) { o.i = clamp(Math.round(x / DS), 0, N - 1); o.s = x; o.d = z; return o; } };
const DT = 1 / 120, fresh = (team, v, tune) => { const c = { car: TEAMS[team].car, tune, tyre: { c: 'soft', wear: 0, t: 95 }, damage: 0, x: 20, z: 0, h: 0, vx: v, vy: 0, r: 0, v, i: 10, s: 20, d: 0, gear: 0, rpm: 9000, battery: 1, slopeAlong: 0, canDrive: true }; for (let i = 0; i < 40; i++) gearbox(c, DT); return c; }, drive = (c, inp) => { stepPhysics(c, { steer: 0, throttle: 0, brake: 0, boost: false, drift: false, ...inp }, DT, ROAD, { tc: true }); gearbox(c, DT); c.throttle = inp.throttle || 0; };
export function measure(team, tune) {
  let c = fresh(team, 0, tune), t = 0, sprint = 0; while (t < 60) { drive(c, { throttle: 1 }); t += DT; if (!sprint && c.v >= 200 / 3.6) sprint = t; if (sprint && t > sprint + 9) c.drs = true; if (t > 20 && c.ax < 0.004) break; } const top = c.v * 3.6;
  c = fresh(team, 200 / 3.6, tune); const from = c.x; for (t = 0; c.v > 0.6 && t < 12; t += DT) drive(c, { brake: 1 }); const stop = c.x - from;
  const v = 250 / 3.6, a = TEAMS[team].car.aero * (tune?.aero ?? 1) * (1 - (tune?.ride || 0) * 6), push = CAR.cl * a * v * v; return { top, sprint, stop, corner: CAR.mu * tyreGrip({ c: 'soft', wear: 0, t: 95 }) * (G + push / (CAR.m * (TEAMS[team].car.mass ?? 1))) / G, press: push / G };
}
// measured once, and again only when the car has changed, as the player's own does in a career
const known = []; export const figures = () => TEAMS.map((t, i) => { const k = Object.values(t.car).join(); if (known[i]?.k !== k) known[i] = { k, f: measure(i) }; return known[i].f; });
// one line for each figure: name, how to write it, and which way is better
export const LINES = [['top', 'Top speed', v => `${Math.round(v)} km/h`, 1], ['sprint', '0 to 200 km/h', v => `${v.toFixed(2)} s`, -1], ['stop', '200 to 0 km/h', v => `${v.toFixed(1)} m`, -1], ['corner', 'Cornering grip', v => `${v.toFixed(2)} g`, 1], ['press', 'Downforce', v => `${Math.round(v)} kg`, 1]];
// how full to draw the bar: the best car nearly fills it and the others fall short in proportion, stretched so that small differences can be seen
export const share = (key, team) => { const f = figures().map(q => q[key]), way = LINES.find(l => l[0] === key)[3], best = way > 0 ? Math.max(...f) : Math.min(...f), r = way > 0 ? f[team] / best : best / f[team]; return clamp(0.96 - (1 - r) * 5, 0.12, 0.96); };
