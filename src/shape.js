import * as THREE from 'three';
// A small modelling kit. Every surface is a grid of points that becomes smooth triangles; a Kit collects the pieces, each with its colour and finish.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

// ---------------------------------------------------------------- curves
// a smooth curve through unevenly spaced values. t must rise; closed: the last value leads back to the first, one period later
export function curve(t, v, period = 0) {
  const n = t.length, dim = v[0].length, T = i => period ? t[((i % n) + n) % n] + Math.floor(i / n) * period : t[i], P = i => v[period ? ((i % n) + n) % n : i], M = new Float64Array(n * dim);
  for (let i = 0; i < n; i++) {
    if (!period && (i === 0 || i === n - 1)) { const a = i ? i - 1 : 0, p = P(a), q = P(a + 1), h = T(a + 1) - T(a); for (let j = 0; j < dim; j++) M[i * dim + j] = (q[j] - p[j]) / h; continue; }
    const a = T(i) - T(i - 1), b = T(i + 1) - T(i), p = P(i - 1), q = P(i), r = P(i + 1), w = a + b; for (let j = 0; j < dim; j++) M[i * dim + j] = ((q[j] - p[j]) / a * b + (r[j] - q[j]) / b * a) / w;
  }
  return x => {
    const [i, A, B, C, D] = place(t, x, period), a = P(i), b = P(i + 1), m = i * dim, k = (period ? (i + 1) % n : i + 1) * dim, out = new Array(dim); for (let j = 0; j < dim; j++) out[j] = A * a[j] + B * M[m + j] + C * b[j] + D * M[k + j]; return out;
  };
}
// which stretch of the curve x lies on, and how much the two points at its ends and the two slopes there count
function place(t, x, period) {
  const n = t.length; let i = 0; if (period) { x = ((x - t[0]) % period + period) % period + t[0]; while (i < n - 1 && t[i + 1] <= x) i++; } else while (i < n - 2 && t[i + 1] <= x) i++;
  const T = i => period && i === n ? t[0] + period : t[i], h = T(i + 1) - T(i), u = Math.min(1, Math.max(0, (x - T(i)) / h)), u2 = u * u, u3 = u2 * u; return [i, 2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * h, 3 * u2 - 2 * u3, (u3 - u2) * h];
}
// a value along the car from pairs [x, value], for anything that changes smoothly from nose to tail
export const profile = pairs => { const s = [...pairs].sort((a, b) => a[0] - b[0]), f = curve(s.map(p => p[0]), s.map(p => p.slice(1))); return x => f(Math.min(s[s.length - 1][0], Math.max(s[0][0], x)))[0]; };
const spaced = rows => { const t = [0]; for (let i = 1; i < rows.length; i++) t.push(t[i - 1] + Math.max(1e-4, rows[i].reduce((q, p, j) => q + dist(p, rows[i - 1][j]), 0) / rows[i].length)); return t; };

