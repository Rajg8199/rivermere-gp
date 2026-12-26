import { CAR, G, TEAMS, MINE, STOCK, clamp, enter, worth } from './spec.js';
import { CALENDAR, drivers, scoreRound, standings } from './modes.js';
import { lookOf } from './shop.js';
// A career: the player's own team, from an empty garage to the front of the grid. Prize money pays for the car, and the car is really what the money bought:
// every step below changes a number that the physics uses. No page or graphics code here, so the tests can play through whole seasons.
export const STEPS = 6, PRICE = [1.5, 2.5, 4, 6, 8.5, 11.5], START = 6; // six steps for each department, what they cost and the money to begin with, in millions
const V = 250 / 3.6, pct = v => `${Math.round(Math.abs(v) * 100)}%`, SHIFT = 50; // for how long a gear change of a normal car cuts the engine, in thousandths of a second
// metres from 300 to 100 km/h, for a car that has only its brakes and weight changed
const stopIn = c => { let v = 300 / 3.6, s = 0; const m = CAR.m * (c.mass ?? 1), dt = 0.005; while (v > 100 / 3.6) { v -= (0.9 * (c.stop ?? 1) * CAR.mu * (G + CAR.cl * v * v / m) + CAR.cd * v * v / m) * dt; s += v * dt; } return s; };
export const PARTS = {
  engine: { name: 'Engine', about: 'Faster on the straights', car: n => ({ power: 0.964 + 0.0115 * n }), say: c => `${Math.round(CAR.power * c.power / 745.7)} hp`, brief: c => Math.round(CAR.power * c.power / 745.7) },
  gearbox: { name: 'Gearbox', about: 'Shorter pauses between gears', car: n => ({ shift: 1.3 - 0.1 * n }), say: c => `${Math.round(SHIFT * c.shift)} ms for each change`, brief: c => Math.round(SHIFT * c.shift) },
  battery: { name: 'Battery', about: 'The boost lasts longer', car: n => ({ store: 0.85 + 0.075 * n }), say: c => `${(11 * c.store).toFixed(1)} s of boost`, brief: c => (11 * c.store).toFixed(1) },
  wings: { name: 'Wings', about: 'More grip in fast corners', car: n => ({ aero: 0.958 + 0.0135 * n }), say: c => `${Math.round(CAR.cl * c.aero * V * V / G)} kg of downforce`, brief: c => Math.round(CAR.cl * c.aero * V * V / G) },
  brakes: { name: 'Brakes', about: 'Brake later into every corner', car: n => ({ stop: 0.93 + 0.018 * n }), say: c => `${Math.round(stopIn(c))} m from 300 to 100 km/h`, brief: c => Math.round(stopIn(c)) },
  tyres: { name: 'Suspension', about: 'Kinder to the tyres', car: n => ({ wear: 1.18 - 0.07 * n }), say: c => c.wear > 1.005 ? `${pct(c.wear - 1)} more tyre wear` : c.wear < 0.995 ? `${pct(1 - c.wear)} less tyre wear` : 'Normal tyre wear', brief: c => c.wear > 1.005 ? `${pct(c.wear - 1)} more` : c.wear < 0.995 ? `${pct(1 - c.wear)} less` : 'normal' },
  chassis: { name: 'Chassis', about: 'Less weight to carry round', car: n => ({ mass: 1.018 - 0.006 * n }), say: c => `${Math.round(CAR.m * c.mass)} kg with the driver`, brief: c => Math.round(CAR.m * c.mass) },
  crew: { name: 'Pit crew', about: 'Quicker pit stops', car: n => ({ crew: 0.9 - 0.2 * n }), say: c => `${(2.5 + c.crew).toFixed(1)} s for a stop`, brief: c => (2.5 + c.crew).toFixed(1) },
};
export const carOf = parts => Object.assign({ frail: 1 }, ...Object.entries(PARTS).map(([k, p]) => p.car(clamp(parts?.[k] || 0, 0, STEPS))));
// who can drive the second car: what they are like, and what they cost for each race
export const MATES = [
  { code: 'AAR', name: 'Nils Aarden', wage: 0.3, about: 'A beginner. Cheap, and still learning', is: { pace: -0.014, calm: 0.5, push: 0.6, rain: 0.5 } },
  { code: 'VOI', name: 'Carla Voight', wage: 0.7, about: 'Never the quickest, but rarely makes a mistake', is: { pace: -0.006, calm: 0.97, push: 0.35, rain: 0.65 } },
  { code: 'BEL', name: 'Idris Bello', wage: 1.1, about: 'Fast and brave, sometimes too brave', is: { pace: 0.002, calm: 0.4, push: 1, rain: 0.4 } },
  { code: 'TAN', name: 'Mei Tanaka', wage: 1.8, about: 'Quick everywhere, and quicker still in the rain', is: { pace: 0.007, calm: 0.8, push: 0.6, rain: 0.95 } },
  { code: 'BRI', name: 'Anton Brisk', wage: 3, about: 'As good as anybody on the grid', is: { pace: 0.013, calm: 0.88, push: 0.8, rain: 0.7 } },
];
export const PRIZES = [10, 8, 6.5, 5.5, 5, 4.5, 4, 3.6, 3.2, 2.9, 2.6, 2.4, 2.2, 2, 1.8, 1.6, 1.5, 1.4, 1.3, 1.2], YEAR = [30, 24, 20, 17, 14, 12, 10, 8.5, 7.5, 6.5], BONUS = 1.5; // for each car by its place, for the team at the end of the season, and from the sponsor
const tenth = v => Math.round(v * 10) / 10;
// ---- one pocket for everything: races of every kind pay into it, and the garage takes from it. Without a team of one's own it is kept until there is one
export const purse = save => save.career ? save.career.money : save.purse || 0;
export function earn(save, v) { const m = Math.max(0, tenth(purse(save) + v)); if (save.career) save.career.money = m; else save.purse = m; return m; }
// what a race outside the career pays the driver: more for a hard field, a long race and many rivals. q: { mode, place, cars, laps, level, fast, clean } or, in a drift challenge, { mode, medal }, or in a time trial { mode, best, beat }
const LONGER = { 3: 1, 5: 1.5, 10: 2.6 }, MEDAL = { Gold: 2, Silver: 1.2, Bronze: 0.6 }, TABLE = [12, 8, 5, 3, 2];
export function winnings(q) {
  const lines = [], add = (k, v) => { v = tenth(v); if (v >= 0.1) lines.push([k, v]); };
  if (q.mode === 'drift') add('medal', MEDAL[q.medal] || 0); else if (q.mode === 'trial') { if (q.best) add('best', 0.4); if (q.beat) add('beat', 0.8); }
  else { add('prize', (PRIZES[q.place - 1] ?? 1) * 0.35 * (0.6 + 0.8 * q.level / 100) * (q.mode === 'knockout' ? 1.3 : LONGER[q.laps] || 1) * (0.55 + 0.45 * q.cars / 20)); if (q.fast) add('fast', 0.3); if (q.clean) add('clean', 0.3); if (q.table) add('table', TABLE[q.table - 1] || 0); }
  return { lines, sum: tenth(lines.reduce((a, l) => a + l[1], 0)) };
}

