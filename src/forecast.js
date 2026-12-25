import { TYRES, clamp, smooth, rng } from './spec.js';
// How fast a storm crosses the sky. One unit is a cloud's height: 0 is overhead, -4 and 4 are the horizons it comes from and leaves by.
const DRIFT = 0.107, OVER = -8, GONE = 10;
// Share of its dry grip that a tyre keeps on a road this wet or snowy. Slicks are best up to about 20% wet, inters from there to about 65%, and wet tyres beyond that and in snow.
export const keeps = (c, wet, snow) => c === 'wet' ? 1 - 0.13 * wet - 0.24 * snow : c === 'inter' ? 1 - 0.02 * (1 - smooth(0, 0.15, wet)) - 0.265 * smooth(0.3, 1.05, wet) - 0.33 * snow : 1 - 0.36 * smooth(0, 0.8, wet) - 0.46 * snow;
export const kindOf = c => c === 'wet' || c === 'inter' ? c : 'dry';
// The weather as the race feels it: how hard it rains, how wet or snowy the road is, and what that does to each tyre.
export class Forecast {
  constructor(kind = 'dry', seed = 1) { this.kind = kind; this.R = rng(seed + 90); this.t = 0; this.rain = this.wet = kind === 'rain' ? 1 : 0; this.snow = kind === 'snow' ? 1 : 0; this.word0 = ''; if (kind === 'mixed') { this.wet = 0; this.from = 50 + this.R() * 45; this.plan(); } }
  plan() { this.to = this.from + 75 + this.R() * 60; this.peak = 0.7 + this.R() * 0.3; }
  step(dt) {
    this.t += dt; if (this.kind !== 'mixed') return; const on = this.t > this.from && this.t < this.to; this.rain += clamp((on ? this.peak : 0) - this.rain, -dt / 14, dt / 16);
    this.wet = clamp(this.wet + dt * (this.rain * 0.034 - (this.rain < 0.08 ? 0.0095 : 0)), 0, 1); if (this.t > this.to + 66) { this.from = this.t + 54 + this.R() * 60; this.plan(); } // by now the last clouds have left the sky
  }
  // where the storm's leading and trailing edges are: clouds climb from one horizon for about 45 seconds before the first drop, and break up from the same side as the rain ends
  get front() { return this.kind === 'mixed' ? { lead: clamp((this.t - this.from - OVER) * DRIFT, -9, 9), trail: clamp((this.t - this.to - GONE) * DRIFT, -9, 9) } : null; }
  // the menu shows changing weather halfway: fair on one side, stormy on the other
  preview() { if (this.kind === 'mixed') this.t = this.from + OVER; return this; }
  // for replays: everything needed to show this moment's weather again
  get now() { return [this.rain, this.wet, this.t, this.from ?? 0, this.to ?? 0]; }
  set now(a) { [this.rain, this.wet, this.t] = a; if (this.kind === 'mixed') [, , , this.from, this.to] = a; }
  grip(c) { return keeps(c, this.wet, this.snow); }
  // how wet the road will be in t seconds, as a team's radar shows it
  later(t) { if (this.kind !== 'mixed') return this.wet; let { rain, wet } = this, T = this.t; for (let k = 0; k < t; k += 2.5) { T += 2.5; rain += clamp((T > this.from && T < this.to ? this.peak : 0) - rain, -2.5 / 14, 2.5 / 16); wet = clamp(wet + 2.5 * (rain * 0.034 - (rain < 0.08 ? 0.0095 : 0)), 0, 1); } return wet; }
  // the kind of tyre with the most grip over the next lap: 'dry', 'inter' or 'wet'. brave: above zero for somebody who trusts the drier tyre for longer. Also how much more grip it has than tyre c
  choose(brave = 0, c = 'medium', times = [4, 22, 40, 58]) { const sum = { medium: 0, inter: 0, wet: 0 }, k = kindOf(c) === 'dry' ? 'medium' : c; for (const t of times) { const w = this.later(t); for (const q in sum) sum[q] += TYRES[q].grip * keeps(q, w, this.snow); } sum.medium *= 1 + brave * 0.22; sum.inter *= 1 + brave * 0.1; const best = Object.keys(sum).reduce((a, b) => sum[b] > sum[a] ? b : a); return { kind: kindOf(best), gain: sum[best] / sum[k] - 1 }; }
  // the same at this very moment
  get best() { return this.choose(0, 'medium', [0]).kind; }
  get wetTyres() { return this.wet > 0.42 || this.snow > 0.3; }
  get word() { return this.snow > 0.3 ? 'Snow' : this.wet > 0.6 ? 'Wet' : this.wet > 0.12 ? 'Damp' : 'Dry'; }
  // seconds until rain starts, or null
  get due() { return this.kind === 'mixed' && this.t < this.from ? this.from - this.t : null; }
}
