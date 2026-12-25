import { STOCK, clamp, smooth } from './spec.js';
import { PIT } from './track.js';
// How a pit stop runs, worked out from the clock of the stop alone. Nothing here draws anything, so the tests can use it.
export const BOXES = STOCK; // how many teams share the pit lane
export const boxAt = team => -285 + Math.min(team, BOXES - 1) * (360 / (BOXES - 1)); // metres before (minus) or after the start line: the middle of each team's four garage doors. The player's own team moves in where the tenth one was
export const BOXD = PIT.d + 3.6;
const LATE = [0, 0.07, 0.03, 0.11]; // the four corners never finish at exactly the same moment
// p: t seconds left, total, and pen, a penalty that is served before anybody may touch the car. nose: is a new front wing needed?
export function stopAt(p, nose = false) {
  const work = p.total - (p.pen || 0), e = p.total - p.t - (p.pen || 0), left = p.t, k = Math.min(1, work / 2.3), at = (a, b) => smooth(a * k, b * k, e);
  return { e, left, waiting: e < 0, jack: at(0, 0.2) * smooth(0, 0.22, left), wheels: LATE.map(d => ({ gun: at(0.1 + d, 0.18 + d) * (1 - at(0.42 + d, 0.5 + d)) + at(1.2 + d, 1.28 + d) * (1 - at(1.72 + d, 1.8 + d)), off: at(0.44 + d, 0.78 + d), away: at(0.74 + d, 1.3 + d), on: at(0.78 + d, 1.2 + d), done: at(1.76 + d, 1.9 + d) })), nose: nose ? { off: smooth(0.25, 0.95, e), on: 1 - smooth(0.35, 1.05, left) } : null, go: clamp(1 - left / 0.2, 0, 1) };
}
