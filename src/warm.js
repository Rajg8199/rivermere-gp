// Every kind of surface is drawn by a small program on the graphics chip, and each of them has to be made once on every computer. On Windows one can take a second or more,
// and a picture that needs a program waits until it is there: with forty new ones at the start of a race the game stood still for a minute.
// So they are made before they are needed, several at a time, while the page goes on. The browser keeps them, so this only takes long on the first visit.
const drawn = o => o.isMesh || o.isPoints || o.isLine || o.isSprite, SLICE = 24, now = () => performance.now(), skins = o => Array.isArray(o.material) ? o.material : [o.material];
// lets the browser answer the player and draw the page before the work goes on. A hidden page draws nothing, so there is a clock as well
export const breathe = () => new Promise(done => { const t = setTimeout(done, 90); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); done(); }, 0)); });
// what makes two things with the same surface need programs of their own
const kind = o => { const g = o.geometry?.attributes || {}; return [!!o.isInstancedMesh, !!o.instanceColor, !!g.normal, !!g.uv1, g.color?.itemSize === 4].join(); };
// shadows are drawn by plainer programs, which depend on less
const shade = (o, m) => [!!o.isInstancedMesh, !!o.instanceColor, !!o.geometry?.attributes.normal, !!m.map, !!m.alphaMap, m.alphaTest > 0, m.shadowSide ?? [1, 0, 2][m.side], o.customDepthMaterial?.uuid].join(); // from in front, a shadow shows the back of a thing

// All shadows share one material, and three.js does not always notice that the next thing needs another program than the last one: which programs exist would depend on the order of drawing. Told that the material has changed, it looks properly
const look = (r, o, cam, sun, g, m) => { m.needsUpdate = true; };

export class Warm {
  constructor(r) { this.r = r; this.asked = new WeakMap(); this.used = new WeakSet(); this.shown = new WeakSet(); this.shades = new Set(); }
  // can the browser make programs beside the page and say when they are ready? Firefox cannot: there the first question about any program waits for all that have been asked for.
  // So each one is asked for and waited for by itself, with a breath before it, see settle
  get beside() { return this.r.extensions.has('KHR_parallel_shader_compile'); }
  get lost() { return this.r.getContext().isContextLost(); }
  get left() { let n = 0; for (const p of this.r.info.programs) if (!p.isReady()) n++; return n; }
  // one thing of each kind whose program has not been asked for yet
  fresh(scene, most = 1e9) { const l = [], seen = new Map(); scene.traverse(o => { if (!drawn(o) || !o.material || l.length >= most || !(o.layers.mask & 1)) return; /* what only the sun sees needs no program of its own */ const k = kind(o); for (const m of skins(o)) { let s = seen.get(m); if (!s) seen.set(m, s = new Set(this.asked.get(m))); if (!s.has(k)) { s.add(k); if (l.at(-1) !== o) l.push(o); } } }); return l; }
  // asks for the program of one thing, as it is needed to draw it into `to`: programs for the screen itself differ from those for a picture that is worked on
  ask(o, scene, cam, to) {
    const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(to); try { r.compile(o, cam, scene); } finally { r.setRenderTarget(was); }
    o.traverse(q => { if (!drawn(q) || !q.material) return; for (const m of skins(q)) { if (!this.asked.has(m)) this.asked.set(m, new Set()); this.asked.get(m).add(kind(q)); } });
  }
  // asks for everything new in a scene, a little at a time
  async askAll(scene, cam, to, tell = () => {}) { const list = this.fresh(scene); let t = now(), n = 0; for (const o of list) { if (this.lost) return; this.ask(o, scene, cam, to); n++; if (!this.beside) { tell(n / list.length); await this.settle(); } else if (now() - t > SLICE) { tell(n / list.length); await breathe(); t = now(); } } }
  // where programs are not made beside the page: waits for those that have just been asked for, so that the next ones do not queue up behind them. first: before anything stands still
  async settle(first = () => {}) { if (this.beside) return; for (const p of [...this.r.info.programs]) if (!this.used.has(p)) { this.used.add(p); first(); await breathe(); if (this.lost) return; p.getUniforms(); } }
  // one thing for each program that the chip has not drawn with yet, those for shadows included
  unseen(scene) { const l = [], seen = new Set(), dark = new Set(this.shades); scene.traverse(o => { if (!drawn(o) || !o.material) return; for (const m of skins(o)) { const s = shade(o, m); if (o.castShadow && !dark.has(s)) { dark.add(s); if (l.at(-1) !== o) l.push(o); } const all = [...(this.r.properties.get(m).programs?.values() || [])], k = all.map(p => p.id).join('+') + ' ' + kind(o); if (seen.has(k)) continue; seen.add(k); if (all.some(p => !this.shown.has(p)) && l.at(-1) !== o) l.push(o); } }); return l; }
  // waits for all programs that have been asked for, and gives each its first use
  async wait(tell = () => {}, most = 240) {
    const t0 = now(), n = Math.max(1, this.left); let k; while ((k = this.left) && !this.lost && now() - t0 < most * 1000) { tell(1 - k / n); await breathe(); }
    let t = now(); for (const p of [...this.r.info.programs]) { if (this.used.has(p)) continue; if (this.lost) return; this.used.add(p); p.getUniforms(); if (now() - t > (this.beside ? SLICE : 1)) { await breathe(); t = now(); } } tell(1);
  }
  // shows them to the chip, a few in each picture instead of everything at once: their shapes and paintings are sent over, and whatever else is only done on first sight is done
  async reveal(list, scene, cam, to, tell = () => {}) {
    const r = this.r; let i = 0, step = 2; while (i < list.length && !this.lost) {
      const t = now(), some = new Set(list.slice(i, i + step)), back = [], hid = [], had = [], none = []; for (const o of some) if (o.castShadow) { had.push([o, Object.hasOwn(o, 'onBeforeShadow') && o.onBeforeShadow]); o.onBeforeShadow = look; } scene.traverse(o => { if (!drawn(o)) return; back.push([o, o.layers.mask, o.frustumCulled]); if (some.has(o)) { o.frustumCulled = false; if (o.isInstancedMesh && !o.count) { o.count = 1; none.push(o); } } else o.layers.mask = 0; }); for (const o of some) for (let p = o; p; p = p.parent) if (!p.visible) { hid.push(p); p.visible = true; }
      const was = r.getRenderTarget(); r.setRenderTarget(to); try { r.render(scene, cam); } finally { r.setRenderTarget(was); for (const [o, mask, cull] of back) { o.layers.mask = mask; o.frustumCulled = cull; } for (const p of hid) p.visible = false; for (const o of none) o.count = 0; for (const [o, f] of had) if (f) o.onBeforeShadow = f; else delete o.onBeforeShadow; }
      for (const o of some) for (const m of skins(o)) { const p = r.properties.get(m).currentProgram; if (p) this.shown.add(p); if (o.castShadow) this.shades.add(shade(o, m)); } i += step; const ms = now() - t; step = ms < SLICE ? Math.min(12, step + 2) : ms > 90 ? 1 : step; tell(Math.min(1, i / list.length)); await breathe();
    }
  }
}
