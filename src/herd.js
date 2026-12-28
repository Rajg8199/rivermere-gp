import * as THREE from 'three';
import { cut, eye, heap, levels, reach, texel } from './pieces.js';
// Thousands of copies stand round a circuit: trees, posts, parked cars, boats, tents. Each kind has one list of those in view for every level of detail, and one for each view of the sun. So a kind takes one or two calls
// to the graphics chip, however many of its copies there are. The lists cover a little more than the picture, so they are only written again when the camera has moved on or turned.
const NEAR = 12, TURN = 0.12, CELL = 90, M4 = new THREE.Matrix4(), SC = new THREE.Vector3(), QT = new THREE.Quaternion(), PO = new THREE.Vector3(), DIM = new THREE.Vector3(), V = new THREE.Vector3();
// where the picture is taken from: a place, the ways the camera looks (the mirrors look back), and how far their edges are off the middle
export const watch = { x: 0, y: 0, z: 0, k: 1000, ways: [] };
export const aim = (cam, back) => { const e = cam.matrixWorld.elements, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + TURN + 0.05; watch.x = eye.x; watch.y = eye.y; watch.z = eye.z; watch.k = eye.k; watch.ways.length = 0; watch.ways.push([-e[8], -e[9], -e[10], Math.cos(half), Math.sin(half)]); if (back) watch.ways.push([e[8], e[9], e[10], Math.cos(0.8), Math.sin(0.8)]); };
// can a ball of this size be seen? x, y, z: from the camera to its middle, d: how far that is
const seen = (x, y, z, dd, r) => { for (const w of watch.ways) { const t = x * w[0] + y * w[1] + z * w[2]; if (w[3] * Math.sqrt(Math.max(0, dd - t * t)) - t * w[4] < r) return true; } return false; };
// what the sun draws needs no colours: one plain surface for everything solid, one for shapes without a back, and one for each picture of leaves. Copies have depth programs of their own, or three.js would look for the right one again and again
const lone = new THREE.MeshBasicMaterial(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), deep = new THREE.MeshDepthMaterial(), tinted = new THREE.MeshDepthMaterial(), holes = new Map(), leafy = m => { if (!holes.has(m)) holes.set(m, new THREE.MeshBasicMaterial({ map: m.map, alphaTest: 0.5, side: m.side })); return holes.get(m); };

export const settled = root => root.traverse(o => { if (o.isInstancedMesh && o.castShadow && !o.customDepthMaterial && !o.material.alphaTest) o.customDepthMaterial = o.instanceColor ? tinted : deep; });

class Lists {
  // like: one of the copies as it was made. shapes: from the finest on, each with how far it strays
  constructor(like, shapes, tint) {
    const g = like.geometry, mat = like.material; this.shapes = shapes; this.group = new THREE.Group(); g.boundingSphere || g.computeBoundingSphere(); g.boundingBox || g.computeBoundingBox(); g.boundingBox.getSize(DIM); this.size = [DIM.x, DIM.y, DIM.z];
    const one = (geo, m) => { const im = new THREE.InstancedMesh(geo, m, 1); like.getMatrixAt(0, M4); im.setMatrixAt(0, M4); im.count = 0; im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); this.group.add(im); return im; };
    this.lit = shapes.map(([geo]) => { const im = one(geo, mat); im.renderOrder = like.renderOrder; im.receiveShadow = like.receiveShadow; if (tint) im.setColorAt(0, new THREE.Color(1, 1, 1)); im.intersectsFrustum = () => im.count > 0; return im; });
    this.dark = like.castShadow ? [0, 1].map(() => { const im = one(g, mat.alphaTest ? leafy(mat) : mat.side === THREE.DoubleSide ? both : lone); im.castShadow = true; im.layers.set(1); if (!mat.alphaTest) im.customDepthMaterial = deep; im.for = null; im.intersectsFrustum = f => f === im.for && im.count > 0; return im; }) : [];
  }
  // room for n copies, of all there are
  room(im, n) { if (im.instanceMatrix.count >= n) return; const cap = Math.min(this.n, Math.ceil(n * 1.4) + 16); im.dispose(); im.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage); if (im.instanceColor) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage); }
  put(im, n) { if (!n && !im.count) return; im.count = n; for (const [a, w] of [[im.instanceMatrix, 16], [im.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * w); a.needsUpdate = true; } }
  // the shape that is fine enough for a shadow map with points of this size
  shadow(im, t, k) { let l = 0; while (l < this.shapes.length - 1 && this.shapes[l + 1][1] * k < t * 1.5) l++; im.geometry = this.shapes[l][0]; }
}

