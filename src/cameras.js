import * as THREE from 'three';
import { PIT, bridgeSpots } from './track.js';
import { clamp, lerp, smooth } from './spec.js';
const V3 = THREE.Vector3;
// a smoothed line above the road, the way a helicopter would follow it
const smoothAt = (T, s, r, out) => { let x = 0, y = 0, z = 0; for (let k = -4; k <= 4; k++) { const p = T.pose(s + k * r / 4, 0, Q); x += p.x / 9; y += p.y / 9; z += p.z / 9; } return out.set(x, y, z); }, Q = {};
export const CAMS = ['Chase', 'Cockpit', 'Nose', 'T-cam', 'TV broadcast'];

// Trackside positions for the broadcast director: towers behind the wall, low cameras by the kerbs, and a helicopter.
export function tvSpots(T) {
  // beside a harbour the cameras stand on the town side and show more of the picture, with the boats behind the cars
  const H = T.def.harbour, back = T.def.reverse, sea = s => { const o = back ? T.length - s : s; if (T.def.views) return T.def.views.find(([a, b]) => o > a && o < b)?.[2] || 0; return !!H && o > H.along[0] + 30 && o < H.along[1] - 40 && !(o > H.stands[0] - 40 && o < H.stands[1] + 30); };
  const L = T.length, n = T.n, out = [], kinds = ['tower', 'low', 'tower', 'tower', 'heli', 'low', 'tower'];
  for (let at = 130, q = 0; at < L - 60; at += 196, q++) {
    // a bridge just in front of a camera would hide the cars, so stand further on and look under it
    let s = at; if (sea(at)) for (const b of bridgeSpots(T)) if (s > b - 14 && s < b + 70) s = b + 80;
    const i = Math.round(s / T.ds) % n; let k = 0; for (let j = -20; j <= 20; j++) k += T.k[(i + j + n) % n] / 41;
    const kind = kinds[q % kinds.length], ss = T.signed(i), pit = ss > PIT.entry - 90 && ss < PIT.exit + 60;
    let sd = Math.abs(k) > 0.0016 ? -Math.sign(k) : q % 2 ? 1 : -1; if (pit) sd = -1; const view = sea(s); if (view) sd = (back ? 1 : -1) * (view === 1 ? -1 : 1); // outside of the bend; never on the pit side
    const wall = sd < 0 ? T.wl[i] : T.wr[i], d = kind === 'tower' ? sd * (wall + 2.2) : kind === 'low' ? sd * Math.min(wall - 1.2, 8.9) : sd * 46, p = T.pose(s, d);
    out.push({ s, kind, sd, view, x: p.x, z: p.z, y: p.y + (kind === 'tower' ? (view ? 9.6 : 7.6) : kind === 'low' ? 0.62 : 27) });
  }
  out.forEach((q, i) => { const a = out[(i + out.length - 1) % out.length].s, w = i ? 0 : L; q.from = ((a - w + q.s) / 2 + 28 + L) % L; });
  return out;
}
export const spotAt = (spots, s) => { let i = spots.length - 1; for (let k = 0; k < spots.length; k++) { const a = spots[k].from, b = spots[(k + 1) % spots.length].from; if (a < b ? s >= a && s < b : s >= a || s < b) { i = k; break; } } return i; };

