import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// A circuit is five kilometres long, and no picture shows all of it. So its shapes are cut into pieces: each picture takes only those it can see, and far ones in fewer triangles, as few as make a
// difference of no more than about half a point on the screen. What would be thinner than a quarter of a point is left out. Shadows are drawn in the same way, only as finely as their map can hold.
// A phone and a large screen therefore draw the same circuit, each in as much detail as it can show.
export const eye = { x: 0, y: 0, z: 0, k: 1000 }; const F = new Float32Array(24), FINE = 0.6; // k: how many points of the picture one metre takes up from a metre away
export const look = (cam, lines) => { const e = cam.matrixWorld.elements; eye.x = e[12]; eye.y = e[13]; eye.z = e[14]; eye.k = lines / (2 * Math.tan(cam.fov * Math.PI / 360)); };
// the views of the sun, and how many metres one point of its shadow map covers in each, see sun.js
export const texel = new Map();

// ---- drawing several stretches of one shape. three.js draws one stretch, so the call it makes at the end is answered with all of them
let now = null, count = 0;
class List { constructor(n) { this.n = 0; this.at = new Int32Array(n); this.of = new Int32Array(n); } }
export function hook(gl) {
  const E = gl.drawElements, A = gl.drawArrays;
  gl.drawElements = function (mode, n, type, from) { if (!now) return E.call(gl, mode, n, type, from); const w = type === 5125 ? 4 : 2, l = now; for (let i = 0; i < l.n; i++) { E.call(gl, mode, l.of[i], type, l.at[i] * w); count += l.of[i]; } };
  gl.drawArrays = function (mode, from, n) { if (!now) return A.call(gl, mode, from, n); const l = now; for (let i = 0; i < l.n; i++) { A.call(gl, mode, l.at[i], l.of[i]); count += l.of[i]; } };
}
// how many corners the pieces have had since the last time somebody asked, for tests
export const drawn = () => { const n = count; count = 0; return n; };

const planes = f => { for (let i = 0, j = 0; i < 6; i++) { const q = f.planes[i], n = q.normal; F[j++] = n.x; F[j++] = n.y; F[j++] = n.z; F[j++] = q.constant; } };
// which pieces can be seen from there, and how finely each has to be drawn. t: for a shadow map, the size of one of its points
function pick(p, f, out, t) {
  planes(f); const { P, levels, gone } = p, top = levels.length - 1, { x: ex, y: ey, z: ez, k } = eye; let n = 0, end = -1;
  next: for (let i = 0, j = 0; i < p.n; i++, j += 4) {
    if (t && gone[i] < t * 2) continue; const x = P[j], y = P[j + 1], z = P[j + 2], r = -P[j + 3]; for (let q = 0; q < 24; q += 4) if (F[q] * x + F[q + 1] * y + F[q + 2] * z + F[q + 3] < r) continue next;
    let l = 0; if (t) { while (l < top && levels[l + 1].err[i] < t * 1.5) l++; } else { const d = Math.sqrt((x - ex) * (x - ex) + (y - ey) * (y - ey) + (z - ez) * (z - ez)) + r; if (d > gone[i] * k) continue; while (l < top && d > levels[l + 1].far[i] * k) l++; }
    const at = levels[l].at[i], of = levels[l].of[i]; if (!of) continue; if (at === end) out.of[n - 1] += of; else { out.at[n] = at; out.of[n++] = of; } end = at + of;
  }
  out.n = n; return n > 0;
}
// from now on this mesh is drawn in pieces. It must stand still, with its points given in the coordinates of the world
export const uncut = mesh => { if (mesh.userData.pieces) for (const k of ['intersectsFrustum', 'onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow']) delete mesh[k]; };
export function cut(mesh, p = mesh.geometry.userData.pieces) {
  if (!p) return mesh; const lit = new List(p.n); let dark = null; mesh.userData.pieces = p; mesh.intersectsFrustum = f => { const t = texel.get(f); return pick(p, f, t ? dark ||= new List(p.n) : lit, t); };
  mesh.onBeforeRender = () => { if (mesh.frustumCulled) now = lit; }; mesh.onBeforeShadow = () => { if (mesh.frustumCulled) now = dark; }; mesh.onAfterRender = mesh.onAfterShadow = () => { now = null; }; return mesh;
}

