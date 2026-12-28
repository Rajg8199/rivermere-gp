import { clamp } from './spec.js';
// Decides how finely the scene is drawn: as finely as this computer can manage at a steady rate, 60 pictures a second on most screens (see Beat below).
// The window itself always keeps its full resolution. When the scene has to be drawn smaller for a while, it is enlarged and sharpened (finish.js), and grows back as soon as there is time for it.
const STEP = 0.05, WINDOW = 45, LATE = 1.044, FINE = 1.026, REST = 2.5; // sizes in steps of 5 %; 45 pictures at a time; when a picture counts as late, and when there is time to spare, compared with the time it should take
const step = v => Math.round(v / STEP) * STEP;
export class Pace {
  // soft: a floor for as long as something else keeps the computer busy, so that the picture is not blamed for it. begin: the share it started with
  constructor() { this.on = true; this.goal = 1 / 60; /* seconds a picture should take */ this.soft = this.long = this.mean = 0; this.set(0.5, 1, 1); }
  // low, top: the smallest and largest share of the full size; k: where to begin
  set(low, top, k = top) { this.low = low; this.top = top; this.k = this.begin = clamp(step(k), low, top); this.fps = 0; this.fail = null; this.giveUp = 20; this.calm(); }
  // forget what was measured: after a pause, a change of scene, or anything else that says nothing about the speed of drawing. s: seconds to look away
  calm(s = REST, sure = 0) { this.list = []; this.away = s; this.sure = sure; this.bad = this.good = 0; this.trial = null; }
  // collects pictures until there are enough to judge: fewer will do when each of them takes long
  enough(real) { const n = this.list.push(real); const s = this.list.reduce((a, b) => a + b, 0); return n >= WINDOW || (n >= 14 && s > 1.2) || (n >= 5 && s > 1.6); }
  // real: seconds since the last picture. Gives the new share when it should change, otherwise null
  tick(real) {
    // one very long picture is a hiccup, or the window was hidden. When they keep coming, this computer cannot keep up at all, and they count like any others
    if (real <= 0.25) this.long = 0; else if (real > 4 || ++this.long < 4) { this.calm(0.5); return null; }
    const { goal } = this, late = goal * LATE; if (this.fail) this.fail.t += real; if (this.away > 0) {
      this.away -= real; if (!this.sure || !this.enough(real)) return null;
      // looking away because the size was not to blame (sure: how long a picture took then). When everything gets much slower meanwhile, that no longer holds
      const l = this.list.sort((a, b) => a - b), mean = l.slice(0, -2).reduce((a, b) => a + b, 0) / (l.length - 2); this.list = []; this.mean = mean; if (mean > this.sure * 1.3 && mean > late) { this.calm(0.05); this.giveUp = 20; } return null;
    }
    if (!this.enough(real)) return null;
    // one or two long pictures come from loading or from other programs. What counts is whether pictures are late again and again
    const l = this.list.sort((a, b) => a - b), mean = l.slice(0, -2).reduce((a, b) => a + b, 0) / (l.length - 2); this.fps = l.length / l.reduce((a, b) => a + b, 0); this.list = []; this.mean = mean; if (!this.on) return null;
    // did the last step down help? If a smaller picture is no quicker even at the second look, the size was not the reason: put it back, and leave it alone for longer each time
    if (this.trial) { const { first, was } = this.trial; if (mean <= late || mean < was * 0.965) this.trial = null; else if (++this.trial.looks < 2) return null; else { const k = this.to(first); this.calm(this.giveUp, mean); this.giveUp = Math.min(300, this.giveUp * 2.5); this.fail = null; return k; } }
    if (mean > late) {
      const far = mean > goal * 2.7; /* so slow that there is no time for small steps */ this.good = 0; if ((++this.bad < 2 && !far) || this.k <= Math.max(this.low, this.soft) + 1e-6) return null; this.bad = 0; const first = this.k, again = this.fail && this.k >= this.fail.k - 1e-6; this.fail = { k: this.k, t: 0, wait: again ? Math.min(300, this.fail.wait * 2) : 15 };
      const to = clamp(step(this.k * clamp(Math.sqrt(goal * 0.972 / mean), far ? 0.4 : 0.8, 0.95) - 1e-6), Math.max(this.low, Math.min(this.k, this.soft)), Math.max(this.low, this.k - STEP)), k = this.to(to); this.trial = { first, was: mean, looks: 0 }; return k;
    }
    this.bad = 0; if (mean > goal * FINE) { this.good = 0; return null; } if (this.k >= this.top - 1e-6) return null;
    // steady for about three seconds: try one step finer, but not a size that has just failed
    if (++this.good < 4) return null; const next = Math.min(this.top, step(this.k + (this.fail && this.fail.k - this.k > 0.12 ? 2 : 1) * STEP)); /* far below the size that failed, climb faster */ if (this.fail && next >= this.fail.k - 1e-6 && this.fail.t < this.fail.wait) return null; this.good = 0; return this.to(next);
  }
  // even the smallest picture comes too late, or a smaller one would be no quicker
  get beaten() { return this.on && this.mean > this.goal * 1.07 && (this.k <= Math.max(this.low, this.soft) + 0.011 || this.sure > 0); }
  to(k) { k = clamp(k, this.low, this.top); if (Math.abs(k - this.k) < 1e-6) return null; this.k = k; this.list = []; this.away = 0.25; return k; }
}

