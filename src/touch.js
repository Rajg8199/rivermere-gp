import { clamp } from './spec.js';
import { $ } from './ui.js';
// Driving with the thumbs. The left one steers by sliding: the further from the middle of the pad, the more lock. The right one can slide from pedal to pedal without letting go.
export function setupTouch(inp) {
  const box = $('touch'), pad = box.querySelector('.l'), [left, right] = pad.querySelectorAll('button'), pedals = [...box.querySelectorAll('.r button[data-t]')], held = new Map(); // what each finger is holding
  const lock = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2); return Math.sign(x) * clamp((Math.abs(x) - 0.05) * 1.6, 0, 1); }, under = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#touch .r button[data-t]');
  const tell = () => { const t = {}; for (const h of held.values()) if (h.x !== undefined) t.x = h.x; else if (h.b) t[h.b.dataset.t] = true; inp.touch = t; left.classList.toggle('on', t.x < -0.05); right.classList.toggle('on', t.x > 0.05); for (const b of pedals) b.classList.toggle('on', !!t[b.dataset.t]); };
  box.addEventListener('pointerdown', e => { const b = e.target.closest('button'), wheel = pad.contains(e.target); if (!b && !wheel) return; e.preventDefault(); if (wheel) held.set(e.pointerId, { x: lock(e) }); else if (b.dataset.t) held.set(e.pointerId, { b }); else { inp.hits.push(b.dataset.k); b.classList.add('on'); held.set(e.pointerId, { k: b }); } tell(); });
  addEventListener('pointermove', e => { const h = held.get(e.pointerId); if (!h || h.k) return; if (h.x !== undefined) h.x = lock(e); else h.b = under(e) || h.b; tell(); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const h = held.get(e.pointerId); if (!h) return; h.k?.classList.remove('on'); held.delete(e.pointerId); tell(); });
  box.addEventListener('contextmenu', e => e.preventDefault()); return { release() { held.clear(); tell(); } };
}
