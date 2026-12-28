import * as THREE from 'three';
import { clamp } from './spec.js';
import { $ } from './ui.js';
import { LEAN } from './tex.js';
// Photo mode: the race stands still, and the player walks round it with a camera.
// An iPhone or iPad hands the picture to its own sheet, where it can be put with the other photos. false: that was not allowed, so it goes to the downloads
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), share = async pic => { try { await navigator.share({ files: [pic] }); return true; } catch (e) { return e.name === 'AbortError'; } };
const V3 = THREE.Vector3, fovOf = mm => Math.atan(12 / mm) * 360 / Math.PI; // the lens in millimetres, as on a camera with film 24 mm high
const base64 = blob => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.readAsDataURL(blob); });
export class Photo {
  // o: { view, rig, race(), T(), draw(): one more picture, name(): of the circuit, tap(): the click of the shutter, app: the Mac app, if this runs inside it }
  constructor(o) {
    this.o = o; this.on = false; this.pan = new V3(); this.at = new V3(); this.eye = new V3(); const pad = $('phPad'), down = new Map(); let gap = 0; const spread = () => { const [a, b] = [...down.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size === 2) gap = spread(); }); pad.addEventListener('pointermove', e => { const q = down.get(e.pointerId); if (!q) return; if (down.size === 1) { const k = this.lens > 80 ? 0.0022 : 0.0045; this.az += (e.clientX - q[0]) * k; this.el = clamp(this.el + (e.clientY - q[1]) * k * 0.8, -0.35, 1.5); } down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size === 2) { const d = spread(); this.near(gap / Math.max(20, d)); gap = d; } }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => down.delete(e.pointerId)); pad.addEventListener('wheel', e => { e.preventDefault(); this.near(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
    const slide = (id, k, say, set) => { const i = $(id), t = $(id + 'V'), f = () => { this[k] = +i.value; t.textContent = say(this[k]); i.setAttribute('aria-valuetext', t.textContent); set?.(); }; i.oninput = f; return () => { i.value = this[k]; f(); }; };
    this.fill = [slide('phLens', 'lens', v => `${v} mm`), slide('phBlur', 'blur', v => v ? `${Math.round(v * 10)}%` : 'Off'), slide('phTilt', 'tilt', v => v ? `${Math.abs(v)}\u00b0 ${v < 0 ? 'left' : 'right'}` : 'Level')]; $('phCar').onclick = () => this.next(); $('phSave').onclick = () => this.save();
  }
  near(k) { this.dist = clamp(this.dist * k, 1.3, 90); }
  open() {
    const { view, race } = this.o, r = race(), c = r.me; this.on = true; this.i = r.cars.indexOf(c); this.keep = [view.q, view.lines, view.pace.on]; view.quality(view.q === 'low' || view.q === 'medium' ? 'high' : view.q, view.lines, false); this.lens = 40; this.blur = 4; this.tilt = 0; this.frame(); this.fill.forEach(f => f()); this.say(); $('phBar').hidden = false; $('phDone').textContent = '';
    this.o.rig.shot = cam => this.shot(cam); this.o.rig.snap = true;
  }
  // the first look at a car: from the front, on the side that has more room
  frame() { const { view, race } = this.o, c = race().cars[this.i]; this.az = -view.views[this.i].root.rotation.y + (c.d > 0 ? -0.62 : 0.62); this.el = 0.1; this.dist = 7.4; this.pan.set(0, 0, 0); }
  close() { this.on = false; this.o.rig.shot = null; this.o.rig.snap = true; this.o.view.blur.enabled = false; this.o.view.quality(...this.keep); }
  say() { const c = this.o.race().cars[this.i]; $('phWho').textContent = c.isPlayer ? 'Your car' : c.name; }
  // on to the next car on the road, starting with the one behind
  next() { const r = this.o.race(), l = r.order.filter(c => !c.gone), k = l.indexOf(r.cars[this.i]), c = l[(k + 1) % l.length]; this.i = r.cars.indexOf(c); this.frame(); this.say(); }
  // keys: the standard keys that are held down
  move(dt, keys) { if (!this.on) return; const k = (...a) => a.some(q => keys.has(q)) ? 1 : 0, f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), u = k('KeyE') - k('KeyQ'), v = dt * (k('ShiftLeft', 'ShiftRight') ? 16 : 4.5), c = Math.cos(this.az), n = Math.sin(this.az); this.pan.x += (-c * f + n * s) * v; this.pan.z += (-n * f - c * s) * v; this.pan.y = clamp(this.pan.y + u * v * 0.6, -0.5, 40); if (this.pan.length() > 160) this.pan.setLength(160); }
  shot(cam) {
    const { view, T } = this.o, t = T(), p = view.views[this.i].root.position; this.at.set(p.x, p.y + 0.5, p.z).add(this.pan); const e = this.eye.set(Math.cos(this.el) * Math.cos(this.az), Math.sin(this.el), Math.cos(this.el) * Math.sin(this.az)).multiplyScalar(this.dist).add(this.at), q = t.project(e.x, e.z, -1, this.j ||= {}), road = Math.abs(q.d) < 13 ? t.lerpAt(t.y, q.s) : -1e9; e.y = Math.max(e.y, Math.max(road, view.world.ground(e.x, e.z)) + 0.16);
    cam.position.copy(e); cam.up.set(0, 1, 0); cam.lookAt(this.at); cam.rotateZ(-this.tilt * Math.PI / 180); if (this.jig) cam.setViewOffset(1e3 * cam.aspect, 1e3, this.jig[0], this.jig[1], 1e3 * cam.aspect, 1e3); view.blur.enabled = this.blur > 0 && !!view.comp.renderTarget2.depthTexture && view.able(view.blur); /* a moment later than the rest, the first time */ view.blur.amount = this.blur * 0.1 * clamp(this.lens / 45, 0.6, 2.4); view.blur.focus = e.distanceTo(p); return { fov: fovOf(this.lens), look: this.at };
  }
  // one picture at 4K or more, whatever the window shows (a phone has room for 1440 lines). It is drawn nine times, each a fraction of a point aside and with the blur turned a little, and the average is kept: smooth edges, no noise
  async save() {
    if (this.busy) return; this.busy = true; const { view, draw, name, tap, app } = this.o, done = t => { $('phDone').textContent = t; }; done('Developing'); await new Promise(r => setTimeout(r, 30)); if (!this.on) { done(''); this.busy = false; return; } /* photo mode was left in between */ for (let i = 0; i < 200 && this.blur > 0 && !view.able(view.blur); i++) await new Promise(r => setTimeout(r, 50)); try {
      view.quality(view.q, Math.max(LEAN ? 1440 : 2160, view.lines), false); draw(); const c = view.r.domElement, copy = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }), g = copy.getContext('2d'), step = 1e3 / c.height; for (let i = 0; i < 9; i++) { this.jig = [((i * 0.7549) % 1 - 0.5) * step, ((i * 0.5698) % 1 - 0.5) * step]; view.blur.turn = i / 9; draw(); g.globalAlpha = 1 / (i + 1); g.drawImage(c, 0, 0); } this.jig = null; view.blur.turn = 0; view.quality(view.q, this.keep[1], false); draw(); tap(); const f = $('phFlash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
      const blob = await new Promise(r => copy.toBlob(r, 'image/jpeg', 0.94)), d = new Date(), two = n => String(n).padStart(2, '0'), file = `Rivermere GP ${name()} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}.jpg`; this.last = { file, w: copy.width, h: copy.height, size: blob.size };
      if (app) { app.postMessage({ save: file, data: await base64(blob) }); done(''); } else if (apple && navigator.canShare?.({ files: [new File([blob], file, { type: 'image/jpeg' })] }) && await share(new File([blob], file, { type: 'image/jpeg' }))) done(''); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); done(`Saved to your downloads, ${copy.width} \u00d7 ${copy.height}`); }
    } catch (e) { console.error(e); this.jig = null; done('The picture could not be saved'); } this.busy = false;
  }
}