// copies that stand still
export class Herd extends Lists {
  constructor(members) {
    const first = members[0], g = first.geometry, tint = members.some(m => m.instanceColor), list = []; super(first, first.userData.shapes || (first.material.alphaTest || first.material.transparent ? [[g, 0]] : levels(g)), tint); const ball = g.boundingSphere; let big = 0;
    for (const m of members) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M4); M4.decompose(PO, QT, SC); const k = Math.max(SC.x, SC.y, SC.z), c = V.copy(ball.center).applyMatrix4(M4); big = Math.max(big, k); list.push([m, i, c.x, c.y, c.z, ball.radius * k + (m.userData.pad || 0), (Math.floor(c.x / CELL) + 2048) * 4096 + Math.floor(c.z / CELL) + 2048]); }
    list.sort((a, b) => a[6] - b[6]); const n = this.n = list.length; this.M = new Float32Array(n * 16); this.C = tint ? new Float32Array(n * 3).fill(1) : null; this.B = new Float32Array(n * 4); const cells = this.cells = [];
    list.forEach(([m, i, x, y, z, r, q], j) => { this.M.set(m.instanceMatrix.array.subarray(i * 16, i * 16 + 16), j * 16); if (m.instanceColor) this.C.set(m.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3); this.B.set([x, y, z, r], j * 4); let c = cells.at(-1); if (!c || c.q !== q) cells.push(c = { q, at: j, n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); c.n++; [x, y, z].forEach((v, e) => { c.lo[e] = Math.min(c.lo[e], v - r); c.hi[e] = Math.max(c.hi[e], v + r); }); });
    for (const c of cells) { [c.x, c.y, c.z] = c.lo.map((v, e) => (v + c.hi[e]) / 2); c.r = Math.hypot(...c.lo.map((v, e) => c.hi[e] - v)) / 2; } this.big = big; this.sees = first.userData.sees ?? (g.userData.sees * big || reach(...this.size, big)); this.far = this.shapes.map(q => q[1] * big / 0.6);
    this.lag = Math.random() * 0.4; this.last = { x: 1e9, y: 0, z: 0, k: 0, ways: [] }; this.shone = [null, null];
  }
  // has the camera moved out of what the lists cover?
  stale() { const a = this.last, b = watch, slack = 1 - this.lag; if (a.ways.length !== b.ways.length || Math.abs(a.k - b.k) > a.k * 0.12 || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 > (NEAR * slack) ** 2) return true; for (let i = 0; i < b.ways.length; i++) { const p = a.ways[i], q = b.ways[i]; if (p[0] * q[0] + p[1] * q[1] + p[2] * q[2] < Math.cos(TURN * slack) || Math.abs(p[4] - q[4]) > 0.04) return true; } return false; }
  // writes the lists of what the camera sees
  fill() {
    if (!this.group.parent?.visible || !this.stale()) return; const { x: ex, y: ey, z: ez, k, ways } = watch, { cells, far, lit, M, C } = this, top = far.length - 1, L = this.last; L.x = ex; L.y = ey; L.z = ez; L.k = k; L.ways = ways.map(w => [...w]); const n = lit.map(() => 0), pick = []; for (const c of cells) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez, dd = x * x + y * y + z * z, r = c.r + NEAR, d = Math.sqrt(dd) - r; if (d > this.sees * k || (d > 0 && !seen(x, y, z, dd, r))) continue; let l = 0; while (l < top && d > far[l + 1] * k) l++; n[l] += c.n; pick.push(c, l);
    }
    n.forEach((v, l) => this.room(lit[l], v)); const at = lit.map(() => 0); for (let i = 0; i < pick.length; i += 2) { const c = pick[i], l = pick[i + 1], im = lit[l], a = at[l]; im.instanceMatrix.array.set(M.subarray(c.at * 16, (c.at + c.n) * 16), a * 16); if (C) im.instanceColor.array.set(C.subarray(c.at * 3, (c.at + c.n) * 3), a * 3); at[l] += c.n; }
    lit.forEach((im, l) => { this.put(im, n[l]); im.boundingSphere.center.set(ex, ey, ez); });
  }
  // the same for one of the two views of the sun: every copy that throws its shadow into it. S: see sun.js
  shine(i, S) {
    const im = this.dark[i]; if (!im) return; const t = texel.get(im.for = S._frustums[i]); if (this.sees < t * 2) { im.count = 0; return; }
    const cam = S._cameras[i], e = cam.matrixWorld.elements, slack = i ? 26 : 9, last = this.shone[i], { x, y, z } = cam.position; if (last && last.t === t && Math.abs(last.e[8] - e[8]) + Math.abs(last.e[10] - e[10]) < 1e-4 && Math.abs((x - last.x) * e[0] + (y - last.y) * e[1] + (z - last.z) * e[2]) < slack && Math.abs((x - last.x) * e[4] + (y - last.y) * e[5] + (z - last.z) * e[6]) < slack) return;
    this.shone[i] = { t, e: [...e], x, y, z }; const { B, M } = this, some = [], w = S.span[i] + slack; for (const c of this.cells) { const a = c.x - x, b = c.y - y, d = c.z - z; if (Math.abs(a * e[0] + b * e[1] + d * e[2]) > w + c.r || Math.abs(a * e[4] + b * e[5] + d * e[6]) > w + c.r) continue; for (let j = c.at; j < c.at + c.n; j++) { const o = j * 4, r = w + B[o + 3], u = B[o] - x, v = B[o + 1] - y, q = B[o + 2] - z; if (Math.abs(u * e[0] + v * e[1] + q * e[2]) < r && Math.abs(u * e[4] + v * e[5] + q * e[6]) < r) some.push(j); } }
    this.shadow(im, t, this.big); this.room(im, some.length); some.forEach((j, a) => im.instanceMatrix.array.set(M.subarray(j * 16, j * 16 + 16), a * 16)); this.put(im, some.length);
  }
}

