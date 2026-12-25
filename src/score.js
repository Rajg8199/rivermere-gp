// Five original pieces, written as plain notes so their harmony can be tested without playing them.
// first: what opens a race; calm, mid, high: what may follow when the race is quiet, steady or hard fought.
// k is the band: hit (drums), bass, sub, pad, arp, stab, gtr, lead, bell, rise. Times and lengths are in beats from the start of an eight-bar section.
const each = f => { for (let i = 0; i < 8; i++) f(i, i * 4); };
const tune = (k, v, at, notes, vel, o = {}) => { let last = 0; for (const [b, l, m] of notes) { const n = m + (o.up || 0); k[v](at + b, l, n, vel, { ...o, from: last && Math.abs(last - n) < 8 ? last : 0 }); last = n; } };
// a second voice: the nearest chord note at least a third below the tune
const under = (m, voicing) => { let best = m - 12; for (const v of voicing) for (let c = v - 24; c < m - 2; c += 12) if (c > best) best = c; return best; };
const second = (k, v, notes, S, name, vel, o = {}) => { const P = S.prog[name].split(' '); tune(k, v, 0, notes.map(([b, l, m]) => [b, l, under(m, S.chords[P[Math.min(7, Math.floor(b / 4))]][1])]), vel, o); };

// ================================================================ drum and bass
const LL1 = [[0, 1.5, 69], [1.5, 1.5, 74], [3, 1, 77], [4, 1.5, 76], [5.5, 1.5, 74], [7, 1, 72], [8, 3, 74], [11, 1, 72], [12, 2, 70], [14, 1, 65], [15, 1, 67], [16, 1.5, 69], [17.5, 1.5, 72], [19, 1, 77], [20, 1.5, 76], [21.5, 1.5, 72], [23, 1, 74], [24, 3, 76], [27, 1, 79], [28, 2, 76], [30, 1, 72], [31, 1, 76]];
const LL2 = [...LL1.slice(0, 17), [24, 1.5, 76], [25.5, 1.5, 77], [27, 1, 79], [28, 3, 76], [31, 1, 79]];
const LL3 = [[0, 0.5, 74], [0.5, 0.5, 77], [1, 0.25, 76], [1.25, 0.25, 74], [1.5, 0.5, 72], [2, 1.5, 74], [4.5, 0.5, 69], [5, 0.5, 72], [5.5, 0.5, 74], [6, 1.75, 69]];
const dnb = {
  id: 'dnb', taste: 'chorus2', first: 'drive', calm: ['break'], mid: ['drive', 'drive2'], high: ['chorus', 'heavy', 'chorus2'], name: 'Drum and bass', title: 'Last Light', bpm: 174, key: 'D minor', scale: [2, 4, 5, 7, 9, 10, 0], also: [1], voices: { kit: 'club', bass: 'reese', pad: 'saws', arp: 'pluck', gtr: 'synth', lead: 'saw' }, pump: [0.3, 0.5, 0.15], trim: { arp: 2 }, wide: 1.9, air: 1,
  chords: { Dm: [38, [50, 57, 62, 65, 69]], Bb: [34, [46, 58, 62, 65, 70]], F: [41, [53, 57, 60, 65, 69]], C: [36, [48, 55, 60, 64, 67]], Gm: [31, [43, 55, 58, 62, 67]], A: [33, [45, 57, 61, 64, 69]] },
  prog: { drive: 'Dm Dm Dm Dm Bb Bb C C', drive2: 'Dm Dm Dm Dm Bb Bb C C', heavy: 'Dm Dm Dm Dm Bb Bb C C', chorus: 'Dm Dm Bb Bb F F C C', chorus2: 'Dm Dm Bb Bb F F C C', break: 'Gm Gm Bb Bb F F A A', menu0: 'Dm Dm Bb Bb F F C C', menu1: 'Dm Dm Bb Bb F F C C', menu2: 'Dm Dm Bb Bb F F C C', menu3: 'Dm Dm Bb Bb F F C C' },
  plan: ['drive', 'drive2', 'chorus', 'chorus2', 'break', 'heavy', 'chorus', 'chorus2'], lite: ['drive', 'chorus', 'heavy', 'chorus2'], menu: ['menu0', 'menu1', 'menu2', 'menu3'],
  // target loudness of each part: drums, bass, backing, tune
  mix: { drive: [-18.5, -21, -23, -30], drive2: [-18.5, -21, -22, -22.5], chorus: [-18.5, -22, -21, -19], chorus2: [-18.5, -22, -20.5, -18.5], break: [-25, -24, -20, -18.5], heavy: [-18.5, -21.5, -20, -21.5], menu0: [-30, -25, -20, -18.5], menu1: [-30, -25, -20, -18.5], menu2: [-23, -24, -20.5, -18], menu3: [-23, -24, -20.5, -21] },
  beat(k, b, i, o) {
    if (o.fill) { for (const [q, v] of [[0, 0.8], [3, 0.35], [4, 0.9], [6, 0.45], [7, 0.5], [8, 0.6], [9, 0.4], [10, 0.7], [11, 0.5], [12, 0.85], [13, 0.65], [14, 0.8], [15, 0.95]]) k.hit(q > 9 && q % 2 ? 'tom' : 'snare', b + q / 4, v * 0.8, q > 9 ? 1.5 - (q - 9) * 0.09 : 1, (q % 4 - 1.5) * 0.2); k.hit('kick', b, 0.95); k.hit('kick', b + 2.5, 0.9); return; }
    for (const q of o.half ? i % 2 ? [0, 11] : [0] : i % 2 ? [0, 7, 10] : [0, 10]) k.hit('kick', b + q / 4, 0.98); for (const q of o.half ? [8] : [4, 12]) k.hit('snare', b + q / 4, 0.86); if (!o.half) for (const [q, v] of [[7, 0.13], [9, 0.17], [15, 0.11]]) k.hit('snare', b + q / 4, v, 1.06);
    for (let q = 0; q < 16; q += o.busy ? 1 : 2) k.hit('hat', b + q / 4 + (q % 2 ? 0.012 : 0), (q % 4 === 2 ? 0.34 : q % 2 ? 0.12 : 0.22) * (o.soft || 1), 1, 0.22); if (o.open) for (const q of [2, 6, 10, 14]) k.hit('open', b + q / 4, 0.16, 1, -0.25); if (o.ride) for (let q = 0; q < 16; q += 2) k.hit('ride', b + q / 4, q % 4 ? 0.12 : 0.2, 1, 0.35);
  },
  line(k, b, i, root, minor) { const s = minor ? 10 : 7; for (const [q, l, o] of i % 2 ? [[0, 2, 0], [3, 2, 0], [6, 1, 12], [8, 2, 0], [10, 2, 12], [13, 1, s], [14, 2, 0]] : [[0, 3, 0], [3, 1, 0], [6, 2, 12], [10, 2, 0], [12, 1, 7], [14, 2, s]]) k.bass(b + q / 4, l / 4, root + o); },
  arps(k, b, v, notes, up, bright) { [0, 2, 1, 3, 2, 4, 3, 1, 0, 2, 1, 3, 4, 3, 2, 1].forEach((n, q) => k.arp(b + q / 4, 0.25, notes[n] + up, v * (q % 4 ? 0.72 : 1), { pan: Math.sin(q * 1.7) * 0.6, bright })); },
  play(name, k, next) {
    const P = this.prog[name].split(' '), low = r => r + (r < 34 ? 12 : 0);
    if (name.startsWith('menu')) {
      const part = +name[4]; each((i, b) => { const [root, v] = this.chords[P[i]]; if (i % 2 === 0) { k.pad(b, 7.8, v, 0.5, { a: 0.5, r: 0.7, bright: 0.6 + part * 0.12 }); k.sub(b, 7.6, low(root), 0.5); } if (part) [0, 2, 1, 3, 2, 4, 3, 1].forEach((n, q) => k.arp(b + q / 2, 0.25, v[n] + 12, 0.09, { pan: Math.sin(q * 2.1 + i) * 0.7, bright: 0.45 + part * 0.1 })); if (part > 1) this.beat(k, b, i, { half: true, soft: 0.45 }); });
      if (part === 0) tune(k, 'bell', 0, LL1.filter(q => q[1] > 1), 0.12); if (part === 2) tune(k, 'bell', 0, LL2, 0.13); if (part === 3) tune(k, 'bell', 0, LL1.filter(q => q[1] >= 1), 0.05, { up: 12 }); return;
    }
    k.hit('crash', 0, 0.42, 1, 0.1); k.hit('boom', 0, 0.5); const big = name.startsWith('chorus');
    each((i, b) => { const [root, v] = this.chords[P[i]], minor = P[i].endsWith('m'), last = i === 7;
      if (name === 'break') { if (i < 6) this.beat(k, b, i, { half: true, soft: 0.6 }); else if (last) for (let q = 0; q < 16; q++) k.hit('snare', b + q / 4, 0.12 + q * 0.045); k.pad(b, 3.92, v, 0.34, { a: 0.25, r: 0.5, bright: 0.55 }); this.arps(k, b, 0.1, v, 12, 0.5 + i * 0.09); if (i % 2 === 0) k.sub(b, 7.6, low(root), 0.55); return; }
      this.beat(k, b, i, { busy: name !== 'drive', ride: big, open: name === 'chorus2' || name === 'heavy', fill: last }); this.line(k, b, i, root, minor);
      if (name === 'drive') this.arps(k, b, 0.07 + i * 0.008, v, 0, 0.35 + i * 0.08); if (name === 'drive2') { this.arps(k, b, 0.11, v, 12, 0.9); if (i % 2 === 0) for (const q of [0, 3, 6]) k.pad(b + q / 4, 0.4, v.slice(1), 0.4, { a: 0.004, r: 0.08, bright: 1.1 }); }
      if (big) { k.pad(b, 3.88, v, 0.46, { a: 0.012, r: 0.06, bright: 1.15 }); this.arps(k, b, 0.085, v, 12, 1); if (name === 'chorus2') for (let q = 0; q < 16; q += 2) k.gtr(b + q / 4, q % 8 ? 0.29 : 0.47, root + 12, q % 8 ? 0.34 : 0.5, { mute: q % 8 > 0 }); }
      if (name === 'heavy') { for (const [q, l] of [[0, 3], [3, 1], [4, 1], [6, 2], [8, 1], [9, 1], [10, 3], [14, 1], [15, 1]]) k.gtr(b + q / 4, l > 1 ? l * 0.235 : 0.24, root + 12, l > 1 ? 0.62 : 0.42, { mute: l === 1 }); this.arps(k, b, 0.06, v, 24, 0.8); } });
    if (name === 'drive2') { tune(k, 'lead', 0, LL3, 0.11); tune(k, 'lead', 16, [[0, 0.5, 74], [0.5, 0.5, 77], [1, 0.25, 74], [1.25, 0.25, 72], [1.5, 0.5, 70], [2, 1.5, 74], [4.5, 0.5, 67], [5, 0.5, 70], [5.5, 0.5, 72], [6, 1.75, 70], [8, 0.5, 72], [8.5, 0.5, 76], [9, 1, 79], [10, 2, 76], [12.5, 0.5, 74], [13, 0.5, 72], [13.5, 2, 67]], 0.11); }
    if (name === 'heavy') tune(k, 'lead', 16, [[0, 0.5, 74], [0.5, 0.5, 77], [1, 0.5, 74], [1.5, 0.5, 72], [2, 1.5, 70], [4.5, 0.5, 65], [5, 0.5, 70], [5.5, 0.5, 72], [6, 1.75, 74], [8, 0.5, 72], [8.5, 0.5, 74], [9, 1, 76], [10, 2, 79], [12.5, 0.5, 76], [13, 0.5, 74], [13.5, 2, 72]], 0.12);
    if (name === 'chorus') tune(k, 'lead', 0, LL1, 0.16); if (name === 'chorus2') { tune(k, 'lead', 0, LL2, 0.15); second(k, 'lead', LL2, this, name, 0.07, { two: true }); }
    if (name === 'break') tune(k, 'bell', 0, [[0, 3, 70], [3, 1, 72], [4, 3, 74], [7, 1, 72], [8, 3, 70], [11, 1, 72], [12, 4, 74], [16, 3, 72], [19, 1, 74], [20, 4, 69], [24, 3, 73], [27, 1, 76], [28, 4, 69]], 0.12);
    if (next === 'chorus' || next === 'heavy') k.rise(24, 8, 0.16);
  },
};

