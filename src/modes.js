import { TEAMS, GRIDS, STEP5, levelOf, fieldOf, worth } from './spec.js';
import { TRACKS } from './tracks.js';
// What can be raced, and in which conditions. No page or graphics code here, so the tests can use it.
export const MODES = {
  race: { name: 'Grand Prix', about: 'Tyre wear and pit stops', go: 'Start race' },
  career: { name: 'Career', about: 'Build your own team, season by season', go: 'Start round' },
  season: { name: 'Championship', about: 'Seven rounds with points for every place', go: 'Start round' },
  knockout: { name: 'Elimination', about: 'The last car drops out', go: 'Start elimination' },
  trial: { name: 'Time trial', about: 'Alone against the ghost of your best lap', go: 'Start time trial' },
  drift: { name: 'Drift challenge', about: 'Two minutes to score with long, clean slides', go: 'Start drift challenge' },
};
export const aboutOf = (mode, cars) => mode === 'race' ? `${cars - 1} rivals, tyre wear and pit stops` : mode === 'knockout' ? `The last car drops out every ${dropEvery(cars)} seconds` : MODES[mode].about;
export const TIMES = { day: ['Day', 'by day'], sunset: ['Sunset', 'at sunset'], night: ['Night', 'at night'] };
export const SKIES = { dry: ['Dry', ''], mixed: ['Changing', 'in changing weather'], rain: ['Rain', 'in the rain'], snow: ['Snow', 'in the snow'] };
export const LONG = { drift: 120, first: 45, every: 30 }; // seconds: drift session, first elimination, then each one after with eight cars
export const dropEvery = cars => Math.round(LONG.every * Math.min(1, 7.5 / Math.max(1, cars - 0.5))); // more cars go more quickly, so an elimination always lasts about four minutes
export const MEDALS = [['Gold', 28000], ['Silver', 16000], ['Bronze', 7000]];
export const medal = pts => MEDALS.find(m => pts >= m[1])?.[0] || null;
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const ROUNDS = [
  { track: 'rivermere', reverse: false, time: 'sunset', sky: 'dry' }, { track: 'meridian', reverse: false, time: 'night', sky: 'mixed' }, { track: 'kessel', reverse: false, time: 'day', sky: 'snow' },
  { track: 'zahra', reverse: true, time: 'day', sky: 'dry' }, { track: 'rivermere', reverse: true, time: 'day', sky: 'rain' }, { track: 'zahra', reverse: false, time: 'night', sky: 'dry' }, { track: 'thornwick', reverse: false, time: 'sunset', sky: 'dry' },
];
// a season of the career, which visits every circuit in both directions
export const CALENDAR = [
  { track: 'rivermere', reverse: false, time: 'day', sky: 'dry' }, { track: 'meridian', reverse: false, time: 'sunset', sky: 'dry' }, { track: 'kessel', reverse: false, time: 'day', sky: 'mixed' }, { track: 'zahra', reverse: false, time: 'night', sky: 'dry' },
  { track: 'rivermere', reverse: true, time: 'sunset', sky: 'mixed' }, { track: 'kessel', reverse: true, time: 'day', sky: 'snow' }, { track: 'meridian', reverse: true, time: 'night', sky: 'rain' }, { track: 'zahra', reverse: true, time: 'day', sky: 'dry' },
  { track: 'thornwick', reverse: false, time: 'day', sky: 'dry' }, { track: 'thornwick', reverse: true, time: 'sunset', sky: 'mixed' },
];
export const nameOf = o => TRACKS[o.track].name + (o.reverse ? ' reverse' : '');
export const placeOf = o => [nameOf(o), TIMES[o.time][1], SKIES[o.sky][1]].filter(Boolean).join(' ');
export const keyOf = o => [o.track, o.reverse ? 'r' : 'n', o.sky].join('-'); // best laps and ghosts are kept apart for each circuit, direction and weather

// ---- championship
export const newSeason = (team, level, laps, cars = 8) => ({ team, level, laps, cars, round: 0, pts: {}, wins: {}, log: [] });
// championships from the first version had six rounds and eight cars. One that is under way simply goes on; one that was over stays over
export function fromSix(se) { if (se && !se.cars) { se.cars = 8; if (se.round >= 6) se.round = ROUNDS.length; } return se; }
export const drivers = (team, cars = 8) => fieldOf(cars, team).flatMap(i => TEAMS[i].drivers.map((d, j) => i === team && j === 0 ? { code: 'YOU', name: 'You', team: i, me: true } : { code: d[1], name: d[0], team: i }));
// what one driver earns: nothing for a car that retired; the fastest lap adds a point
export const pointsFor = (i, out, fastest) => out ? 0 : (POINTS[i] || 0) + (fastest ? 1 : 0);
// results: finishing order as [code]; fast: who set the fastest lap; out: codes of the cars that retired
export function scoreRound(se, order, fast, out = []) { order.forEach((code, i) => { se.pts[code] = (se.pts[code] || 0) + pointsFor(i, out.includes(code), code === fast); }); se.wins[order[0]] = (se.wins[order[0]] || 0) + 1; se.log.push(order.indexOf('YOU') + 1); se.round++; return se; }
export const standings = se => drivers(se.team, se.cars).map(d => ({ ...d, pts: se.pts[d.code] || 0, wins: se.wins[d.code] || 0 })).sort((a, b) => b.pts - a.pts || b.wins - a.wins).map((d, i) => ({ ...d, pos: i + 1 }));

