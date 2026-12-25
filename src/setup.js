import { clamp } from './spec.js';
// The setup of the player's car: four settings from -5 to 5. Zero is the car as the team built it. Every setting gives something and takes something away.
export const PLAIN = { wings: 0, balance: 0, brakes: 0, ride: 0 };
// key: name, the word at each end, and what it does
export const SETTINGS = [
  ['wings', 'Wings', 'Fast', 'Grip', 'More wing holds the car in fast corners. Less wing is quicker on the straights.'],
  ['balance', 'Front wing', 'Stable', 'Sharp', 'Sharp turns in quickly, but the back can slide. Stable is easier to hold.'],
  ['brakes', 'Brake balance', 'Rear', 'Front', 'Towards the front is safe and straight. Towards the rear helps the car turn while braking.'],
  ['ride', 'Ride height', 'Low', 'High', 'Low gives more grip, until the floor hits the road on fast stretches and kerbs.'],
];
// what the engineer suggests: the quickest of a few hundred setups, found by driving each circuit in the simulation. One for a dry road and one for a wet one, normal and in reverse
const A = (wings, balance, brakes, ride) => ({ wings, balance, brakes, ride });
export const ADVICE = {
  rivermere: { dry: [A(0, -2, 0, -2), A(2, -2, 0, -3)], wet: [A(5, -2, 0, -2), A(5, -2, 0, -3)] },
  meridian: { dry: [A(-2, -2, 0, -1), A(-2, -2, 0, -1)], wet: [A(0, -2, 0, -2), A(1, -2, 0, -2)] },
  zahra: { dry: [A(-2, -2, 0, -1), A(-2, -2, 0, 0)], wet: [A(4, -2, 0, -1), A(3, -2, 0, -1)] },
  kessel: { dry: [A(0, -2, 0, -2), A(0, -2, 0, -1)], wet: [A(5, -2, 0, -3), A(5, -2, 0, -2)] },
  thornwick: { dry: [A(2, -2, 0, 0), A(-1, -2, 0, 0)], wet: [A(5, -2, 0, -3), A(4, -2, 0, 0)] },
};
export const adviceFor = p => ADVICE[p.track]?.[p.sky === 'rain' || p.sky === 'snow' ? 'wet' : 'dry'][p.reverse ? 1 : 0] || PLAIN;
export const clean = s => Object.fromEntries(Object.keys(PLAIN).map(k => [k, clamp(Math.round(Number(s?.[k]) || 0), -5, 5)]));
// what the physics needs to know. aero and drag multiply the wings; lean moves grip to the front axle; bf and br share out the braking, and loose is what that takes from the rear tyres in a turn; ride is in metres. Drag grows faster than downforce, so the best wing is somewhere in between, and different on every circuit
export function tuneOf(setup) { const s = clean(setup); return { aero: 1 + 0.01 * s.wings, drag: 1 + 0.033 * s.wings + 0.0009 * s.wings ** 2, lean: 0.0036 * s.balance, bf: 1 + 0.011 * s.brakes, br: 1 - 0.03 * s.brakes, loose: -0.02 * s.brakes, ride: 0.0009 * s.ride }; }
