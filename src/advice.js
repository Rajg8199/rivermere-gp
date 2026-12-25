import { CAR, clamp, lerp, latMax } from './spec.js';
import { gripOf } from './physics.js';
// What a good driver would do from here, at the speed the car has now: for every two metres of road ahead, 0 is full throttle, about 0.4 is holding the speed, 1 is braking hard.
export const AHEAD = 112, STRIDE = 2;
const raw = new Float32Array(AHEAD + 4);
export const holdOf = c => gripOf(c) * (1 + ((c.car?.aero ?? 1) - 1) * 0.62); // more downforce counts for most of the corners, but not for the slow ones
// pace: the share of the limit to aim for
export function advise(c, T, pace = 0.92, out = new Float32Array(AHEAD)) {
  const g = gripOf(c), hold = holdOf(c), k = pace * (1 - 0.1 * (c.damage || 0)) * (1 - 0.05 * (c.sky ? Math.max(c.sky.wet, c.sky.snow) : 0)), power = CAR.power * 0.95 * (c.car?.power ?? 1); let v = Math.max(3, c.vs ?? c.v), next = T.vAt(c.s, hold) * k;
  for (let i = 0; i < raw.length; i++) {
    const s = c.s + i * STRIDE, now = next; next = T.vAt(s + STRIDE, hold) * k;
    if (v > now + 0.5) { // already too fast for this spot. Counting on gentle braking keeps the warning long enough to be seen in front of the car
      const dec = latMax(v, CAR.mu * g) * 0.32 + CAR.cd * v * v / CAR.m + 9.81 * T.slope[T.w(Math.floor(s / T.ds))]; raw[i] = lerp(0.62, 1, clamp((v - now) / 4, 0, 1)); v = Math.max(now, Math.sqrt(Math.max(9, v * v - 2 * Math.max(3, dec) * STRIDE))); continue;
    }
    const drag = CAR.cd * v * v / CAR.m + 0.3 + 9.81 * T.slope[T.w(Math.floor(s / T.ds))], a = Math.min(power / (CAR.m * Math.max(v, 8)), latMax(v, CAR.mu * g) * 0.5) - drag, free = Math.sqrt(Math.max(9, v * v + 2 * a * STRIDE));
    if (free <= next) { raw[i] = 0; v = free; } else { const slow = (v * v - next * next) / (2 * STRIDE); raw[i] = slow > 1.5 ? lerp(0.5, 1, clamp((slow - 1.5) / 7, 0, 1)) : 0.4; v = Math.max(3, next); }
  }
  for (let i = 0; i < AHEAD; i++) out[i] = (raw[Math.max(0, i - 1)] + 2 * raw[i] + 2 * raw[i + 1] + raw[i + 2]) / 6; return out;
}
