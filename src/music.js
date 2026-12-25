import { STYLES } from './score.js';
import { makeStudio, balance, stemLoudness } from './studio.js';
import { law } from './loudness.js';
import { Setlist } from './setlist.js';
export { STYLES };
// which piece suits which circuit, for players who leave the choice to the game
export const SUITS = { rivermere: 'dnb', meridian: 'wave', zahra: 'sand', kessel: 'film', thornwick: 'rock' };
// a pause for the page to breathe; the short kind is a message, because timers are slowed down in background tabs.
// While somebody is driving, work goes on only once in every picture, after that picture has been drawn, so writing music never costs the race its smoothness
let gentle = false; const message = r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); };
const rest = ms => new Promise(r => { if (ms) return setTimeout(r, ms); if (!gentle || document.hidden) return message(r); let done = false; const go = () => { if (!done) { done = true; message(r); } }; requestAnimationFrame(go); setTimeout(go, 60); }); rest.slice = () => gentle ? 2.5 : 7; // how many milliseconds of work fit between two pauses
const LOUD = { menu: -18, race: -15 }; // how loud each kind of music is mastered (LUFS)

// Renders one piece: sections side by side, a few at a time, then overlapped so echoes ring across the joins and the loop never stops.
export async function render(style, kind, sr, lite, studio = makeStudio(style, sr), alive = () => true) {
  const cache = studio.cache ||= {}, plan = kind === 'taste' ? [style.taste] : kind === 'menu' ? style.menu : lite ? style.lite : style.plan, todo = [...new Set(plan)], done = {}, log = {}, next = n => plan[(plan.indexOf(n) + 1) % plan.length];
  await studio.warm(todo, rest);
  const worker = async () => { while (todo.length && alive()) { const n = todo.shift(); if (cache[n]) { done[n] = cache[n]; continue; } await rest(0); const b = await balance(await studio.section(n, next(n), undefined, rest), style.mix[n], sr, studio.SEC, style.wide, rest); done[n] = b.ch; log[n] = b.seen; if (kind === 'taste') cache[n] = b.ch; } }; await Promise.all(Array.from({ length: lite ? 1 : 3 }, worker)); if (!alive()) return null;
  const len = Math.round(plan.length * studio.SEC * sr), ch = [0, 1, 2, 3].map(() => new Float32Array(len)); for (const [i, n] of plan.entries()) { const at = Math.round(i * studio.SEC * sr); for (let c = 0; c < 4; c++) { const a = done[n][c], o = ch[c]; for (let k = 0; k < a.length; k++) o[(at + k) % len] += a[k]; await rest(0); } }
  // every piece ends up equally loud, with its loudest peaks rounded off rather than clipped
  const mix = []; for (const c of [0, 1]) { const o = new Float32Array(len); for (let i = 0; i < len; i++) o[i] = ch[c][i] + ch[c + 2][i]; mix.push(o); await rest(0); } const peak = await round(ch, 10 ** ((LOUD[kind] ?? LOUD.race) / 20 - stemLoudness(mix[0], mix[1], sr, len / sr) / 20)); return { id: style.id, ch, sr, len, peak, plan, log };
}
// brings two stereo pairs up by g, rounding off the loudest peaks of their sum
async function round(ch, g) { let peak = 0; const len = ch[0].length; for (const c of [0, 1]) { const a = ch[c], b = ch[c + 2]; for (let i = 0; i < len; i++) { if (i % 160000 === 159999) await rest(0); const x = (a[i] + b[i]) * g, q = Math.abs(x), y = q > 0.62 ? 0.62 + 0.3 * Math.tanh((q - 0.62) / 0.3) : q, k = q > 0.62 ? g * y / q : g; a[i] *= k; b[i] *= k; if (y > peak) peak = y; } await rest(0); } return peak; }
// One section by itself, with its echoes ringing on after it. Its parts are balanced by design, so the level of the whole piece follows from the design too
export const level = S => { const p = S.plan.map(n => S.mix[n].reduce((q, v) => q + 10 ** (v / 10), 0)); return 10 ** ((LOUD.race - 10 * Math.log10(p.reduce((a, b) => a + b) / p.length)) / 20); };
export async function section(style, name, sr, studio) { const b = await balance(await studio.section(name, '', undefined, rest), style.mix[name], sr, studio.SEC, style.wide, rest); const peak = await round(b.ch, level(style)); return { ch: b.ch, len: b.ch[0].length, peak, log: b.seen }; }

