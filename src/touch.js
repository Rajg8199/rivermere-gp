import { clamp } from './spec.js';
import { $ } from './ui.js';
// Driving with the thumbs. The left one steers by sliding: the further from the middle of the pad, the more lock. The right one can slide from pedal to pedal without letting go.
export function setupTouch(inp) {
  const box = $('touch'), pad = box.querySelector('.l'), side = box.querySelector('.r'), [left, right] = pad.querySelectorAll('button'), pedals = [...side.querySelectorAll('button')], held = new Map(); // what each finger is holding
  const lock = e => { const [a, b] = [left.getBoundingClientRect(), right.getBoundingClientRect()], half = (b.right - a.left) / 2, x = (e.clientX - a.left - half) / half; return Math.sign(x) * clamp((Math.abs(x) - 0.05) * 1.6, 0, 1); };
  // the button nearest to a thumb that has landed beside one, as thumbs do
  const nearest = (e, l, far) => { let best = null, d = far; for (const b of l) { const r = b.getBoundingClientRect(); if (!r.width) continue; const q = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (q < d) { d = q; best = b; } } return best; }, drive = pedals.filter(b => b.dataset.t);
  const tell = () => { const t = {}; for (const h of held.values()) if (h.x !== undefined) t.x = h.x; else if (h.b) t[h.b.dataset.t] = true; inp.touch = t; left.classList.toggle('on', t.x < -0.05); right.classList.toggle('on', t.x > 0.05); for (const b of drive) b.classList.toggle('on', !!t[b.dataset.t]); };
  box.addEventListener('pointerdown', e => { const wheel = pad.contains(e.target), b = e.target.closest('button') || (side.contains(e.target) ? nearest(e, pedals, 40) : null); if (!b && !wheel) return; e.preventDefault(); if (wheel) held.set(e.pointerId, { x: lock(e) }); else if (b.dataset.t) held.set(e.pointerId, { b }); else { inp.hits.push(b.dataset.k); b.classList.add('on'); held.set(e.pointerId, { k: b }); } tell(); });
  addEventListener('pointermove', e => { const h = held.get(e.pointerId); if (!h || h.k) return; if (h.x !== undefined) h.x = lock(e); else h.b = nearest(e, drive, 30) || h.b; tell(); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const h = held.get(e.pointerId); if (!h) return; h.k?.classList.remove('on'); held.delete(e.pointerId); tell(); });
  // Phones have plans of their own for a thumb that stays down or slides: back to the last page from the edge of the screen, a magnifying glass, a closer look after two taps. None of them during a race
  for (const n of ['touchstart', 'touchmove', 'touchend']) for (const e of [box, $('gl')]) e.addEventListener(n, q => { if (q.cancelable) q.preventDefault(); }, { passive: false });
  for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
  box.addEventListener('contextmenu', e => e.preventDefault()); return { release() { held.clear(); tell(); }, easy(on) { box.classList.toggle('easy', on); } };
}
