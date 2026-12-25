import * as THREE from 'three';
// A small modelling kit. Every surface is a grid of points that becomes smooth triangles; a Kit collects the pieces, each with its colour and finish.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

// ---------------------------------------------------------------- curves
// a smooth curve through unevenly spaced values. t must rise; closed: the last value leads back to the first, one period later
export function curve(t, v, period = 0) {
  const n = t.length, T = i => period ? t[((i % n) + n) % n] + Math.floor(i / n) * period : t[i], P = i => v[period ? ((i % n) + n) % n : i];
  const slope = v.map((q, i) => { if (!period && (i === 0 || i === n - 1)) { const a = i ? i - 1 : 0; return q.map((_, j) => (P(a + 1)[j] - P(a)[j]) / (T(a + 1) - T(a))); } const a = T(i) - T(i - 1), b = T(i + 1) - T(i); return q.map((x, j) => ((x - P(i - 1)[j]) / a * b + (P(i + 1)[j] - x) / b * a) / (a + b)); });
  return x => { let i = 0; if (period) { x = ((x - t[0]) % period + period) % period + t[0]; while (i < n - 1 && t[i + 1] <= x) i++; } else while (i < n - 2 && t[i + 1] <= x) i++;
    const h = T(i + 1) - T(i), u = Math.min(1, Math.max(0, (x - T(i)) / h)), u2 = u * u, u3 = u2 * u, a = P(i), b = P(i + 1), m = slope[i], k = slope[period ? (i + 1) % n : i + 1]; return a.map((q, j) => (2 * u3 - 3 * u2 + 1) * q + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * k[j]); };
}
// a value along the car from pairs [x, value], for anything that changes smoothly from nose to tail
export const profile = pairs => { const s = [...pairs].sort((a, b) => a[0] - b[0]), f = curve(s.map(p => p[0]), s.map(p => p.slice(1))); return x => f(Math.min(s[s.length - 1][0], Math.max(s[0][0], x)))[0]; };
const spaced = rows => { const t = [0]; for (let i = 1; i < rows.length; i++) t.push(t[i - 1] + Math.max(1e-4, rows[i].reduce((q, p, j) => q + dist(p, rows[i - 1][j]), 0) / rows[i].length)); return t; };