// ---- cutting. Every piece has a ball around it, and for each level where its triangles are, how far they stray from the real shape, and from how far away that cannot be seen
const level = n => ({ at: new Int32Array(n), of: new Int32Array(n), err: new Float32Array(n), far: new Float32Array(n) });
const table = (n, levels) => ({ n, P: new Float32Array(n * 4), gone: new Float32Array(n).fill(1e9), levels: Array.from({ length: levels }, () => level(n)) });
const settle = (g, p, lists) => { let total = 0; for (const l of lists) for (const a of l) total += a.length; const n = g.attributes.position.count, all = n > 65535 ? new Uint32Array(total) : new Uint16Array(total); let at = 0; lists.forEach((l, q) => { l.forEach((a, i) => { p.levels[q].at[i] = at; p.levels[q].of[i] = a.length; all.set(a, at); at += a.length; }); if (!q) g.setDrawRange(0, at); }); g.setIndex(new THREE.BufferAttribute(all, 1)); g.userData.pieces = p; return g; };
const ball = (P, i, add) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; add((x, y, z) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }); const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2; let r = 0; add((a, b, c) => { r = Math.max(r, (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2); }); P.set([x, y, z, Math.sqrt(r)], i * 4); };
// how far the points between these four corners of a net lie from the flat patch that is drawn instead
const stray = (Q, cols, r0, r1, c0, c1, from = 0) => { let e = 0; const a = (from + r0 * cols + c0) * 3, b = (from + r0 * cols + c1) * 3, c = (from + r1 * cols + c0) * 3, d = (from + r1 * cols + c1) * 3; for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) { const u = r1 > r0 ? (r - r0) / (r1 - r0) : 0, v = c1 > c0 ? (q - c0) / (c1 - c0) : 0, o = (from + r * cols + q) * 3; let s = 0; for (let k = 0; k < 3; k++) s += (Q[o + k] - (Q[a + k] * (1 - u) + Q[c + k] * u) * (1 - v) - (Q[b + k] * (1 - u) + Q[d + k] * u) * v) ** 2; if (s > e) e = s; } return Math.sqrt(e); };