// ---------------------------------------------------------------- grids
// turns rows of points into triangles. ring: each row closes on itself; tidy: which side is out, as a function of a point (default: away from the middle of its row)
export function grid(P, { ring = false, out = null, uv = null, upto = 0 } = {}) {
  const m = P.length, n = P[0].length, cols = upto ? upto + 1 : ring ? n + 1 : n, X = new Float64Array(m * n * 3), p = new Float64Array(m * cols * 3), N = new Float64Array(m * cols * 3), U = new Float64Array(m * cols * 2), ix = new Uint32Array((m - 1) * (cols - 1) * 6), mid = new Float64Array(m * 3); let agree = 0, o = 0;
  for (let i = 0; i < m; i++) { const r = P[i]; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { const q = r[j], k = (i * n + j) * 3; X[k] = q[0]; X[k + 1] = q[1]; X[k + 2] = q[2]; x += q[0] * (1 / n); y += q[1] * (1 / n); z += q[2] * (1 / n); } mid[i * 3] = x; mid[i * 3 + 1] = y; mid[i * 3 + 2] = z; }
  const row = i => (i < 0 ? 0 : i > m - 1 ? m - 1 : i) * n, col = j => ring ? (j + n) % n : j < 0 ? 0 : j > n - 1 ? n - 1 : j;
  for (let i = 0; i < m; i++) { const r = row(i), up = row(i + 1), dn = row(i - 1), by = row(i ? i - 1 : i + 1); for (let j = 0; j < cols; j++, o++) {
    const c = col(j), l = col(j - 1), k = col(j + 1); let a = (up + c) * 3, b = (dn + c) * 3, ax = X[a] - X[b], ay = X[a + 1] - X[b + 1], az = X[a + 2] - X[b + 2]; a = (r + k) * 3; b = (r + l) * 3; let bx = X[a] - X[b], by1 = X[a + 1] - X[b + 1], bz = X[a + 2] - X[b + 2];
    if (Math.sqrt(bx * bx + by1 * by1 + bz * bz) < 1e-6) { a = (by + k) * 3; b = (by + l) * 3; bx = X[a] - X[b]; by1 = X[a + 1] - X[b + 1]; bz = X[a + 2] - X[b + 2]; } if (Math.sqrt(ax * ax + ay * ay + az * az) < 1e-6) { ax = 1; ay = az = 0; }
    const nx = ay * bz - az * by1, ny = az * bx - ax * bz, nz = ax * by1 - ay * bx, w = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, vx = nx / w, vy = ny / w, vz = nz / w, e = o * 3, f = (r + c) * 3; p[e] = X[f]; p[e + 1] = X[f + 1]; p[e + 2] = X[f + 2]; N[e] = vx; N[e + 1] = vy; N[e + 2] = vz;
    if (uv) { const t = uv(i / (m - 1), j / (cols - 1), P[i][c], i, j); U[o * 2] = t[0]; U[o * 2 + 1] = t[1]; } if (out) { const t = out(P[i][c], i, j); agree += vx * t[0] + vy * t[1] + vz * t[2]; } else agree += vx * (X[f] - mid[i * 3]) + vy * (X[f + 1] - mid[i * 3 + 1]) + vz * (X[f + 2] - mid[i * 3 + 2]);
  } }
  const flip = agree < 0; if (flip) for (let i = 0; i < N.length; i++) N[i] = -N[i]; o = 0;
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; ix[o] = a; ix[o + 1] = flip ? b : c; ix[o + 2] = flip ? c : b; ix[o + 3] = b; ix[o + 4] = flip ? d : c; ix[o + 5] = flip ? c : d; o += 6; }
  return { p, n: N, uv: U, ix };
}
// a flat lid on a closed row of points
export function lid(row, dir, uv = [0, 0]) { const c = row.reduce((a, q) => add(a, q, 1 / row.length), [0, 0, 0]), p = [...c], n = [...dir], U = [...uv], ix = [], k = row.length; for (const q of row) { p.push(...q); n.push(...dir); U.push(...uv); } const s = dot(cross(sub(row[1], row[0]), sub(c, row[0])), dir) > 0; for (let i = 0; i < k; i++) { const a = 1 + i, b = 1 + (i + 1) % k; s ? ix.push(0, a, b) : ix.push(0, b, a); } return { p, n, uv: U, ix }; }
export const join = list => { const L = list.flat(9).filter(Boolean); let a = 0, b = 0, c = 0; for (const g of L) { a += g.p.length; b += g.uv.length; c += g.ix.length; } const o = { p: new Float64Array(a), n: new Float64Array(a), uv: new Float64Array(b), ix: new Uint32Array(c) }; a = b = c = 0; for (const g of L) { o.p.set(g.p, a); o.n.set(g.n, a); o.uv.set(g.uv, b); const k = a / 3, I = g.ix, m = I.length; for (let i = 0; i < m; i++) o.ix[c + i] = I[i] + k; a += g.p.length; b += g.uv.length; c += m; } return o; };
export const mirror = g => { const o = { p: g.p.slice(), n: g.n.slice(), uv: g.uv.slice(), ix: g.ix.slice() }; for (let i = 2; i < o.p.length; i += 3) { o.p[i] = -o.p[i]; o.n[i] = -o.n[i]; } for (let i = 0; i < o.ix.length; i += 3) { const b = o.ix[i + 1]; o.ix[i + 1] = o.ix[i + 2]; o.ix[i + 2] = b; } return o; };
export const move = (g, x, y, z) => { const o = { ...g, p: g.p.slice() }; for (let i = 0; i < o.p.length; i += 3) { o.p[i] += x; o.p[i + 1] += y; o.p[i + 2] += z; } return o; };
export const turn = (g, m) => { const o = { ...g, p: g.p.slice(), n: g.n.slice() }, v = new THREE.Vector3(), k = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i], o.p[i + 1], o.p[i + 2]).applyMatrix4(m); o.p[i] = v.x; o.p[i + 1] = v.y; o.p[i + 2] = v.z; v.set(o.n[i], o.n[i + 1], o.n[i + 2]).applyMatrix3(k).normalize(); o.n[i] = v.x; o.n[i + 1] = v.y; o.n[i + 2] = v.z; } return o; };
export const from = geo => { const g = geo.index ? geo : geo, P = g.attributes.position, N = g.attributes.normal, n = P.count; return { p: [...P.array], n: [...N.array], uv: Array(n * 2).fill(0), ix: g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i) }; };