// ---------------------------------------------------------------- grids
// turns rows of points into triangles. ring: each row closes on itself; tidy: which side is out, as a function of a point (default: away from the middle of its row)
export function grid(P, { ring = false, out = null, uv = null, upto = 0 } = {}) {
  const m = P.length, n = P[0].length, cols = upto ? upto + 1 : ring ? n + 1 : n, p = [], N = [], U = [], ix = [], at = (i, j) => P[Math.min(m - 1, Math.max(0, i))][ring ? (j + n) % n : Math.min(n - 1, Math.max(0, j))];
  const mid = P.map(r => r.reduce((a, q) => add(a, q, 1 / n), [0, 0, 0])); let agree = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < cols; j++) { let a = sub(at(i + 1, j), at(i - 1, j)), b = sub(at(i, j + 1), at(i, j - 1)); if (Math.hypot(...b) < 1e-6) b = sub(at(i ? i - 1 : i + 1, j + 1), at(i ? i - 1 : i + 1, j - 1)); if (Math.hypot(...a) < 1e-6) a = [1, 0, 0]; const q = at(i, j), v = unit(cross(a, b)); p.push(q[0], q[1], q[2]); N.push(v[0], v[1], v[2]); const t = uv ? uv(i / (m - 1), j / (cols - 1), q, i, j) : [0, 0]; U.push(t[0], t[1]); agree += out ? dot(v, out(q, i, j)) : dot(v, sub(q, mid[i])); }
  const flip = agree < 0; if (flip) for (let i = 0; i < N.length; i++) N[i] = -N[i];
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
  return { p, n: N, uv: U, ix };
}
// a flat lid on a closed row of points
export function lid(row, dir, uv = [0, 0]) { const c = row.reduce((a, q) => add(a, q, 1 / row.length), [0, 0, 0]), p = [...c], n = [...dir], U = [...uv], ix = [], k = row.length; for (const q of row) { p.push(...q); n.push(...dir); U.push(...uv); } const s = dot(cross(sub(row[1], row[0]), sub(c, row[0])), dir) > 0; for (let i = 0; i < k; i++) { const a = 1 + i, b = 1 + (i + 1) % k; s ? ix.push(0, a, b) : ix.push(0, b, a); } return { p, n, uv: U, ix }; }
export const join = list => { const o = { p: [], n: [], uv: [], ix: [] }; for (const g of list.flat(9)) { if (!g) continue; const k = o.p.length / 3; for (const v of g.p) o.p.push(v); for (const v of g.n) o.n.push(v); for (const v of g.uv) o.uv.push(v); for (const v of g.ix) o.ix.push(v + k); } return o; };
export const mirror = g => { const o = { p: g.p.slice(), n: g.n.slice(), uv: g.uv.slice(), ix: [] }; for (let i = 2; i < o.p.length; i += 3) { o.p[i] = -o.p[i]; o.n[i] = -o.n[i]; } for (let i = 0; i < g.ix.length; i += 3) o.ix.push(g.ix[i], g.ix[i + 2], g.ix[i + 1]); return o; };
export const move = (g, x, y, z) => { const o = { ...g, p: g.p.slice() }; for (let i = 0; i < o.p.length; i += 3) { o.p[i] += x; o.p[i + 1] += y; o.p[i + 2] += z; } return o; };
export const turn = (g, m) => { const o = { ...g, p: g.p.slice(), n: g.n.slice() }, v = new THREE.Vector3(), k = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i], o.p[i + 1], o.p[i + 2]).applyMatrix4(m); o.p[i] = v.x; o.p[i + 1] = v.y; o.p[i + 2] = v.z; v.set(o.n[i], o.n[i + 1], o.n[i + 2]).applyMatrix3(k).normalize(); o.n[i] = v.x; o.n[i + 1] = v.y; o.n[i + 2] = v.z; } return o; };
export const from = geo => { const g = geo.index ? geo : geo, P = g.attributes.position, N = g.attributes.normal, n = P.count; return { p: [...P.array], n: [...N.array], uv: Array(n * 2).fill(0), ix: g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i) }; };

