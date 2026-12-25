// Every circuit, both ways round: shape, start straight, spacing, slopes and a flat-out ideal lap.
import { buildTrack, PIT } from '../src/track.js'; import { TRACKS, layout } from '../src/tracks.js'; import { CAR, G } from '../src/spec.js';
let fail = 0; const only = process.argv[2];
for (const id of Object.keys(TRACKS)) for (const rev of [false, true]) { if (only && only !== id) continue;
  const T = buildTrack(layout(id, rev)), bad = m => { fail++; console.log(`FAIL ${id}${rev ? ' reverse' : ''}: ${m}`); }, n = T.n; let minR = 1e9, at = 0; for (let i = 0; i < n; i++) { const r = 1 / Math.max(1e-9, Math.abs(T.k[i])); if (r < minR) { minR = r; at = i; } }
  let sep = 1e9, sa = 0, sb = 0; for (let i = 0; i < n; i += 4) for (let j = i + 90; j < n; j += 4) { const g = Math.min(j - i, n - (j - i)); if (g < 90) continue; const q = Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]); if (q < sep) { sep = q; sa = i * T.ds; sb = j * T.ds; } }
  let bend = 0; for (let s = PIT.entry - 10; s < PIT.exit + 10; s += 4) bend = Math.max(bend, Math.abs(T.lerpAt(T.k, s))); const hi = Math.max(...T.y), lo = Math.min(...T.y), slope = Math.max(...T.slope.map(Math.abs));
  // ideal lap: speed target plus engine-limited acceleration
  let v = 50, t = 0; for (let k = 0; k < 2 * n; k++) { const i = k % n, a = CAR.power / (CAR.m * Math.max(v, 8)) - CAR.cd * v * v / CAR.m - 0.3 - G * T.slope[i]; v = Math.min(T.V[i], Math.sqrt(Math.max(1, v * v + 2 * Math.min(a, 14) * T.ds))); if (k >= n) t += T.ds / v; }
  console.log(`${(id + (rev ? ' reverse' : '')).padEnd(18)} ${T.length.toFixed(0)} m, ${T.turns.length} turns, tightest ${minR.toFixed(0)} m at ${(at * T.ds).toFixed(0)}, closest sections ${sep.toFixed(0)} m (${sa.toFixed(0)}/${sb.toFixed(0)}), climb ${(hi - lo).toFixed(0)} m, steepest ${(slope * 100).toFixed(1)}%, ideal lap ${t.toFixed(1)} s, DRS ${T.drs.map(z => ((z.end - z.start + T.length) % T.length).toFixed(0) + ' m').join(' and ')}`);
  if (Math.abs(T.length - T.def.length) > 3) bad('wrong length'); if (minR < 17) bad(`corner of ${minR.toFixed(0)} m radius`); if (sep < 62) bad(`sections only ${sep.toFixed(0)} m apart`); if (bend > 0.003) bad(`start straight bends (${(1 / bend).toFixed(0)} m)`); if (slope > 0.12) bad('too steep'); if (T.drs.length !== 2) bad(`${T.drs.length} DRS zones`); if (T.turns.length < 9) bad('too few corners'); for (const a of [T.V, T.line, T.wl, T.wr]) if (a.some(q => !Number.isFinite(q))) bad('bad numbers');
}
process.exit(fail ? 1 : 0);