// ---------------------------------------------------------------- surfaces
// a skin over closed cross-sections. rows: control points of each section, the same number in every one
export function skin(rows, nu, ring, o = {}) {
  const k = rows[0].length, tv = [0]; for (let j = 1; j <= k; j++) tv.push(tv[j - 1] + Math.max(1e-4, rows.reduce((q, r) => q + dist(r[j % k], r[j - 1]), 0) / rows.length)); const per = tv.pop(), tu = o.t || spaced(rows), along = curve(tu, rows.map(r => r.flat())), P = [], nn = rows.length - 1;
  // every section gets its share of the rows, so tight places near the ends stay round
  const us = o.even ? Array.from({ length: nu + 1 }, (_, i) => tu[0] + (tu[nn] - tu[0]) * i / nu) : [...Array(nn).keys()].flatMap(i => { const c = Math.max(2, Math.round(nu / nn)); return Array.from({ length: c }, (_, q) => tu[i] + (tu[i + 1] - tu[i]) * q / c); }).concat(tu[nn]);
  // round each section: where its points lie on the curve is the same for all of them, only the slopes are not
  const at = Array.from({ length: ring }, (_, j) => place(tv, per * j / ring, per)), T = i => i < 0 ? tv[k - 1] - per : i >= k ? tv[0] + per : tv[i], M = new Float64Array(k * 3);
  for (const u of us) {
    const f = along(u); for (let i = 0; i < k; i++) { const a = T(i) - T(i - 1), b = T(i + 1) - T(i), w = a + b, l = (i ? i - 1 : k - 1) * 3, r = (i + 1) % k * 3; for (let j = 0; j < 3; j++) { const q = f[i * 3 + j]; M[i * 3 + j] = ((q - f[l + j]) / a * b + (f[r + j] - q) / b * a) / w; } }
    P.push(at.map(([i, A, B, C, D]) => { const a = i * 3, b = (i + 1) % k * 3; return [A * f[a] + B * M[a] + C * f[b] + D * M[b], A * f[a + 1] + B * M[a + 1] + C * f[b + 1] + D * M[b + 1], A * f[a + 2] + B * M[a + 2] + C * f[b + 2] + D * M[b + 2]]; }));
  }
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
  add(g, colour, finish) { this.list.push([Array.isArray(g) ? join(g) : g, colour, finish]); return this; }
  get empty() { return !this.list.length; }
  build(shade) {
    let n = 0, m = 0; for (const [g] of this.list) { n += g.p.length / 3; m += g.ix.length; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Uint8Array(n * 4), F = new Uint8Array(n * 4), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let o = 0, q = 0;
    for (const [g, colour, fin] of this.list) { const k = g.p.length / 3; P.set(g.p, o * 3); N.set(g.n, o * 3); U.set(g.uv, o * 2); const hex = this.c.set(colour).getHex(), r = [hex >> 16, hex >> 8 & 255, hex & 255], f = fin.map(v => Math.round(v * 255)); for (let i = o; i < o + k; i++) { C[i * 4] = r[0]; C[i * 4 + 1] = r[1]; C[i * 4 + 2] = r[2]; C[i * 4 + 3] = 255; F[i * 4] = f[0]; F[i * 4 + 1] = f[1]; F[i * 4 + 2] = f[2]; F[i * 4 + 3] = f[3]; } const ix = g.ix, l = ix.length; for (let i = 0; i < l; i++) I[q++] = ix[i] + o; o += k; }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); b.setAttribute('fin', new THREE.BufferAttribute(F, 4, true)); b.setIndex(new THREE.BufferAttribute(I, 1)); if (shade) shade(b); return b;
  }
}

