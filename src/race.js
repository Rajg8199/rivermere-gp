import { CAR, TEAMS, EVEN, TYRES, levelOf, skillAt, fieldOf, clamp, lerp, rng } from './spec.js';
import { HALF, PIT } from './track.js';
import { stepPhysics, gearbox, gripOf, maxSteer, suspend, downforce, heatTyre, corners } from './physics.js';
import { tuneOf } from './setup.js';
import { wound } from './breakage.js';
import { stepRail, place, eager } from './ai.js';
import { stepLoose, lose, planFailures } from './trouble.js';
import { Forecast } from './forecast.js';
import { Sight } from './sight.js';
import { Safety } from './safety.js';
import { LONG, STEP, ghostAt, dropEvery } from './modes.js';

const PO = {}, HB = 25; // metres between timing marks
export class Race {
  // mode: 'race' | 'qualify' | 'trial' | 'drift' | 'show'; rule 'knockout' turns a race into an elimination
  constructor(track, o) {
    Object.assign(this, { track, manual: !!o.manual, mode: o.mode, laps: o.laps || 3, level: levelOf(o.level), help: o.help ?? 0, tc: o.tc ?? (o.help === undefined || o.help > 0), t: 0, raceT: 0, events: [], rule: o.rule || null, wait: !!o.wait, outs: 0, trouble: o.mode === 'race' && o.trouble !== false }); if (this.rule === 'knockout') { this.laps = 99; this.knock = LONG.first; } if (o.mode === 'drift') this.left = LONG.drift;
    const seed = this.seed = o.seed ?? (Math.random() * 1e9) | 0; this.rnd = rng(seed);
    this.sky = o.forecast || new Forecast(o.sky || 'dry', seed); const L = track.length, all = [];
    const field = fieldOf(o.grid ? o.grid.length : o.cars ?? 8, o.team); (o.grid ? TEAMS.map((_, i) => i) : field).forEach(ti => TEAMS[ti].drivers.forEach((d, di) => all.push({ team: ti, name: d[0], code: d[1], di })));
    const me = all.find(c => c.team === o.team && c.di === 0); me.name = 'You'; me.code = 'YOU'; me.isPlayer = true;
    let list = o.grid ? o.grid.map(code => all.find(c => c.code === code)) : all;
    if (['show', 'trial', 'drift'].includes(o.mode) || (o.mode === 'qualify' && !o.traffic)) list = [me]; else if (o.mode === 'qualify') list = [me, ...all.filter(c => c !== me)];
    const base = skillAt(this.level);
    this.wearScale = this.rule ? 0.4 : ['trial', 'drift'].includes(o.mode) ? 0 : 1; // no pit stops in an elimination, and every time-trial lap is on equal tyres
    this.cars = list.map((c, i) => {
      const who = c.isPlayer ? { pace: 0, calm: 1, push: 0.5, rain: 0.5 } : TEAMS[c.team].drivers[c.di][2], form = o.typical ? 0 : (this.rnd() - 0.5) * 0.009; // everyone has good and bad days
      const comps = this.sky.wetTyres ? ['wet', 'wet', 'wet'] : this.laps <= 3 || this.rule ? ['soft', 'medium', 'soft'] : ['medium', 'hard', 'soft'];
      return Object.assign(c, {
        sky: this.sky, nerve: 0.34 + this.rnd() * 0.2, id: i, car: ['trial', 'drift'].includes(o.mode) ? EVEN : TEAMS[c.team].car, ...who, skill: c.isPlayer ? 0.9 : base * (1 + who.pace) + form, form: 1, s: 0, d: 0, v: 0, vx: 0, vy: 0, r: 0, i: 0, h: 0, surf: 0,
        gear: 0, rpm: 4000, battery: o.mode === 'race' ? 0.6 : 1, damage: 0, stops: 0, drs: false, drsOk: false, throttle: 0, brake: 0,
        tyre: { c: c.isPlayer ? o.tyre : comps[Math.floor(this.rnd() * 3)], wear: 0 }, nextTyre: 'medium', total: 0, lapT: 0, laps: [], best: null, hist: [], done: false, rail: !c.isPlayer, start: i,
      });
    });
    this.every = dropEvery(this.cars.length); this.me = this.cars.find(c => c.isPlayer); if (o.setup && !['trial', 'drift'].includes(o.mode)) this.me.tune = tuneOf(o.setup); /* time trials and drift challenges are driven in equal cars */ this.me.nextTyre = this.sky.wetTyres ? 'wet' : o.tyre === 'medium' ? 'hard' : 'medium';
    if (o.mode === 'race') {
      this.phase = 'grid'; this.lights = 0; this.lightT = -1.6; this.hold = 0.5 + this.rnd() * 1.6;
      this.cars.forEach((c, i) => { c.total = -12 - i * 9; c.s = L + c.total; c.d = i % 2 ? 2.6 : -2.6; place(c, track, 0, true); c.canDrive = false; });
    } else {
      this.phase = 'run'; const c = this.me; c.total = o.mode === 'show' ? 0 : -330; c.s = (L + c.total) % L; c.d = track.lerpAt(track.line, c.s); c.v = o.mode === 'show' ? 0 : 50; place(c, track, 0, true);
      // qualifying traffic: the rivals are out on their own laps, spread around the circuit
      this.board = o.board; this.cars.filter(q => q !== c).forEach((q, i) => { q.total = L * (i + 0.6) / (this.cars.length - 0.6) - 330; q.s = (q.total % L + L) % L; q.d = track.lerpAt(track.line, q.s); q.v = Math.min(60, track.lerpAt(track.V, q.s) * 0.8); q.skill = 0.8; q.tyre.c = this.sky.wetTyres ? 'wet' : 'soft'; place(q, track, 0, true); });
    }
    this.cars.forEach(c => { c.lastS = c.s; c.gear = c.v > 40 ? 3 : 0; });
    this.sight = o.mode === 'race' && o.sight !== false && ['rain', 'mixed'].includes(this.sky.kind) ? new Sight(track, this.cars.length) : null; // only rain makes spray that rivals have to look through
    this.safety = o.safety && o.mode === 'race' && !this.rule ? new Safety(this, seed) : null; if (this.trouble) planFailures(this); this.fast = null; this.order = [...this.cars]; if (o.ghost) this.chase(o.ghost);
  }
  say(type, data = {}) { this.events.push({ type, ...data }); }
  lapOf(c) { return Math.floor(c.total / this.track.length); }
  // a saved lap to race against: it drives on screen and sets the live time difference
  chase(g) { this.ghost = g; this.ghostP = {}; const c = this.me, r = []; for (let m = 0; m * HB < this.track.length; m++) { const x = m * HB / STEP, a = Math.floor(x), t = g.t; r.push(((t[a] ?? t.at(-1)) * (1 - x + a) + (t[a + 1] ?? g.time * 100) * (x - a)) / 100); } c.ref = r; }
  ghostNow() { const c = this.me; return this.ghost && c.total >= 0 ? ghostAt(this.ghost, this.track, c.lapT, this.ghostP) : null; }
  // elimination: whoever is last when the clock runs out pulls over
  drop() { const live = this.order.filter(c => !c.out), c = live.at(-1); if (live.length < 2) return; c.out = true; c.outT = this.raceT; c.outFor = 0; c.done = true; c.wantPit = false; if (c.isPlayer) this.release(c); this.say('out', { car: c, left: live.length - 1 }); this.lastOne(); }
  lastOne() { const live = this.cars.filter(c => !c.out); if (!this.rule || live.length !== 1 || live[0].done) return; const w = live[0]; w.done = true; w.finishT = this.raceT; if (w.isPlayer) this.release(w); }
  // a broken or wrecked rival is out of the race. The player's car never retires.
  retire(c, why) { if (c.out || c.done || c.isPlayer) return; this.outs++; c.retired = why; c.out = c.done = true; c.outT = this.raceT; c.outLap = Math.max(1, this.lapOf(c) + 1); c.outFor = 0; c.wantPit = false; c.err = null; this.say('retire', { car: c, why }); this.lastOne(); this.safety?.call(c, why); }
  release(c) { c.rail = true; c.skill = 0.85; c.v = Math.max(5, c.vx); c.vd = 0; } // the computer takes over the player's car