// ================================================================ synthwave
const CR1 = [[0, 3, 76], [3, 1, 72], [4, 1.5, 74], [5.5, 0.5, 76], [6, 2, 72], [8, 3, 77], [11, 1, 76], [12, 1.5, 74], [13.5, 0.5, 72], [14, 2, 69], [16, 3, 79], [19, 1, 76], [20, 1.5, 74], [21.5, 0.5, 76], [22, 2, 72], [24, 3, 74], [27, 1, 71], [28, 2, 74], [30, 1, 76], [31, 1, 79]];
const CR2 = [...CR1.slice(0, 15), [24, 1.5, 74], [25.5, 1.5, 76], [27, 1, 79], [28, 3, 83], [31, 1, 79]];
const wave = {
  id: 'wave', taste: 'chorus2', first: 'cruise', calm: ['night'], mid: ['cruise', 'cruise2'], high: ['chorus', 'chorus2'], name: 'Synthwave', title: 'Coast Road', bpm: 124, key: 'A minor', scale: [9, 11, 0, 2, 4, 5, 7], also: [], voices: { kit: 'retro', bass: 'roll', pad: 'super', arp: 'pulse', stab: 'super', lead: 'glide' }, pump: [0.32, 0.5, 0.24], trim: { arp: 2.3 }, wide: 1.8, air: 2,
  chords: { Am: [33, [57, 60, 64, 69, 72]], F: [29, [57, 60, 65, 69, 72]], C: [36, [55, 60, 64, 67, 72]], G: [31, [55, 59, 62, 67, 71]], Dm: [38, [57, 62, 65, 69, 74]], Em: [40, [55, 59, 64, 67, 71]] },
  prog: { cruise: 'Am Am Am Am F F G G', cruise2: 'Am Am Am Am F F G G', chorus: 'Am Am F F C C G G', chorus2: 'Am Am F F C C G G', night: 'Dm Dm Em Em F F G G', menu0: 'Am Am F F C C G G', menu1: 'Dm Dm Em Em F F G G' },
  plan: ['cruise', 'cruise2', 'chorus', 'night', 'cruise2', 'chorus2'], lite: ['cruise', 'chorus', 'night', 'chorus2'], menu: ['menu0', 'menu1'],
  mix: { cruise: [-18.5, -19.5, -22.5, -30], cruise2: [-18.5, -20, -22, -21], chorus: [-18.5, -21, -20.5, -18.5], chorus2: [-18.5, -21, -20.5, -18], night: [-23.5, -23, -20, -18.5], menu0: [-28, -25, -20, -18.5], menu1: [-25, -24, -20, -18.5] },
  beat(k, b, i, o) {
    for (const q of o.half ? [0] : [0, 4, 8, 12]) k.hit('kick', b + q / 4, 0.95); for (const q of [4, 12]) k.hit('snare', b + q / 4, o.half ? 0.5 : 0.88);
    if (o.fill) { [8, 9, 10, 11, 12, 13, 14, 15].forEach((q, n) => { if (q !== 11) k.hit('tom', b + q / 4, 0.62 + n * 0.03, 1.55 - n * 0.1, 0.5 - n * 0.14); }); return; }
    for (let q = 0; q < 16; q++) if (!o.half || q % 2 === 0) k.hit('hat', b + q / 4, [0.24, 0.11, 0.32, 0.12][q % 4] * (o.soft || 1), 1, 0.25); if (o.open) for (const q of [2, 6, 10, 14]) k.hit('open', b + q / 4, 0.2, 1, -0.2);
  },
  play(name, k, next) {
    const P = this.prog[name].split(' '), big = name.startsWith('chorus'), slow = name === 'night' || name.startsWith('menu'); if (!slow) k.hit('crash', 0, 0.4, 1, 0.15);
    each((i, b) => { const [root, v] = this.chords[P[i]], up = [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 2];
      if (slow) {
        if (i % 2 === 0) { k.pad(b, 7.8, v, 0.5, { a: 0.4, r: 0.8, bright: 0.55 }); k.sub(b, 7.6, root + (root < 33 ? 12 : 0), 0.5); } if (name !== 'menu0' || i > 3) for (let q = 0; q < 16; q += 2) k.arp(b + q / 4, 0.4, v[up[q]] + 12, 0.1, { pan: Math.sin(q * 1.3 + i) * 0.7, bright: 0.5 + i * 0.05 });
        if (name === 'night') { if (i < 6) this.beat(k, b, i, { half: true, soft: 0.6 }); else for (let q = 0; q < 16; q += i === 7 ? 1 : 2) k.hit('snare', b + q / 4, 0.15 + (i - 6) * 0.25 + q * 0.02); } if (name === 'menu1') this.beat(k, b, i, { half: true, soft: 0.4 }); return;
      }
      this.beat(k, b, i, { open: big || name === 'cruise2', fill: i === 7 }); for (let q = 0; q < 16; q++) k.bass(b + q / 4, 0.22, root + (i === 7 && q > 11 ? [0, 12, 7, 12][q - 12] : q % 4 === 2 ? 12 : 0), q % 4 ? 0.8 : 1);
      up.forEach((n, q) => { if (big || name === 'cruise2' || i > 3 || q % 2 === 0) k.arp(b + q / 4, 0.24, v[n] + (big ? 12 : 0), q % 4 ? 0.09 : 0.12, { pan: q % 2 ? 0.55 : -0.55, bright: 0.6 + (name === 'cruise' ? i * 0.05 : 0.4) }); });
      if (big && i % 2 === 0) k.pad(b, 7.9, v, 0.5, { a: 0.03, r: 0.1, bright: 1.1 }); if (name === 'cruise2') for (const q of i % 2 ? [0, 3, 6] : [0, 3, 6, 10]) k.stab(b + q / 4, 0.4, v.slice(1), 0.4); if (name === 'cruise' && i > 3 && i % 2 === 0) k.pad(b, 7.9, v, 0.4, { a: 0.6, r: 0.2, bright: 0.7 }); });
    if (name === 'cruise2') { tune(k, 'lead', 8, [[0, 0.5, 76], [0.5, 0.5, 74], [1, 0.5, 72], [1.5, 1, 69], [3, 0.5, 72], [3.5, 0.5, 74], [4, 2.5, 76]], 0.12); tune(k, 'lead', 24, [[0, 0.5, 74], [0.5, 0.5, 71], [1, 0.5, 69], [1.5, 1, 67], [3, 0.5, 71], [3.5, 0.5, 74], [4, 2.5, 79]], 0.12); }
    if (name === 'chorus') tune(k, 'lead', 0, CR1, 0.15); if (name === 'chorus2') { tune(k, 'lead', 0, CR2, 0.15); second(k, 'lead', CR2, this, name, 0.08, { two: true }); }
    const soft = [[0, 3, 77], [3, 1, 76], [4, 4, 74], [8, 3, 79], [11, 1, 76], [12, 4, 71], [16, 3, 72], [19, 1, 74], [20, 4, 69], [24, 2, 71], [26, 2, 74], [28, 4, 79]]; if (name === 'night' || name === 'menu1') tune(k, 'bell', 0, soft, 0.13); if (name === 'menu0') tune(k, 'bell', 0, CR1.filter(q => q[1] >= 1.5), 0.12);
    if (name === 'night' || next === 'chorus') k.rise(24, 8, 0.16);
  },
};

