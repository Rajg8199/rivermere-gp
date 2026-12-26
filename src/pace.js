import { clamp } from './spec.js';
// Decides how finely the scene is drawn: as finely as this computer can manage at a steady 60 pictures a second.
// The window itself always keeps its full resolution. When the scene has to be drawn smaller for a while, it is enlarged and sharpened (finish.js), and grows back as soon as there is time for it.
const STEP = 0.05, WINDOW = 45, LATE = 0.0174, FINE = 0.0171, REST = 2.5; // sizes in steps of 5 %; 45 pictures at a time; one picture at 60 a second takes 0.0167 s
const near = v => Math.round(v / STEP) * STEP;
export class Pace {
  // soft: a floor for as long as something else keeps the computer busy, so that the picture is not blamed for it. begin: the share it started with
  constructor() { this.on = true; this.soft = this.long = 0; this.set(0.5, 1, 1); }
  // low, top: the smallest and largest share of the full size; k: where to begin
  set(low, top, k = top) { this.low = low; this.top = top; this.k = this.begin = clamp(near(k), low, top); this.fps = 0; this.fail = null; this.giveUp = 20; this.calm(); }
  // forget what was measured: after a pause, a change of scene, or anything else that says nothing about the speed of drawing. s: seconds to look away
  calm(s = REST, sure = 0) { this.list = []; this.away = s; this.sure = sure; this.bad = this.good = 0; this.trial = null; }
  // collects pictures until there are enough to judge: fewer will do when each of them takes long
  enough(real) { const n = this.list.push(real); const s = this.list.reduce((a, b) => a + b, 0); return n >= WINDOW || (n >= 14 && s > 1.2) || (n >= 5 && s > 1.6); }
  // real: seconds since the last picture. Gives the new share when it should change, otherwise null
  tick(real) {
    // one very long picture is a hiccup, or the window was hidden. When they keep coming, this computer cannot keep up at all, and they count like any others
    if (real <= 0.25) this.long = 0; else if (real > 4 || ++this.long < 4) { this.calm(0.5); return null; }
    if (this.fail) this.fail.t += real; if (this.away > 0) {
      this.away -= real; if (!this.sure || !this.enough(real)) return null;
      // looking away because the size was not to blame (sure: how long a picture took then). When everything gets much slower meanwhile, that no longer holds
      const l = this.list.sort((a, b) => a - b), mean = l.slice(0, -2).reduce((a, b) => a + b, 0) / (l.length - 2); this.list = []; if (mean > this.sure * 1.3 && mean > LATE) { this.calm(0.05); this.giveUp = 20; } return null;
    }
    if (!this.enough(real)) return null;
    // one or two long pictures come from loading or from other programs. What counts is whether pictures are late again and again
    const l = this.list.sort((a, b) => a - b), mean = l.slice(0, -2).reduce((a, b) => a + b, 0) / (l.length - 2); this.fps = l.length / l.reduce((a, b) => a + b, 0); this.list = []; if (!this.on) return null;
    // did the last step down help? If a smaller picture is no quicker even at the second look, the size was not the reason: put it back, and leave it alone for longer each time
    if (this.trial) { const { first, was } = this.trial; if (mean <= LATE || mean < was * 0.965) this.trial = null; else if (++this.trial.looks < 2) return null; else { const k = this.to(first); this.calm(this.giveUp, mean); this.giveUp = Math.min(300, this.giveUp * 2.5); this.fail = null; return k; } }
    if (mean > LATE) {
      const far = mean > 0.045; /* so slow that there is no time for small steps */ this.good = 0; if ((++this.bad < 2 && !far) || this.k <= Math.max(this.low, this.soft) + 1e-6) return null; this.bad = 0; const first = this.k, again = this.fail && this.k >= this.fail.k - 1e-6; this.fail = { k: this.k, t: 0, wait: again ? Math.min(300, this.fail.wait * 2) : 15 };
      const to = clamp(near(this.k * clamp(Math.sqrt(0.0162 / mean), far ? 0.4 : 0.8, 0.95) - 1e-6), Math.max(this.low, Math.min(this.k, this.soft)), Math.max(this.low, this.k - STEP)), k = this.to(to); this.trial = { first, was: mean, looks: 0 }; return k;
    }
    this.bad = 0; if (mean > FINE) { this.good = 0; return null; } if (this.k >= this.top - 1e-6) return null;
    // steady for about three seconds: try one step finer, but not a size that has just failed
    if (++this.good < 4) return null; const next = Math.min(this.top, near(this.k + (this.fail && this.fail.k - this.k > 0.12 ? 2 : 1) * STEP)); /* far below the size that failed, climb faster */ if (this.fail && next >= this.fail.k - 1e-6 && this.fail.t < this.fail.wait) return null; this.good = 0; return this.to(next);
  }
  to(k) { k = clamp(k, this.low, this.top); if (Math.abs(k - this.k) < 1e-6) return null; this.k = k; this.list = []; this.away = 0.25; return k; }
}