// copies that move, such as the traffic. Whoever moves them goes on writing into the copies as they were made; every picture looks through them. shapes, wide: only for copies that are not a plain InstancedMesh
export class Swarm extends Lists {
  constructor(from) { super(from, from.material.alphaTest ? [[from.geometry, 0]] : levels(from.geometry), !!from.instanceColor); this.from = from; this.n = from.instanceMatrix.count; const b = from.geometry.boundingSphere; this.r = b.center.length() + b.radius; this.sees = from.geometry.userData.sees ?? reach(...this.size); this.far = this.shapes.map(q => q[1] / 0.6); }
  fill() {
    const { from, lit, far, r } = this, k = watch.k, n = lit.map(() => 0), A = from.instanceMatrix.array, C = from.instanceColor?.array, top = far.length - 1; if (from.visible && this.group.parent?.visible) for (let i = 0; i < from.count; i++) {
      const o = i * 16, x = A[o + 12] - watch.x, y = A[o + 13] - watch.y, z = A[o + 14] - watch.z, dd = x * x + y * y + z * z, d = Math.sqrt(dd) - r; if (d > this.sees * k || (d > 0 && !seen(x, y, z, dd, r))) continue; let l = 0; while (l < top && d > far[l + 1] * k) l++;
      const im = lit[l], a = n[l]++; this.room(im, this.n); const T = im.instanceMatrix.array; for (let e = 0; e < 16; e++) T[a * 16 + e] = A[o + e]; if (C) { const U = im.instanceColor.array; for (let e = 0; e < 3; e++) U[a * 3 + e] = C[i * 3 + e]; }
    } lit.forEach((im, l) => { this.put(im, n[l]); im.boundingSphere.center.set(watch.x, watch.y, watch.z); });
  }
  shine(i, S) {
    const im = this.dark[i], { from, r } = this; if (!im) return; const t = texel.get(im.for = S._frustums[i]), e = S._cameras[i].matrixWorld.elements, { x, y, z } = S._cameras[i].position, w = S.span[i] + r, A = from.instanceMatrix.array; let n = 0; if (from.visible && from.castShadow && this.sees > t * 2) for (let j = 0; j < from.count; j++) { const o = j * 16, u = A[o + 12] - x, v = A[o + 13] - y, q = A[o + 14] - z; if (Math.abs(u * e[0] + v * e[1] + q * e[2]) > w || Math.abs(u * e[4] + v * e[5] + q * e[6]) > w) continue; this.room(im, this.n); const T = im.instanceMatrix.array, a = n++ * 16; for (let b = 0; b < 16; b++) T[a + b] = A[o + b]; }
    if (n) this.shadow(im, t, 1); this.put(im, n);
  }
}