  step(dt, inp) {
    const T = this.track, L = T.length; this.t += dt; if (this.phase !== 'grid') this.forecast(dt); const running = !this.over && this.phase !== 'grid';
    if (running && this.rule && (this.knock -= dt) <= 0) { this.knock += this.every; this.drop(); }
    if (running && this.left > 0) { this.left -= dt; if (this.left <= 0) { this.left = 0; this.late = 0; } } else if (running && this.left === 0) { this.late += dt; if (!this.me.drift?.on || this.late > 6) { this.me.done = true; this.release(this.me); this.over = true; this.say('finish'); } } // a slide that is still going may be finished
    if (this.phase === 'grid') {
      if (!this.wait) this.lightT += dt; const n = clamp(Math.floor(this.lightT) + 1, 0, 5);
      if (n > this.lights) { this.lights = n; this.say('light', { n }); }
      if (this.lightT > 4 + this.hold) { this.phase = 'race'; this.lights = 0; this.cars.forEach(c => { c.canDrive = true; c.react = c.isPlayer ? 0 : 0.18 + this.rnd() * 0.25; c.burn = eager(c.id, this.seed); }); this.say('go'); const j = this.me; if (j.jumped) this.penalty(j, 5, 'jump start'); }
    } else this.raceT += dt;

    for (const c of this.cars) {
      const pS = c.s; if (c.gone) continue;
      if (c.dead) { c.outFor += dt; c.v = c.vs = c.vd = 0; c.brake = c.throttle = c.slide = c.spin = c.lock = c.wallHit = 0; c.smoke = Math.max(0, (c.smoke || 0) - dt * 0.045); suspend(c, dt, T, 0, 0); let g = Math.abs(c.s - this.me.s); g = Math.min(g, L - g); if (c.outFor > 22 && g > 320) c.gone = true; continue; } // cleared away once nobody is near
      if (c.loose) stepLoose(c, dt, this); else if (c.rail) {
        if (c.react > 0) { c.react -= dt; continue; }
        if (this.phase === 'grid') { c.throttle = 0.35 + 0.5 * Math.max(0, Math.sin(this.t * (1.9 + c.id * 0.31) + c.id * 2)); c.rpm = lerp(c.rpm, 4300 + this.lights * 620 + c.throttle * 3800, 1 - Math.exp(-dt * 7)); }
        stepRail(c, dt, this); const q = downforce(c); suspend(c, dt, T, q * CAR.aeroFront, q * (1 - CAR.aeroFront));
      } else {
        const drive = this.help ? this.assist(c, inp) : inp; c.throttle = drive.throttle; c.brake = drive.brake; this.slip(c);
        if (this.phase === 'grid') { if (this.help === 0 && this.mode === 'race' && this.lights > 0 && inp.throttle > 0.3) { c.early = (c.early || 0) + dt; if (c.early > 0.12 && !c.jumped) { c.jumped = true; this.say('jump'); } } c.v = c.vx = 0; c.rpm = lerp(c.rpm, 4200 + inp.throttle * 6600, 1 - Math.exp(-dt * 9)); suspend(c, dt, T, 0, 0); } else stepPhysics(c, drive, dt, T, this);
      }
      if (c.wallHit > 2.5) this.hurt(c, c.wallAt || 0, (c.wallHit - 2.5) * 0.05);
      if (this.phase !== 'grid') { const mine = c.isPlayer && !c.rail && this.manual; gearbox(c, dt, mine, mine ? inp.gear || 0 : 0); if (c.isPlayer && !c.rail) inp.gear = 0; heatTyre(c, dt); }
      if (this.sight && this.sky.wet > 0.12) this.sight.pass(c, this.t, this.sky.wet); let ds = c.s - pS; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L;
      this.advance(c, ds, dt);
    }
    if (this.phase !== 'grid') this.contacts();
    this.safety?.step(dt);
    this.drsRules(inp);
    this.sort(); if ((this.flagT = (this.flagT || 0) + dt) > 0.15) { this.flagT = 0; this.watch(); }
    if (this.mode === 'race' && !this.over && this.me.done) { this.over = true; this.say('finish'); }
  }
  // Driving help: between key presses the wheel follows the road at the car's own distance from the edge. Behind the safety car it also keeps the distance to the car in front.
  assist(c, inp) {
    const T = this.track, e = this.eff ||= {}; Object.assign(e, { steer: inp.steer, throttle: inp.throttle, brake: inp.brake, boost: inp.boost, drift: inp.drift }); if (this.safety?.on) { const V = this.safety.hold(c, gripOf(c)); if (c.v > V) { e.throttle = 0; e.boost = false; e.brake = Math.max(e.brake, clamp((c.v - V) / 7, 0, 1)); } } if (inp.drift || c.dr > 0.3) return e;
    if (c.vx < 6) return e;
    const look = 8 + c.v * 0.32, keep = clamp(this.help > 1 ? c.d + (T.lerpAt(T.line, c.s + look) - c.d) * 0.4 : c.d, -HALF + 1.2, HALF - 1.2), p = T.pose(c.s + look, keep, PO); let a = Math.atan2(p.z - c.z, p.x - c.x) - c.h; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) < 1.2) {
      const mu = CAR.mu * gripOf(c), auto = clamp(2 * Math.sin(a) / look * CAR.L * 1.15 / maxSteer(c.v, mu), -1, 1), k = this.help > 1 ? 0.95 : 0.8, free = 1 - Math.abs(inp.steer);
      // steering with the bend is never held back; steering against it is softened once the nose already points off the road
      const i = inp.steer, th = Math.atan2(T.tz[c.i], T.tx[c.i]), aim = Math.atan2(Math.sin(c.h - th), Math.cos(c.h - th)), same = auto * i >= 0;
      const out = !same && Math.sign(i) === Math.sign(aim) ? clamp(1 - (Math.abs(aim) - 0.06) * 5, 0.3, 1) : 1;
      let st = auto * k * (0.3 + 0.7 * free) + i * (0.72 - 0.2 * clamp(c.v / 80, 0, 1)) * out;
      if (same && Math.abs(i) > 0.3) st = Math.sign(i) * Math.max(Math.abs(st), Math.min(1, Math.abs(i) * 1.17) ** 2); // a held key reaches full lock
      e.steer = clamp(st, -1, 1);
    }
    if (this.help > 1) { const V = T.vAt(c.s + c.v * 0.14, gripOf(c) * (1 + Math.min(0, (c.tune?.aero ?? 1) * (c.car?.aero ?? 1) - 1) * 0.62)) * (0.86 - 0.014 * Math.min(6, Math.abs(c.d - T.lerpAt(T.line, c.s + c.v * 0.14)))) * (1 - 0.1 * c.damage); if (c.v > V) { e.throttle = 0; e.brake = Math.max(e.brake, clamp((c.v - V) / 4, 0.1, 1)); } }
    return e;
  }
  forecast(dt) { const S = this.sky, soon = S.due, was = this.fit ??= S.best; S.step(dt); if (this.mode !== 'race') return; if (soon !== null && soon > 20 && S.due !== null && S.due <= 20) this.say('rainSoon'); if (soon !== null && S.due === null) this.say('rain'); const now = this.fit = S.kind === 'mixed' ? S.best : was; if (now !== was) this.say('road', { word: S.word, best: now }); }
  // rivals change tyres when the road no longer suits them, each at a slightly different moment
  wrongTyres(c) { const q = this.sky.choose(c.nerve - 0.44, c.tyre.c); return q.gain > 0.06 && this.laps - this.lapOf(c) >= 2; }
  penalty(c, secs, why) { c.pen = (c.pen || 0) + secs; c.penN = (c.penN || 0) + 1; this.say('penalty', { car: c, secs, why }); }
  // nose-to-tail contact is the following driver's fault, unless the car ahead moved across
  blame(A, B, hit) {
    const L = this.track.length; if (this.mode !== 'race' || this.raceT < 15 || hit < 5) return; let g = B.s - A.s; if (g > L / 2) g -= L; if (g < -L / 2) g += L;
    const rear = g > 0 ? A : B, front = g > 0 ? B : A, sp = c => c.vs ?? c.v; if (Math.abs(g) < 2.6 || Math.abs(A.d - B.d) > 1.9 || rear.done || front.done || rear.loose || front.loose) return;
    if (sp(rear) - sp(front) < 4 || front.v < 8 || (front.vd || 0) * Math.sign(rear.d - front.d) > 2.5 || Math.abs(front.d) > HALF + 1 || this.t - (rear.blameT ?? -99) < 12) return; rear.blameT = this.t; this.penalty(rear, 5, 'causing a collision');
  }
  sector(c, k, t) {
    const all = this.secBest ||= [null, null, null], pb = c.secBest[k] === null || t < c.secBest[k], top = all[k] === null || t < all[k];
    if (k === 0) c.secs = [null, null, null]; c.secs[k] = { t, c: c.dirty ? 'off' : top ? 'fl' : pb ? 'pb' : 'ok' }; if (!c.dirty) { if (pb) c.secBest[k] = t; if (top) all[k] = t; }
  }
  // seconds up or down on the player's best lap at this exact point of the track
  delta(c) { if (!c.ref || c.total < 0) return null; const L = this.track.length, x = (c.total - Math.floor(c.total / L) * L) / HB, m = Math.floor(x), a = c.ref[m], b = c.ref[m + 1]; return a === undefined ? null : c.lapT - (b === undefined ? a : a + (b - a) * (x - m)); }
  slip(c) {
    c.tow = 0;
    for (const o of this.cars) if (o !== c && !o.pit && !o.gone && !o.loose && !o.dead) { let g = o.s - c.s; if (g < -this.track.length / 2) g += this.track.length; if (g > 3 && g < 45 && Math.abs(o.d - c.d) < 2.4) c.tow = Math.max(c.tow, 1 - g / 45); }
  }
  advance(c, ds, dt) {
    const T = this.track, L = T.length, before = c.total; c.total += ds;
    if (this.phase === 'grid') return;
    c.lapT += dt;
    const rate = TYRES[c.tyre.c].wear * this.wearScale * (c.car.wear ?? 1) / L;
    const fresh = c.tyre.wear; c.tyre.wear = Math.min(1, fresh + Math.max(0, ds) * rate * (0.55 + 0.9 * (c.tyreWork || 0))); if (c.isPlayer) corners(c, dt, c.tyre.wear - fresh);
    if (c.total > (c.maxT ?? -1e9)) {
      const m0 = Math.floor((c.maxT ?? before) / HB), m1 = Math.floor(c.total / HB); for (let m = m0 + 1; m <= m1; m++) if (m >= 0) c.hist[m] = this.raceT; c.maxT = c.total;
    }
    if (c.isPlayer && !c.rail) {
      // drift score: angle x speed, paid out when the slide is gathered up cleanly
      const ang = Math.abs(c.beta || 0) * 57.3, d = c.drift ||= { on: false, pts: 0, t: 0, end: 0, best: 0 };
      if (ang > 11 && c.v > 13 && c.surf <= 1 && ang < 100) { d.on = true; d.end = 0; d.t += dt; d.ang = ang; d.pts += ang * c.v * dt * 0.42 * (1 + Math.min(2, d.t * 0.4)); if (c.dr > 0.3) c.battery = Math.min(1, c.battery + dt * 0.075); }
      else if (d.on) { d.end += dt; const lost = c.surf > 1 || c.wallHit > 1.5 || ang >= 100; if (lost || d.end > 0.45) { if (d.pts > 150) this.say('drift', { pts: lost ? 0 : Math.round(d.pts), lost }); if (!lost) { d.best = Math.max(d.best, Math.round(d.pts)); d.total = (d.total || 0) + Math.round(d.pts); } d.on = false; d.pts = d.t = 0; } }
      // track limits: three warnings in a race, then five seconds each time. Being pushed off does not count.
      const off = Math.abs(c.d) > HALF + 2.1; c.offT = off ? (c.offT || 0) + dt : 0; if (Math.abs(c.d) < HALF + 0.6) c.offSeen = false;
      if (off && c.offT > 0.15 && !c.offSeen && c.v > 15) {
        c.offSeen = true;
        if (this.t - (c.bumpT ?? -9) > 1.6) {
          c.dirty = true;
          if (c.total > 0 && this.mode === 'race' && !c.done) { c.warns = (c.warns || 0) + 1; if (c.warns <= 3) this.say('limits', { n: c.warns }); else this.penalty(c, 5, 'track limits'); } else if (c.total > 0) this.say('limits');
        }
      }
      const facing = Math.cos(c.h - Math.atan2(T.tz[c.i], T.tx[c.i])); c.wrongT = facing < -0.25 && c.v > 3 ? (c.wrongT || 0) + dt : 0; if (c.wrongT > 1.2) { c.wrongT = -4; this.say('wrong'); }
      // standing still: trying to move and failing means stuck, and so does sitting off the road or the wrong way round. Otherwise nobody has pressed the throttle yet
      if (c.v < 2.5) {
        const gas = c.throttle > 0.3, lost = Math.abs(c.d) > HALF + 2 || facing < 0.2; c.stuckT = gas && this.raceT > 4 ? (c.stuckT || 0) + dt : c.stuckT || 0; c.idleT = gas || c.brake > 0.3 ? 0 : (c.idleT || 0) + dt;
        if (c.stuckT > 3.5) { c.stuckT = -5; this.say('stuck'); } if (c.idleT > 2.5) { c.idleT = -5; this.say(lost ? 'stuck' : 'idle'); }
      } else c.stuckT = c.idleT = 0;
    }
    // three timed sectors, and the lap trace that the live delta is measured against
    if (c.total >= 0) {
      const dist = c.total - Math.floor(c.total / L) * L, k = Math.min(2, Math.floor(dist / L * 3)); c.trace ||= []; c.trace[Math.floor(dist / HB)] ??= c.lapT; if (c.isPlayer) { c.path ||= []; c.path[Math.floor(dist / STEP)] ??= [c.lapT, c.d]; }
      if (c.sec === undefined) { c.sec = k; c.split = 0; c.secs = [null, null, null]; c.secBest = [null, null, null]; }
      if (k === c.sec + 1) { this.sector(c, c.sec, c.lapT - c.split); c.split = c.lapT; } c.sec = k;
    }
    const lapA = Math.floor((c.lineT ?? before) / L), lapB = Math.floor(c.total / L);
    if (lapB > lapA) {
      const over = (c.total - lapB * L) / Math.max(c.v, 1);
      if (lapB >= 1) {
        const time = c.lapT - over; if (c.split > 0) this.sector(c, 2, time - c.split); c.split = 0; c.laps.push(time); c.last = time; c.lastDirty = c.dirty;
        const pb = !c.dirty && (c.best === null || time < c.best); if (pb) { c.best = time; if (!this.ghost) c.ref = c.trace; } c.trace = []; const path = c.path; c.path = [];
        const fl = !c.dirty && (!this.fast || time < this.fast.time); if (fl) this.fast = { time, car: c };
        if (!c.done) this.say('lap', { car: c, time, pb, fl, dirty: c.dirty, path });
      } else if (c.isPlayer && (this.mode === 'qualify' || this.mode === 'trial')) this.say('flying');
      c.lapT = over; c.dirty = false; c.lineT = c.total;
      if (this.mode === 'race' && lapB >= this.laps && !c.done) { c.done = true; c.finishT = this.raceT - over; if (c.isPlayer) this.release(c); }
      else if (this.mode === 'race' && c.isPlayer && lapB === this.laps - 1) this.say('final');
      if (this.mode === 'race' && !c.isPlayer && !c.done && ((c.tyre.wear > 0.72 && this.laps - lapB >= 2) || c.damage * 14 * (this.laps - lapB) > 26)) { c.wantPit = true; } // worn out, or losing more to damage than a stop would cost
    }
    if (c.lineT === undefined) c.lineT = c.total;
    // pit entry
    const ss = T.signed(c.i), pEntry = PIT.entry - 40;
    if (this.mode === 'race' && !this.rule && !c.pit && !c.done && !c.loose && ss > pEntry && ss < pEntry + 25 && (c.wantPit || (!c.isPlayer && this.wrongTyres(c)))) {
      c.wantPit = false; c.pit = { phase: 'entry' }; if (!c.isPlayer) { const k = this.sky.choose(c.nerve - 0.44).kind; c.nextTyre = k !== 'dry' ? k : this.laps - this.lapOf(c) > 4 ? 'medium' : 'soft'; }
      if (c.isPlayer) { c.rail = true; c.v = Math.max(5, c.vx); c.vd = c.vd || 0; this.say('pitIn'); }
      c.inPit = true;
    }
    if (c.inPit && !c.pit) { c.inPit = false; if (c.isPlayer) { c.rail = false; c.vx = c.v; c.vy = 0; c.r = 0; this.say('pitOut'); } }
  }
  drsRules(inp) {
    const T = this.track, L = T.length, soaked = this.sky.wet > 0.5 || this.sky.snow > 0.3; // no DRS on a wet or snowy road, as in the real rules
    for (const c of this.cars) {
      const z = T.inZone(c.s);
      if (this.phase === 'grid' || c.pit || c.done || c.loose || soaked || this.safety?.on || c.total < (this.safety?.noDrs ?? -1e9)) { c.drs = c.drsOk = false; c.drsNext = false; continue; }
      T.drs.forEach((d, i) => { // decide at the detection point
        let g = c.s - d.detect; if (g < -L / 2) g += L; const past = g >= 0 && g < 60;
        if (past && c.det !== i) { c.det = i; const a = this.ahead(c); c.drsNext = this.mode !== 'race' || (c.total > L * 0.4 && a && a.gap < 1); }
      });
      if (z < 0) { if (c.zone >= 0) c.det = -1; c.zone = -1; c.drsOk = c.drs = false; continue; }
      if (c.zone !== z) { c.zone = z; c.drsOk = !!c.drsNext; if (c.isPlayer && c.drsOk) this.say('drs'); }
      if (c.brake > 0.2 || (c.v < 20)) c.drs = false;
      else if (c.drsOk) c.drs = c.rail ? true : (inp.drs ? !c.drs : c.drs);
    }
    inp.drs = false;
  }
  // the flag for the player: yellow for trouble on the road ahead, blue when a car about to lap them is right behind, and the chequered one at the end
  watch() {
    const c = this.me, L = this.track.length, was = this.flag || null; let now = null, who = null; if (this.phase === 'grid' || this.mode === 'show') return; if (c.done && this.mode === 'race' && !c.out) now = 'check'; else if (this.safety?.on) now = ['last', 'in'].includes(this.safety.phase) ? 'ending' : 'safety'; else if (!c.done) for (const q of this.cars) { if (q === c || q.gone || q.pit || q.out && !q.dead) continue; const on = ((q.s - c.s) % L + L) % L, back = L - on, stopped = q.dead || q.loose || (q.v < 14 && this.raceT > 14); if (stopped && on > 4 && on < 460 && Math.abs(q.d) < HALF + 9) { now = 'yellow'; who = q; break; } if (this.mode === 'race' && !this.rule && back < 75 && q.total - c.total > L * 0.5) { now = 'blue'; who = q; } }
    if (now === was) return; this.flag = now; this.say('flag', { kind: now || (['yellow', 'safety', 'ending'].includes(was) ? 'green' : null), car: who });
  }
  // broadcast-style gap: how long ago did the car in front pass this spot
  gapBetween(front, back) {
    if (back.done && front.done) return back.finishT - front.finishT;
    const x = Math.max(0, back.maxT ?? back.total) / HB, m = Math.floor(x), a = front.hist[m], b = front.hist[m + 1];
    if (a === undefined) return Math.max(0, front.total - back.total) / Math.max(15, back.v);
    return Math.max(0, (this.raceT) - (b === undefined ? a : a + (b - a) * (x - m)));
  }
  ahead(c) { const i = this.order.indexOf(c); return i > 0 && !this.order[i - 1].out ? { car: this.order[i - 1], gap: this.gapBetween(this.order[i - 1], c) } : null; }
  behind(c) { const i = this.order.indexOf(c); return i < this.order.length - 1 && !this.order[i + 1].out ? { car: this.order[i + 1], gap: this.gapBetween(c, this.order[i + 1]) } : null; }
  sort() {
    if (this.rule) this.order.sort((a, b) => a.out && b.out ? b.outT - a.outT : a.out ? 1 : b.out ? -1 : b.total - a.total); else this.order.sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.out ? b.total - a.total : a.done && b.done ? a.finishT - b.finishT : a.done ? -1 : b.done ? 1 : b.total - a.total));
    this.order.forEach((c, i) => { if (c.pos && c.isPlayer && c.pos !== i + 1 && this.phase === 'race' && !c.done) this.say('pos', { from: c.pos, to: i + 1 }); c.pos = i + 1; });
  }
  contacts() {
    const cs = this.cars, off = [1.5, -1.5], R = 1.95;
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) {
      const A = cs[a], B = cs[b]; if (A.pit || B.pit || A.gone || B.gone || (A.dead && B.dead)) continue;
      const dx = B.x - A.x, dz = B.z - A.z; if (dx * dx + dz * dz > 32) continue;
      let deep = 0, nx, nz, la;
      for (const i of off) for (const j of off) {
        const ex = B.x + Math.cos(B.h) * j - A.x - Math.cos(A.h) * i, ez = B.z + Math.sin(B.h) * j - A.z - Math.sin(A.h) * i, q = Math.hypot(ex, ez);
        if (R - q > deep) { deep = R - q; nx = ex / (q || 1); nz = ez / (q || 1); la = [i, j]; }
      }
      if (!deep) continue;
      const vel = c => { const ch = Math.cos(c.h), sh = Math.sin(c.h); return c.rail ? [c.v * ch, c.v * sh] : [c.vx * ch - c.vy * sh, c.vx * sh + c.vy * ch]; };
      const va = vel(A), vb = vel(B), rel = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz; if (rel < -1.5) { A.bumpT = B.bumpT = this.t; this.blame(A, B, -rel); }
      this.shove(A, -nx, -nz, deep / 2, rel < 0 ? -rel * 0.58 : 0, la[0]); this.shove(B, nx, nz, deep / 2, rel < 0 ? -rel * 0.58 : 0, la[1]);
      if (rel < -1.5) { const hit = -rel; if (A.isPlayer || B.isPlayer) this.say('contact', { hit }); for (const [c, o, lever] of [[A, B, la[0]], [B, A, la[1]]]) { c.damage = clamp(c.damage + Math.max(0, hit - 2.5) * (c.isPlayer ? 0.011 : 0.005), 0, 1); const w = c === A ? 1 : -1, side = w * (-nx * Math.sin(c.h) + nz * Math.cos(c.h)); if (hit > 2.8 && !c.done) this.hurt(c, (lever > 0 ? 0 : 2) + (side > 0 ? 1 : 0), (hit - 2.8) * (lever > 0 ? 0.034 : 0.024), Math.abs(side)); } }
    }
    // a sideways blow to one end of the car, or a very hard one anywhere, takes it out of the driver's hands
    if (this.phase !== 'grid') for (const c of cs) if (c.knock) { if (c.rail && !c.isPlayer && (Math.abs(c.jolt) > 0.3 || c.knock > 7.5)) lose(c, this, clamp(c.jolt * 3.2, -3, 3) || (this.rnd() < 0.5 ? 0.8 : -0.8), 'contact'); c.jolt = c.knock = 0; }
  }
  // a blow to one corner of a car, which may break something off
  hurt(c, corner, much, side) { const gone = wound(c, corner, much, side); if (gone) this.say('part', { car: c, gone }); }
  shove(c, nx, nz, push, dv, lever) {
    const T = this.track; if (c.dead) return;
    if (c.rail) {
      if (!c.isPlayer) { const fy = -nx * Math.sin(c.h) + nz * Math.cos(c.h); c.jolt = (c.jolt || 0) + clamp(fy * dv * lever * 0.12, -0.9, 0.9); c.knock = Math.max(c.knock || 0, dv); }
      const tx = T.tx[c.i], tz = T.tz[c.i], fs = nx * tx + nz * tz, fd = -nx * tz + nz * tx;
      c.s = (c.s + fs * push + T.length) % T.length; c.total += fs * push; c.d += fd * push; c.v = Math.max(0, c.v + fs * dv); c.vd = (c.vd || 0) + fd * dv; place(c, T, 0, false);
    } else {
      c.x += nx * push; c.z += nz * push; const ch = Math.cos(c.h), sh = Math.sin(c.h), fx = nx * ch + nz * sh, fy = -nx * sh + nz * ch;
      c.vx += fx * dv; c.vy += fy * dv; c.r += clamp(fy * dv * lever * 0.12, -0.9, 0.9);
    }
  }
  reset() { // put the player back on the racing line
    const c = this.me; if (c.rail || this.phase === 'grid') return;
    c.d = this.track.lerpAt(this.track.line, c.s); c.v = c.vx = 12; c.vy = c.r = c.vd = 0; place(c, this.track, 0, true); this.say('reset');
  }
  results() {
    if (this.rule) return this.order.map((c, i) => ({ car: c, out: c.out ? c.outT : null, best: c.best, pos: i + 1, gained: c.start - i, pen: 0, stops: 0 }));
    // penalties not served in the pits are added on; cars still running get a projected finish
    const L = this.track.length, run = c => c.done ? c.finishT : this.raceT + (this.laps * L - c.total) / Math.max(40, c.total / Math.max(1, this.raceT));
    return this.cars.map(c => ({ car: c, road: run(c), pen: c.pen || 0, time: run(c) + (c.pen || 0), best: c.best, stops: c.stops, out: c.retired || null, lap: c.outLap })).sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.out ? b.car.total - a.car.total : a.time - b.time)).map((r, i) => ({ ...r, pos: i + 1, gained: r.car.start + 1 - (i + 1) }));
  }
}