// A grid without qualifying: roughly in order of speed, with a few surprises, and the player always just behind the middle
export function likelyGrid(team, cars = 8, rnd = Math.random) { const speed = d => { const t = TEAMS[d.team], w = t.drivers.find(q => q[1] === d.code)[2]; return w.pace + worth(t.car) + (rnd() - 0.5) * 0.026; }, o = drivers(team, cars).filter(d => !d.me).map(d => [d.code, speed(d)]).sort((a, b) => b[1] - a[1]).map(d => d[0]); o.splice(cars >> 1, 0, 'YOU'); return o; }

// ---- ghost: time and distance from the centre line, every ten metres of the lap
export const STEP = 10;
export const packGhost = (path, time, team) => { const t = [], d = []; let lt = 0, ld = 0; for (let m = 0; m < path.length; m++) { const p = path[m]; if (p) [lt, ld] = p; t.push(Math.round(lt * 100)); d.push(Math.round(ld * 20)); } return { time, team, t, d }; };
export function ghostAt(g, T, time, out) {
  const t = g.t, x = time * 100, n = t.length; let lo = 0, hi = n - 1; if (x >= g.time * 100) return null; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (t[m] <= x) lo = m; else hi = m - 1; }
  const end = lo === n - 1, t1 = end ? g.time * 100 : t[lo + 1], s1 = end ? T.length : (lo + 1) * STEP, f = Math.min(1, (x - t[lo]) / Math.max(0.01, t1 - t[lo])), d0 = g.d[lo] / 20, d1 = (end ? g.d[lo] : g.d[lo + 1]) / 20, s0 = lo * STEP, s = s0 + (s1 - s0) * f, d = d0 + (d1 - d0) * f;
  T.pose(s, d, out); out.s = s; out.d = d; out.h = Math.atan2(out.tz, out.tx) + Math.atan2(d1 - d0, s1 - s0); out.v = (s1 - s0) / Math.max(0.01, (t1 - t[lo]) / 100); return out;
}

// ---- what lap times to expect from the rivals. ends: [quickest, slowest, middle rival] measured at 0, 50 and 100; the levels between follow a smooth curve
export const paceAt = (ends, level) => { const x = level / 50, w = [(x - 1) * (x - 2) / 2, x * (2 - x), x * (x - 1) / 2]; return [0, 1, 2].map(k => w.reduce((s, v, i) => s + v * ends[i][k], 0)); };
// the level where the middle rival does this lap time, which leaves as many ahead as behind
export const levelFor = (ends, time) => { let best = 0, gap = 1e9; for (let n = 0; n <= 100; n += STEP5) { const d = Math.abs(paceAt(ends, n)[2] - time); if (d < gap) { gap = d; best = n; } } return best; };

// ---- the next session, worked out from the saved choices. A championship in progress decides everything except the tyres, and a career also leaves the laps and the level open.
export function plan(save) {
  const career = save.mode === 'career', series = career || save.mode === 'season', R = career ? CALENDAR : ROUNDS, se = career ? save.career : save.mode === 'season' ? save.season : null, live = !!se && se.round < R.length, solo = save.mode === 'trial' || save.mode === 'drift', track = TRACKS[save.track] ? save.track : 'rivermere', d = TRACKS[track], own = { track, reverse: !!save.reverse, time: save.time || d.time, sky: save.sky || d.weather };
  const c = series ? R[live ? se.round : 0] : { ...own, sky: solo && own.sky === 'mixed' ? 'dry' : own.sky }; return { ...c, mode: MODES[save.mode] ? save.mode : 'race', solo, live, series, career, rounds: R.length, round: live ? se.round : 0, team: live ? se.team : TEAMS[save.team] ? save.team : 0, level: levelOf(live && !career ? se.level : save.level), laps: live && !career ? se.laps : save.laps, cars: GRIDS.includes(live ? se.cars : save.cars) ? (live ? se.cars : save.cars) : 8, tyre: c.sky === 'rain' || c.sky === 'snow' ? save.tyreWet : save.tyre };
}
export const planText = p => { const where = placeOf(p); return { race: `${p.laps} laps of ${where}`, season: `Round ${p.round + 1} of ${p.rounds}, ${p.laps} laps of ${where}`, career: `Round ${p.round + 1} of ${p.rounds}, ${p.laps} laps of ${where}`, knockout: `Last car standing, ${where}`, trial: `Flying laps of ${where}`, drift: `Two minutes on the clock, ${where}` }[p.mode]; };