// a strip that follows the circuit: rows of points, one behind the other. Far away it needs fewer rows, and fewer points in each. pairs: several narrow strips side by side. thin: how wide it is, in metres, for what cannot be seen from afar
const RUN = 32;
export function strip(g, all, thin = 0) {
  all = [all].flat(); const Q = g.attributes.position.array, many = q => Math.ceil((q.rows - 1) / RUN), near = g.attributes.color ? [0, 0.09, 0.3] : [0, 0.02, 0.06], p = table(all.reduce((a, q) => a + many(q), 0), 3), lists = [[], [], []]; let i = 0;
  for (const { rows, cols, pairs, from = 0 } of all) { const some = [1, cols > 7 && !pairs ? 2 : 1, cols > 7 && !pairs ? 4 : 1].map(s => { const l = []; for (let c = 0; c < cols - 1; c += s) l.push(c); l.push(cols - 1); return l; });
  for (let r0 = 0; r0 < rows - 1; r0 += RUN, i++) {
    const r1 = Math.min(rows - 1, r0 + RUN); ball(p.P, i, add => { for (let v = from + r0 * cols; v < from + (r1 + 1) * cols; v++) add(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]); }); if (thin) p.gone[i] = thin * 4;
    [1, 4, 16].forEach((step, q) => { const ix = [], C = some[q], L = p.levels[q]; let e = 0; for (let r = r0; r < r1; r += step) { const s = Math.min(r1, r + step); for (let c = 0; c < C.length - 1; c += pairs ? 2 : 1) { const a = from + r * cols + C[c], b = from + r * cols + C[c + 1], d = from + s * cols + C[c], f = from + s * cols + C[c + 1]; ix.push(a, b, d, b, f, d); if (q) e = Math.max(e, stray(Q, cols, r, s, C[c], C[c + 1], from)); } } lists[q].push(ix); L.err[i] = e; L.far[i] = Math.max(e / FINE, near[q]); });
  } }
  return settle(g, p, lists);
}
// several strips with the same surface, as one shape
export const join = list => { if (list.length < 2) return list[0]; const g = mergeGeometries(list), all = []; let from = 0; for (const q of list) { all.push({ ...q.userData.rows, from }); from += q.attributes.position.count; } g.userData.rows = all; return g; };
// a net of points in both directions, such as the ground: cut into squares. A far square keeps every point along its edge, so that it always fits its neighbours, and only a few inside. over: the net is seen from the other side
const SIDE = 16, WIDE = 4;
export function net(g, { rows, cols, over }) {
  const Q = g.attributes.position.array, R = Math.ceil((rows - 1) / SIDE), C = Math.ceil((cols - 1) / SIDE), p = table(R * C, 2), lists = [[], []], put = (ix, a, b, c) => { if (over) ix.push(a, c, b); else ix.push(a, b, c); };
  for (let i = 0, a = 0; a < R; a++) for (let b = 0; b < C; b++, i++) {
    const r0 = a * SIDE, r1 = Math.min(rows - 1, r0 + SIDE), c0 = b * SIDE, c1 = Math.min(cols - 1, c0 + SIDE), fine = [], few = []; let e = 0; ball(p.P, i, add => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const o = (r * cols + c) * 3; add(Q[o], Q[o + 1], Q[o + 2]); } });
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const o = r * cols + c; put(fine, o, o + 1, o + cols); put(fine, o + 1, o + cols + 1, o + cols); }
    for (let r = r0; r < r1; r += WIDE) for (let c = c0; c < c1; c += WIDE) {
      const s = Math.min(r1, r + WIDE), d = Math.min(c1, c + WIDE); e = Math.max(e, stray(Q, cols, r, s, c, d)); const edge = r === r0 || s === r1 || c === c0 || d === c1; if (!edge) { put(few, r * cols + c, r * cols + d, s * cols + c); put(few, r * cols + d, s * cols + d, s * cols + c); continue; }
      const round = [], mid = ((r + s) >> 1) * cols + ((c + d) >> 1); for (let q = c; q < d; q += r === r0 ? 1 : d - c) round.push(r * cols + q); for (let q = r; q < s; q += d === c1 ? 1 : s - r) round.push(q * cols + d); for (let q = d; q > c; q -= s === r1 ? 1 : d - c) round.push(s * cols + q); for (let q = s; q > r; q -= c === c0 ? 1 : s - r) round.push(q * cols + c);
      round.forEach((v, k) => { const w = round[(k + 1) % round.length]; if (v !== mid && w !== mid) put(few, mid, v, w); });
    }
    lists[0].push(fine); lists[1].push(few); p.levels[1].err[i] = e; p.levels[1].far[i] = Math.max(e / FINE, 0.3);
  }
  return settle(g, p, lists);
}
// ---- a heap: any number of parts all over the circuit, sorted by place, so that each stretch of the list lies in one spot. Small parts are kept apart, because they are out of sight much sooner
const spread = v => { v = (v | v << 8) & 0xff00ff; v = (v | v << 4) & 0xf0f0f0f; v = (v | v << 2) & 0x33333333; return (v | v << 1) & 0x55555555; }, place = (x, z, s) => spread(clampCell(x, s)) | spread(clampCell(z, s)) << 1, clampCell = (v, s) => Math.max(0, Math.min(4095, Math.floor((v + 6000) / s)));
const LEAST = 240; // a piece should be worth the call: about this many triangles
// how far away something can still be seen, for each unit of eye.k: nothing thinner than a quarter of a point, or smaller than a whole one
export const reach = (a, b, c, k = 1) => { const [, mid, max] = [a, b, c].sort((u, v) => u - v); return Math.min(mid * 4, Math.sqrt(mid * max) * 1.1) * k; };
const DIM = new THREE.Vector3();
export function heap(list) {
  const parts = list.map(g => { g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox; b.getSize(DIM); return { g, x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, n: g.attributes.position.count, sees: g.userData.sees ?? reach(DIM.x, DIM.y, DIM.z) }; }); const total = parts.reduce((a, q) => a + q.n, 0); if (total < LEAST * 6) return mergeGeometries(list);
  let small = 0; for (const q of parts) if (q.sees < 0.4) small += q.n; const apart = small > LEAST * 6; let size = 60; for (;; size *= 1.5) { const seen = new Set(); for (const q of parts) seen.add(place(q.x, q.z, size) * 2 + (apart && q.sees < 0.4 ? 1 : 0)); if (total / 3 / seen.size >= LEAST || size > 2500) { for (const q of parts) q.key = (apart && q.sees < 0.4 ? 2 ** 26 : 0) + place(q.x, q.z, size); break; } }
  parts.sort((a, b) => a.key - b.key); const g = mergeGeometries(parts.map(q => q.g)), cuts = []; let at = 0; for (const q of parts) { const l = cuts.at(-1); if (l && l.key === q.key) { l.n += q.n; l.sees = Math.max(l.sees, q.sees); } else cuts.push({ key: q.key, at, n: q.n, sees: q.sees }); at += q.n; }
  const Q = g.attributes.position.array, p = table(cuts.length, 1); cuts.forEach((c, i) => { p.levels[0].at[i] = c.at; p.levels[0].of[i] = c.n; p.gone[i] = c.sees < 0.4 ? c.sees : 1e9; ball(p.P, i, add => { for (let v = c.at * 3, e = v + c.n * 3; v < e; v += 3) add(Q[v], Q[v + 1], Q[v + 2]); }); }); g.userData.pieces = p; return g;
}
// the same for a shape whose parts are no longer known: its triangles are sorted by place
export function sorted(g, thin = 0) {
  const P = g.attributes.position.array, old = g.index?.array, n = (old ? old.length : P.length / 3) / 3; if (n < LEAST * 2) return g; const v = i => old ? old[i] : i, mid = new Float32Array(n * 2); for (let t = 0; t < n; t++) { const a = v(t * 3) * 3, b = v(t * 3 + 1) * 3, c = v(t * 3 + 2) * 3; mid[t * 2] = (P[a] + P[b] + P[c]) / 3; mid[t * 2 + 1] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; }
  const key = new Int32Array(n), ids = new Uint32Array(n); let size = 60; for (;; size *= 1.5) { const seen = new Set(); for (let t = 0; t < n; t++) seen.add(key[t] = place(mid[t * 2], mid[t * 2 + 1], size)); if (n / seen.size >= LEAST || size > 2500) break; } for (let t = 0; t < n; t++) ids[t] = t; const order = Array.from(ids).sort((a, b) => key[a] - key[b] || a - b), ix = new (P.length / 3 > 65535 ? Uint32Array : Uint16Array)(n * 3), cuts = []; order.forEach((t, i) => { for (let q = 0; q < 3; q++) ix[i * 3 + q] = v(t * 3 + q); const l = cuts.at(-1); if (l && l.key === key[t]) l.n += 3; else cuts.push({ key: key[t], at: i * 3, n: 3 }); });
  g.setIndex(new THREE.BufferAttribute(ix, 1)); const p = table(cuts.length, 1); cuts.forEach((c, i) => { p.levels[0].at[i] = c.at; p.levels[0].of[i] = c.n; if (thin) p.gone[i] = thin * 4; ball(p.P, i, add => { for (let q = c.at; q < c.at + c.n; q++) { const o = ix[q] * 3; add(P[o], P[o + 1], P[o + 2]); } }); }); g.userData.pieces = p; return g;
}

