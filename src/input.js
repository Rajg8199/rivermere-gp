import { clamp } from './spec.js';
// Standard gamepad buttons mapped onto the same actions as the keys
const PAD = { 0: 'PadA', 1: 'PadB', 2: 'KeyE', 3: 'KeyC', 4: 'KeyZ', 5: 'KeyX', 8: 'KeyR', 9: 'PadStart', 12: 'PadUp', 13: 'PadDown', 14: 'PadLeft', 15: 'PadRight' };
export class Input {
  constructor() {
    Object.assign(this, { steer: 0, throttle: 0, brake: 0, boost: false, drift: false, back: false, drs: false, gear: 0, manual: false, keys: new Set(), touch: {}, hits: [], pad: false, prev: [], live: false, auto: false, buzzT: 0, map: null });
    const use = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
    const std = e => this.map?.has(e.code) ? this.map.get(e.code) : e.code; // the player's own keys stand in for the standard ones
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const c = std(e); if (this.live && (use.includes(e.code) || (c && this.map?.has(e.code)))) e.preventDefault(); if (!c) return; if (!e.repeat) this.hits.push(c); this.keys.add(c); });
    addEventListener('keyup', e => { const c = std(e); if (c) this.keys.delete(c); }); addEventListener('blur', () => this.keys.clear());
  }
  clear() { this.steer = this.throttle = this.brake = 0; this.drs = false; this.gear = 0; this.touch = {}; }
  device() { return navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) || null : null; }
  // button presses, checked every frame so the pad also works in menus and while paused
  poll() { const g = this.device(); if (!g) { this.pad = false; return; } for (const i in PAD) { const on = (g.buttons[i]?.value || 0) > 0.5; if (on && !this.prev[i]) { this.hits.push(PAD[i]); this.pad = true; } this.prev[i] = on; } }
  read(dt, v) {
    const k = (...a) => a.some(c => this.keys.has(c)), t = this.touch, step = (cur, to, up, down) => { const r = (Math.abs(to) > Math.abs(cur) && to * cur >= 0 ? up : down) * dt; return cur + clamp(to - cur, -r, r); };
    const s = t.x ?? (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), br = k('ArrowDown', 'KeyS') || t.brake ? 1 : 0, th = k('ArrowUp', 'KeyW') || t.gas || (this.auto && !br) ? 1 : 0; /* auto: on a phone the gas can look after itself */ let bo = k('ShiftLeft', 'ShiftRight', 'KeyF') || t.boost, dr = k('Space') || t.drift, back = k('KeyV');
    // keys are on/off, so the wheel is turned at a human rate, slower at speed
    const q = clamp(v / 85, 0, 1), rate = 3.8 - 2.1 * q, g = this.device(); this.steer = step(this.steer, s * (1 - 0.18 * q), rate, rate * 2.6); this.throttle = step(this.throttle, th, 5, 12); this.brake = step(this.brake, br, 6.5, 12);
    if (g) {
      const dz = x => Math.abs(x) < 0.08 ? 0 : (x - Math.sign(x) * 0.08) / 0.92, ax = dz(g.axes[0] || 0), b = i => g.buttons[i]?.value || 0; if (Math.abs(ax) > 0 || b(6) > 0.03 || b(7) > 0.03) this.pad = true; if (this.keys.size) this.pad = false;
      if (this.pad) { this.steer = Math.sign(ax) * Math.abs(ax) ** 1.6; this.throttle = b(7); this.brake = b(6); } if (b(0) > 0.5) bo = true; if (b(1) > 0.5 || (!this.manual && b(5) > 0.5)) dr = true; if (b(11) > 0.5) back = true;
    }
    this.boost = !!bo; this.drift = !!dr; this.back = !!back;
  }
  // controller vibration, where the browser supports it
  buzz(strong, weak, ms, now) { if (now < this.buzzT) return; if (!this.pad) { if (this.fingers && strong > 0.45) { this.buzzT = now + 320; navigator.vibrate?.(strong > 0.8 ? 45 : 18); } return; } const a = this.device()?.vibrationActuator; if (!a?.playEffect) return; this.buzzT = now + ms * 0.7; a.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }).catch(() => {}); }
}
