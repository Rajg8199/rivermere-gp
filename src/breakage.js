// Which parts of a car can break off, and when. Nothing here draws anything, so the tests can use it.
// Every part is one bit: front wing tips (left, right), the inner halves of the front wing (left, right), rear end plates (left, right), the rear wing itself, and the mirrors (left, right).
export const PART = { tipL: 1, tipR: 2, noseL: 4, noseR: 8, endL: 16, endR: 32, wing: 64, mirrorL: 128, mirrorR: 256 };
export const FRONT = 15, REAR = 112, BITS = Object.values(PART);
// the part that a point of the bodywork belongs to, or 0 for everything that stays on. x forwards, y up, z to the right, in metres
export function partAt(x, y, z) {
  const w = Math.abs(z), left = z < 0;
  if (x > 2.19 && (y < 0.4 || w > 0.25 && y < 0.5) && w > 0.158) return w > 0.6 ? (left ? 1 : 2) : left ? 4 : 8;
  if (x < -1.69 && y > 0.34 && w > 0.458) return left ? 16 : 32;
  if (x < -1.765 && y > 0.74) return 64;
  return w > 0.43 && w < 0.7 && x > 0.55 && x < 0.76 && y > 0.735 ? (left ? 128 : 256) : 0;
}
// corner: 0 front left, 1 front right, 2 rear left, 3 rear right. much: how hard it was hit, 1 is a very big crash. side: from 0 to 1, how much of the blow came from the side. Gives the parts that went
export function wound(c, corner, much, side = 0) {
  const b = c.bent ||= [0, 0, 0, 0], was = c.lost || 0; b[corner] += much; let now = was;
  if (corner < 2) { if (b[corner] > 0.12) now |= 1 << corner; if (b[corner] > 0.34) now |= 4 << corner; } else { if (b[corner] > 0.26) now |= 16 << corner - 2; if (b[2] + b[3] > 0.8) now |= REAR; }
  if (side > 0.7 && much > 0.09) now |= 128 << (corner & 1); c.lost = now; return now & ~was;
}
export const mend = c => { c.lost = 0; c.bent = null; };
// what the missing parts do to the balance of the car: without front wing it pushes wide, without rear wing it slides
export const leanOf = lost => lost ? -0.0015 * ((lost & 1) + (lost >> 1 & 1)) - 0.0035 * ((lost >> 2 & 1) + (lost >> 3 & 1)) + (lost & 64 ? 0.007 : 0) : 0;
export const nameOfParts = gone => gone & 64 ? 'the rear wing' : gone & 12 ? 'half of the front wing' : gone & 3 ? 'part of the front wing' : gone & 48 ? 'part of the rear wing' : 'a mirror';
