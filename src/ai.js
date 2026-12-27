import { CAR, clamp, lerp, latMax, TYRES } from './spec.js';
import { HALF, PIT } from './track.js';
import { gripOf, powerAt } from './physics.js';
import { mistake, lose, kerbside } from './trouble.js';
import { wary, misjudge } from './sight.js';
import { mend } from './breakage.js';
import { boxAt } from './pitstop.js';

// Moves a car along the circuit using the same power, drag and grip numbers as the player.
export function stepRail(c, dt, race) {
  const T = race.track, L = T.length, g = gripOf(c), rnd = race.rnd, car = c.car || {}, push = c.push ?? 0.5;
  const s = c.s, i = Math.floor(s / T.ds) % T.n, line = T.lerpAt(T.line, s + c.v * 0.15);
  let skill = c.skill * (c.form || 1) * (c.sky && !c.isPlayer ? 1 - 0.045 * Math.max(c.sky.wet, c.sky.snow) : 1); // everyone leaves a margin on a slippery road
  // in the wet, a rival's caution depends on how much of the road ahead it can see through the spray
  if (race.sight && !c.isPlayer) { if ((c.lookT = (c.lookT ?? c.id * 0.013) - dt) <= 0) { c.lookT = 0.1; c.haze = c.pit || c.done ? 0 : race.sight.blind(c, race.t); } c.blind = lerp(c.blind || 0, c.haze || 0, 1 - Math.exp(-dt * 6)); }
  const blind = race.sight && !c.isPlayer ? c.blind : 0; if (blind > 0.01) skill *= 1 - 0.04 * blind * (1.4 - c.rain);
  const hold = g * (1 + ((car.aero ?? 1) - 1) * 0.62); let target = T.vAt(s + c.v * 0.06, hold) * skill;
  const corner = target < 78, calm = !!race.safety?.on && !c.pit && !c.out && !c.done; if (calm) { target = Math.min(target, race.safety.hold(c, g)); c.cover = 0; c.peek = undefined; } // behind the safety car: single file, no passing
  let want = line, maxLat = 4.2, dMin = -99, dMax = 99;
  c.think = (c.think || 0) - dt;

  // mistakes: each corner is a chance to brake too late, run off the road or lose the back of the car
  if (race.trouble && race.phase === 'race' && !c.isPlayer && T.turns.length) {
    const N = T.turns.length; if (c.turn === undefined) { c.turn = T.turns.findIndex(t => t.s - 45 > s); if (c.turn < 0) c.turn = 0; } let to = T.turns[c.turn].s - 45 - s; if (to > L / 2) to -= L; if (to < -L / 2) to += L;
    if (to <= 0) { const t = T.turns[c.turn]; c.turn = (c.turn + 1) % N; if (!c.err && !c.pit && !c.done && !calm && c.v > 18) { c.err = mistake(c, race); if (c.err) { c.err.side = -t.dir; c.err.n = 0; race.say('slip', { car: c, kind: c.err.kind }); } } }
    if (blind > 0.25 && c.v > 40 && !c.err && !c.pit && !c.done && !calm && T.vAt(s + c.v * 0.5, hold) * skill < c.v - 0.5) { /* about to brake */ let q = c.turn, n = 0; while (n < 4 && T.vAt(T.turns[q].s, hold) * skill > c.v - 9) { q = (q + 1) % N; n++; } if (n < 4 && c.guessed !== q) { c.guessed = q; c.err = misjudge(c, race, blind, q, x => T.vAt(x, hold) * skill); if (c.err) race.say('slip', { car: c, kind: c.err.kind, blind }); } }
    if (c.fail && !c.fail.on && c.total > c.fail.at && !c.pit && !c.done && !calm && race.outs < 3) { c.fail.on = true; race.retire(c, c.fail.kind); }
  }
  if (c.err) { const q = c.err; q.t -= dt; q.n += dt;
    if (q.kind === 'early') { let left = q.s - s; if (left < -L / 2) left += L; target = Math.min(target, T.vAt(s + c.v * 0.06 + q.by, hold) * skill); if (left < 0 || q.t <= 0 || c.pit) c.err = null; }
    else if (q.kind === 'late') { // flat out until it is nearly too late, then hard on the brakes with the tyres locked
      let left = q.s - s; if (left > L / 2) left -= L; if (left < -L / 2) left += L; if (left > 0 && !q.in) { const m = (c.v + q.v) / 2, stop = latMax(m, CAR.mu * g) * 0.65 + CAR.cd * m * m / CAR.m; q.skid = c.v * c.v - q.v * q.v > 2 * stop * left; target = q.skid ? q.v : 105; } else if (!q.in) { q.in = true; q.n = 0; }
      // arriving faster than this driver can handle, the car ploughs on towards the outside until it has slowed enough to turn
      if (q.in) { q.push = Math.max(0, q.push + (c.v * c.v * Math.abs(T.lerpAt(T.lineK, s)) - latMax(c.v, CAR.mu * g) * (skill * 1.05) ** 2) * dt * 2.2); if (q.push > 0.7) q.over = true; if (q.push > 1.7 && !q.told) { q.told = true; race.say('missed', { car: c }); } q.skid = q.push > 0.05; q.most = Math.max(q.most || 0, q.push); target *= !q.over ? 0.86 : c.surf >= 2 ? 0.42 : 0.6; } // and then it has to be gathered up: the further it slid, the longer that takes
      if (q.t <= 0 || c.v < 12 || c.pit || (q.in && q.n > 1 + (q.over ? 0.5 * q.most : 0) && !q.skid)) c.err = null;
    } else if (q.kind === 'spin') { if (q.t <= 0) { if (c.v > 17) return lose(c, race, -q.side * (1.8 + rnd() * 1.3), 'spin'); c.err = null; } }
    else { want = q.side * (HALF + q.far); if (q.kind === 'off') { maxLat = 8.5; if (q.n < 0.5) target *= 1.1; } else { maxLat = 6; target *= 0.93; } if (q.t <= 0) c.err = null; } }

  // traffic
  c.tow = 0; let follow = 1e9, ease = 1e9, lead = null, dodge = null, attack = false, chased = false; NEAR.length = 0; const room = blind > 0.15 ? 7 + blind * c.v * wary(c, race) : 0;
  if (!c.pit) for (const o of race.cars) {
    if (o === c || o.pit?.lane || o.gone || (o.dead && Math.abs(o.d) > HALF + 0.9)) continue;
    let gap = o.s - s; if (gap > L / 2) gap -= L; if (gap < -L / 2) gap += L;
    const you = o.isPlayer && !o.rail, seen = o.vs ?? o.v, side = Math.abs(o.d - c.d), ov = Math.max(0, you ? seen - 5 * (o.brake || 0) - (o.throttle < 0.2 ? 1 : 0) : seen), wide = you ? 0.36 + 0.2 * (1 - push) : 0;
    if (gap > 3 && gap < 45 && side < 2.6) c.tow = Math.max(c.tow, 1 - gap / 45);
    if (gap > -30 && gap < 22 && side < 9 && !o.dead) NEAR.push(gap, o.d, seen);
    if (gap > 3.2 && gap < room && side < 2.6 && !o.loose && !o.dead) { const v = ov + (gap - room) * 0.25; if (v < ease) { ease = v; lead = o; } }
    if (gap < -3 && gap > -Math.max(12, c.v * 0.9) && side < 7 && !o.out && !o.loose && o.v > c.v - 6) chased = true;
    if ((o.loose || o.dead) && gap > 0 && gap < 110 && Math.abs(o.d) < HALF + 2) target = Math.min(target, Math.max(24, c.v - 0.1)); // trouble ahead: stop accelerating
    if (c.err?.kind === 'late' && gap > 3 && gap < 36 && side < 3 && dodge === null) { const sd = Math.abs(o.d + c.err.side * 3.2) < HALF - 0.6 ? c.err.side : -c.err.side; dodge = o.d + sd * 3.2; } // braking too late, with a car in the way: steer round it
    if (gap >= 3.2 && gap < (14 + Math.max(0, c.v - ov) * 1.6 + c.v * 0.12) * (o.loose ? 1.2 : 0.86 + 0.28 * push) && !(calm && !o.loose && !o.dead && !(o.isPlayer && race.safety.owed.has(c)) && seen > 7)) {
      if (c.think <= 0 || c.passing !== o.id) {
        const room = 2.75 + wide, lim = HALF - 1.1, left = o.d - room, right = o.d + room;
        const okL = left > -lim, okR = right < lim;
        // go for the inside of the next corner if there is space, else whichever side is open
        const kk = T.lerpAt(T.k, s + 60 + c.v), inside = Math.sign(kk) || 1;
        c.side = okL && okR ? (Math.abs(kk) > 0.002 ? inside : Math.sign(c.d - o.d) || 1) : okR ? 1 : -1;
        // too close to cut across the car in front: stay on the side we are already on, or wait
        const mine = Math.sign(c.d - o.d); if (gap < 9 + Math.max(0, c.v - ov) * 0.9 && side > 0.7 && mine !== c.side) c.side = (mine > 0 ? okR : okL) ? mine : 0;
        // no way past on this side after a while: try the other one
        if (c.passing !== o.id) c.passT = 0; else if (c.passT > 3.4 - push && gap > 8 && c.side && (c.passedOn || c.side) === c.side && (c.side > 0 ? okL : okR)) { c.side = -c.side; c.passT = 0; }
        c.passedOn = c.side; c.passing = o.id; c.think = o.loose ? 0.3 : 1.7 - 0.8 * push;
      }
      c.passT = (c.passT || 0) + dt;
      const tgt = clamp(o.d + c.side * (2.8 + wide), -HALF + 1, HALF - 1), closing = Math.max(0, c.v - ov);
      // on a long straight, sit in the hole in the air until the run is good enough, and pull out late
      if (!corner && !o.loose && c.v > 62 && gap > 8.5 + closing * 1.15 && side < 2.6 && T.vAt(s + c.v * 1.7, hold) > 72) { want = clamp(o.d, -HALF + 1, HALF - 1); maxLat = 4.5; }
      else if (c.side && c.v > ov - 4) { want = tgt; attack = true; maxLat = 6; }
      if (Math.abs(o.d - c.d) < 2.25 + wide * 0.6) { // still tucked in behind: keep a stopping gap
        const safe = 6.3 + Math.max(0, c.v * c.v - ov * ov) / (you ? 46 : 62) + c.v * (you ? 0.09 : 0.02);
        if (gap < safe) follow = Math.min(follow, ov + (gap - (you ? 7.6 : 6.4)) * 1.2);
      }
    }
    if (Math.abs(gap) < (you ? 7 : 5.8) && side < 5) { // alongside: leave a car's width, and never move into it
      const sg = Math.sign(c.d - o.d) || (c.id < o.id ? -1 : 1), need = o.d + sg * (2.55 + wide), edge = HALF - (you ? 0.2 : 1);
      if (sg > 0 ? want < need : want > need) want = need;
      if (sg > 0) dMin = Math.max(dMin, o.d + 2.3 + wide * 0.6); else dMax = Math.min(dMax, o.d - 2.3 - wide * 0.6);
      if (Math.abs(want) > edge) { want = clamp(want, -edge, edge); if (gap > (you ? -2 : 0)) follow = Math.min(follow, ov - (you ? 3 : 1.5)); }
      maxLat = 7;
    }
    if (gap < -6 && gap > -20 && !attack && !corner && !calm && c.v > 55 && o.v > c.v - 1 && push > 0.5 && c.defend !== race.lapOf(c)) { // one defensive move a lap
      const kk = T.lerpAt(T.k, s + 150); if (Math.abs(kk) > 0.002) { c.cover = 2.2; c.coverD = Math.sign(kk) * 3.6; c.defend = race.lapOf(c); }
    }
  }
  const squeezed = dMin > -99 && dMax < 99 && dMin > dMax - 0.25; if (squeezed) follow = Math.min(follow, c.v - 1.6);
  // blinded: ease off until there is room to react, lifting rather than braking. Held up like this on a straight, a driver pulls out to one side, once, and stays there to see past until it is time to brake
  c.tuck = lead && Math.abs(lead.d - c.d) < 1.8 ? (c.tuck || 0) + dt : 0;
  if (lead && (!attack || c.tuck > 1)) { target = Math.min(target, Math.max(ease, c.v - 0.45)); c.held = (c.held || 0) + dt; if (c.held > 1.7 - push && c.peeked !== c.turn && T.vAt(s + c.v * 1.4, hold) > 60) { const inside = Math.sign(T.lerpAt(T.k, s + 60 + c.v)) || 1, fits = Math.abs(lead.d + inside * 3.6) <= HALF - 1.1; c.peeked = c.turn; c.peek = clamp(lead.d + (fits ? inside : -inside) * 3.6, 1.1 - HALF, HALF - 1.1); } } else c.held = 0;
  if (c.peek !== undefined) { if (c.err || c.pit || T.vAt(s + c.v * 1.1, hold) < 58) c.peek = undefined; else if (!attack) { want = c.peek; maxLat = 5; } }
  if (c.cover > 0) { c.cover -= dt; if (!attack && !c.err) want = c.coverD; }
  c.attacking = attack; c.press = clamp((c.press || 0) + dt * (chased ? 1 / 7 : -1 / 3), 0, 1); if (attack) target *= 1 + 0.02 * (push - 0.5); // being chased wears a driver down

  if (dodge !== null) { want = dodge; maxLat = 8; if (Math.abs(c.d - dodge) < 1.8) follow = 1e9; } else if (c.err?.kind === 'late' && c.err.skid) { want = c.d; } // locked wheels do not steer

  // a look over the shoulder: never cross into a lane while somebody is there, or is about to be
  if (!c.pit && NEAR.length) { const way = Math.sign(want - c.d); if (Math.abs(want - c.d) > 0.4) for (let k = 0; k < NEAR.length; k += 3) { const g = NEAR[k], od = NEAR[k + 1], ov = NEAR[k + 2], off = (od - c.d) * way; if (off < 0.6 || off > Math.abs(want - c.d) + 2.35 || g < -6.4 - Math.max(0, ov - c.v) * 0.85 || g > 6.4 + Math.max(0, c.v - ov) * 0.7) continue; const stop = od - way * 2.6; if ((want - stop) * way > 0) want = (stop - c.d) * way > 0 ? stop : c.d; } }

  // pit lane
  if (c.pit) {
    const ss = T.signed(i); maxLat = 7;
    if (c.pit.phase === 'entry') { if (ss > PIT.entry) { want = PIT.d; maxLat = 9; c.pit.lane = ss > PIT.entry + 30; } target = Math.min(target, Math.sqrt(PIT.limit ** 2 + 2 * 22 * Math.max(0, PIT.lane0 - ss))); if (ss > PIT.lane0) c.pit.phase = 'lane'; }
    if (c.pit.phase === 'lane') {
      // if the other car of the team is still being served, wait right behind it
      const mate = race.cars.some(o => o !== c && o.team === c.team && o.pit?.phase === 'stop'), box = boxAt(c.team) - (mate ? 7.2 : 0), left = box - ss; want = left < 24 && left > -3 ? PIT.d + 3.6 : PIT.d; maxLat = 6;
      target = Math.min(PIT.limit, Math.sqrt(Math.max(0, 2 * 13 * (left - 0.3))));
      if (left < 0.8 && c.v < 5 && !mate) { c.pit.phase = 'stop'; c.pit.pen = c.pen || 0; c.pit.t = 2.3 + rnd() * 0.5 + (car.crew || 0) + c.damage * 4 + c.pit.pen; c.pit.total = c.pit.t; c.v = 0; }
    }
    if (c.pit.phase === 'stop') { target = 0; c.v = 0; want = c.d; c.pit.t -= dt; if (c.pit.t <= 0) { c.tyre = { c: c.nextTyre, wear: 0 }; c.tyre.t = 82; c.damage = 0; mend(c); c.stops++; if (c.pit.pen) { c.pen = 0; race.say('served', { car: c }); } c.pit.phase = 'out'; } }
    if (c.pit.phase === 'out') { want = ss < PIT.lane1 ? PIT.d : line; target = ss < PIT.lane1 ? PIT.limit : target; maxLat = 5; if (ss > PIT.lane1 + 25) c.pit.lane = false; if (ss > PIT.exit + 10) c.pit = null; }
  }
  if (c.pit?.lane && c.pit.phase !== 'stop') for (const o of race.cars) if (o !== c && o.pit?.lane && Math.abs(o.d - c.d) < 1.7) { const gap = T.signed(o.i) - T.signed(i); if (gap > 0 && gap < 10) target = Math.min(target, Math.max(0, o.v + (gap - 6.6) * 2)); }
  if (c.done) target = Math.min(target, 58);
  // eliminated: pull over to the left, slow down and stop, then leave the stage
  if (c.retired) { // broken down: smoke, coast, park beside the road
    c.outFor += dt; c.parkD ??= kerbside(c, T); c.fromV ??= c.v; want = c.parkD; maxLat = 7; follow = 1e9; c.smoke = c.retired === 'engine' ? 1 : 0.3; target = Math.max(0, c.fromV - c.outFor * 7.5); if (c.v < 0.4 && c.outFor > 2) { c.dead = true; c.rpm = 0; }
  } else if (c.out) { c.outFor += dt; want = -T.wl[i] + 1.5; maxLat = 6; target = Math.max(0, 46 - c.outFor * 9); if (c.outFor > 9) c.gone = true; }

  // off the ideal line costs corner speed
  if (corner && !c.pit) target *= 1 - 0.011 * Math.min(6, Math.abs(c.d - line));
  target = Math.min(target, follow); const soft = c.pit ? 0 : c.surf; if (soft === 2) target = Math.min(target, 50); else if (soft === 3) target = Math.min(target, 23);
  const v = c.v, boost = c.battery > 0.05 && race.phase === 'race' && !calm && !corner && v > 40 && (attack || c.cover > 0 || (c.battery > 0.85));
  c.boosting = boost && v < target;
  if (c.boosting) c.battery = Math.max(0, c.battery - dt / 11 / (car.store ?? 1));
  const lat = v * v * Math.abs(T.lerpAt(T.lineK, s)), cap = latMax(v, CAR.mu * g) * (soft === 2 ? 0.6 : soft === 3 ? 0.62 : 1);
  const cd = CAR.cd * (c.drs ? 0.8 : 1) * (1 - 0.2 * c.tow) * (1 + 0.12 * c.damage), M = CAR.m * (car.mass ?? 1), drag = cd * v * v / M + 0.3 + 9.81 * T.slope[i];
  const trac = cap * 0.56 * Math.sqrt(Math.max(0.15, 1 - (lat / cap) ** 2)) * (1 - 0.2 * (c.spin || 0)); // spinning tyres push less
  const power = (c.retired ? 0 : 1) * (CAR.power * (car.power ?? 1) * (0.97 + 0.03 * c.skill) * powerAt(Math.min(12000, c.rpm || 9000)) * (c.shift > 0.09 ? 0.45 : 1) + (c.boosting ? CAR.boostPower : 0)) * (1 - 0.1 * c.damage);
  let a;
  if (v < target) { a = Math.min(power / (M * Math.max(v, 8)), trac) - drag; c.throttle = 1; c.brake = 0; if (a * dt > target - v) a = (target - v) / dt; }
  else { const need = (v - target) / 0.12; a = -Math.min(need, cap * (c.err?.over ? 0.5 : c.err?.kind === 'late' ? 0.65 : 0.92) * (car.stop ?? 1) + drag); c.brake = need > 6 ? 1 : 0; c.throttle = need > 2 ? 0 : 0.5; if (c.brake) c.battery = Math.min(1, c.battery + dt * 0.085); }
  c.battery = Math.min(1, c.battery + dt * 0.006);
  if (race.phase === 'grid') { a = 0; c.v = 0; }
  c.v = Math.max(0, v + a * dt); c.ax = lerp(c.ax || 0, a, 0.1); c.axr = a; c.harvest = c.brake ? 1 : 0;

  const latV = clamp((want - c.d) * 1.6, -1, 1) * Math.min(maxLat, c.v * 0.16);
  c.vd = lerp(c.vd || 0, latV, 1 - Math.exp(-dt * 5));
  if (squeezed) c.vd = clamp(((dMin + dMax) / 2 - c.d) * 3, -2, 2); // three wide and no room: hold the middle, and drop back out of it
  else { if (c.d + c.vd * 0.3 < dMin) c.vd = Math.max(c.vd, clamp((dMin - c.d) * 3, -1, 4)); if (c.d + c.vd * 0.3 > dMax) c.vd = Math.min(c.vd, clamp((dMax - c.d) * 3, -4, 1)); }
  c.d += (c.vd + (c.err?.over ? c.err.side * c.err.push : 0)) * dt;
  const wl = T.wl[i] - 1.2, wr = c.pit ? 24 : T.wr[i] - 1.2; c.d = clamp(c.d, -wl, wr);
  c.vs = c.v; c.s = ((s + c.v * dt / (1 - c.d * T.k[i])) % L + L) % L;
  place(c, T, dt, false);
  c.tyreWork = clamp(lat / cap, 0, 1) * clamp(v / 40, 0, 1.4); { const q = c.err, k = q?.kind, wild = k === 'wide' || k === 'off'; c.slide = wild || q?.over ? 0.5 : 0; c.lock = (wild && q.n < 0.45) || (k === 'late' && c.brake && (q.lock = (q.lock || 0) + dt) < 0.9) ? 0.8 : 0; } if (v < 0.5) c.away = c.kick = 0; else c.away += dt;
  // away from a standstill the rear tyres spin: hard for a moment, once more as second gear goes in, then they grip. Nothing turns before the lights go out
  if (c.shift > 0.09 && c.gear < 2 && v < 25) c.kick = 0.45; else c.kick = Math.max(0, (c.kick || 0) - dt * 1.4); const burn = c.burn ?? 0.2; c.spin = v < 25 && c.throttle && race.phase !== 'grid' ? burn * (Math.exp(-c.away / (0.3 + 0.75 * burn)) + c.kick) : 0;
}

// how hard a rival spins the rear tyres when the lights go out. Most hardly do, a few in every field do so badly
export const eager = (id, seed = 1) => { const u = Math.abs(Math.sin(id * 12.9898 + seed * 4.1414) * 43758.5453) % 1; return 0.1 + 0.75 * u ** 4; };

const P = {}, NEAR = []; // NEAR: gap, place across the road and speed of every car around the one being driven
export function place(c, T, dt, snap) {
  T.pose(c.s, c.d, P); c.x = P.x; c.z = P.z; c.i = Math.floor(c.s / T.ds) % T.n; c.surf = T.surface(c.i, c.d);
  const want = Math.atan2(P.tz, P.tx) + Math.atan2(c.vd || 0, Math.max(c.v, 6)); let dh = want - (c.h ?? want); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const nh = snap ? want : c.h + dh * (1 - Math.exp(-dt * 12)); c.r = snap || !dt ? 0 : (nh - c.h) / dt; c.h = nh;
  c.vx = c.v; c.vy = 0; c.steer = clamp(3.4 * c.r / Math.max(c.v, 5), -0.35, 0.35); c.latG = c.v * c.r; c.slopeAlong = T.slope[c.i];
}
export { TYRES };