// ================================================================ rock
const LB1 = [[0, 1.5, 71], [1.5, 0.5, 74], [2, 2, 76], [4, 1, 74], [5, 1, 71], [6, 2, 67], [8, 1.5, 72], [9.5, 0.5, 74], [10, 2, 76], [12, 1, 79], [13, 1, 76], [14, 2, 72], [16, 1.5, 74], [17.5, 0.5, 76], [18, 2, 79], [20, 1, 78], [21, 1, 74], [22, 2, 71], [24, 1.5, 69], [25.5, 0.5, 71], [26, 2, 74], [28, 1, 78], [29, 1, 76], [30, 2, 74]];
const LB2 = [...LB1.slice(0, 21), [28, 1, 78], [29, 1, 79], [30, 2, 81]], PEN = [64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88], steps = (b, l) => l.map((n, i) => [b + i / 4, 0.25, PEN[n]]);
const SOLO = [...steps(0, [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 6]), [4, 2, 83], [6, 0.5, 81], [6.5, 0.5, 79], [7, 0.5, 76], [7.5, 0.5, 74], [8, 1, 79], [9, 0.5, 78], [9.5, 0.5, 74], [10, 1, 71], [11, 0.5, 74], [11.5, 0.5, 71], ...steps(12, [6, 5, 4, 3, 5, 4, 3, 2, 4, 3, 2, 1, 3, 2, 1, 0]), [16, 1.5, 76], [17.5, 0.5, 79], [18, 1, 81], [19, 1, 79], [20, 0.5, 76], [20.5, 0.5, 79], [21, 0.5, 81], [21.5, 0.5, 83], [22, 2, 81], [24, 0.5, 79], [24.5, 0.5, 76], [25, 0.5, 79], [25.5, 0.5, 83], [26, 1, 84], [27, 1, 79], [28, 3, 81], [31, 1, 78]];
const rock = {
  id: 'rock', taste: 'chorus2', first: 'riff', calm: ['half'], mid: ['riff', 'riff2'], high: ['chorus', 'solo', 'chorus2'], name: 'Rock', title: 'Late Braking', bpm: 152, key: 'E minor', scale: [4, 6, 7, 9, 11, 0, 2], also: [10], voices: { kit: 'live', bass: 'pick', pad: 'organ', arp: 'clean', gtr: 'string', lead: 'solo' }, pump: null, room: 0.3, trim: { pad: 1.4 }, wide: 1.4,
  chords: { Em: [28, [52, 59, 64, 67, 71], 40], C: [36, [48, 55, 64, 67, 72], 48], G: [31, [50, 55, 59, 67, 71], 43], D: [38, [50, 57, 62, 66, 69], 50], A: [33, [52, 57, 64, 69, 76], 45] },
  prog: { riff: 'Em Em Em Em Em Em C D', riff2: 'Em Em Em Em Em Em C D', chorus: 'Em Em C C G G D D', chorus2: 'Em Em C C G G D D', half: 'C C D D Em Em Em Em', solo: 'Em Em G G A A C D', menu0: 'Em Em C C G G D D', menu1: 'C C D D Em Em Em Em' },
  plan: ['riff', 'riff2', 'chorus', 'half', 'solo', 'riff2', 'chorus2'], lite: ['riff', 'chorus', 'solo', 'chorus2'], menu: ['menu0', 'menu1'],
  mix: { riff: [-18.5, -21.5, -18.5, -30], riff2: [-18.5, -21.5, -18.5, -21], chorus: [-18.5, -22, -19.5, -18.5], chorus2: [-18.5, -22, -19.5, -18], half: [-20, -22, -20, -18.5], solo: [-18.5, -21.5, -20, -18], menu0: [-28, -25, -19.5, -18.5], menu1: [-25, -24, -19.5, -18.5] },
  beat(k, b, i, o) {
    if (o.fill) { for (const [q, d, r] of [[0, 'snare', 1], [2, 'snare', 1], [3, 'snare', 1], [4, 'snare', 1], [6, 'tom', 1.5], [7, 'tom', 1.5], [8, 'tom', 1.5], [10, 'tom', 1.2], [11, 'tom', 1.2], [12, 'tom', 0.95], [13, 'tom', 0.95], [14, 'snare', 1], [15, 'snare', 1]]) k.hit(d, b + q / 4, 0.6 + q * 0.02, r, (r - 1.2) * 1.2); for (const q of [0, 8, 12]) k.hit('kick', b + q / 4, 0.9); return; }
    for (const q of o.half ? [0, 10] : o.big ? [0, 6, 8, 14] : i % 2 ? [0, 3, 6, 10] : [0, 3, 8, 10]) k.hit('kick', b + q / 4, 0.94 * (o.soft || 1)); for (const q of o.half ? [8] : [4, 12]) k.hit('snare', b + q / 4, 0.9 * (o.soft || 1)); if (!o.half) k.hit('snare', b + 2.25, 0.12);
    for (let q = 0; q < 16; q += o.big || o.half ? 4 : 2) k.hit(o.big ? 'ride' : 'hat', b + q / 4, (q % 4 ? 0.24 : 0.36) * (o.soft || 1), 1, 0.3); if (o.big && i % 4 === 0) k.hit('crash', b, 0.42, 1, -0.3); if (o.big) for (const q of [2, 6, 10, 14]) k.hit('ride', b + q / 4, 0.2, 1, 0.3);
  },
  play(name, k, next) {
    const P = this.prog[name].split(' '), big = name.startsWith('chorus'), soft = name.startsWith('menu'), push = [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]]; if (!soft) k.hit('crash', 0, 0.46, 1, 0.3);
    each((i, b) => { const [root, v, g] = this.chords[P[i]];
      if (name === 'half' || soft) {
        [0, 2, 3, 4, 3, 2, 3, 1].forEach((n, q) => k.arp(b + q / 2, 0.8, v[n], 0.12, { pan: q % 2 ? 0.45 : -0.45 })); if (i % 2 === 0) k.pad(b, 7.8, v, 0.34, { a: 0.3, r: 0.5 });
        if (soft) { if (i % 2 === 0) k.sub(b, 7.6, root + (root < 34 ? 12 : 0), 0.45); if (name === 'menu1') this.beat(k, b, i, { half: true, soft: 0.45 }); return; }
        if (i === 7) this.beat(k, b, i, { fill: true }); else this.beat(k, b, i, { half: true }); k.gtr(b, 3.8, g, 0.5); k.bass(b, 2.4, root); k.bass(b + 2.5, 1.4, root); return;
      }
      this.beat(k, b, i, { big: big || name === 'solo', fill: i === 7 });
      if (name.startsWith('riff') && i < 6) for (const [q, l, o, m] of i % 2 ? [[0, 2, 0], [2, 1, 0, 1], [3, 1, 0, 1], [4, 2, 3], [6, 1, 0, 1], [7, 1, 0, 1], [8, 2, 5], [10, 2, 6], [12, 2, 5], [14, 2, 3]] : [[0, 2, 0], [2, 1, 0, 1], [3, 1, 0, 1], [4, 2, 3], [6, 1, 0, 1], [7, 1, 0, 1], [8, 2, 5], [10, 1, 0, 1], [11, 1, 0, 1], [12, 2, 3], [14, 1, 0, 1], [15, 1, 0, 1]]) { k.gtr(b + q / 4, l / 4 * 0.94, 40 + o, m ? 0.5 : 0.62, { mute: !!m }); k.bass(b + q / 4, l / 4 * 0.94, 28 + o); }
      else { for (const [q, l] of push) k.gtr(b + q / 4, l / 4 * 0.95, g, 0.6); for (let q = 0; q < 16; q += 2) k.bass(b + q / 4, 0.46, root + (q === 14 && i % 2 ? 12 : 0), q % 4 ? 0.85 : 1); }
      if ((big || name === 'solo') && i % 2 === 0) k.pad(b, P[i] === P[i + 1] ? 7.9 : 3.9, v, 0.4, { a: 0.03, r: 0.08 }); if ((big || name === 'solo') && i % 2 && P[i] !== P[i - 1]) k.pad(b, 3.9, v, 0.4, { a: 0.03, r: 0.08 }); });
    if (name === 'riff2') { tune(k, 'lead', 12, [[0, 0.5, 71], [0.5, 0.5, 74], [1, 0.5, 76], [1.5, 0.5, 74], [2, 1.75, 76]], 0.14); tune(k, 'lead', 28, [[0, 0.5, 74], [0.5, 0.5, 76], [1, 0.5, 78], [1.5, 0.5, 76], [2, 1.75, 78]], 0.14); }
    if (name === 'chorus') tune(k, 'lead', 0, LB1, 0.16); if (name === 'chorus2') { tune(k, 'lead', 0, LB2, 0.16); second(k, 'lead', LB2, this, name, 0.09, { two: true }); } if (name === 'solo') tune(k, 'lead', 0, SOLO, 0.16);
    if (name === 'half') tune(k, 'lead', 0, [[0, 4, 76], [4, 3, 79], [7, 1, 76], [8, 4, 78], [12, 3, 81], [15, 1, 78], [16, 6, 83], [22, 1, 81], [23, 1, 79], [24, 4, 76], [28, 3.8, 71]], 0.15); if (name === 'menu0') tune(k, 'bell', 0, LB1.filter(q => q[1] >= 1.5), 0.11); if (name === 'menu1') tune(k, 'bell', 0, [[0, 4, 76], [4, 4, 79], [8, 4, 78], [12, 4, 74], [16, 6, 71], [22, 2, 74], [24, 7, 76]], 0.11);
  },
};

