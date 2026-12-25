// Decides what the band plays next, eight bars at a time, from how the race is going.
export class Setlist {
  constructor(style) { this.S = style; this.past = []; this.loud = 0; }
  // heat: 0 when you are alone on the road, 1 when you are wheel to wheel. ready: the sections that can be played already
  pick(heat, mood, ready) {
    const S = this.S, last = this.past.at(-1), ok = l => l.filter(n => ready.has(n)); let pool;
    if (mood === 'final') pool = S.high; else if (mood === 'pit') pool = [...S.calm, ...S.mid]; else if (mood === 'listen') pool = this.past.length % 3 === 1 ? S.mid : S.high;
    else pool = heat > 0.6 && (this.loud < 3 || heat > 0.88) ? S.high : heat > 0.24 || S.calm.includes(last) ? S.mid : S.calm; // after three loud ones the drums need a rest, unless the fight is really on
    let list = ok(pool); if (!list.length || (list.length === 1 && list[0] === last)) list = ok([...S.mid, ...S.high]); if (!list.length) list = [...ready]; if (!list.length) return null; if (list.length > 1) list = list.filter(n => n !== last);
    const n = list.reduce((a, b) => this.past.lastIndexOf(b) < this.past.lastIndexOf(a) ? b : a); this.loud = S.high.includes(n) ? this.loud + 1 : 0; this.past.push(n); if (this.past.length > 40) this.past.shift(); return n;
  }
}
// How exciting the race is for one driver right now, from 0 to 1. gaps are in seconds; news: seconds since the last change of position
export function heatOf({ ahead, behind, news = 99, since = 99, speed = 0, last = false }) { const near = g => g == null ? 0 : Math.max(0, 1 - g / 2.4) ** 0.8; return Math.min(1, 0.16 + 0.62 * Math.max(near(ahead), near(behind) * 0.92) + 0.14 * Math.min(near(ahead), near(behind)) + 0.3 * Math.max(0, 1 - news / 9) + 0.5 * Math.max(0, 1 - since / 26) + 0.08 * Math.min(1, speed / 80) + (last ? 0.3 : 0)); }