export const PAINTS = [['aldane', 'Spear'], ['solenne', 'Arrow'], ['ostrel', 'Wave'], ['bellmar', 'Sash'], ['kestane', 'Split'], ['quillan', 'Bolt'], ['halden', 'Blade'], ['corvane', 'Block'], ['tavora', 'Tiger']];
export const COLOURS = [['Red', '#d3161d'], ['Orange', '#ff7a0a'], ['Yellow', '#ffc60b'], ['Lime', '#b4ec1c'], ['Green', '#0a7a4c'], ['Teal', '#0aa79b'], ['Sky', '#12a3dd'], ['Blue', '#1246d6'], ['Violet', '#6a35d9'], ['Pink', '#ff4f93'], ['White', '#eceeee'], ['Silver', '#9aa3ad'], ['Black', '#1b1d22']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), light = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }, mix = (h, t) => '#' + rgb(h).map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
// the team as the rest of the game knows it: paint, numbers, car and drivers
// trying: accessories that are only being looked at in the garage
export function teamOf(ca, trying) {
  let ui = ca.main; for (let t = 0; light(ui) < 0.5 && t < 1; t += 0.08) ui = mix(ca.main, t); const m = MATES.find(q => q.code === ca.mate) || MATES[0];
  return { id: 'mine', name: ca.name, main: ca.main, trim: light(ca.main) > 0.6 ? '#121315' : '#ffffff', dark: '#121315', ui, deep: ca.deep, paint: ca.paint, num: ca.num, car: carOf(ca.parts), look: lookOf(ca, trying), about: 'Your own team. What it can do is what you have paid for.', drivers: [['You', 'ME', { pace: 0, calm: 1, push: 0.5, rain: 0.5 }], [m.name, m.code, m.is]] };
}
export const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} .&'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
export const found = o => ({ v: 1, name: cleanName(o.name) || 'My Team', main: o.main || COLOURS[5][1], deep: o.deep || COLOURS[2][1], paint: o.paint || 'aldane', num: clamp(Math.round(+o.num) || 77, 1, 99), money: START, parts: Object.fromEntries(Object.keys(PARTS).map(k => [k, 0])), own: {}, fit: {}, tint: {}, mate: 'AAR', cars: o.cars || 20, team: MINE, season: 1, round: 0, pts: {}, wins: {}, log: [], past: [], last: null });
// puts the team on the list, so that everything else in the game can use it
export const register = (ca, trying) => { if (ca) enter(teamOf(ca, trying)); return !!ca; };

