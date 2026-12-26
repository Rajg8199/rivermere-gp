import * as THREE from 'three';
import { Kit, tube, skin, patch, grid } from './shape.js';
import { FX, RX, WR, pieceOf } from './carmodel.js';
import { TEAMS, clamp, lerp, smooth } from './spec.js';
import { stopAt, boxAt, BOXD } from './pitstop.js';
import { weatherize } from './sky.js';
// The pit crew: seventeen people for each stop. Every one is made of ten jointed pieces, and hands and feet are placed first; elbows and knees then bend to reach them.
const V3 = THREE.Vector3, N = 17, STANDS = 2, M = new THREE.Matrix4(), W = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), U = new V3(), H = new V3(), K = new V3(), C = new THREE.Color(), O = {};
const THIGH = 0.44, SHIN = 0.43, UPPER = 0.29, FORE = 0.26;
// the pieces hang down from their joint; white takes the colour of the suit, dark parts stay dark
function pieces() {
  const SUIT = '#ffffff', TRIM = '#4a4d52', DARK = '#17181b', F = [0.85, 0, 0, 0], ring = (y, w, d, z = 0, n = 10) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [Math.cos(a) * w, y, z + Math.sin(a) * d]; }), part = (rows, nu, colour, k = new Kit()) => k.add(skin(rows.map(r => ring(...r)), nu, 10, { cap0: [0, 1, 0], cap1: [0, -1, 0] }), colour, F), out = {};
  { const k = part([[0.52, 0.06, 0.06], [0.47, 0.12, 0.08], [0.42, 0.19, 0.105], [0.3, 0.195, 0.125], [0.14, 0.165, 0.115], [0.02, 0.165, 0.12], [-0.06, 0.16, 0.12]], 14, SUIT); part([[0.3, 0.1985, 0.1285], [0.22, 0.186, 0.124]], 3, TRIM, k); part([[0.03, 0.169, 0.124], [-0.012, 0.169, 0.124]], 2, DARK, k); out.torso = k; }
  { const k = part([[0.16, 0.05, 0.06], [0.14, 0.1, 0.118], [0.07, 0.128, 0.148], [-0.02, 0.13, 0.15], [-0.09, 0.115, 0.135, 0.01], [-0.13, 0.08, 0.1, 0.02]], 12, SUIT); k.add(grid(patch([0.05, 0.005, -0.035].map(y => Array.from({ length: 7 }, (_, i) => { const a = 0.45 + i / 6 * 2.24; return [Math.cos(a) * 0.134, y, Math.sin(a) * 0.155]; })), 3, 8), { out: p => [p[0], 0, p[2]] }), '#0a0c10', [0.1, 0.4, 0, 0]); out.head = k; }
  out.upper = part([[0.05, 0.05, 0.055], [0, 0.066, 0.07], [-0.12, 0.057, 0.06], [-UPPER, 0.046, 0.049]], 6, SUIT); { const k = part([[0.02, 0.046, 0.048], [-0.1, 0.05, 0.052], [-FORE + 0.02, 0.037, 0.04]], 5, SUIT); part([[-FORE + 0.03, 0.042, 0.044], [-FORE - 0.04, 0.045, 0.05], [-FORE - 0.1, 0.03, 0.036]], 4, DARK, k); out.fore = k; }
  out.thigh = part([[0.06, 0.075, 0.085], [0, 0.095, 0.105], [-0.2, 0.083, 0.09], [-THIGH, 0.062, 0.068]], 7, SUIT); { const k = part([[0.03, 0.062, 0.068], [-0.12, 0.062, 0.07], [-SHIN + 0.08, 0.045, 0.05]], 6, SUIT); k.add(tube([[0, -SHIN + 0.07, -0.02], [0, -SHIN + 0.015, 0.01], [0, -SHIN - 0.005, 0.1], [0, -SHIN - 0.01, 0.16]], t => [0.052 - 0.016 * t, 0.05], { n: 6, m: 8, lay: [0, 1, 0] }), DARK, F); out.shin = k; }
  for (const k in out) { const g = out[k].build(), a = g.attributes.color, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = (a.array[i * 4 + j] / 255) ** 2.2; g.deleteAttribute('fin'); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); out[k] = g; } return out;
}
export class Crew {
  constructor(scene, wheels) {
    this.scene = scene; this.wheels = wheels; this.stands = Array.from({ length: STANDS }, () => ({ team: -1, on: 0, at: new THREE.Matrix4(), goal: new THREE.Matrix4(), p: null, since: 9 })); this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
  }
  prepare() { if (!this.ready) this.build(); }
  build() {
    const m = weatherize(new THREE.MeshStandardMaterial({ name: 'crew', vertexColors: true, roughness: 0.85, envMapIntensity: 0.8 }), 'plain'), steel = weatherize(new THREE.MeshStandardMaterial({ name: 'jacks', vertexColors: true, roughness: 0.45, metalness: 0.4 }), 'plain'), mk = (g, n, mat = m) => { const o = new THREE.InstancedMesh(g, mat, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.root.add(o); return o; }, P = pieces(), n = N * STANDS; C.set('#fff');
    this.mesh = { torso: mk(P.torso, n), head: mk(P.head, n), upper: mk(P.upper, n * 2), fore: mk(P.fore, n * 2), thigh: mk(P.thigh, n * 2), shin: mk(P.shin, n * 2) }; for (const k in this.mesh) for (let i = 0; i < this.mesh[k].instanceMatrix.count; i++) this.mesh[k].setColorAt(i, C);
    const tool = (list) => { const k = new Kit(); for (const [g, c] of list) k.add(g, c, [0.5, 0, 0, 0]); const g = k.build(), a = g.attributes.color, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = (a.array[i * 4 + j] / 255) ** 2.2; g.deleteAttribute('fin'); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }, bar = (a, b, r) => tube([a, b], [r, r], { n: 1, m: 8, lay: Math.abs(b[1] - a[1]) > 0.5 * Math.hypot(b[0] - a[0], b[2] - a[2]) ? [1, 0, 0] : [0, 1, 0], smoothPath: false });
    // the jack: a long handle on two small wheels, with a fork that goes under the car. The gun: a body, a socket and a grip
    this.jack = mk(tool([[bar([0, 0.1, 0], [0.95, 0.72, 0], 0.022), '#c8ccd0'], [bar([0.95, 0.72, -0.24], [0.95, 0.72, 0.24], 0.02), '#22252a'], [bar([0, 0.09, 0], [-0.62, 0.07, 0], 0.035), '#d23b2a'], [bar([-0.5, 0.075, -0.2], [-0.5, 0.075, 0.2], 0.03), '#d23b2a'], [bar([0, 0.07, -0.16], [0, 0.07, 0.16], 0.07), '#22252a']]), STANDS * 2, steel); this.gun = mk(tool([[bar([0, 0, 0], [0, 0, 0.3], 0.052), '#2b2f35'], [bar([0, 0, -0.1], [0, 0, 0], 0.034), '#c8ccd0'], [bar([0, 0, 0.2], [0, -0.17, 0.23], 0.026), '#c23327']]), STANDS * 4, steel); for (const o of [this.jack, this.gun]) for (let i = 0; i < o.instanceMatrix.count; i++) o.setColorAt(i, C); /* white: with a colour of their own they are drawn by the same program as the people */ this.ready = true;
  }
  clear() { for (const s of this.stands) { s.team = s.wingOf = -1; s.on = 0; s.p = null; if (s.wing) s.wing.visible = false; } this.root.visible = false; }
  // a spare front wing in the colours of the team
  spareWing(s) { if (s.wingOf !== s.team) { s.wingOf = s.team; if (s.wing) this.root.remove(s.wing); const g = s.wing = new THREE.Group(); g.matrixAutoUpdate = false; for (const bit of [1, 2, 4, 8]) { const k = pieceOf(s.team, bit); for (const [geo] of k.meshes) { const m = new THREE.Mesh(geo, k.skin); m.castShadow = m.receiveShadow = true; g.add(m); } } this.root.add(g); } return s.wing; }
  // which boxes need people: the player's first, then whichever stop is closest to the camera
  choose(cars, views, T, cam) {
    const L = T.length, want = []; cars.forEach((c, i) => { if (!c.pit || c.gone) return; const box = (boxAt(c.team) + L) % L; let g = box - c.s; if (g > L / 2) g -= L; if (g < -L / 2) g += L; if (c.pit.phase !== 'stop' && (g < 2 || g > 210)) return; const p = views[i].root.position; want.push({ c, v: views[i], g, rank: (c.isPlayer ? -1e6 : 0) + p.distanceTo(cam) }); });
    want.sort((a, b) => a.rank - b.rank); for (const s of this.stands) { s.now = want.find(w => w.c.team === s.team) || null; if (s.now) want.splice(want.indexOf(s.now), 1); } for (const w of want) { const s = this.stands.find(q => !q.now && (q.team < 0 || q.on < 0.02)); if (!s || w.rank > 260) continue; s.team = w.c.team; s.now = w; s.on = 0; s.p = null; s.since = 9; this.place(s, T); s.at.copy(s.goal); }
  }
  // the spot on the ground where the car will stand
  place(s, T) { const p = T.pose((boxAt(s.team) - 0.55 + T.length) % T.length, BOXD, O); s.goal.makeRotationY(-Math.atan2(p.tz, p.tx)).setPosition(p.x, p.y + 0.012, p.z); }
  update(dt, cars, views, T, cam) {
    if (!cars.some(c => c.pit) && this.stands.every(s => s.team < 0) && !this.root.visible) return; this.prepare(); for (const v of views) { v.jack = 0; v.naked = 0; } this.choose(cars, views, T, cam); let live = false; for (const k in this.mesh) this.mesh[k].count = 0; this.jack.count = this.gun.count = 0;
    for (const s of this.stands) {
      if (s.team < 0) continue; const w = s.now, c = w?.c, stopped = c?.pit?.phase === 'stop' && c.pit.total; if (w) { s.on = Math.min(1, s.on + dt / 2.4); s.since = 0; } else { s.since += dt; if (s.since > 1.4) s.on = Math.max(0, s.on - dt / 3); } if (s.on <= 0 && !w) { s.team = -1; s.p = null; s.hurt = false; if (s.wing) s.wing.visible = false; continue; } live = true;
      if (stopped) { const v = w.v; M.copy(v.root.matrixWorld); s.goal.copy(M); const e = s.at.elements, g = s.goal.elements, k = 1 - Math.exp(-dt * 16); for (let i = 0; i < 16; i++) e[i] = lerp(e[i], g[i], k); if (!s.p) s.hurt = !!(c.lost & 15); s.p = stopAt(c.pit, s.hurt); s.fit = c.nextTyre; s.was = c.tyre.c; s.worn = c.tyre.wear; } else if (!w || s.p) { if (s.p && s.p.left > 0) s.p = { ...s.p, left: 0, jack: 0, go: 1 }; }
      this.act(s, w, stopped, dt);
    }
    this.root.visible = live; if (!live) return; for (const o of [...Object.values(this.mesh), this.jack, this.gun]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
  // everybody's place and job. x forwards along the car, z to its right
  act(s, w, stopped, dt) {
    const q = s.p, on = smooth(0, 1, s.on), v = stopped ? w.v : null, t = (this.t = (this.t || 0) + dt), tm = TEAMS[s.team], suit = C.set(tm.main).clone(), pale = tm.trim === '#ffffff' ? new THREE.Color('#e9e9e6') : new THREE.Color('#26282d'), done = !!q && q.left <= 0, who = (n, x, z, face, o) => this.person(s, n, x, z, face, on, o, suit, pale, t);
    if (v) { v.jack = 0.075 * q.jack; for (let k = 0; k < 4; k++) if (q.wheels[k].off > 0.02 && q.wheels[k].on < 0.98) v.naked |= 1 << k; if (s.hurt && q.nose) { const lost = q.nose.on >= 0.985 ? 0 : q.nose.off > 0.35 ? 15 : null; if (lost !== null) v.patch = lost; } }
    for (let k = 0; k < 4; k++) {
      const x = k < 2 ? FX : RX, side = k & 1 ? 1 : -1, j = q ? q.wheels[k] : { gun: 0, off: 0, away: 0, on: 0, done: 0 }, fin = done ? 1 : 0, hub = (k < 2 ? 0.82 : 0.77) + 0.17, y = WR + (v ? v.jack : 0), inward = side > 0 ? Math.PI : 0;
      // the gunner kneels beside the wheel; the gun shakes while it turns the nut, and a raised hand says finished
      const buzz = j.gun * Math.sin(t * 90 + k) * 0.006, gz = side * (hub + 0.34 + (1 - j.gun) * 0.16), up = Math.max(j.done, fin); who(k * 3, x + 0.32, side * (hub + 0.95), inward + side * 0.12, { hip: 0.42, lean: 0.35, kneel: 1, r: up > 0.5 ? [0.25, 1.55, 0.1] : [-0.3 * side, y - 0.05 + buzz, 0.62], l: [-0.3 * side - 0.12, y + 0.06 + buzz, 0.5] }); if (on > 0.5) { M.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(x, y + buzz, gz); this.tool(this.gun, s.at, M); }
      // one pulls the old wheel off and carries it back, the other pushes the new one on
      const oz = side * lerp(lerp(k < 2 ? 0.82 : 0.77, 1.5, j.off), 2.25, j.away), ox = x - 0.75 * j.away, oy = lerp(y, WR, j.away), nz = side * lerp(1.78, k < 2 ? 0.82 : 0.77, j.on), nx = x + 0.62 * (1 - smooth(0, 0.6, j.on)), ny = lerp(0.52, y, smooth(0.2, 0.9, j.on));
      const hold = q && !q.waiting && j.off > 0.02; who(k * 3 + 1, ox - 0.42, oz + side * 0.36, inward - side * 0.5, { hip: hold ? 0.62 : 0.72, lean: hold ? 0.62 : 0.4, l: [side * -0.16, oy + 0.24, 0.46], r: [side * 0.2, oy + 0.02, 0.44], free: !hold }); who(k * 3 + 2, nx + 0.44, nz + side * 0.42, inward + side * 0.52, { hip: lerp(0.74, 0.62, j.on), lean: 0.52, l: [side * -0.2, ny + 0.04, 0.44], r: [side * 0.16, ny + 0.24, 0.46], free: fin || j.done > 0.5 });
      if (on > 0.35) { if (j.on < 0.98 && !(done && j.on >= 0.98)) this.spare(s, k, nx, ny, nz, side, s.fit || w?.c.nextTyre || 'medium', 0); if (v && j.off > 0.02 || (q && j.away > 0.5)) this.spare(s, k, ox, oy, oz, side, s.was || 'medium', s.worn || 0); }
    }
    // front and rear jacks, two people steadying the car, and the one who lets it go
    const J = q ? q.jack : 0, clear = q ? smooth(0.35, 0.05, q.left) : 0; for (const [n, end, sign] of [[12, 3.42, 1], [13, -2.92, -1]]) { const x = end + sign * (0.35 + 0.5 * clear * (sign > 0 ? 1 : 0.6)), z = sign > 0 ? -1.75 * clear : 0, h = 0.72 - 0.34 * J; who(n, x + sign * 1.12, z, sign > 0 ? -Math.PI / 2 : Math.PI / 2, { hip: 0.86 - 0.12 * J, lean: 0.3 + 0.35 * J, l: [-0.2, h + 0.1, 0.42], r: [0.2, h + 0.1, 0.42] }); if (on > 0.5) { M.makeRotationY(sign > 0 ? 0 : Math.PI).multiply(W.makeRotationZ(-0.36 * J)).setPosition(x, 0, z); this.tool(this.jack, s.at, M); } }
    const a = s.hurt && q?.nose, away = a ? 1 - a.on : 0, carry = a && !done; for (const side of [-1, 1]) { if (carry) { const x = 2.5 + 1.15 * away, up = 0.16 + 0.42 * away; who(side > 0 ? 15 : 14, x + 0.1, side * (1.42 + 0.1 * away), side > 0 ? Math.PI : 0, { hip: 0.6 + 0.2 * away, lean: 0.5, l: [-0.14, up + 0.1, 0.42], r: [0.14, up + 0.1, 0.42] }); } else who(side > 0 ? 15 : 14, -0.28, side * (q && !q.waiting && !done ? 1.02 : 1.5), side > 0 ? Math.PI : 0, { hip: 0.86, lean: 0.34, l: [-0.16, 0.9, 0.5], r: [0.16, 0.9, 0.5], free: !q || done || q.waiting }); } who(16, 3.1, -2.5, 0.5, { hip: 0.9, lean: 0.02, r: q && q.left < 0.18 ? [0.25, 1.95, 0.15] : [0.3, 1.2, 0.35], l: [-0.22, 0.92, 0.08] });
    if (carry && a.on < 0.985) { const g = this.spareWing(s); g.visible = on > 0.5; M.makeRotationZ(0.05 * away).setPosition(1.15 * away, 0.42 * away, 0); g.matrix.multiplyMatrices(s.at, M); g.matrixWorldNeedsUpdate = true; } else if (s.wing) s.wing.visible = false;
  }
  tool(mesh, frame, m) { if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, W.multiplyMatrices(frame, m)); }
  spare(s, k, x, y, z, side, compound, worn) { M.makeRotationY(0).setPosition(x, y, z); this.wheels.loose(k > 1 ? 1 : 0, s.team, W.multiplyMatrices(s.at, M), compound, worn); }
  // one person. face: which way they look, 0 is to the right of the car; on: how far they have come out of the garage. o: hip height, how far they lean, hands [right, up, forward], kneel, free (hands hang)
  person(s, n, x, z, face, on, o, suit, pale, t) {
    const from = [x * 0.7 - 1.2 + (n % 5) * 0.55, 4.4 + (n % 3) * 0.35], px = lerp(from[0], x, on), pz = lerp(from[1], z, on), move = on > 0.01 && on < 0.99 ? 1 : 0, way = Math.atan2(-(x - from[0]), z - from[1]), yaw = move ? lerp(way, face, smooth(0.86, 1, on)) + (this.stands.includes(s) && !s.now ? Math.PI : 0) * (on < 0.86 ? 1 : 0) : face, busy = smooth(0.88, 1, on), gait = t * 9 + n * 1.7;
    const hip = lerp(0.88 + 0.02 * Math.abs(Math.sin(gait)) * move, o.hip, busy), lean = lerp(0.12, o.lean, busy) + 0.02 * Math.sin(t * 1.3 + n * 2), cy = Math.cos(yaw), sy = Math.sin(yaw), put = (lx, ly, lz, v) => v.set(px + lx * cy + lz * -sy, ly, pz + lx * sy + lz * cy); // here lz is forwards and lx to the right of the person
    const R = put(1, 0, 0, new V3()).sub(put(0, 0, 0, U)).clone(), Fw = put(0, 0, 1, new V3()).sub(put(0, 0, 0, U)).clone(), base = put(0, hip, -lean * 0.12 * busy, new V3()), upv = new V3(0, Math.cos(lean), 0).addScaledVector(Fw, Math.sin(lean)), nod = new V3(0, 1, 0).addScaledVector(Fw, 0.25 * lean).normalize();
    this.seg('torso', s, base, R, upv, suit); const neck = base.clone().addScaledVector(upv, 0.63); this.seg('head', s, neck, R, nod, pale);
    for (const e of [-1, 1]) {
      const kneel = o.kneel ? busy : 0, step = move * (1 - busy) * Math.sin(gait + (e > 0 ? 0 : Math.PI)), foot = put(e * lerp(0.12, 0.17, busy), 0.045 + 0.09 * Math.max(0, -Math.cos(gait + (e > 0 ? 0 : Math.PI))) * move * (1 - busy) + (kneel && e > 0 ? 0.05 : 0), 0.32 * step + busy * (kneel ? (e > 0 ? -0.42 : 0.3) : e * 0.13), new V3()), hipJ = base.clone().addScaledVector(R, e * 0.095); H.copy(Fw).addScaledVector(R, e * 0.25); if (kneel && e > 0) H.set(Fw.x, -0.6, Fw.z); this.reach(hipJ, foot, THIGH, SHIN, H, 'thigh', 'shin', s, Fw, suit);
      const sh = base.clone().addScaledVector(upv, 0.42).addScaledVector(R, e * 0.225), idle = put(e * 0.3, hip - 0.02, 0.1 + 0.14 * -step, new V3()), h = e > 0 ? o.r : o.l, hand = o.free ? idle : idle.lerp(put(h[0] * (e > 0 ? 1 : 1), h[1], h[2], K), busy); H.copy(Fw).multiplyScalar(-0.5).addScaledVector(R, e * 0.7); H.y = -0.8; this.reach(sh, hand, UPPER, FORE, H, 'upper', 'fore', s, Fw, suit);
    }
  }
  // two pieces from joint a towards point b, bent towards h
  reach(a, b, l1, l2, h, n1, n2, s, fw, colour) { U.subVectors(b, a); const d = clamp(U.length(), 0.06, l1 + l2 - 0.004), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l1 * l1 - k * k)); U.normalize(); const n = h.clone().addScaledVector(U, -h.dot(U)).normalize(), mid = a.clone().addScaledVector(U, k).addScaledVector(n, up), end = a.clone().addScaledVector(U, d); this.bone(n1, s, a, mid, fw, colour); this.bone(n2, s, mid, end, fw, colour); }
  bone(name, s, a, b, fw, colour) { Y.subVectors(a, b).normalize(); X.crossVectors(Y, fw).normalize(); if (X.lengthSq() < 0.5) X.set(1, 0, 0); Z.crossVectors(X, Y); this.add(name, s, a, colour); }
  seg(name, s, p, r, up, colour) { Y.copy(up); X.copy(r); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); this.add(name, s, p, colour); }
  add(name, s, p, colour) { const o = this.mesh[name], i = o.count; if (i >= o.instanceMatrix.count) return; M.makeBasis(X, Y, Z).setPosition(p); o.setMatrixAt(i, W.multiplyMatrices(s.at, M)); o.setColorAt(i, colour); o.count++; }
}
