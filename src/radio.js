import { TYRES } from './spec.js';
// The race engineer. Everything said is worked out from the race as it stands: places, gaps, tyres, battery, weather and damage.
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), secs = v => v < 10 ? v.toFixed(1) : String(Math.round(v)), last = n => n === 'You' ? n : n.split(' ').pop();
export class Radio {
  // o: { show(text or null), beep(), speak(text): true if it will be spoken, on(): is the radio switched on }
  constructor(o) { this.o = o; this.begin(null); }
  begin(race) { this.r = race; this.q = []; this.now = null; this.t = 0; this.quiet = 5; this.said = new Set(); this.pos = 0; this.o.show(null); }
  // key: say it only once; urgent: goes to the front
  say(text, { key, urgent, hold } = {}) { if (!this.o.on() || (key && this.said.has(key))) return; if (key) this.said.add(key); const m = { text, hold: hold || Math.max(3.4, 1.6 + text.length * 0.062) }; if (urgent) this.q.unshift(m); else this.q.push(m); if (this.q.length > 2) this.q.splice(urgent ? 2 : 0, 1); }
  update(dt) {
    if (this.now) { if ((this.t -= dt) <= 0) { this.now = null; this.quiet = 1.2; this.o.show(null); } } else if (this.quiet > 0) this.quiet -= dt; else if (this.q.length) { const m = this.now = this.q.shift(); this.t = m.hold; this.o.beep(); this.o.show(m.text); this.o.speak(m.text); }
    const r = this.r, c = r?.me; if (!r || r.mode !== 'race' || r.phase === 'grid' || c.done || c.pit) return; if ((this.look = (this.look || 0) + dt) < 0.5) return; this.look = 0;
    const left = r.laps - r.lapOf(c), w = c.tyre.wear, name = TYRES[c.tyre.c].name.toLowerCase(), stops = !r.rule;
    if (r.raceT > 9 && !this.said.has('start')) { const up = c.start + 1 - c.pos; this.say(up > 0 ? `Good start. You are up ${up === 1 ? 'one place' : up + ' places'}, now ${ord(c.pos)}.` : up < 0 ? `We dropped to ${ord(c.pos)}. Plenty of time to put that right.` : `Settled in ${ord(c.pos)}. Keep it clean.`, { key: 'start' }); }
    if (stops && w > 0.55 && left > 1) this.say(`The ${name} tyres are half gone. Start thinking about a stop.`, { key: 'worn' + c.stops }); if (stops && w > 0.76 && left > 0) this.say(`These tyres are nearly finished. ${left > 1 ? 'Box when you can.' : 'Nurse them home.'}`, { key: 'gone' + c.stops, urgent: true });
    if (c.damage > 0.35) this.say(`The car is damaged and losing grip.${stops && left > 1 ? ' A stop would repair it.' : ''}`, { key: 'damage' + c.stops, urgent: true });
    if (c.battery > 0.97 && r.raceT > 20) this.say('The battery is full. Use the boost.', { key: 'battery' + r.lapOf(c) }); if (c.battery < 0.05 && r.raceT > 10) this.say('The battery is empty. Lift early and it will charge.', { key: 'empty' });
    const a = r.ahead(c); if (a && a.gap < 1 && c.total > this.r.track.length * 0.4 && r.sky.wet < 0.3 && r.sky.snow < 0.3) this.say(`You are within a second of ${last(a.car.name)}. You will have DRS.`, { key: 'drs' + a.car.code });
  }
  // over the line: how the lap was, then who is around
  lap(time, best, dirty) {
    const r = this.r, c = r.me, n = r.lapOf(c), left = r.laps - n; if (r.mode !== 'race' || c.done || r.rule) return; const a = r.ahead(c), b = r.behind(c), t = `${Math.floor(time / 60)}:${(time % 60).toFixed(1).padStart(4, '0')}`;
    const around = a && b ? `${last(a.car.name)} is ${secs(a.gap)} seconds ahead, ${last(b.car.name)} ${secs(b.gap)} behind.` : a ? `${last(a.car.name)} is ${secs(a.gap)} seconds up the road.` : b ? `You lead by ${secs(b.gap)} seconds.` : ''; if (left === 1) return this.say(`Last lap. ${around}`, { key: 'last' }); this.say(`${dirty ? 'That lap was deleted.' : best ? `${t}, your best so far.` : `${t}.`} ${around}`, { key: 'lap' + n });
  }
}
// spoken by the browser's own voice, where it has one
export function voice(text, volume) { const S = globalThis.speechSynthesis; if (!S) return false; const u = new SpeechSynthesisUtterance(text), v = S.getVoices().filter(q => /^en/i.test(q.lang)); u.voice = v.find(q => /daniel|oliver|arthur|google uk english male/i.test(q.name)) || v.find(q => /GB/i.test(q.lang)) || v[0] || null; u.rate = 1.12; u.pitch = 0.92; u.volume = volume; S.cancel(); S.speak(u); return true; }