// Solo flying laps for the rivals, run through the same simulation.
export function rivalTimes(track, o) {
  const r = new Race(track, { ...o, mode: 'race', laps: 1 }), out = [];
  for (const c of r.cars) {
    if (c.isPlayer) continue;
    const solo = { track, cars: [c], phase: 'run', rnd: r.rnd, lapOf: () => 0 };
    Object.assign(c, { s: track.length - 330, d: 0, v: 50, tyre: { c: r.sky.wetTyres ? 'wet' : 'soft', wear: 0.05 }, battery: 0.6 });
    let t = 0, timing = false, last = c.s;
    for (let n = 0; n < 60 * 200; n++) {
      const z = track.inZone(c.s); c.drs = z >= 0; stepRail(c, 1 / 60, solo); gearbox(c, 1 / 60); heatTyre(c, 1 / 60);
      if (last > track.length * 0.9 && c.s < track.length * 0.1) { if (timing) break; timing = true; t = 0; } last = c.s; if (timing) t += 1 / 60;
    }
    out.push({ code: c.code, name: c.name, team: c.team, time: t + (o.typical ? 0.14 : (r.rnd() - 0.3) * 0.7) });
  }
  return out.sort((a, b) => a.time - b.time);
}

// Drives the real physics model; used by the tests and the ?auto=1 demo.
export function autopilot(c, race, inp, pace = 0.93) {
  const T = race.track, look = 7 + c.v * 0.28, p = T.pose(c.s + look, T.lerpAt(T.line, c.s + look));
  let e = Math.atan2(p.z - c.z, p.x - c.x) - c.h; e = Math.atan2(Math.sin(e), Math.cos(e));
  const need = 2 * Math.sin(e) / look * 3.4; // curvature to steer angle
  const lim = maxSteer(c.v, CAR.mu * gripOf(c)) + 0.013;
  inp.steer = clamp(need * 1.15 / lim, -1, 1);
  const V = T.vAt(c.s + c.v * 0.12, gripOf(c)) * pace * (1 - 0.1 * c.damage);
  inp.throttle = c.v < V ? (race.tc || c.v > 60 ? 1 : 0.55) : 0; inp.brake = c.v > V + 1 ? clamp((c.v - V) / 4, 0.2, 1) : 0; inp.boost = c.battery > 0.3 && c.v > 50; if (c.drsOk && !c.drs) inp.drs = true;
}