// ---- many copies of one shape
// which points of a shape hang together, and how large each of these parts is
const parts = new WeakMap(), clumps = g => { let r = parts.get(g); if (r) return r; const P = g.attributes.position, ix = g.index?.array, n = P.count, up = new Int32Array(n), first = new Map(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { const k = (Math.round(P.getX(i) * 500) * 131071 + Math.round(P.getY(i) * 500)) * 131071 + Math.round(P.getZ(i) * 500), f = first.get(k); if (f === undefined) { first.set(k, i); up[i] = i; } else up[i] = f; }
  for (let t = 0, m = ix ? ix.length : n; t < m; t += 3) { const a = root(ix ? ix[t] : t), b = root(ix ? ix[t + 1] : t + 1); up[a] = b; up[root(ix ? ix[t + 2] : t + 2)] = b; } const box = new Map(), size = new Float32Array(n); for (let i = 0; i < n; i++) { const k = root(i); let b = box.get(k); if (!b) box.set(k, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let e = 0; e < 3; e++) { const v = P.getComponent(i, e); if (v < b[e]) b[e] = v; if (v > b[e + 3]) b[e + 3] = v; } } for (const b of box.values()) { const [, mid, max] = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((u, v) => u - v); b[6] = Math.min(mid * 1.6, Math.sqrt(mid * max)); } for (let i = 0; i < n; i++) size[i] = box.get(root(i))[6]; parts.set(g, size); return size; };
// A plainer version of a shape: parts smaller than s are left out, and points closer together than s become one. Corners keep their directions, colours and places in the picture apart, so that edges stay sharp
export function coarse(g, s) {
  const A = g.attributes, P = A.position, N = A.normal, U = A.uv, S = A.fin, size = clumps(g), ix = g.index?.array, n = ix ? ix.length : P.count, V = P.count, cells = new Map(), cell = new Int32Array(V), sum = [], names = Object.keys(A).filter(q => q !== 'position'); for (let i = 0; i < V; i++) { if (size[i] < s) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = ((Math.round(x / s) + 2048) * 4096 + Math.round(y / s) + 2048) * 4096 + Math.round(z / s) + 2048; let c = cells.get(k); if (c === undefined) { cells.set(k, c = sum.length); sum.push([0, 0, 0, 0]); } const q = sum[c]; q[0] += x; q[1] += y; q[2] += z; q[3]++; cell[i] = c; }
  const corners = new Map(), corner = i => { let d = 0; if (N) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); d = a > b && a > c ? x > 0 ? 0 : 1 : b > c ? y > 0 ? 2 : 3 : z > 0 ? 4 : 5; } let k = (cell[i] * 6 + d) * 3 + (S && S.itemSize > 3 ? Math.round(S.getW(i) * 2) % 3 : 0); if (U) k = (k * 64 + (Math.floor(U.getX(i) * 32) & 63)) * 64 + (Math.floor(U.getY(i) * 32) & 63); let c = corners.get(k); if (!c) corners.set(k, c = { id: corners.size, cell: cell[i], n: 0, v: names.map(q => new Array(A[q].itemSize).fill(0)) }); c.n++; names.forEach((q, j) => { const a = A[q], w = c.v[j]; for (let e = 0; e < w.length; e++) w[e] += a.getComponent(i, e); }); return c.id; }, out = [], seen = new Set(), of = new Int32Array(V).fill(-1);
  for (let t = 0; t < n; t += 3) { const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2, x = cell[a], y = cell[b], z = cell[c]; if (size[a] < s || x === y || y === z || x === z) continue; const lo = Math.min(x, y, z), hi = Math.max(x, y, z), mid = x + y + z - lo - hi, k = ((lo * 131072 + mid) * 131072 + hi) * 2 + ((x === lo ? y : y === lo ? z : x) === mid ? 0 : 1); /* both sides of a thin plate stay */ if (seen.has(k)) continue; seen.add(k); for (const i of [a, b, c]) { if (of[i] < 0) of[i] = corner(i); out.push(of[i]); } }
  const q = new THREE.BufferGeometry(), all = [...corners.values()], pos = new Float32Array(all.length * 3); all.forEach((c, i) => { const w = sum[c.cell]; for (let e = 0; e < 3; e++) pos[i * 3 + e] = w[e] / w[3]; }); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); names.forEach((name, j) => { const w = A[name].itemSize, v = new Float32Array(all.length * w); all.forEach((c, i) => { let len = c.n; if (name === 'normal') len = Math.hypot(...c.v[j]) || 1; for (let e = 0; e < w; e++) v[i * w + e] = c.v[j][e] / len; }); q.setAttribute(name, new THREE.BufferAttribute(v, w)); }); q.setIndex(out); return q;
}
export const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
// the versions of a shape from the finest on, each with how far it strays from the real one. A shape may bring its own (userData.plainer); otherwise they are worked out, once for each shape, where they are worth it
const plain = new WeakMap();
export const levels = g => { let l = plain.get(g); if (l) return l; plain.set(g, l = [[g, 0]]); if (g.userData.plainer) { l.push(...g.userData.plainer()); return l; } if (tris(g) < 90 || !g.attributes.normal || Object.values(g.attributes).some(a => a.isInstancedBufferAttribute)) return l; g.boundingSphere || g.computeBoundingSphere(); const r = g.boundingSphere.radius; for (const k of [36, 14, 6, 2.5]) { const s = r / k, q = coarse(g, s), n = tris(q); if (n < tris(l.at(-1)[0]) * 0.7 && n > 7) l.push([q, s * 0.5]); } return l; };