const BASE = 0.56; // the designed balance against the engine
const MOODS = { // which tune, how open the filter is, rhythm and harmony levels, and how much room is left for the engine (dB)
  menu: ['menu', 18000, 1.35, 1.35, 0], grid: ['menu', 1500, 0.3, 1, 0], race: ['race', 18000, 1, 1, -5], final: ['race', 20000, 1.08, 1.2, -4], pit: ['race', 620, 1.1, 1.1, 0], pause: [null, 420, 0.6, 0.7, 0], finish: ['race', 9000, 0.5, 1, -2], listen: ['race', 18000, 1, 1, -5],
};
const LIFT = 2 ** (1 / 12); // on the last lap everything moves up a semitone, and gets that much faster
export class Music {
  constructor() { this.vol = 0.7; this.style = 'dnb'; this.want = 'menu'; this.tr = {}; this.pcm = {}; this.turn = 0; this.state = 'waiting'; this.heat = 0.4; this.onstate = () => {}; }
  get piece() { return STYLES[this.style]; }
  // is there still music being written?
  busy = false;
  say(s) { this.state = s; this.onstate(s); }
  // What is needed now is made first, and the previous piece keeps playing until its replacement is ready
  async prepare(lite = this.lite) {
    this.lite = lite; const turn = ++this.turn; this.busy = true; const alive = () => turn === this.turn, sr = lite ? 24000 : 44100, S = this.piece; this.say('preparing');
    try {
      await rest(20); const studio = makeStudio(S, sr), racing = !['menu', 'grid'].includes(this.want), menu = async () => { const p = await render(S, 'menu', sr, lite, studio, alive); if (!p) return; this.pcm.menu = p; if (this.ac) this.mood(this.want); }, race = async () => {
        const names = [...new Set([this.want === 'listen' ? S.taste : S.first, S.first, S.high[0], ...S.mid, ...S.high, ...S.calm])].filter(n => !lite || S.lite.includes(n) || S.calm.includes(n)), set = { id: S.id, S, sr, beat: 60 / S.bpm, sec: studio.SEC, parts: new Map(), list: new Setlist(S), crash: studio.drum('crash') }; await studio.warm(names, rest);
        const work = async second => { while (names.length && alive()) { if (second && gentle) return; /* one at a time while somebody is driving */ const n = names.shift(), p = await section(S, n, sr, studio); if (!alive()) return; set.parts.set(n, p); if (this.set !== set) { this.set = set; if (this.ac) this.mood(this.want); } if (set.parts.size === 3) this.say('ready'); } }; await Promise.all(Array.from({ length: lite ? 1 : 2 }, (_, i) => work(i > 0))); if (alive()) this.say('ready');
      }; for (const f of racing ? [race, menu] : [menu, race]) { if (!alive()) return; await f(); }
    } catch (e) { if (alive()) { console.warn('music unavailable', e); this.say('failed'); } } if (alive()) this.busy = false;
  }
  choose(id) { if (!STYLES[id] || (id === this.style && this.state !== 'failed')) return; this.style = id; if (this.state !== 'waiting') return this.prepare(); }
  start(ac, out) {
    if (this.ac || !ac) return; this.ac = ac; const n = this.node = (k, s) => { const q = ac['create' + k](); for (const i in s) if (q[i] instanceof AudioParam) q[i].value = s[i]; else q[i] = s[i]; return q; };
    this.out = n('Gain', { gain: law(this.vol) * BASE }); this.dip = n('Gain', { gain: 1 }); this.lp = n('BiquadFilter', { type: 'lowpass', frequency: 18000, Q: 0.6 }); this.gap = n('BiquadFilter', { type: 'peaking', frequency: 720, Q: 0.55, gain: 0 }); this.lp.connect(this.gap).connect(this.dip).connect(this.out).connect(out || ac.destination);
    // a rush of noise that climbs for eight beats, played before the loudest sections
    const len = 3 * ac.sampleRate, b = this.riser = ac.createBuffer(2, len, ac.sampleRate); for (const c of [0, 1]) { const a = b.getChannelData(c); let y = 0, z = 0; for (let i = 0; i < len; i++) { const t = i / len, f = 2 * Math.sin(Math.PI * Math.min(0.24, 330 * 24 ** t / ac.sampleRate)); z += f * y; const x = Math.random() * 2 - 1 - z - 0.62 * y; y += f * x; a[i] = y * 0.17 * t ** 1.5 * Math.min(1, (1 - t) * 60); } } this.mood(this.want);
  }
  track(k, restart) { // the menu loop: two stems in lockstep
    const p = this.pcm[k]; if (!p) return null; const old = this.tr[k], ac = this.ac, now = ac.currentTime; if (old && !restart && old.p === p) return old; const at = now + 0.03; if (old) this.end(old, 0.02, 0.2);
    const g = this.node('Gain', { gain: 0 }), t = { p, g, s: [], m: [], at, len: p.len / p.sr }; g.connect(this.lp); for (const i of [0, 2]) { p.buf ||= {}; if (!p.buf[i]) { const b = p.buf[i] = ac.createBuffer(2, p.len, p.sr); b.copyToChannel(p.ch[i], 0); b.copyToChannel(p.ch[i + 1], 1); p.ch[i] = p.ch[i + 1] = null; } const s = this.node('BufferSource', { loop: true }), m = this.node('Gain', { gain: 1 }); s.buffer = p.buf[i]; s.connect(m).connect(g); t.s.push(s); t.m.push(m.gain); } t.s.forEach(s => s.start(at)); return this.tr[k] = t;
  }
  end(t, fade, after) { const now = this.ac.currentTime; t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(0, now, fade); t.s.forEach(s => s.stop(now + after)); }