// a few copies with steps of their own, such as camels: all of them are drawn, or none
export class Band {
  constructor(im) {
    this.im = im; const g = im.geometry, base = new THREE.BufferGeometry().setIndex(g.index), own = []; for (const [k, a] of Object.entries(g.attributes)) if (a.isInstancedBufferAttribute) own.push([k, a]); else base.setAttribute(k, a); this.shapes = levels(base).map(([q, s], i) => { if (!i) return [g, 0]; const c = new THREE.BufferGeometry().setIndex(q.index); for (const k in q.attributes) c.setAttribute(k, q.attributes[k]); for (const [k, a] of own) c.setAttribute(k, a); return [c, s]; });
    base.computeBoundingSphere(); this.r = base.boundingSphere.center.length() + base.boundingSphere.radius; this.l = 0; this.on = true; this.sun = [null, null]; im.frustumCulled = true; im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); im.intersectsFrustum = f => { const t = texel.get(f); if (t) { if (!this.sun.includes(f)) return false; let l = 0; while (l < this.shapes.length - 1 && this.shapes[l + 1][1] * this.k < t * 1.5) l++; im.geometry = this.shapes[l][0]; return true; } im.geometry = this.shapes[this.l][0]; return this.on; };
    const e = im.instanceMatrix.array; this.k = Math.hypot(e[0], e[1], e[2]) || 1;
  }
  fill() { const { im, shapes } = this, A = im.instanceMatrix.array, r = this.r * this.k; let near = 1e9; for (let i = 0; i < im.count; i++) { const o = i * 16, x = A[o + 12] - watch.x, y = A[o + 13] - watch.y, z = A[o + 14] - watch.z, dd = x * x + y * y + z * z, d = Math.sqrt(dd) - r; if (d < near && (d < 0 || seen(x, y, z, dd, r))) near = d; } this.on = near < 3 * r * watch.k; this.l = 0; while (this.l < shapes.length - 1 && near > shapes[this.l + 1][1] * this.k / 0.6 * watch.k) this.l++; im.boundingSphere.center.set(watch.x, watch.y, watch.z); }
  shine(i, S) { const { im } = this, e = S._cameras[i].matrixWorld.elements, { x, y, z } = S._cameras[i].position, w = S.span[i] + this.r * this.k, A = im.instanceMatrix.array; this.sun[i] = null; for (let j = 0; j < im.count; j++) { const o = j * 16, u = A[o + 12] - x, v = A[o + 13] - y, q = A[o + 14] - z; if (Math.abs(u * e[0] + v * e[1] + q * e[2]) < w && Math.abs(u * e[4] + v * e[5] + q * e[6]) < w) { this.sun[i] = S._frustums[i]; return; } } }
}

// everything in a circuit, once it has all been built: copies are gathered in lists, and what throws a shadow becomes one plain shape for the sun
export function* gather(root) {
  root.updateMatrixWorld(true); const still = new THREE.Matrix4(), kinds = new Map(), herds = [], cast = [[], []]; let t = performance.now(); const tired = () => { if (performance.now() - t < 8) return false; t = performance.now(); return true; }, all = []; root.traverse(o => all.push(o));
  for (const o of all) {
    if (!o.isMesh || !o.matrixWorld.equals(still)) continue; const g = o.geometry; if (o.isInstancedMesh) { if (o.userData.free) continue; if (Object.values(g.attributes).some(a => a.isInstancedBufferAttribute)) { if (!o.frustumCulled && !o.material.transparent) herds.push(new Band(o)); if (tired()) yield; continue; } if (!o.frustumCulled) { if (o.material.transparent) continue; const h = new Swarm(o); o.parent.add(h.group); o.removeFromParent(); herds.push(h); if (tired()) yield; continue; } const k = [g.uuid, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.parent.uuid].join(); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(o); continue; }
    const all = { n: 1, gone: [1e9], levels: [{ at: [0], of: [g.index ? g.index.count : g.attributes.position.count] }] }, p = o.userData.pieces || all; if (!o.castShadow || o.material.alphaTest || Array.isArray(o.material) || g.isInstancedBufferGeometry) continue; o.castShadow = false; const P = g.attributes.position.array, ix = g.index?.array, L = p.levels[0], store = cast[o.material.side === THREE.DoubleSide ? 1 : 0];
    for (let i = 0; i < p.n; i++) { if (p.gone[i] < 0.3) continue; const a = L.at[i], n = L.of[i], q = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const v = (ix ? ix[a + j] : a + j) * 3; q[j * 3] = P[v]; q[j * 3 + 1] = P[v + 1]; q[j * 3 + 2] = P[v + 2]; } store.push(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(q, 3))); } if (tired()) yield;
  }
  for (const l of kinds.values()) { const h = new Herd(l); l[0].parent.add(h.group); for (const o of l) { o.removeFromParent(); o.dispose(); } herds.push(h); if (tired()) yield; }
  for (const [i, l] of cast.entries()) if (l.length) { const g = heap(l); if (tired()) yield; const o = new THREE.Mesh(g, i ? both : lone); o.castShadow = true; o.layers.set(1); root.add(o); if (g.userData.pieces) cut(o); if (tired()) yield; } root.updateMatrixWorld(true); settled(root); return herds;
}