// ---- spending
export const stepOf = (ca, k) => clamp(ca.parts[k] || 0, 0, STEPS), price = (ca, k) => stepOf(ca, k) >= STEPS ? null : PRICE[stepOf(ca, k)];
export function buy(ca, k) { const p = price(ca, k); if (p === null || p > ca.money + 1e-9) return false; ca.money = tenth(ca.money - p); ca.parts[k] = stepOf(ca, k) + 1; register(ca); return true; }
export function hire(ca, code) { if (!MATES.some(m => m.code === code)) return false; if (ca.pts[ca.mate] && code !== ca.mate) { ca.left = tenth((ca.left || 0) + ca.pts[ca.mate]); delete ca.pts[ca.mate]; } ca.mate = code; register(ca); return true; } // points already won stay with the team

// ---- what is expected
const quick = (car, w) => w.pace + worth(car);
// where the player's car belongs in the field, going by the cars alone
export const rankOf = ca => { const me = quick(carOf(ca.parts), { pace: 0.002 }); let n = 1; for (const d of drivers(MINE, ca.cars)) { if (d.me) continue; const t = TEAMS[d.team], w = t.drivers.find(q => q[1] === d.code)[2]; if (quick(t.car, w) > me) n++; } return n; };
// the sponsor asks for a little more than the car is worth, or for what the last three races have shown is possible
export const goalOf = ca => { const last = ca.log.slice(-3), form = last.length ? last.reduce((a, b) => a + b, 0) / last.length : 99; return clamp(Math.round(Math.min(rankOf(ca) - 2, form + 1)), 1, ca.cars - 3); };
// the grid when nobody qualifies: everybody roughly where they belong, the player too
export function gridFor(ca, rnd = Math.random) { const o = drivers(MINE, ca.cars).map(d => { const t = TEAMS[d.team], w = d.me ? { pace: 0.002 } : t.drivers.find(q => q[1] === d.code)[2]; return [d.code, quick(t.car, w) + (rnd() - 0.5) * 0.026]; }); return o.sort((a, b) => b[1] - a[1]).map(q => q[0]); }

// ---- after a race. list: [{ code, out }] in finishing order; damage: how badly the player's car came home, 0 to 1
export function settle(ca, list, { fast = null, damage = 0 } = {}) {
  const at = code => list.findIndex(q => q.code === code), pay = i => i < 0 ? 0 : list[i].out ? 1 : PRIZES[i] ?? 1, me = at('YOU'), two = at(ca.mate), m = MATES.find(q => q.code === ca.mate), goal = goalOf(ca), met = me + 1 <= goal, lines = [['you', me + 1, pay(me)]];
  if (two >= 0) lines.push(['mate', two + 1, pay(two), !!list[two].out]); if (met) lines.push(['sponsor', goal, BONUS]); lines.push(['wage', 0, -m.wage]); const fix = tenth(damage * 2.4); if (fix >= 0.1) lines.push(['repairs', 0, -fix]);
  scoreRound(ca, list.map(q => q.code), fast, list.filter(q => q.out).map(q => q.code)); const sum = tenth(lines.reduce((a, l) => a + l[2], 0)); ca.money = Math.max(0, tenth(ca.money + sum)); return ca.last = { lines, sum, goal, met, place: me + 1 };
}
// the teams by the points of both their cars
export function teamTable(ca) { const t = {}; for (const d of standings(ca)) { const q = t[d.team] ||= { team: d.team, pts: 0, wins: 0, best: d.pos }; q.pts += d.pts; q.wins += d.wins; } if (t[MINE]) t[MINE].pts += ca.left || 0; return Object.values(t).sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.best - b.best).map((q, i) => ({ ...q, pos: i + 1, me: q.team === MINE })); }
export const yearOver = ca => ca.round >= CALENDAR.length;
// the end of the season: a payment for the team's place, and everybody starts from zero again
export function nextYear(ca) { const team = teamTable(ca).find(q => q.me).pos, me = standings(ca).find(d => d.me), won = YEAR[team - 1] ?? 6; ca.past.push({ season: ca.season, team, driver: me.pos, pts: me.pts, wins: me.wins }); ca.money = tenth(ca.money + won); ca.season++; ca.round = 0; ca.pts = {}; ca.wins = {}; ca.log = []; ca.left = 0; ca.last = null; return { team, driver: me.pos, won }; }
export { MINE, STOCK };