  // ---- the race: one section after another, each chosen while the one before is playing
  perform(name, restart) {
    const { set, ac } = this; if (!set || !set.parts.size) return; const now = ac.currentTime; if (this.seq && !restart && this.seq.set === set) return; if (this.seq) this.quit(restart ? 0.02 : 0.3); const g = this.node('Gain', { gain: 0 }); g.connect(this.lp); g.gain.setTargetAtTime(1, now, restart ? 0.008 : 0.3);
    const q = this.seq = { set, g, live: [], rate: name === 'final' ? LIFT : 1, next: null, stems: [this.node('Gain', { gain: 1 }), this.node('Gain', { gain: 1 })] }; q.stems.forEach(s => s.connect(g)); if (restart) set.list = new Setlist(set.S); const first = restart && set.parts.has(set.S.first) ? set.S.first : set.list.pick(this.heat, name, set.parts); if (restart) set.list.past.push(first); this.cue(first, now + 0.03); q.at = now + 0.03; q.name = first; q.over = q.at + set.sec / q.rate;
  }
  cue(name, at) { const q = this.seq, p = q.set.parts.get(name), { sr } = q.set; p.buf ||= [0, 2].map(i => { const b = this.ac.createBuffer(2, p.len, sr); b.copyToChannel(p.ch[i], 0); b.copyToChannel(p.ch[i + 1], 1); p.ch[i] = p.ch[i + 1] = null; return b; }); const g = this.node('Gain', { gain: 1 }), g2 = this.node('Gain', { gain: 1 }), s = p.buf.map((b, i) => { const n = this.node('BufferSource', { playbackRate: q.rate }); n.buffer = b; const w = i ? g2 : g; n.connect(w).connect(q.stems[i]); n.start(at); return n; }), it = { name, at, s, g: [g, g2] }; q.live.push(it); s[0].onended = () => { q.live = q.live.filter(e => e !== it); }; return it; }
  quit(fade) { const q = this.seq, now = this.ac.currentTime; if (!q) return; q.g.gain.cancelScheduledValues(now); q.g.gain.setTargetAtTime(0, now, fade); for (const e of q.live) for (const s of e.s) s.stop(now + fade * 8 + 0.05); this.seq = null; }
  // called every frame while a race is on. heat: how exciting it is, 0 to 1
  tick(heat = this.heat) {
    this.heat = heat; const q = this.seq, ac = this.ac; if (!q || !ac || ac.state !== 'running') return; const now = ac.currentTime, { set } = q, beat = set.beat / q.rate, bars = set.sec / q.rate;
    if (now > q.over + 0.2) { q.next = null; q.at = now; q.over = now + 0.05; } // the page was asleep: carry on from here
    if (!q.next && now > q.over - 8 * beat - 0.3) { const n = q.next = set.list.pick(heat, this.want, set.parts); this.cue(n, q.over); const { high } = set.S; if (high.includes(n) && !high.includes(q.name) && now < q.over - 7 * beat) this.sound(this.riser, q.over - 8 * beat, 1, this.riser.duration / (8 * beat)); }
    if (now >= q.over && q.next) { q.name = q.next; q.at = q.over; q.over += bars; q.next = null; }
    if (['race', 'final'].includes(this.want)) { q.stems[0].gain.setTargetAtTime(MOODS[this.want][2] * (0.86 + 0.2 * heat), now, 1.2); q.stems[1].gain.setTargetAtTime(MOODS[this.want][3] * (0.8 + 0.3 * heat), now, 1.2); }
  }
  // the last lap does not wait for the section to end: a new one comes in at the next pair of bars, a step higher and faster
  raise() { const q = this.seq; if (!q || q.rate !== 1) return; const now = this.ac.currentTime, { beat, list, parts } = q.set, at = q.at + Math.ceil((now + 0.15 - q.at) / (8 * beat)) * 8 * beat; for (const e of q.live) for (const [i, g] of e.g.entries()) { if (e.at >= at - 0.01) { e.s[i].stop(now); continue; } g.gain.setValueAtTime(1, at - 0.02); g.gain.linearRampToValueAtTime(0, at + 0.05); e.s[i].stop(at + 0.1); } q.rate = LIFT; q.next = null; const n = list.pick(1, 'final', parts); this.cue(n, at); q.name = n; q.at = at; q.over = at + q.set.sec / q.rate; this.accent(1, at); }
  sound(b, at, gain, rate = 1) { const s = this.node('BufferSource', { playbackRate: rate }), g = this.node('Gain', { gain }); s.buffer = b; s.connect(g).connect(this.seq.g); s.start(at); }
  // a cymbal on the next beat, for a place won
  accent(v = 0.6, when) { const q = this.seq; if (!q || !this.ac) return; const { set } = q; set.hit ||= (() => { const b = this.ac.createBuffer(1, set.crash.length, set.sr); b.copyToChannel(set.crash, 0); return b; })(); const now = this.ac.currentTime, beat = set.beat / q.rate; this.sound(set.hit, when ?? q.at + Math.ceil((now + 0.03 - q.at) / beat) * beat, v * 0.34); }
  // makes room for a voice on the radio
  duck(on) { if (this.dip) this.dip.gain.setTargetAtTime(on ? 0.42 : 1, this.ac.currentTime, on ? 0.09 : 0.35); }

  mood(name, restart = false) {
    this.want = name; gentle = !['menu', 'listen', 'pause'].includes(name); if (!this.ac) return; const [k, f, a, b, room] = MOODS[name], now = this.ac.currentTime, key = k === null ? this.now : k; if (key === 'race') { this.perform(name, restart); if (!this.seq) return; if (name === 'final') this.raise(); } const t = key === 'menu' ? this.track(key, restart) : null; if (key === 'menu' && !t) return; this.now = key;
    if (key !== 'menu' && this.tr.menu) { this.end(this.tr.menu, 0.5, 4); delete this.tr.menu; } if (key === 'menu' && this.seq) this.quit(0.5);
    const g = t ? t.m : this.seq?.stems.map(s => s.gain); if (t) t.g.gain.setTargetAtTime(1, now, restart ? 0.01 : 0.35); if (g) { g[0].setTargetAtTime(a, now, 0.25); g[1].setTargetAtTime(b, now, 0.25); } this.lp.frequency.cancelScheduledValues(now); this.lp.frequency.setTargetAtTime(f, now, restart ? 0.01 : 0.18); this.gap.gain.setTargetAtTime(room, now, 0.3);
  }
  volume(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(law(v) * BASE, this.ac.currentTime, 0.05); }
}