// ---------------------------------------------------------------- shade in the corners
// The shape is dropped into a grid of small cubes. Every point then looks around and counts how much of its view is blocked, by the shape or by the ground.
// One bit for each cube, with a wide empty border all round: a look that leaves the grid stays inside the border, so one bit is all that has to be read
const EDGE = 24;
export class Shade {
  constructor(min, max, cell = 0.03) {
    this.min = min; this.cell = cell; this.n = max.map((v, i) => Math.ceil((v - min[i]) / cell) + 1); this.w = this.n.map(v => v + 2 * EDGE); this.a = new Uint32Array((this.w[0] * this.w[1] * this.w[2] >> 5) + 1);
    const N = 30; this.dirs = Float64Array.from(Array.from({ length: N }, (_, i) => { const u = (i + 0.5) / N, r = Math.sqrt(u), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; }).flat());
  }
  // every triangle is covered with points no further apart than a cube is wide, and the cubes they lie in are marked
  fill(g, dx = 0, dy = 0, dz = 0) {
    const P = g.attributes.position.array, I = g.index.array, q = this.cell, h = q * 0.8, [nx, ny, nz] = this.n, [wx, wy] = this.w, [mx, my, mz] = this.min, A = this.a, seen = new Uint8Array(P.length / 3);
    const mark = (x, y, z) => { const i = (x - mx) / q | 0, j = (y - my) / q | 0, k = (z - mz) / q | 0; if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const m = ((k + EDGE) * wy + j + EDGE) * wx + i + EDGE; A[m >> 5] |= 1 << (m & 31); } };
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, s = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz)) / h));
      // corners are shared by many triangles, so once is enough for them
      if (!seen[I[t]]) { seen[I[t]] = 1; mark(ax + dx, ay + dy, az + dz); } if (!seen[I[t + 1]]) { seen[I[t + 1]] = 1; mark(P[b] + dx, P[b + 1] + dy, P[b + 2] + dz); } if (!seen[I[t + 2]]) { seen[I[t + 2]] = 1; mark(P[c] + dx, P[c + 1] + dy, P[c + 2] + dz); }
      if (s > 1) for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s; mark(ax + ux * u + vx * v + dx, ay + uy * u + vy * v + dy, az + uz * u + vz * v + dz); }
    } return this;
  }
  // writes the light that reaches each point into the fourth colour channel. swift: a third quicker, for shapes whose points do not lie exactly on the borders between cubes, where rounding decides (cars; not crates and hulls that are measured in whole cubes)
  // from, to: only these points, for doing it bit by bit
  bake(g, { reach = 0.6, floor = 0.8, dx = 0, dy = 0, dz = 0, swift = false, from = 0, to = g.attributes.position.count } = {}) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, [nx, ny, nz] = this.n, [wx, wy] = this.w, [mx, my, mz] = this.min, q = this.cell, r = 1 / q, A = this.a, D = this.dirs, rays = D.length, R = EDGE - reach / q - 1, O = (EDGE * wy + EDGE) * wx + EDGE;
    for (let i = from; i < to; i++) {
      const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], s = c < 0 ? -1 : 1, k = -1 / (s + c), e = a * b * k, t0 = 1 + s * a * a * k, t1 = s * e, t2 = -s * a, b1 = s + b * b * k, X = P[i * 3] + dx + a * q * 1.8, Y = P[i * 3 + 1] + dy + b * q * 1.8, Z = P[i * 3 + 2] + dz + c * q * 1.8, X1 = (X - mx) * r + EDGE, Y1 = (Y - my) * r + EDGE, Z1 = (Z - mz) * r + EDGE;
      const near = swift && Math.min(X1, Y1, Z1) > EDGE - R && X1 < nx + EDGE + R && Y1 < ny + EDGE + R && Z1 < nz + EDGE + R; let sum = 0; // near enough that no look can leave the border
      for (let d = 0; d < rays; d += 3) {
        const d0 = D[d], d1 = D[d + 1], d2 = D[d + 2], x = t0 * d0 + e * d1 + a * d2, y = t1 * d0 + b1 * d1 + b * d2, z = t2 * d0 - b * d1 + c * d2;
        // the looks get further apart, and near things count most
        let t = q * 0.4, l = q; if (near) { const u = x * r, v = y * r, w = z * r; for (; t < reach; t += l, l *= 1.12) {
          if (Y + y * t < 0) { sum += floor * (1 - 0.5 * t / reach); break; } const m = ((Z1 + w * t | 0) * wy + (Y1 + v * t | 0)) * wx + (X1 + u * t | 0); if (A[m >> 5] >>> (m & 31) & 1) { const f = t / reach; sum += 1 - f * f; break; }
        } } else for (; t < reach; t += l, l *= 1.12) {
          const h = Y + y * t; if (h < 0) { sum += floor * (1 - 0.5 * t / reach); break; } const u = (X + x * t - mx) / q | 0, v = (h - my) / q | 0, w = (Z + z * t - mz) / q | 0; if (u < 0 || v < 0 || w < 0 || u >= nx || v >= ny || w >= nz) continue; const m = (w * wy + v) * wx + u + O; if (A[m >> 5] >>> (m & 31) & 1) { const f = t / reach; sum += 1 - f * f; break; }
        }
      }
      C[i * 4 + 3] = Math.round(255 * Math.max(0.03, 1 - sum / (rays / 3)));
    } return g;
  }
}
