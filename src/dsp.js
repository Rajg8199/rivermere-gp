// Small tools for making sounds out of numbers. Loops are filtered twice round, so their end meets their start.
export const SR = 44100, TAU = Math.PI * 2;
export function level(a, rms, soft = 0) { let m = 0, q = 0; for (const v of a) m += v; m /= a.length; for (let i = 0; i < a.length; i++) { a[i] -= m; q += a[i] * a[i]; } const k = rms / Math.sqrt(q / a.length + 1e-12); for (let i = 0; i < a.length; i++) { a[i] *= k; if (soft) a[i] = Math.tanh(a[i] * soft) / soft; } return a; }
export function band(a, f, q, loop = true) { const w = TAU * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, o = new Float32Array(a.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let p = loop ? 0 : 1; p < 2; p++) for (let i = 0; i < a.length; i++) { const x = a[i], y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o; }
export function low(a, f, loop = true) { const k = 1 - Math.exp(-TAU * f / SR), o = new Float32Array(a.length); let y = 0, z = 0; for (let p = loop ? 0 : 1; p < 2; p++) for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); z += k * (y - z); o[i] = z; } return o; }
export const mix = (...l) => { const o = new Float32Array(l[0][0].length); for (const [a, g] of l) for (let i = 0; i < o.length; i++) o[i] += a[i] * g; return o; };
export function seam(a, n) { const L = a.length - n, o = a.slice(0, L); for (let i = 0; i < n; i++) { const k = i / n; o[i] = a[i] * Math.sqrt(k) + a[L + i] * Math.sqrt(1 - k); } return o; }
// a slow, smooth wander between -1 and 1 that joins up at the end: `points` turns in all
export function wander(n, points, R) { const p = Array.from({ length: points }, () => R() * 2 - 1), o = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / n * points, a = Math.floor(u), f = u - a, k = f * f * (3 - 2 * f); o[i] = p[a % points] * (1 - k) + p[(a + 1) % points] * k; } return o; }
// The same sound at another rate, from so many samples a second to so many. More of them: a smooth curve through four neighbours. Fewer: each is the mean of those it stands for
export function rerate(a, from, to) {
  if (from === to) return a; const q = from / to, n = Math.max(1, Math.round(a.length / q)), o = new Float32Array(n), at = i => a[i] || 0;
  if (q > 1) for (let i = 0; i < n; i++) { const x = i * q, end = Math.min(a.length, x + q); let sum = 0; for (let j = Math.floor(x); j < end; j++) sum += a[j] * (Math.min(j + 1, end) - Math.max(j, x)); o[i] = sum / q; }
  else for (let i = 0; i < n; i++) { const x = i * q, j = Math.floor(x), t = x - j, A = at(j - 1), B = at(j), C = at(j + 1), D = at(j + 2); o[i] = B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))); }
  return o;
}
