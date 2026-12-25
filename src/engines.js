import { clamp, rng } from './spec.js';
import { kWeight, toLufs } from './loudness.js';
// Engine loops built the way the real thing makes noise: every cylinder firing is placed at its true crank angle, in its own
// bank, rung through that bank's exhaust, with gas noise on top. All loops of one engine hold the same firings, cylinder for
// cylinder, so they stay locked together as the revs climb and one can fade into the next without the note wobbling.
export const SR = 44100, BANDS = [4200, 5100, 6200, 7500, 8900, 10400, 12000]; // revs shown on the dash
export const CYCLES = 200; // engine cycles in every loop: enough to last over two seconds at full revs, so the ear never catches it repeating
const TAU = Math.PI * 2;
export const ENGINES = {
  // early: how far every second firing comes ahead of an even beat, as a share of the gap. A 90 degree V6 fires 90 then 150 degrees apart.
  // deep: how strongly the car shakes once every two turns of the crank, every turn, and three times in two turns. hiss: how far the burning gas lies below the note, in dB, on and off the throttle.
  // apart: how separately each ear hears its own bank. tone: strength across the spectrum, [Hz, dB]. ring: fixed resonances of pipes and airbox, [Hz, dB, Q].
  v6: { name: 'V6 turbo', about: 'Uneven growl, turbo whistle and barking downshifts, like today\u2019s cars.', fires: 3, scale: 1, early: 0.25, apart: 0.16, growl: 0.12, uneven: 0.19, turbo: 1, pops: 1, hiss: [8.5, 6], deep: [0.09, 0.14, 0.13], gears: [17, 23.5],
    tone: [[60, -11], [130, -2], [280, 0], [600, -1.5], [1200, -6], [2400, -10], [4800, -17], [9000, -28], [15000, -42]], ring: [[310, 4, 1.3], [880, 3.5, 1.6], [2500, 5, 1.6]], pipes: [[1.9, -0.36], [3.7, 0.24], [6.3, -0.16]] },
  v8: { name: 'V8', about: 'A hard, ripping scream from 2006 to 2013, up to 18,000 rpm.', fires: 4, scale: 1.5, early: 0, apart: 0.5, growl: 0.08, uneven: 0.15, turbo: 0, pops: 1.4, hiss: [10.5, 6.5], deep: [0.08, 0.13, 0.06], gears: [19],
    tone: [[80, -20], [300, -6], [600, -1.5], [1200, 0], [2400, -3], [4800, -9.5], [9000, -20], [15000, -34]], ring: [[620, 4, 1.4], [1750, 4.5, 1.7], [3900, 5, 1.6]], pipes: [[1.3, -0.36], [2.6, 0.25], [4.4, -0.15]] },
  v10: { name: 'V10', about: 'The soaring howl of the early 2000s, up to 19,000 rpm.', fires: 5, scale: 1.58, early: 0.06, apart: 0.5, growl: 0.09, uneven: 0.14, turbo: 0, pops: 1.6, hiss: [11.5, 7], deep: [0.07, 0.11, 0.05], gears: [21],
    tone: [[100, -22], [400, -7], [800, -2], [1600, 0], [3200, -3.5], [6400, -11], [10000, -20], [16000, -35]], ring: [[780, 4.5, 1.4], [2100, 5, 1.7], [4500, 5, 1.6]], pipes: [[1.05, -0.36], [2.1, 0.26], [3.6, -0.15]] },
};

// Every loop is set to the same perceived loudness, so the game alone decides how loud each moment is.
function even(channels, target) { let q = 0, n = 0; for (const a of channels) { let m = 0; for (const v of a) m += v; m /= a.length; for (let i = 0; i < a.length; i++) a[i] -= m; const w = kWeight(a, SR), from = Math.min(4000, a.length >> 2); for (let i = from; i < w.length; i++) q += w[i] * w[i]; n = w.length - from; } const k = 10 ** ((target - toLufs(q / n)) / 20); for (const a of channels) for (let i = 0; i < a.length; i++) a[i] *= k; return channels; }