// ---------------------------------------------------------------- surfaces
// a skin over closed cross-sections. rows: control points of each section, the same number in every one
export function skin(rows, nu, ring, o = {}) {
  const k = rows[0].length, tv = [0]; for (let j = 1; j <= k; j++) tv.push(tv[j - 1] + Math.max(1e-4, rows.reduce((q, r) => q + dist(r[j % k], r[j - 1]), 0) / rows.length)); const per = tv.pop(), tu = o.t || spaced(rows), along = curve(tu, rows.map(r => r.flat())), P = [], nn = rows.length - 1;
  // every section gets its share of the rows, so tight places near the ends stay round
  const us = o.even ? Array.from({ length: nu + 1 }, (_, i) => tu[0] + (tu[nn] - tu[0]) * i / nu) : [...Array(nn).keys()].flatMap(i => { const c = Math.max(2, Math.round(nu / nn)); return Array.from({ length: c }, (_, q) => tu[i] + (tu[i + 1] - tu[i]) * q / c); }).concat(tu[nn]);
  for (const u of us) { const f = along(u), c = Array.from({ length: k }, (_, j) => f.slice(j * 3, j * 3 + 3)), round = curve(tv, c, per); P.push(Array.from({ length: ring }, (_, j) => round(per * j / ring))); }
  const g = grid(P, { ring: true, uv: o.uv, out: o.out, upto: o.upto }), caps = []; if (o.cap0) caps.push(lid(P[0], o.cap0)); if (o.cap1) caps.push(lid(P[P.length - 1], o.cap1)); return caps.length ? join([g, caps]) : g;
}
// a symmetrical body from half sections that run from the bottom middle to the top middle: returns its right half
export const half = (rows, nu, nh, o = {}) => skin(rows.map(r => [...r, ...r.slice(1, -1).reverse().map(([x, y, z]) => [x, y, -z])]), nu, nh * 2, { ...o, upto: nh });
// a patch through rows of control points, open on all sides
export function patch(rows, nu, nv) { const tu = spaced(rows), cols = rows[0].map((_, j) => rows.map(r => r[j])), tv = spaced(cols), along = curve(tu, rows.map(r => r.flat())), k = rows[0].length, P = []; for (let i = 0; i <= nu; i++) { const f = along(tu[0] + (tu[tu.length - 1] - tu[0]) * i / nu), c = curve(tv, Array.from({ length: k }, (_, j) => f.slice(j * 3, j * 3 + 3))); P.push(Array.from({ length: nv + 1 }, (_, j) => c(tv[0] + (tv[k - 1] - tv[0]) * j / nv))); } return P; }
// gives a patch a thickness, with closed edges
export function thick(P, th, o = {}) {
  const m = P.length, n = P[0].length, base = grid(P, { out: o.out || (() => [0, 0, 1]) }), top = [], bot = []; for (let i = 0; i < m; i++) { const a = [], b = []; for (let j = 0; j < n; j++) { const k = (i * n + j) * 3, N = [base.n[k], base.n[k + 1], base.n[k + 2]], e = o.edge ? Math.min(1, Math.min(i, m - 1 - i, j, n - 1 - j) / o.edge + 0.25) : 1; a.push(add(P[i][j], N, th / 2 * e)); b.push(add(P[i][j], N, -th / 2 * e)); } top.push(a); bot.push(b); }
  const nrm = (i, j) => { const k = (i * n + j) * 3; return [base.n[k], base.n[k + 1], base.n[k + 2]]; }, strip = (list, away) => grid(list.map(([i, j]) => [top[i][j], bot[i][j]]), { out: (q, r) => away(...list[r]) }), I = [...Array(m).keys()], J = [...Array(n).keys()], inner = (i, j) => sub(P[i][j], P[m >> 1][n >> 1]);
  return join([grid(top, { out: (q, i, j) => nrm(i, j), uv: o.uv }), grid(bot, { out: (q, i, j) => nrm(i, j).map(v => -v), uv: o.uv2 || o.uv }), strip(I.map(i => [i, 0]), inner), strip(I.map(i => [i, n - 1]), inner), strip(J.map(j => [0, j]), inner), strip(J.map(j => [m - 1, j]), inner)]);
}
export const sheet = (rows, nu, nv, th, o) => thick(patch(rows, nu, nv), th, o);
// a wing: sections along the span, each { at: [x, y, z] of the leading edge, c: chord, t: tilt, th: thickness, cam: how hollow, roll: leaning of the section }
export function wing(st, ns, np = 12, o = {}) {
  const rows = st.map(s => [...s.at, s.c, s.t, s.th ?? 0.1, s.cam ?? 0.05, s.roll ?? 0]), t = [0]; for (let i = 1; i < st.length; i++) t.push(t[i - 1] + dist(st[i].at, st[i - 1].at)); const f = curve(t, rows), top = [], bot = [], end = t[t.length - 1];
  const us = Array.from({ length: np + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / np)) / 2), half = u => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.0986 * u ** 4);
  for (let i = 0; i <= ns; i++) { const [x, y, z, c, a, th, cam, roll] = f(end * i / ns), dir = [-Math.cos(a), Math.sin(a), 0], up = [Math.sin(a), Math.cos(a) * Math.cos(roll), Math.cos(a) * Math.sin(roll)], pt = (u, s) => add(add([x, y, z], dir, u * c), up, (-cam * 4 * u * (1 - u) + s * (th * half(u) + 0.0012 / c * u)) * c); top.push(us.map(u => pt(u, 1))); bot.push(us.map(u => pt(u, -1))); }
  const upw = (q, i, j) => { const [, , , , a, , , roll] = f(end * i / ns); return [Math.sin(a), Math.cos(a) * Math.cos(roll), Math.cos(a) * Math.sin(roll)]; }, uv = o.uv && (side => (u, v, q) => o.uv(side, u, v, q));
  const parts = [grid(top, { out: upw, uv: uv && uv(1) }), grid(bot, { out: (...a) => upw(...a).map(v => -v), uv: uv && uv(-1) }), grid(top.map((r, i) => [r[np], bot[i][np]]), { out: () => [-1, 0, 0] })], ring = i => [...top[i], ...bot[i].slice(1, np).reverse()], s0 = unit(sub(top[0][0], top[1][0])), s1 = unit(sub(top[ns][0], top[ns - 1][0])); parts.push(lid(ring(0), s0), lid(ring(ns), s1)); return join(parts);
}
// a rod with an oval section, swept along points. size(t) returns [half width, half depth]; the depth lies along `lay`
export function tube(path, size, { n = 24, m = 12, lay = [1, 0, 0], caps = true, smoothPath = true, uv = null } = {}) {
  const t = [0]; for (let i = 1; i < path.length; i++) t.push(t[i - 1] + dist(path[i], path[i - 1])); const L = t[t.length - 1], f = path.length > 2 && smoothPath ? curve(t, path) : u => { let i = 0; while (i < path.length - 2 && t[i + 1] < u) i++; const k = (u - t[i]) / (t[i + 1] - t[i]); return path[i].map((v, j) => v + (path[i + 1][j] - v) * k); }, P = [];
  for (let i = 0; i <= n; i++) { const u = L * i / n, c = f(u), T = unit(sub(f(Math.min(L, u + L * 0.004)), f(Math.max(0, u - L * 0.004)))), d = unit(sub(lay, T.map(v => v * dot(lay, T)))), w = cross(T, d), [a, b] = typeof size === 'function' ? size(i / n) : size; P.push(Array.from({ length: m }, (_, j) => { const q = j / m * Math.PI * 2; return add(add(c, d, Math.cos(q) * b), w, Math.sin(q) * a); })); }
  const g = grid(P, { ring: true, uv }); if (!caps) return g; const e = P.length - 1; return join([g, lid(P[0], unit(sub(f(0), f(L * 0.01)))), lid(P[e], unit(sub(f(L), f(L * 0.99))))]);
}
// a turned part around the z axis. pts: [radius, z]
export const lathe = (pts, seg, uv = null) => grid(pts.map(([r, z]) => Array.from({ length: seg }, (_, j) => { const a = j / seg * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; })), { ring: true, uv, out: (q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0], q[1]) || 1, nr = -(b[1] - a[1]), nz = b[0] - a[0]; return [q[0] / l * -nr, q[1] / l * -nr, -nz]; } });
// a block with rounded edges
export function block(w, h, d, r = 0.01, k = 3) { const P = [], n = 4 * (k + 1), rows = []; const ring = (y, e) => Array.from({ length: n }, (_, j) => { const c = j / (k + 1) | 0, a = (c + (j % (k + 1)) / k) * Math.PI / 2, sx = [1, -1, -1, 1][c], sz = [1, 1, -1, -1][c]; return [sx * (w / 2 - r) + Math.cos(a) * r * e, y, sz * (d / 2 - r) + Math.sin(a) * r * e]; }); for (let i = 0; i <= k; i++) { const a = i / k * Math.PI / 2; rows.push(ring(-h / 2 + r - Math.cos(a) * r, Math.sin(a))); } for (let i = 0; i <= k; i++) { const a = i / k * Math.PI / 2; rows.push(ring(h / 2 - r + Math.sin(a) * r, Math.cos(a))); } for (const q of rows) P.push(q); return join([grid(P, { ring: true }), lid(P[0], [0, -1, 0]), lid(P[P.length - 1], [0, 1, 0])]); }

