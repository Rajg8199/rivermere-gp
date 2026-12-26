// Stewards, manual gears and lap timing.
import { buildTrack } from '../src/track.js'; import { Race, autopilot } from '../src/race.js'; import { place } from '../src/ai.js'; import { gearbox } from '../src/physics.js';
const T = buildTrack(), dt = 1 / 120; let fail = 0; const ok = (c, m, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + m, x); if (!c) fail++; };
const grid = ['MOR', 'DUA', 'FAR', 'YOU', 'CAS', 'VOS', 'OKA', 'LIN'], mk = (o = {}) => new Race(T, { mode: 'race', laps: 3, level: 'medium', team: 0, tyre: 'medium', seed: 3, grid, help: 1, ...o }), idle = () => ({ steer: 0, throttle: 0, brake: 0 });
const drain = (r, log) => { for (const e of r.events) log.push(e); r.events.length = 0; };
{ // standing still: say how to go to somebody who has not started, and how to get unstuck only to somebody who is
  const run = (secs, inp, set) => { const r = mk(), log = [], c = r.me; while (r.phase === 'grid') r.step(dt, idle()); r.raceT = 0; if (set) { r.raceT = 20; set(c, r); } let first = null; for (let t = 0; t < secs; t += dt) { r.step(dt, { ...idle(), ...inp }); for (const e of r.events.splice(0)) if (['idle', 'stuck'].includes(e.type)) { log.push(e.type); first ??= t; } } return { log, first }; }, put = (d, turn) => (c, r) => { for (const q of r.cars) if (q !== c) { q.gone = true; } c.s = 900; c.total = 900; c.lineT = 900; c.d = d; c.v = c.vx = c.vy = c.r = 0; place(c, T, 0, true); c.h += turn; };
  const wait = run(9, {}), go = run(6, { throttle: 1 }), wall = run(9, { throttle: 1 }, put(-(T.wl[Math.round(900 / T.ds)] - 0.4), -Math.PI / 2)), grass = run(5, {}, put(-(T.wl[Math.round(900 / T.ds)] - 2), 0)), stop = run(5, {}, put(0, 0)), brake = run(5, { brake: 1 }, put(0, 0));
  ok(wait.log.includes('idle') && !wait.log.includes('stuck') && wait.first < 3, 'a player who has not moved is told how to go, not that they are stuck', `after ${wait.first.toFixed(1)} s: ${wait.log.join(', ')}`); ok(!go.log.length, 'nothing is said to somebody who drives off'); ok(wall.log[0] === 'stuck', 'pushing against a wall is stuck', wall.log.join(', ')); ok(grass.log[0] === 'stuck', 'so is sitting off the road', grass.log.join(', ')); ok(stop.log[0] === 'idle', 'stopping on the road is not', stop.log.join(', ')); ok(!brake.log.includes('stuck'), 'nor is holding the brake');
}
{ // jump start
  for (const [help, early] of [[0, true], [0, false], [1, true]]) { const r = mk({ help }), inp = idle(), log = []; while (r.phase === 'grid') { inp.throttle = early && r.lights > 1 ? 1 : 0; r.step(dt, inp); } drain(r, log); ok(!!r.me.pen === (help === 0 && early), `jump start: help ${help}, early ${early}`, 'penalty ' + (r.me.pen || 0)); }
}
{ // track limits: three warnings, then time
  const r = mk(), inp = idle(), log = []; while (r.phase === 'grid') r.step(dt, inp); const c = r.me; c.total = 1200; c.lineT = 1200;
  for (let k = 0; k < 5; k++) { c.s = 1250 + k * 60; c.d = -9.8; c.v = 40; place(c, T, 0, true); for (let i = 0; i < 40; i++) { r.step(dt, inp); c.d = -9.8; place(c, T, 0, true); c.vx = 40; } c.d = 0; place(c, T, 0, true); for (let i = 0; i < 30; i++) r.step(dt, inp); } drain(r, log);
  const w = log.filter(e => e.type === 'limits').map(e => e.n), p = log.filter(e => e.type === 'penalty' && e.car === c); ok(w.join() === '1,2,3', 'three warnings', w.join()); ok(p.length === 2 && c.pen === 10, 'then a penalty each time', c.pen + ' s');
}
{ // running into the back of a rival
  const r = mk(), inp = idle(), log = []; while (r.raceT < 16) r.step(dt, inp); const o = r.cars.find(q => q.code === 'DUA'), c = r.me; for (const q of r.cars) if (q !== o && q !== c) { q.s = (q.s + 2500) % T.length; }
  c.s = 5200; c.d = 0; c.v = 60; place(c, T, 0, true); c.rail = false; o.s = 5207; o.d = 0; o.v = 45; o.vd = 0; place(o, T, 0, true); r.events.length = 0; inp.throttle = 1; const bl = r.blame.bind(r); let why = ''; r.blame = (A, B, hit) => { why += ` hit ${hit.toFixed(1)} gap ${(B.s - A.s).toFixed(1)} d ${(A.d - B.d).toFixed(1)} v ${(A.vs ?? A.v).toFixed(0)}/${(B.vs ?? B.v).toFixed(0)} vd ${(A.vd || 0).toFixed(1)}/${(B.vd || 0).toFixed(1)};`; bl(A, B, hit); }; for (let i = 0; i < 90; i++) { r.step(dt, inp); drain(r, log); } ok(log.some(e => e.type === 'penalty' && e.car === c && /collision/.test(e.why)), 'rear-ending a rival is punished', why);
}
{ // a penalty is served at the stop and otherwise added to the result
  const r = mk({ laps: 2, seed: 5 }), inp = idle(); let stop = 0; r.me.pen = 5; r.me.wantPit = true; while (!r.me.done && r.t < 400) { autopilot(r.me, r, inp, 0.9); r.step(dt, inp); if (r.me.pit?.phase === 'stop') stop = Math.max(stop, r.me.pit.total); r.events.length = 0; } ok(stop > 7 && !r.me.pen && r.me.stops === 1, 'served in the pits', 'stop ' + stop.toFixed(1) + ' s');
  const q = mk({ laps: 1, seed: 5 }); while (!q.cars.every(c => c.done) && q.t < 300) { autopilot(q.me, q, inp, 0.9); q.step(dt, inp); q.events.length = 0; } const a = q.results().find(x => x.car === q.me).pos; q.me.pen = 60; const b = q.results().find(x => x.car === q.me); ok(b.pos === 8 - q.cars.filter(c => c.out && c !== q.me).length && Math.abs(b.time - b.road - 60) < 1e-6, 'added to the finishing time', `${a} -> ${b.pos}`);
}
{ // manual gearbox
  const r = new Race(T, { mode: 'qualify', team: 0, tyre: 'soft', seed: 1, manual: true }), inp = idle(), c = r.me; let limiter = 0, top = 0, ups = 0; c.gear = 3; for (let i = 0; i < 120 * 3; i++) { inp.throttle = 1; r.step(dt, inp); limiter = Math.max(limiter, c.rpm); } const held = c.v; ok(c.gear === 3 && limiter > 11900 && limiter < 12400, 'stays in gear on the limiter', limiter.toFixed(0) + ' rpm at ' + (held * 3.6).toFixed(0) + ' km/h');
  for (let i = 0; i < 120 * 6; i++) { inp.throttle = 1; if (c.rpm > 11600 && c.gear < 7) { inp.gear = 1; ups++; } r.step(dt, inp); top = Math.max(top, c.v); } ok(top > held + 5 && ups > 0, 'shifting up gains speed', (top * 3.6).toFixed(0) + ' km/h'); const q = { vx: 80, v: 80, gear: 7, rpm: 9000 }; for (let i = 0; i < 60; i++) gearbox(q, dt, true, -1); ok(q.gear >= 4 && q.gear < 7, 'refuses a downshift that would over-rev', 'stops in gear ' + (q.gear + 1) + ' at 288 km/h');
}
{ // sectors add up to the lap, and the delta is sane
  const r = new Race(T, { mode: 'qualify', team: 0, tyre: 'soft', seed: 1 }), inp = idle(), c = r.me; let lap = 0; while (c.laps.length < 2 && r.t < 260) { autopilot(c, r, inp, 0.9); r.step(dt, inp); if (c.laps.length > lap) { lap = c.laps.length; const sum = c.secs.reduce((a, q) => a + (q?.t || 0), 0); ok(Math.abs(sum - c.last) < 0.05, `lap ${lap} sectors add up`, `${sum.toFixed(3)} vs ${c.last.toFixed(3)}`); } if (c.laps.length === 1 && Math.abs(c.s - 2700) < 1) { const d = r.delta(c); ok(d !== null && Math.abs(d) < 2, 'live delta half way round', d?.toFixed(3)); } }
}
process.exit(fail ? 1 : 0);
