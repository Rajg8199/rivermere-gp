// Every engine loop: right note, equal loudness, no clicks where the loop joins, and real stereo.
import { ENGINES, BANDS, SR, CYCLES, engineLoop } from '../src/engines.js'; import { loudness } from '../src/loudness.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL ' + m); } };
for (const [id, e] of Object.entries(ENGINES)) { const lufs = []; for (const rpm of BANDS) for (const load of [true, false]) {
  const loop = engineLoop(id, rpm, load), [l, r] = loop.ch, at = `${e.name} ${rpm} ${load ? 'power' : 'lift'}`; let peak = 0, step = 0, dif = 0, sum = 0; for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); if (i) step = Math.max(step, Math.abs(l[i] - l[i - 1])); dif += (l[i] - r[i]) ** 2; sum += (l[i] + r[i]) ** 2; }
  ok(Number.isFinite(sum) && peak > 0.02 && peak < 0.98, `${at}: level ${peak.toFixed(2)}`); ok(Math.abs(l[0] - l[l.length - 1]) <= step * 1.01, `${at}: click at the loop join`); ok(dif / sum > 0.03, `${at}: not stereo`); lufs.push(loudness([l, r], SR).all);
  // all loops must hold the same whole number of engine cycles, or they would drift apart during a race
  const cycles = l.length / SR * loop.rpm * e.scale / 120; ok(Math.abs(cycles - CYCLES) < 1e-6 && Math.abs(loop.rpm - rpm) < 2, `${at}: ${cycles} cycles at ${loop.rpm.toFixed(1)} rpm`); }
  const spread = Math.max(...lufs) - Math.min(...lufs); ok(spread < 1, `${e.name}: loudness varies by ${spread.toFixed(1)} dB`); console.log(`${e.name}: ${lufs.length} loops, loudness within ${spread.toFixed(2)} dB`); }
process.exit(fail ? 1 : 0);
