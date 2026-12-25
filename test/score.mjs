// Reads all four pieces as notes and checks the musicianship: right key, right chords, no clashes, no gaps.
import { STYLES } from '../src/score.js';
let fail = 0; const NAME = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], n = m => NAME[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1), bad = m => { fail++; if (fail < 60) console.log('FAIL ' + m); };
for (const S of Object.values(STYLES)) {
  let count = 0, strong = 0, inChord = 0; const all = [...new Set([...S.plan, ...S.lite, ...S.menu])];
  for (const name of all) {
    const log = [], rec = kind => (b, l, m, v = 1, o = {}) => log.push({ kind, b, l, m: [].concat(m), v, o }), k = { hit: (d, b, v) => log.push({ kind: 'hit', d, b, l: 0, m: [], v, o: {} }), rise: (b, l) => log.push({ kind: 'rise', b, l, m: [], v: 0, o: {} }) }; for (const q of ['bass', 'sub', 'pad', 'arp', 'stab', 'gtr', 'lead', 'bell']) k[q] = rec(q);
    const at = `${S.id} ${name}`; if (!S.prog[name] || S.prog[name].split(' ').length !== 8) { bad(`${at}: needs 8 bars of chords`); continue; } if (!S.mix[name]) bad(`${at}: no mix`); S.play(name, k, 'chorus'); count += log.length;
    const P = S.prog[name].split(' '), pc = m => ((m % 12) + 12) % 12, chordAt = b => S.chords[P[Math.min(7, Math.floor(b / 4 + 1e-6))]], tones = b => new Set(chordAt(b)[1].map(pc));
    for (const e of log) { if (!(e.b >= 0 && e.b < 32) || e.b + e.l > 32.3 && e.kind !== 'rise') bad(`${at}: ${e.kind} at beat ${e.b} runs past the section`); if (!(e.v >= 0) || !(e.l >= 0)) bad(`${at}: ${e.kind} has no level or length`);
      const power = e.kind === 'gtr' ? [0, 7, 12] : [0]; for (const m of e.m) for (const p of power) if (!Number.isInteger(m) || (!S.scale.includes(pc(m + p)) && !tones(e.b).has(pc(m + p)) && !(S.also.includes(pc(m)) && e.l < 0.6))) bad(`${at}: ${e.kind} plays ${n(m + p)} at beat ${e.b}, outside ${S.key}`);
      if (e.kind === 'pad' || e.kind === 'stab') for (const m of e.m) if (!tones(e.b).has(pc(m))) bad(`${at}: ${e.kind} holds ${n(m)} over ${P[Math.floor(e.b / 4)]}`);
      if ((e.kind === 'pad' || e.kind === 'sub') && e.l > 4 && P[Math.floor(e.b / 4)] !== P[Math.floor((e.b + e.l - 0.2) / 4)]) bad(`${at}: ${e.kind} at beat ${e.b} holds across a chord change`);
      if (e.kind === 'bass' && e.b % 4 === 0 && pc(e.m[0]) !== pc(chordAt(e.b)[0])) bad(`${at}: bass starts bar ${e.b / 4 + 1} on ${n(e.m[0])}, not the root`);
      const R = { bass: [24, 60], sub: [28, 56], lead: [55, 98], bell: [58, 98], gtr: [36, 60] }[e.kind]; if (R) for (const m of e.m) if (m < R[0] || m > R[1]) bad(`${at}: ${e.kind} ${n(m)} is out of range`); }
    // tunes: held notes must belong to the chord or sit clear of it, and one player cannot play two notes at once
    for (const voice of ['lead', 'bell']) for (const two of [false, true]) { const T = log.filter(e => e.kind === voice && !!e.o.two === two).sort((a, b) => a.b - b.b); T.forEach((e, i) => { if (i && e.b < T[i - 1].b + T[i - 1].l - 0.01) bad(`${at}: ${voice} overlaps itself at beat ${e.b}`); if (e.l >= 1 && e.b % 1 === 0) for (let b = e.b; b < e.b + e.l - 0.5; b += 4 - b % 4) { strong++; const t = tones(b), m = pc(e.m[0]); if (t.has(m)) inChord++; else if (e.l >= 2 && [...t].some(c => pc(m - c) === 1 || pc(c - m) === 1)) bad(`${at}: ${voice} holds ${n(e.m[0])} for ${e.l} beats against ${P[Math.floor(b / 4)]} at beat ${b}`); } }); }
    if (!name.startsWith('menu') && log.filter(e => e.kind === 'hit').length < 8) bad(`${at}: hardly any drums`); for (let b = 0; b < 8; b++) if (!log.some(e => e.kind !== 'rise' && e.b < b * 4 + 4 && e.b + Math.max(e.l, 0.5) > b * 4)) bad(`${at}: bar ${b + 1} is silent`);
  }
  console.log(`${S.title} (${S.name}, ${S.bpm} BPM, ${S.key}): ${all.length} sections, ${count} notes, ${(inChord / strong * 100).toFixed(0)}% of long tune notes are chord notes, loop ${(S.plan.length * 32 * 60 / S.bpm).toFixed(0)} s`); if (inChord / strong < 0.6) bad(`${S.id}: the tune ignores its chords`);
}
process.exit(fail ? 1 : 0);