export class CameraRig {
  track(T) { this.T = T; this.spots = tvSpots(T); this.spot = null; this.snap = true; }
  constructor(T) { this.track(T); this.mode = 0; this.shake = 0; this.off = new V3(); this.aim = new V3(); this.vel = new V3(); this.fov = 60; this.ch = 0; this.snap = true; this.back = false; this.f = new V3(); }
  get name() { return CAMS[this.mode]; }
  // where the picture is being taken from: 'play' follows the chosen view, 'finish' hands over to the broadcast director,
  // 'tour' flies round the circuit behind the menu, and this.shot, when set, is a cinematic camera
  update(cam, v, c, dt, t, stage) {
    const p = v.root.position, h = -v.root.rotation.y, spd = clamp(c.v / 90, 0, 1), snap = this.snap; this.snap = false; this.focus = null; let fov = 60, blur = 0, near = 0.15, cut = snap;
    const rough = c.surf === 1 ? 0.35 : c.surf >= 2 ? clamp(c.v / 25, 0, 1) * 0.8 : 0; this.shake = Math.max(this.shake * Math.exp(-dt * 6), rough); if (c.wallHit > 1) this.shake = Math.min(2.5, 0.6 + c.wallHit * 0.1);
    const j = this.shake + spd * spd * 0.1, sx = (Math.sin(t * 71) + Math.sin(t * 113 + 1)) * j, sy = (Math.sin(t * 83 + 2) + Math.sin(t * 131)) * j, was = cam.position.clone(), C = Math.cos(h), S = Math.sin(h);
    if (this.shot) stage = 'shot'; this.tv = stage === 'finish' || stage === 'shot' || stage === 'tour' || (stage === 'play' && this.mode === 4); this.onboard = stage === 'play' && this.mode > 0 && this.mode < 4 && !this.back; this.inside = this.onboard && this.mode === 1; cam.up.set(0, 1, 0);
    if (stage === 'menu') { // only used by the developer pages now
      const narrow = cam.aspect < 1, a = 0.62 + Math.sin(t * 0.09) * 0.55, R = narrow ? 13 : 8.3, w = cam.aspect; cam.position.set(p.x + Math.cos(h + a) * R, p.y + 1.25 + Math.sin(t * 0.07) * 0.35, p.z + Math.sin(h + a) * R); fov = 38; cam.lookAt(p.x, p.y + 0.5, p.z);
      if (narrow) cam.setViewOffset(1000 * w, 1000, 0, 250, 1000 * w, 1000); else cam.setViewOffset(1000 * w, 1000, -118 * w, 165, 1000 * w, 1000);
    } else if (stage !== 'tour' && cam.view?.enabled) cam.clearViewOffset();
    if (stage === 'shot') { const q = this.shot(cam, c); fov = q.fov; this.fov = fov; this.focus = q.look; }
    else if (stage === 'tour') {
      const w = cam.aspect, narrow = w < 1, s = this.tour = ((this.tour ?? this.T.length * 0.12) + dt * 46) % this.T.length; const city = this.T.def.theme === 'city'; smoothAt(this.T, s, city ? 34 : 110, cam.position); cam.position.y += (city ? 36 : 30) + 5 * Math.sin(t * 0.13); this.focus = smoothAt(this.T, s + 120, city ? 80 : 60, this.aim); const G = this.T.def.gaze; if (G) { const o = this.T.def.reverse ? this.T.length - s : s, k = smooth(G[2], G[2] + 260, o) * (1 - smooth(G[3] - 260, G[3], o)); if (k > 0) { const [x, z] = this.T.toWorld(G[0], G[1]), y = this.aim.y; this.aim.lerp(this.f.set(x, y, z), 0.72 * k); cam.position.y += 9 * k; } } cam.lookAt(this.aim); fov = 58; if (narrow) cam.setViewOffset(1000 * w, 1000, 0, 250, 1000 * w, 1000); else cam.setViewOffset(1000 * w, 1000, -165 * w, 0, 1000 * w, 1000);
    } else if (this.tv) {
      const i = spotAt(this.spots, c.s), q = this.spots[i]; if (i !== this.spot) { this.spot = i; cut = true; } const heli = q.kind === 'heli', drift = heli ? t * 0.6 : 0;
      const T = this.T, tgt = this.f.set(p.x + C * (heli ? 6 : 0.4), p.y + 0.5, p.z + S * (heli ? 6 : 0.4)); if (cut) this.aim.copy(tgt); else this.aim.lerp(tgt, 1 - Math.exp(-dt * (heli ? 5 : 16)));
      cam.position.set(q.x, q.y, q.z); if (heli) { cam.position.x += Math.sin(drift) * 3; cam.position.y += Math.sin(t * 0.8) * 0.8; cam.position.z += Math.cos(drift) * 3; } if (heli) { const o = T.pose(c.s - 46, (q.view ? q.sd : -Math.sign(T.wl[c.i] - T.wr[c.i] || 1)) * 26); cam.position.x = lerp(cam.position.x, o.x, 0.7); cam.position.z = lerp(cam.position.z, o.z, 0.7); cam.position.y = lerp(cam.position.y, o.y + 25, 0.7); }
      const dist = cam.position.distanceTo(tgt), wob = 0.0016 * dist; cam.lookAt(this.aim.x + Math.sin(t * 1.7) * wob, this.aim.y + Math.sin(t * 2.3 + 1) * wob * 0.6, this.aim.z + Math.cos(t * 1.9) * wob);
      fov = clamp(2 * Math.atan((heli ? (q.view ? 17 : 13) : q.kind === 'low' ? (q.view ? 7 : 5.4) : q.view ? 9.5 : 4.6) / Math.max(4, dist)) * 57.3, 5.5, q.kind === 'low' ? 62 : 48);
    } else if (stage === 'play' && this.back) { cam.position.set(p.x + C * 4.4, p.y + 1.55, p.z + S * 4.4); cam.lookAt(p.x - C * 12, p.y + 0.5, p.z - S * 12); fov = 64; }
    else if (stage === 'play' && this.mode === 0) {
      // chase: swings with the direction of travel and is pushed around by the G-forces
      const slide = Math.atan2(c.vy || 0, Math.max(8, c.vx || c.v)) * (0.55 + 0.3 * (c.dr || 0)), want = h + slide; if (cut) { this.ch = want; this.off.set(0, 0, 0); } let e = want - this.ch; e = Math.atan2(Math.sin(e), Math.cos(e)); this.ch += e * (1 - Math.exp(-dt * 7.5));
      const k = 1 - Math.exp(-dt * 4); this.off.x = lerp(this.off.x, clamp((c.ax || 0) * -0.014, -0.35, 0.75), k); this.off.z = lerp(this.off.z, clamp((c.latG || 0) * -0.009, -0.45, 0.45), k); this.off.y = lerp(this.off.y, c.sus ? c.sus.z * 0.6 : 0, 1 - Math.exp(-dt * 14));
      const D = 5.15 - this.off.x + spd * 0.45, cx = Math.cos(this.ch), cz = Math.sin(this.ch), sl = c.slopeAlong || 0; cam.position.set(p.x - cx * D - cz * this.off.z + sx * 0.008, p.y + 1.72 + this.off.y - sl * D * 0.8 + sy * 0.008, p.z - cz * D + cx * this.off.z); cam.lookAt(p.x + cx * 7, p.y + 0.72 + sl * 7, p.z + cz * 7); cam.rotateZ((c.latG || 0) * 0.0006);
      fov = 54 + spd * spd * 17 + (c.boosting ? 2.5 : 0); blur = spd ** 3 * 0.12;
    } else if (stage === 'play') {
      // fixed to the car, so the suspension moves the picture; the driver's head also leans with the G-forces
      const [lx, ly, drop, turn, f0, nr] = [null, [0.07, 0.878, 0.72, 9, 64, 0.05], [1.3, 0.86, 0.95, 2.5, 64, 0.05], [-0.13, 1.2, 1.35, 3, 60, 0.03]][this.mode], ck = this.mode === 1, k = 1 - Math.exp(-dt * 9), m = v.body.matrixWorld; near = nr;
      this.hx = lerp(this.hx || 0, ck ? clamp((c.ax || 0) * -0.0011, -0.03, 0.06) : 0, k); this.hz = lerp(this.hz || 0, ck ? clamp((c.latG || 0) * -0.0011, -0.05, 0.05) : 0, k);
      cam.position.set(lx + this.hx, ly + sy * 0.0018, this.hz + sx * 0.0012).applyMatrix4(m); this.f.set(lx + 12, ly - drop + (ck ? (c.ax || 0) * 0.004 : 0), clamp((c.steer || 0) * turn, -2.4, 2.4) + sx * 0.008).applyMatrix4(m); cam.up.applyAxisAngle(new V3(C, 0, S), (c.latG || 0) * (ck ? 0.0008 : 0.0002)); cam.lookAt(this.f); fov = f0 + spd * spd * 11; blur = spd ** 3 * 0.075;
    }
    if (cut) this.fov = fov; this.fov = lerp(this.fov, fov, 1 - Math.exp(-dt * (this.tv ? 7 : 5))); cam.fov = Math.min(100, this.fov * (cam.aspect < 1 && !this.tv ? 1.25 : 1)); cam.near = near; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // speed of the microphone, for the Doppler effect: it rides along with the car except on trackside cameras
    if (cut || this.tv || stage === 'menu') this.vel.set(0, 0, 0); else if (dt > 0) this.vel.copy(cam.position).sub(was).divideScalar(dt).clampLength(0, 110); return { blur, cut };
  }
}
export { smooth };
