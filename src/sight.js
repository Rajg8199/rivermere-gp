import { clamp, lerp, smooth } from './spec.js';
// What a rival can see in the wet. Spray hangs for a second or two over the road each car has just covered, so a driver looks through everything the cars ahead have thrown up there.
// This is the mist of spray.js in short form: light enough to work out for every rival, ten times a second, without any graphics.
// How much water a car lifts, from 0 to 1: nothing at walking pace, all of it from about 255 km/h on a soaked road.
export const lift = (v, wet, surf = 0) => clamp((v - 9) / 62, 0, 1) ** 1.35 * smooth(0.12, 0.95, wet) * (surf > 1 ? 0.25 : 1);
const PATCH = 8, OLD = 2.6, LOST = 1.6; // metres of road remembered as one; seconds until the mist has gone; the amount of mist that leaves a fifth of the picture
// mist per metre of road, by its age, and how much of that there is this far to the side of the car that made it
const thick = a => 0.029 / (0.04 + a ** 1.6) * smooth(0, 0.2, a) * (1 - smooth(1.4, OLD, a)), across = (y, a) => 1 - smooth(1.8, 3.2 + Math.min(1.6, 1.6 * a), y);
export class Sight {
  constructor(track, cars) { this.cars = cars; this.n = Math.ceil(track.length / PATCH); const N = this.n * cars; this.t = new Float32Array(N).fill(-99); this.d = new Float32Array(N); this.w = new Float32Array(N); this.at = new Int32Array(cars).fill(-1); }
  // a car covers another patch of road: when, how far to the side, and how much water it lifts
  pass(c, now, wet) { const k = Math.min(this.n - 1, Math.floor(c.s / PATCH)); if (this.at[c.id] === k) return; this.at[c.id] = k; const i = k * this.cars + c.id; this.t[i] = now; this.d[i] = c.d; this.w[i] = lift(c.v, wet, c.surf); }
  // how much of the road a driver will cover in the next second and a half is lost in the mist, from 0 to 1
  blind(c, now, d = c.d) {
    const far = Math.max(c.v * 1.5, 20), k0 = Math.floor(c.s / PATCH); let sum = 0; for (let j = 1, x = (k0 + 1) * PATCH - c.s; x < far; j++, x += PATCH) {
      const k = (k0 + j) % this.n, was = sum; for (let q = 0, i = k * this.cars; q < this.cars; q++, i++) { const a = now - this.t[i]; if (q !== c.id && a > 0 && a < OLD && this.w[i] > 0.01) sum += this.w[i] * thick(a) * across(Math.abs(d - this.d[i]), a) * PATCH; }
      if (sum > LOST) return clamp(1 - (x + PATCH * (LOST - was) / (sum - was)) / far, 0, 1);
    } return 0;
  }
}
// how much room a driver wants when blinded, in seconds: brave drivers and rain specialists need less, and so does everyone on the harder levels
export const wary = (c, race) => (1.05 + 0.8 * (1 - c.push)) * (1.25 - 0.5 * c.rain) * lerp(1.12, 0.85, race.level / 100);
// Braking for a corner you cannot see is guesswork, and now and then a driver gets it wrong. Too late: arriving at the turn-in point up to 40% too fast. Too early: losing a little time.
// turn: the corner they are braking for; plan(x): the speed this driver would normally do at x metres round the circuit
export function misjudge(c, race, blind, turn, plan) {
  const { rnd, me, track } = race, L = track.length, n = race.level / 50; let g = c.s - me.s; if (g < 0) g += L; const often = (!me.rail && g > 30 && g < 260 ? 3 : 1) * smooth(3, 16, race.raceT - (race.guessT ?? -99)); // more often where you can see it, but never one after another
  const p = often * (0.02 + 0.15 * blind * blind) * (1.3 - 0.6 * c.rain) * (1.2 - 0.4 * c.calm) * (n < 1 ? lerp(1.35, 1, n) : lerp(1, 0.72, n - 1)); if (rnd() > p) return null;
  const t = track.turns[turn], late = rnd() < 0.66, by = rnd(); if (!me.rail && (late ? g > L - 70 : g < 30)) return null; // never at the player's expense: not too late right behind them, nor too early right in front
  race.guessT = race.raceT;
  if (!late) return { kind: 'early', by: c.v * (0.18 + 0.2 * by), t: 7, n: 0, s: t.s, blind };
  let v = 1e9, far = t.s - c.s; if (far < 0) far += L; for (let x = -60; x <= 30; x += 6) v = Math.min(v, plan(t.s + x)); while (far > 0 && plan(t.s - far) > v * 1.05) far -= 4; return { kind: 'late', v: v * (1.05 + 0.36 * by ** 1.15), over: false, push: 0, t: 8, n: 0, s: t.s - Math.max(0, far), side: -t.dir, blind };
}
