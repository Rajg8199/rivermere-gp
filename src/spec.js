// Shared performance numbers. The player and the AI use the same envelope.
export const G = 9.81;
export const CAR = {
  m: 800, Iz: 1500, a: 1.85, b: 1.55, L: 3.4, h: 0.3,
  mu: 1.62, cl: 2.35, cd: 0.98, power: 706e3, boostPower: 130e3,
  aeroFront: 0.45, B: 15, C: 1.36, roll: 220,
};
export const GEARS = [95, 135, 175, 212, 248, 282, 312, 352].map(k => k / 3.6); // speed at 12,000 rpm
export const TYRES = {
  soft:   { name: 'Soft',   grip: 1.03,  wear: 0.20 },
  medium: { name: 'Medium', grip: 1.0,   wear: 0.115 },
  hard:   { name: 'Hard',   grip: 0.972, wear: 0.07 },
  inter:  { name: 'Inter',  grip: 0.955, wear: 0.125 },
  wet:    { name: 'Wet',    grip: 0.92,  wear: 0.13 },
};
// Each team's car: engine power, grip from the wings, and how often it breaks. The average car is 1. The player gets the same car as the team.
// Each driver: [name, code, { pace, calm (few mistakes), push (attacks and defends hard), rain (sure-footed when it is slippery) }]
export const TEAMS = [
  { id: 'solenne', name: 'Solenne', main: '#d3161d', trim: '#ffffff', dark: '#121315', ui: '#ef3a3f', car: { power: 1.012, aero: 1.022, frail: 1.1 }, about: 'Quick everywhere. This is the car to beat.', drivers: [['Rafa Benning', 'BEN', { pace: 0.012, calm: 0.9, push: 0.6, rain: 0.6 }], ['Ailsa Mori', 'MOR', { pace: 0.005, calm: 0.7, push: 0.95, rain: 0.5 }]] },
  { id: 'halden',  name: 'Halden',  main: '#ff7a0a', trim: '#121315', dark: '#121315', ui: '#ff8a24', car: { power: 1.036, aero: 0.968, frail: 0.8 }, about: 'The strongest engine, but less grip in fast corners.', drivers: [['Marek Duarte', 'DUA', { pace: 0.004, calm: 0.45, push: 0.9, rain: 0.3 }], ['Yuki Farrow', 'FAR', { pace: 0, calm: 0.85, push: 0.35, rain: 0.7 }]] },
  { id: 'norrvik', name: 'Norrvik', main: '#0b3fd6', trim: '#ffffff', dark: '#101218', ui: '#5b8cff', car: { power: 0.979, aero: 1.046, frail: 0.7 }, about: 'Superb in fast corners, a little slow on the straights.', drivers: [['Dev Castellan', 'CAS', { pace: 0.007, calm: 0.75, push: 0.7, rain: 0.5 }], ['Lena Vossberg', 'VOS', { pace: -0.003, calm: 0.95, push: 0.4, rain: 0.95 }]] },
  { id: 'corvane', name: 'Corvane', main: '#c3f000', trim: '#121315', dark: '#121315', ui: '#c3f000', car: { power: 0.968, aero: 0.96, frail: 1.7 }, about: 'The slowest car on the grid, so every place is earned.', drivers: [['Ines Okafor', 'OKA', { pace: 0, calm: 0.7, push: 0.55, rain: 0.8 }], ['Teo Lindqvist', 'LIN', { pace: -0.01, calm: 0.4, push: 0.85, rain: 0.2 }]] },
];
export const EVEN = { power: 1, aero: 1, frail: 1 }; // time trials and drift challenges: the same car for everyone
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
// How quick the rivals are, from 0 to 100 in steps of five. That is fine enough for any lap time to have rivals around it, even in rain
// and snow, where a step is worth more. Easy, Medium and Hard are 0, 50 and 100; older saves and the tests still use the names.
export const LEVELS = { easy: 0, medium: 50, hard: 100 }, STEP5 = 5;
export const levelOf = l => { const n = Number(LEVELS[l] ?? l ?? 50); return Number.isFinite(n) ? clamp(Math.round(n / STEP5) * STEP5, 0, 100) : 50; };
export const skillAt = l => 0.77 + levelOf(l) * 0.0018;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function tyreGrip(t) { // compound, wear, then temperature: cold tyres skate and overheated ones go greasy
  const w = t.wear, T = t.t ?? 95;
  return TYRES[t.c].grip * (1 - 0.07 * w - 0.13 * smooth(0.7, 1, w)) * (1 - 0.05 * (1 - smooth(55, 80, T)) - 0.07 * smooth(114, 142, T));
}
export const latMax = (v, mu) => mu * (G + CAR.cl * v * v / CAR.m);