// ================================================================ cinematic
const FL1 = [[0, 2, 67], [2, 1, 72], [3, 1, 74], [4, 3, 75], [7, 1, 74], [8, 3, 72], [11, 1, 70], [12, 3, 72], [15, 1, 75], [16, 2, 79], [18, 1, 77], [19, 1, 75], [20, 3, 75], [23, 1, 74], [24, 3, 77], [27, 1, 75], [28, 3, 74], [31, 1, 70]];
const FL2 = [...FL1.slice(0, 14), [24, 3, 77], [27, 1, 75], [28, 2, 74], [30, 1, 71], [31, 1, 74]];
const film = {
  id: 'film', taste: 'theme2', first: 'launch', calm: ['calm'], mid: ['rise', 'launch'], high: ['theme', 'storm', 'theme2'], name: 'Cinematic', title: 'Five Red Lights', bpm: 144, key: 'C minor', scale: [0, 2, 3, 5, 7, 8, 10], also: [11], voices: { kit: 'drums', bass: 'low', pad: 'strings', arp: 'spic', stab: 'brass', lead: 'horn' }, pump: null, room: 0.5, trim: { arp: 1.1 }, wide: 1.2, air: 6,
  chords: { Cm: [36, [48, 55, 60, 63, 67], [60, 63, 67, 72]], Ab: [32, [48, 56, 60, 63, 68], [60, 63, 68, 72]], Eb: [39, [51, 58, 63, 67, 70], [58, 63, 67, 70]], Bb: [34, [50, 53, 58, 62, 65], [58, 62, 65, 70]], Fm: [29, [48, 53, 56, 60, 65], [60, 65, 68, 72]], G: [31, [47, 55, 59, 62, 67], [59, 62, 67, 71]] },
  prog: { launch: 'Cm Cm Ab Ab Cm Cm Fm G', theme: 'Cm Cm Ab Ab Eb Eb Bb Bb', storm: 'Cm Cm Fm G Cm Cm Ab G', theme2: 'Cm Cm Ab Ab Eb Eb Bb G', calm: 'Ab Ab Eb Eb Fm Fm G G', rise: 'Cm Cm Ab Ab Fm Fm G G', menu0: 'Cm Cm Ab Ab Eb Eb Bb Bb', menu1: 'Ab Ab Eb Eb Fm Fm G G' },
  plan: ['launch', 'theme', 'storm', 'theme2', 'calm', 'rise'], lite: ['launch', 'theme', 'storm', 'theme2'], menu: ['menu0', 'menu1'],
  mix: { launch: [-19, -22, -18.5, -30], theme: [-20, -22.5, -20.5, -18], storm: [-18.5, -21.5, -18, -30], theme2: [-19, -22, -19.5, -17.5], calm: [-28, -25, -20, -18.5], rise: [-22, -23, -19.5, -30], menu0: [-30, -25, -20, -18.5], menu1: [-30, -25, -20, -18.5] },
  ost(k, b, t, v) { [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 0, 2, 0].forEach((n, q) => k.arp(b + q / 4, 0.2, t[n], v * ([0, 3, 6, 8, 11, 14].includes(q) ? 1 : 0.6), { pan: -0.35 })); },
  play(name, k, next) {
    const P = this.prog[name].split(' '), calm = name === 'calm' || name.startsWith('menu'), full = name === 'storm' || name === 'theme2'; if (!calm && name !== 'rise') { k.hit('crash', 0, 0.55, 1, 0.1); k.hit('boom', 0, 0.8); }
    each((i, b) => { const [root, v, t] = this.chords[P[i]], whole = P[i] === P[i + 1] && i % 2 === 0, hold = whole ? 7.8 : i % 2 && P[i] === P[i - 1] ? 0 : 3.85;
      if (calm) { if (hold) { k.pad(b, hold, v, 0.42, { a: 0.5, r: 0.8, inst: 'choir' }); k.pad(b, hold, v.slice(0, 3), 0.3, { a: 0.7, r: 0.8 }); k.sub(b, hold, root + (root < 34 ? 12 : 0), 0.42); } [0, 1, 2, 1, 3, 2, 1, 2].forEach((n, q) => k.arp(b + q / 2, 0.5, t[n] + 12, 0.08, { pan: 0.4, inst: 'keys' })); if (i === 7 && name === 'calm') for (let q = 0; q < 16; q++) k.hit('timp', b + q / 4, 0.2 + q * 0.04, 1); return; }
      this.ost(k, b, t, name === 'theme' ? 0.09 : name === 'rise' ? 0.05 + i * 0.012 : 0.13);
      if (name === 'rise') { if (hold) k.pad(b, hold, v, 0.3 + i * 0.03, { a: 0.8, r: 0.3 }); k.bass(b, 3.9, root, 0.6 + i * 0.05); k.hit('kick', b, 0.5 + i * 0.06); if (i > 3) for (let q = 0; q < 16; q += i > 5 ? 1 : 2) k.hit('snare', b + q / 4, 0.08 + (i - 4) * 0.12 + q * 0.012); if (i % 2) k.hit('timp', b + 3, 0.5); return; }
      for (const [q, w] of name === 'theme' ? [[0, 1], [6, 0.6], [8, 0.8], [14, 0.55]] : [[0, 1], [3, 0.62], [6, 0.82], [8, 0.95], [10, 0.5], [11, 0.55], [14, 0.8]]) k.hit(q === 0 || q === 8 ? 'kick' : 'tom', b + q / 4, w * 0.9, 1, q === 0 ? 0 : (q % 3 - 1) * 0.35); if (full) for (const [q, w] of [[4, 0.6], [6, 0.24], [7, 0.24], [12, 0.62], [14, 0.3], [15, 0.36]]) k.hit('snare', b + q / 4, w, 1, 0.2); if (i % 4 === 0 && i) k.hit('crash', b, 0.4, 1.06, -0.2);
      for (const [q, l] of name === 'theme' ? [[0, 2], [2, 2]] : [[0, 0.7], [0.75, 0.7], [1.5, 0.45], [2, 0.7], [2.75, 0.7], [3.5, 0.45]]) k.bass(b + q, l * 0.95, root);
      if (name === 'launch') { if (i % 2 === 0) for (const [q, l] of [[0, 0.55], [0.75, 0.55], [1.5, 1.9]]) k.stab(b + q, l, v.slice(0, 4), 0.5); else k.stab(b + 2, 1.8, v.slice(0, 4), 0.42, { a: 0.35 }); }
      if (name === 'storm') { for (const [q, l, n] of [[0, 0.7, 0], [0.75, 0.7, 1], [1.5, 0.45, 2], [2, 0.7, 1], [2.75, 0.7, 2], [3.5, 0.45, 3]]) k.stab(b + q, l * 0.92, [t[n] - 12, t[n]], 0.55); if (hold) k.pad(b, hold, v, 0.3, { a: 0.1, r: 0.2 }); }
      if (name.startsWith('theme') && hold) { k.pad(b, hold, v, 0.36, { a: 0.18, r: 0.35 }); if (full) k.pad(b, hold, v.slice(1), 0.36, { a: 0.2, r: 0.4, inst: 'choir' }); } });
    if (name === 'theme') tune(k, 'lead', 0, FL1, 0.16); if (name === 'theme2') { tune(k, 'lead', 0, FL2, 0.15); tune(k, 'lead', 0, FL2, 0.09, { up: 12, two: true, inst: 'strings' }); tune(k, 'stab', 0, [], 0); for (const [b, l, m] of [[0, 4, 63], [4, 4, 67], [8, 4, 68], [12, 4, 63], [16, 4, 70], [20, 4, 67], [24, 4, 65], [28, 4, 62]]) k.stab(b, l * 0.95, [m - 12, m], 0.3, { a: 0.12 }); }
    const slow = [[0, 6, 72], [6, 2, 70], [8, 6, 67], [14, 2, 70], [16, 6, 68], [22, 2, 65], [24, 4, 62], [28, 3.8, 71]]; if (name === 'calm' || name === 'menu1') tune(k, 'lead', 0, slow, 0.14, { inst: 'strings' }); if (name === 'menu0') tune(k, 'bell', 0, FL1.filter(q => q[1] > 1), 0.12);
    if (name === 'rise') k.rise(20, 12, 0.18);
  },
};
// ================================================================ desert
const CL1 = [[0, 1.5, 74], [1.5, 0.5, 75], [2, 1, 78], [3, 1, 79], [4, 2, 78], [6, 0.5, 79], [6.5, 0.5, 78], [7, 1, 75], [8, 3, 79], [11, 1, 78], [12, 1.5, 79], [13.5, 0.5, 81], [14, 1, 82], [15, 1, 79], [16, 3, 84], [19, 1, 82], [20, 1.5, 79], [21.5, 0.5, 78], [22, 2, 75], [24, 1.5, 74], [25.5, 0.5, 75], [26, 1, 78], [27, 1, 75], [28, 3, 74], [31, 1, 69]];
const CL2 = [...CL1.slice(0, 14), [16, 3, 86], [19, 1, 84], [20, 1.5, 79], [21.5, 0.5, 78], [22, 2, 75], [24, 1.5, 79], [25.5, 0.5, 78], [26, 1, 75], [27, 1, 79], [28, 3, 78], [31, 1, 74]];
const sand = {
  id: 'sand', taste: 'chorus', name: 'Desert', title: 'Caravan Lights', bpm: 132, key: 'D Hijaz', scale: [2, 3, 6, 7, 9, 10, 0], also: [1], voices: { kit: 'sand', bass: 'roll', pad: 'strings', arp: 'oud', stab: 'brass', gtr: 'synth', lead: 'ney' }, pump: [0.4, 0.66, 0.18], room: 0.2, trim: { arp: 1.5 }, wide: 1.6, air: 2,
  first: 'drive', calm: ['break'], mid: ['drive', 'drive2'], high: ['chorus', 'heavy', 'chorus2'],
  chords: { D: [38, [50, 57, 62, 66, 69]], Eb: [39, [51, 55, 58, 63, 67]], Cm: [36, [48, 55, 60, 63, 67]], Gm: [31, [43, 55, 58, 62, 67]] },
  prog: { drive: 'D D D D Eb Eb D D', drive2: 'D D Eb D Gm Gm Cm D', chorus: 'D D Eb Eb Cm Cm D D', chorus2: 'D D Eb Eb Gm Cm Eb D', break: 'Gm Gm D D Cm Cm D D', heavy: 'D D D Eb D D Cm Eb', menu0: 'D D Eb Eb Cm Cm D D', menu1: 'Gm Gm D D Eb Eb D D' },
  plan: ['drive', 'drive2', 'chorus', 'heavy', 'break', 'chorus2'], lite: ['drive', 'chorus', 'heavy', 'chorus2'], menu: ['menu0', 'menu1'],
  mix: { drive: [-18.5, -21, -21.5, -30], drive2: [-18.5, -21, -21.5, -20.5], chorus: [-18.5, -21.5, -21, -18.5], chorus2: [-18.5, -21.5, -20.5, -18], break: [-24, -24, -20, -18.5], heavy: [-18, -21, -19.5, -21.5], menu0: [-27, -25, -19.5, -18.5], menu1: [-25, -24, -19.5, -18.5] },
  // hand drums: the old walk of dum and tek, with small strokes between, and a modern kick below it when it gets busy
  beat(k, b, i, o) {
    const s = o.soft || 1; for (const [q, v] of [[0, 0.95], [8, 0.85]]) k.hit('dum', b + q / 4, v * s); for (const [q, v] of [[2, 0.72], [6, 0.8], [12, 0.85]]) k.hit('tek', b + q / 4, v * s, 1, 0.18); if (!o.bare) for (const [q, v] of i % 2 ? [[3, 0.22], [5, 0.2], [7, 0.3], [10, 0.34], [11, 0.3], [13, 0.24], [14, 0.4], [15, 0.36]] : [[3, 0.2], [7, 0.26], [10, 0.3], [11, 0.22], [14, 0.34], [15, 0.24]]) k.hit('ka', b + q / 4 + (q % 2 ? 0.01 : 0), v * s, 1, -0.22);
    if (o.floor) { for (const q of [0, 4, 8, 12]) k.hit('kick', b + q / 4, 0.92); for (const q of [4, 12]) k.hit('snare', b + q / 4, 0.62); } else if (o.kick) for (const q of i % 2 ? [0, 7, 10] : [0, 10]) k.hit('kick', b + q / 4, 0.85); for (let q = 0; q < 16; q += o.bare ? 2 : 1) k.hit('hat', b + q / 4, [0.26, 0.1, 0.18, 0.12][q % 4] * s, 1, 0.3); if (o.open) for (const q of [2, 6, 10, 14]) k.hit('open', b + q / 4, 0.15, 1, -0.3);
    if (o.fill) for (let q = 8; q < 16; q++) k.hit(q % 3 ? 'tek' : 'dum', b + q / 4, 0.4 + (q - 8) * 0.06, 1 + (q % 2) * 0.06, (q % 4 - 1.5) * 0.25);
  },
  riff: { D: [62, 63, 66, 67, 66, 63, 62, 60, 62, 66, 67, 69, 67, 66, 63, 62], Eb: [63, 67, 70, 67, 66, 67, 63, 62, 63, 66, 67, 70, 69, 67, 66, 63], Cm: [60, 63, 67, 63, 62, 63, 60, 58, 60, 62, 63, 67, 66, 63, 62, 60], Gm: [67, 70, 74, 70, 69, 67, 66, 67, 70, 69, 67, 66, 67, 63, 62, 60] },
  oud(k, b, c, v, busy, up = 0) { this.riff[c].forEach((n, q) => { if (!busy && ![0, 3, 4, 6, 8, 10, 12, 14].includes(q)) return; k.arp(b + q / 4, q % 4 === 0 ? 0.6 : 0.3, n + up, v * (q % 4 === 0 ? 1 : 0.68), { pan: q % 2 ? 0.28 : -0.1 }); }); },
  play(name, k, next) {
    const P = this.prog[name].split(' '), big = name.startsWith('chorus'), slow = name.startsWith('menu') || name === 'break';
    if (slow) {
      each((i, b) => { const [root, v] = this.chords[P[i]]; if (i % 2 === 0) { k.pad(b, 7.8, v, 0.42, { a: 0.6, r: 0.8, bright: 0.6 }); k.sub(b, 7.6, root + (root < 34 ? 12 : 0), 0.5); } if (name !== 'menu0' || i > 1) this.oud(k, b, P[i], 0.11, false); if (name === 'break') { if (i < 7) this.beat(k, b, i, { bare: true, soft: 0.7 }); else for (let q = 0; q < 16; q++) k.hit(q % 3 ? 'tek' : 'dum', b + q / 4, 0.18 + q * 0.045); } if (name === 'menu1') this.beat(k, b, i, { bare: true, soft: 0.45 }); });
      const calm = [[0, 3, 74], [3, 1, 75], [4, 3, 70], [7, 1, 69], [8, 3, 69], [11, 1, 66], [12, 4, 62], [16, 3, 72], [19, 1, 74], [20, 4, 67], [24, 2, 66], [26, 1, 67], [27, 1, 69], [28, 4, 74]], menu = [[0, 3, 74], [3, 1, 70], [4, 3, 67], [7, 1, 69], [8, 3, 66], [11, 1, 69], [12, 4, 74], [16, 3, 75], [19, 1, 74], [20, 4, 70], [24, 2, 69], [26, 1, 67], [27, 1, 66], [28, 4, 62]]; tune(k, 'lead', 0, name === 'menu0' ? CL1.filter(q => q[1] >= 1.5) : name === 'menu1' ? menu : calm, 0.13); if (next === 'chorus2' || next === 'chorus') k.rise(24, 8, 0.15); return;
    }
    k.hit('crash', 0, 0.42, 1, 0.1); k.hit('boom', 0, 0.55);
    each((i, b) => { const [root, v] = this.chords[P[i]]; this.beat(k, b, i, { kick: name === 'drive2', floor: big || name === 'heavy', open: big, fill: i === 7 });
      for (const [q, l, o] of i % 2 ? [[0, 2, 0], [3, 2, 0], [6, 2, 12], [8, 2, 0], [11, 2, 0], [14, 2, 7]] : [[0, 3, 0], [3, 2, 0], [6, 2, 12], [10, 2, 0], [12, 2, 12], [14, 2, 0]]) k.bass(b + q / 4, l / 4, root + (o === 7 && !this.scale.includes((root + 7) % 12) ? 12 : o), q % 4 ? 0.8 : 1);
      if (name === 'drive') { this.oud(k, b, P[i], 0.13, i > 3); if (i > 3 && i % 2 === 0) k.pad(b, 7.8, v, 0.3, { a: 0.8, r: 0.3, bright: 0.7 }); } if (name === 'drive2') this.oud(k, b, P[i], 0.13, true);
      if (big) { k.pad(b, 3.88, v, 0.4, { a: 0.05, r: 0.14, bright: 1.05 }); this.oud(k, b, P[i], 0.1, true); }
      if (name === 'heavy') { for (const [q, l] of [[0, 3], [3, 1], [4, 1], [6, 2], [8, 3], [11, 1], [12, 1], [14, 2]]) k.gtr(b + q / 4, l * 0.235, root + 12, l > 1 ? 0.55 : 0.4, { mute: l === 1 }); for (let q = 0; q < 16; q++) k.arp(b + q / 4, 0.2, v[[1, 2, 3, 2][q % 4]], q % 4 ? 0.05 : 0.08, { pan: -0.4, inst: 'spic' }); if (i % 2 === 0) for (const [q, l] of [[0, 0.6], [1.5, 1.2]]) k.stab(b + q, l, v.slice(1), 0.34); } });
    if (name === 'drive2') tune(k, 'lead', 0, [[0, 0.5, 74], [0.5, 0.5, 75], [1, 0.5, 78], [1.5, 0.5, 75], [2, 1.5, 74], [4.5, 0.5, 69], [5, 0.5, 72], [5.5, 0.5, 74], [6, 1.75, 78], [16, 0.5, 79], [16.5, 0.5, 82], [17, 0.5, 79], [17.5, 0.5, 78], [18, 1.5, 79], [20.5, 0.5, 74], [21, 0.5, 75], [21.5, 0.5, 78], [22, 1.75, 79], [24, 1, 84], [25, 1, 79], [26, 1.5, 75], [28, 1, 78], [29, 1, 75], [30, 2, 74]], 0.13);
    if (name === 'heavy') tune(k, 'lead', 16, [[0, 0.5, 74], [0.5, 0.5, 75], [1, 0.5, 78], [1.5, 0.5, 79], [2, 1.5, 78], [4.5, 0.5, 75], [5, 0.5, 74], [5.5, 0.5, 72], [6, 1.75, 74], [8, 0.5, 72], [8.5, 0.5, 75], [9, 1, 79], [10, 2, 75], [12.5, 0.5, 78], [13, 0.5, 79], [13.5, 2, 82]], 0.12);
    if (name === 'chorus') tune(k, 'lead', 0, CL1, 0.16); if (name === 'chorus2') { tune(k, 'lead', 0, CL2, 0.15); tune(k, 'lead', 0, CL2, 0.08, { two: true, inst: 'strings', up: -12 }); } if (next === 'chorus' || next === 'heavy') k.rise(24, 8, 0.15);
  },
};
export const STYLES = { dnb, wave, rock, film, sand };