const level = (e, f, load) => { // the wanted strength in dB at one frequency
  const T = e.tone; let i = 1; while (i < T.length - 1 && f > T[i][0]) i++; const [a, x] = T[i - 1], [b, y] = T[i], v = x + (y - x) * clamp(Math.log(f / a) / Math.log(b / a), 0, 1); return load ? v : v - Math.max(0, Math.log2(f / 480)) * 4.5;
};
// The sound of one firing, for each ear and bank, at four positions between two samples so high notes stay in tune.
const cache = new Map();
function firing(type, load) {
  const key = type + load; if (cache.has(key)) return cache.get(key); const e = ENGINES[type], N = Math.round(SR * 0.026), one = (side, bank) => {
    const parts = []; for (let f = 55; f < 15500; f *= 2 ** (1 / 3)) { const d = f * 0.73, o = Math.log2(f / 900); parts.push([f, d, 2 * d * 10 ** (level(e, f, load) / 20), 0.9 + o * 0.35 + (side ? 1 : -1) * Math.max(0, o) * 0.3 + bank * Math.max(0, o) * 0.2]); } // neighbours stay in step, so no overtone cancels
    return [0, 0.25, 0.5, 0.75].map(q => { const a = new Float32Array(N); for (const [t0, g0] of [[0, 1], ...e.pipes]) { const s0 = t0 * SR / 1000 * (1 + side * 0.03 + bank * 0.05) + q; for (const [f, d, g, ph] of parts) for (let i = Math.ceil(s0); i < N; i++) { const t = (i - s0) / SR, z = Math.exp(-d * t); if (z < 1e-4) break; a[i] += g0 * g * z * Math.sin(TAU * f * t + ph); } } for (let i = N - 300; i < N; i++) a[i] *= (N - i) / 300; return a; });
  }, out = [0, 1].map(side => [0, 1].map(bank => one(side, bank))); let en = 0; for (const v of out[0][0][0]) en += v * v; for (const s of out) for (const b of s) for (const a of b) for (let i = 0; i < N; i++) a[i] /= Math.sqrt(en); cache.set(key, out); return out;
}
// Adds a pure tone that turns `turns` times in the whole loop. Each sample follows from the two before it, which is far quicker than asking for a sine every time. swell: its strength round the loop, in even steps
function hum(out, turns, phase, gain, swell = null) {
  const n = out.length, w = TAU * turns / n, c = 2 * Math.cos(w), steps = swell ? swell.length : 1, per = n / steps; let a = Math.sin(phase), b = Math.sin(phase + w), i = 0;
  for (let k = 0; k < steps; k++) { const from = swell ? swell[k] : 1, more = swell ? swell[(k + 1) % steps] - from : 0, end = k === steps - 1 ? n : Math.ceil((k + 1) * per); for (; i < end; i++) { const f = i / per - k; out[i] += a * gain * (from + more * f * f * (3 - 2 * f)); const next = c * b - a; a = b; b = next; } }
}
// Returns { ch: [left, right], rpm }: rpm is the exact speed at which the loop plays true.
export function engineLoop(type, rpm, load) {
  const e = ENGINES[type], n = e.fires * 2, fires = CYCLES * n, len = Math.round(CYCLES * 120 / (rpm * e.scale) * SR), gap = len / fires, cyl = rng(e.fires * 31), beat = rng(e.fires * 77), power = Array.from({ length: n }, () => 1 + (cyl() - 0.5) * 2 * e.uneven), when = [], loud = [], K = firing(type, load), rough = 1 + clamp((7000 - rpm) / 3000, 0, 1);
  for (let f = 0; f < fires; f++) { when.push((f - (f % 2 ? e.early : 0) + (beat() - 0.5) * (load ? 0.018 + 0.026 * rough : 0.09 * rough)) * gap); loud.push(power[f % n] * (f % 2 ? 1 - e.growl : 1 + e.growl) * (load ? 1 + (beat() - 0.5) * (0.2 + 0.14 * rough) : 0.55 + beat() * 0.8)); }
  const ch = [0, 1].map(side => {
    const R = rng(Math.round(rpm) * 3 + side * 7919 + (load ? 5 : 9)), out = new Float32Array(len), gas = new Float32Array(SR), gN = Math.round(clamp(gap * 0.7, 20, 260)); let lo = 0, hi = 0, mid = 0; for (let i = 0; i < SR; i++) { const w = R() * 2 - 1; lo += (w - lo) * 0.5; mid += (w - mid) * 0.17; hi += (lo - hi) * 0.04; gas[i] = lo * 0.55 + mid * 1.9 - hi * 2; } let ge = 0; for (let i = 0; i < 4000; i++) ge += gas[i] ** 2 / 4000; const g = Math.sqrt(10 ** (-e.hiss[load ? 0 : 1] / 10) / (ge * gN / 3));
    for (let f = 0; f < fires; f++) { const w = when[f] + len, at = Math.floor(w), bank = f % 2, k = K[side][bank][Math.floor((w - at) * 4)], a = loud[f] * (bank === side ? 1 : 1 - e.apart), o = R() * (SR - gN) | 0; let p = at % len; for (let i = 0; i < k.length; i++) { out[p] += k[i] * a; if (++p === len) p = 0; } p = at % len; for (let i = 0; i < gN; i++) { out[p] += gas[o + i] * a * g * (1 - i / gN); if (++p === len) p = 0; } }
    let q = 0; for (const v of out) q += v * v; const rms = Math.sqrt(q / len); for (const [k, o] of e.gears.entries()) { hum(out, Math.round(o * CYCLES * 2 / (e.scale > 1 ? 1.5 : 1)), side * 0.6, rms * (0.035 - k * 0.01)); }
    // the slow shake of the whole car, a little different in every cycle
    for (const [k, g] of (e.deep || []).entries()) { const s = rng(rpm + k * 5 + 1), swell = Array.from({ length: 24 }, () => 0.7 + s() * 0.6); hum(out, CYCLES * (k + 1), s() * TAU + side * 0.25, g * rms * (load ? 1.4 : 1), swell); }
    const drive = (load ? 0.66 : 0.42) / rms; for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i] * drive); return out;
  }); return { ch: even(ch, -20), rpm: CYCLES * 120 * SR / (len * e.scale) };
}