// ---------------------------------------------------------------- putting it together
// finish: [roughness, metalness, clear coat, kind]. kind 0 plain colour, 1 carbon weave, 0.5 the painted livery sheet
export class Kit {
  constructor() { this.list = []; this.c = new THREE.Color(); }
  add(g, colour, finish) { this.list.push([join([g]), colour, finish]); return this; }
  get empty() { return !this.list.length; }
  build(shade) {
    let n = 0, m = 0; for (const [g] of this.list) { n += g.p.length / 3; m += g.ix.length; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Uint8Array(n * 4), F = new Uint8Array(n * 4), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let o = 0, q = 0;
    for (const [g, colour, fin] of this.list) { const k = g.p.length / 3; P.set(g.p, o * 3); N.set(g.n, o * 3); U.set(g.uv, o * 2); const hex = this.c.set(colour).getHex(), r = [hex >> 16, hex >> 8 & 255, hex & 255], f = fin.map(v => Math.round(v * 255)); for (let i = o; i < o + k; i++) { C[i * 4] = r[0]; C[i * 4 + 1] = r[1]; C[i * 4 + 2] = r[2]; C[i * 4 + 3] = 255; F.set(f, i * 4); } for (const v of g.ix) I[q++] = v + o; o += k; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); b.setAttribute('fin', new THREE.BufferAttribute(F, 4, true)); b.setIndex(new THREE.BufferAttribute(I, 1)); if (shade) shade(b); return b;
  }
}

// ---------------------------------------------------------------- shade in the corners
// The shape is dropped into a grid of small cubes. Every point then looks around and counts how much of its view is blocked, by the shape or by the ground.
export class Shade {
  constructor(min, max, cell = 0.03) { this.min = min; this.cell = cell; this.n = max.map((v, i) => Math.ceil((v - min[i]) / cell) + 1); this.a = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); const N = 30; this.dirs = Array.from({ length: N }, (_, i) => { const u = (i + 0.5) / N, r = Math.sqrt(u), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; }); }
  mark(x, y, z) { const [a, b, c] = this.n, i = (x - this.min[0]) / this.cell | 0, j = (y - this.min[1]) / this.cell | 0, k = (z - this.min[2]) / this.cell | 0; if (i >= 0 && j >= 0 && k >= 0 && i < a && j < b && k < c) this.a[(k * b + j) * a + i] = 1; }
  fill(g, dx = 0, dy = 0, dz = 0) { const P = g.attributes.position.array, I = g.index.array, h = this.cell * 0.8; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], s = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / h)); for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s; this.mark(P[a] + ux * u + vx * v + dx, P[a + 1] + uy * u + vy * v + dy, P[a + 2] + uz * u + vz * v + dz); } } return this; }
  // writes the light that reaches each point into the fourth colour channel
  bake(g, { reach = 0.6, floor = 0.8, dx = 0, dy = 0, dz = 0 } = {}) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, [nx, ny, nz] = this.n, [mx, my, mz] = this.min, q = this.cell, A = this.a, D = this.dirs;
    for (let i = 0, n = P.length / 3; i < n; i++) {
      const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], s = c < 0 ? -1 : 1, k = -1 / (s + c), e = a * b * k, t0 = 1 + s * a * a * k, t1 = s * e, t2 = -s * a, b0 = e, b1 = s + b * b * k, b2 = -b, X = P[i * 3] + dx + a * q * 1.8, Y = P[i * 3 + 1] + dy + b * q * 1.8, Z = P[i * 3 + 2] + dz + c * q * 1.8; let sum = 0;
      for (const d of D) { const x = t0 * d[0] + b0 * d[1] + a * d[2], y = t1 * d[0] + b1 * d[1] + b * d[2], z = t2 * d[0] + b2 * d[1] + c * d[2]; for (let t = q * 0.4, h = q; t < reach; t += h, h *= 1.12) { const py = Y + y * t; if (py < 0) { sum += floor * (1 - 0.5 * t / reach); break; } const u = (X + x * t - mx) / q | 0, v = (py - my) / q | 0, w = (Z + z * t - mz) / q | 0; if (u < 0 || v < 0 || w < 0 || u >= nx || v >= ny || w >= nz) continue; if (A[(w * ny + v) * nx + u]) { const f = t / reach; sum += 1 - f * f; break; } } }
      C[i * 4 + 3] = Math.round(255 * Math.max(0.03, 1 - sum / D.length));
    } return g;
  }
}