// How often a picture is drawn. A screen can only show a new one at fixed moments, 60, 90, 120 or 144 times a second. Pictures that come at every one of them, or at every second one, look smooth;
// when one comes after two moments and the next after three, the game looks jerky, however many there are. So it draws at every nth moment, and n is the smallest number this computer can keep up with.
const RATES = [240, 165, 144, 120, 100, 90, 82.5, 75, 72, 60, 50], SLOWEST = 1 / 28, near = (q, l, by = 0.022) => l.find(r => Math.abs(q * r - 1) < by);
export class Beat {
  // most: about how many pictures a second are enough. A phone that drew 120 would soon be hot, and then slow
  constructor(most = 1e4) { this.most = most; this.h = 1 / 60; this.n = this.base = 1; this.took = 0; this.seen = this.at = -9; this.list = []; this.wait = 25; this.idle = 0; this.trial = null; }
  // seconds from one picture to the next
  get goal() { return this.h * this.n; }
  // while nothing is going on: how fast is the screen? Browsers that save the battery show 30, however quick the computer is
  async listen(next = f => requestAnimationFrame(f)) { const l = []; let last = 0; for (let i = 0; i < 18; i++) { const t = await new Promise(next) / 1000; if (last) l.push(t - last); last = t; } l.sort((a, b) => a - b); const r = near(l[8], [...RATES, 30], 0.03); if (r) { this.h = 1 / r; this.choose(); } }
  // t: this moment of the screen, in seconds, as the browser gives it. Is it time for a picture?
  due(t) { const d = t - this.seen; this.seen = t; if (d > 0.002 && d < 0.09) this.learn(d); if (t > this.at && t - this.at < this.goal - this.h * 0.5) return false; this.at = t; return true; }
  // the window may be moved to another screen, or the battery saver come on or go. Late pictures only make the time between two moments longer, by whole moments: that says nothing about the screen
  learn(d) { const l = this.list; if (l.push(d) < 40) return; l.sort((a, b) => a - b); const quick = l[5], usual = l[20]; this.list = []; const fits = q => near(q, [1, 2, 3, 4, 5, 6].map(k => 1 / (k * this.h)), 0.035), r = !fits(quick) ? near(quick, RATES) : !fits(usual) ? near(usual, RATES) : 0; if (r && Math.abs(1 / r - this.h) > 1e-4) { this.h = 1 / r; this.choose(); } }
  // took: how long this computer takes for one picture. Less often than 55 times a second only when nothing else helps
  choose(took = this.took) { this.took = took; const { h } = this; let n = 1; while (h * n < 1 / this.most - 1e-4 && !(h * n > took * 1.6 && h * n > 0.01)) n++; while (h * n < took * 1.12 && h * (n + 1) < 1 / 55) n++; this.n = this.base = n; this.idle = 0; this.trial = null; }
  // draw less often, but evenly. Says whether that was possible
  slower() { if (this.h * (this.n + 1) > SLOWEST) return false; if (this.trial) { this.wait = Math.min(200, this.wait * 2); this.trial = null; } this.n++; this.idle = 0; return true; }
  // after a while in peace it tries the quicker beat again, for a moment. late: do pictures come too late just now? Says whether anything has changed
  rest(dt, late) { if (this.trial !== null) { this.trial += dt; if (late && this.trial > 0.7) return this.slower(); if (this.trial > 6) this.trial = null; return false; } if (this.n <= this.base || late) { this.idle = 0; return false; } if ((this.idle += dt) < this.wait) return false; this.idle = 0; this.n--; this.trial = 0; return true; }
}
