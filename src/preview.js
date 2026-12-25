import { Race, autopilot } from './race.js';
import { TYRES } from './spec.js';
const DT = 1 / 120;
// A car on a flying lap that is heard but not seen, so the Sound panel can be judged by ear. It runs the real race physics.
export class Preview {
  constructor(T, snd) { this.T = T; this.snd = snd; this.on = false; this.view = { position: { x: 0, y: 0, z: 0 }, matrixWorld: { elements: new Float32Array(16) } }; this.rig = { vel: { x: 0, z: 0 }, tv: false, inside: false, onboard: false, mode: 0 }; this.inp = { steer: 0, throttle: 0, brake: 0 }; }
  // cam: the player's own camera, because a cockpit and a chase camera sound different
  start(cam) { this.race = new Race(this.T, { mode: 'qualify', team: 0, tyre: Object.keys(TYRES)[0], seed: 1 }); this.acc = this.skid = 0; this.on = true; Object.assign(this.rig, { inside: cam === 1, onboard: cam > 0 && cam < 4, mode: cam === 4 ? 0 : cam }); }
  stop() { this.on = false; this.race = null; }
  get car() { return this.race.me; }
  update(dt) {
    const c = this.car, T = this.T, p = this.view.position, e = this.view.matrixWorld.elements; this.acc += Math.min(dt, 0.1); while (this.acc >= DT) { this.acc -= DT; autopilot(c, this.race, this.inp, 0.92); this.race.step(DT, this.inp); this.race.events.length = 0; } c.tyre.wear = Math.min(c.tyre.wear, 0.3); if (this.race.phase !== 'run') this.start(this.rig.mode);
    const C = Math.cos(c.h), S = Math.sin(c.h), back = this.rig.onboard ? 0 : 6.5; p.x = c.x - C * back; p.z = c.z - S * back; p.y = T.lerpAt(T.y, c.s) + 2; e[0] = -S; e[2] = C; this.rig.vel.x = C * c.v; this.rig.vel.z = S * c.v;
    const slide = c.slide; if (this.skid > 0) { this.skid -= dt; c.slide = Math.max(slide || 0, 0.75); } this.snd.update(c, this.race.cars, this.view, this.rig, 0.25, 'play', dt || 0.016); c.slide = slide;
  }
}
