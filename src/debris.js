import * as THREE from 'three';
import { pieceOf } from './carmodel.js';
import { BITS } from './breakage.js';
import { clamp } from './spec.js';
// Parts that have come off a car: they tumble, bounce, slide to a stop and are cleared away after a while. A car that drives into one kicks it aside.
const MOST = 18, LIES = 26, V3 = THREE.Vector3, AX = new V3(), DQ = new THREE.Quaternion(), AT = {};
export class Debris {
  constructor(scene) { this.scene = scene; this.list = []; }
  clear() { for (const q of this.list) this.scene.remove(q.root); this.list.length = 0; }
  // gone: the parts that have just left this car; vel: how fast the car is moving, in the world; i: where on the circuit
  shed(view, gone, vel, i) {
    view.root.updateMatrixWorld(true); for (const bit of BITS) if (gone & bit) {
      const k = pieceOf(view.team, bit), root = new THREE.Group(), at = new V3(...k.mid).applyMatrix4(view.root.matrixWorld), out = new V3(k.mid[0] > 0 ? 1.2 : -1.5, 0, Math.sign(k.mid[2]) * 2.6).applyQuaternion(view.root.quaternion), f = 0.55 + Math.random() * 0.3; for (const [geo, x, y, z] of k.meshes) { const m = new THREE.Mesh(geo, k.skin); m.position.set(x - k.mid[0], y - k.mid[1], z - k.mid[2]); m.castShadow = m.receiveShadow = true; root.add(m); }
      root.position.copy(at); root.quaternion.copy(view.root.quaternion); this.scene.add(root); this.list.push({ root, i, r: k.size, t: 0, still: 0, v: new V3(vel.x * f + out.x + (Math.random() - 0.5) * 3, 2 + Math.random() * 3.4, vel.z * f + out.z + (Math.random() - 0.5) * 3), w: new V3((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 15) }); if (this.list.length > MOST) this.scene.remove(this.list.shift().root);
    }
  }
  // ground(x, z): height of the land beyond the walls; cars: the views of every car, which may run into a part
  step(dt, T, ground, cars) {
    if (!this.list.length || !dt) return; for (const q of this.list) {
      const p = q.root.position; q.t += dt; if (q.still < 0.4) {
        q.v.y -= 9.8 * dt; const drag = Math.exp(-dt * 0.5); q.v.x *= drag; q.v.z *= drag; p.addScaledVector(q.v, dt); const w = q.w.length(); if (w > 0.01) q.root.quaternion.premultiply(DQ.setFromAxisAngle(AX.copy(q.w).divideScalar(w), w * dt));
        T.project(p.x, p.z, q.i, AT); const i = q.i = AT.i, wall = AT.d < 0 ? T.wl[i] : T.wr[i], inside = Math.abs(AT.d) < wall + 1.5, road = T.lerpAt(T.y, AT.s); if (inside && Math.abs(AT.d) > wall - 0.15 && p.y < road + 1.1) { const sg = Math.sign(AT.d), nx = T.tz[i] * sg, nz = -T.tx[i] * sg, into = q.v.x * nx + q.v.z * nz, back = Math.abs(AT.d) - wall + 0.15; p.x += nx * back; p.z += nz * back; if (into < 0) { q.v.x -= 1.4 * into * nx; q.v.z -= 1.4 * into * nz; } }
        const lie = (inside ? road : ground(p.x, p.z)) + 0.03 + q.r * 0.16; if (p.y < lie) { p.y = lie; if (q.v.y < 0) q.v.y *= q.v.y < -1 ? -0.34 : 0; const rub = Math.exp(-dt * 2.6); q.v.x *= rub; q.v.z *= rub; const slow = Math.exp(-dt * (3 + 5 / (0.4 + q.v.length()))); q.w.multiplyScalar(slow); if (Math.hypot(q.v.x, q.v.z) < 0.5 && Math.abs(q.v.y) < 0.4) q.still += dt; }
      }
      for (const v of cars) { const o = v.root.position, dx = p.x - o.x, dz = p.z - o.z; if (q.t > 0.8 && Math.abs(v.speed) > 6 && dx * dx + dz * dz < 5.5 && p.y - o.y < 0.8) { const s = clamp(Math.abs(v.speed) * 0.35, 3, 16), l = Math.hypot(dx, dz) || 1, h = -v.root.rotation.y; q.still = 0; q.v.set(Math.cos(h) * s + dx / l * 3, 1.5 + Math.random() * 2.5, Math.sin(h) * s + dz / l * 3); q.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16); } }
      if (q.t > LIES) q.root.scale.setScalar(Math.max(0.001, 1 - (q.t - LIES) * 2));
    }
    while (this.list.length && this.list[0].t > LIES + 0.5) this.scene.remove(this.list.shift().root);
  }
}
