// Developer page: writes the game's own cars, circuit and textures to the assets folder as GLB and PNG files.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TEAMS } from './spec.js';
import { buildTrack } from './track.js';
import { TRACKS, layout } from './tracks.js';
import { carMaterials, carScene } from './carmodel.js';
import { buildWorld } from './world.js';
import * as TX from './tex.js';
const FONT = '"Archivo Variable", sans-serif', say = t => { const p = document.createElement('p'); p.textContent = t; document.body.append(p); }, count = o => { let t = 0, m = 0; o.traverse(q => { if (q.isMesh) { m++; const g = q.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return [m, Math.round(t)]; };
const send = async (name, data) => { const r = await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: data }); if (!r.ok) throw new Error(name + ' was not saved'); return (data.byteLength ?? data.size) / 1048576; };
const jpeg = o => o.traverse(q => { if (q.isMesh) for (const m of [].concat(q.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[k] && !m.transparent && !m.alphaTest) m[k].userData.mimeType = 'image/jpeg'; });
window.result = (async () => {
  await document.fonts.load('800 40px "Archivo Variable"'); const out = {}, ex = new GLTFExporter(), back = new GLTFLoader(); carMaterials(FONT);
  for (const [i, t] of TEAMS.entries()) { const s = carScene(i, 'medium'); jpeg(s); const d = await ex.parseAsync(s, { binary: true }), mb = await send(`cars/${t.id}.glb`, d), again = await back.parseAsync(d.slice(0), ''), size = new THREE.Box3().setFromObject(again.scene, true).getSize(new THREE.Vector3()); out[t.id] = { mb: +mb.toFixed(2), wrote: count(s), readBack: count(again.scene), size: size.toArray().map(v => +v.toFixed(2)) }; say(`${t.name} car saved`); }
  for (const id of Object.keys(TRACKS)) { const world = buildWorld(new THREE.Scene(), buildTrack(layout(id)), FONT), g = new THREE.Group(); g.name = `${TRACKS[id].name} circuit`; let n = 0; for (const o of [...world.root.children]) if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.material.isMeshStandardMaterial) { o.name = `${o.material.name || 'part'}_${++n}`; g.add(o); }
    jpeg(g); const d = await ex.parseAsync(g, { binary: true }), mb = await send(`track/${id}.glb`, d), again = await back.parseAsync(d.slice(0), ''); out[id] = { mb: +mb.toFixed(1), wrote: count(g), readBack: count(again.scene) }; say(`${TRACKS[id].name} saved`); }
  const [c, nm, r] = TX.tarmac(); const maps = { tarmac_colour: c, tarmac_normal: nm, tarmac_roughness: r, grass: TX.grass(), gravel: TX.gravel(), kerb: TX.kerb(), carbon: TX.carbon(), tyre_wall: TX.tyres(), fence: TX.fence() }; out.seams = {};
  // seamless means the step across the join is no bigger than an ordinary step between neighbouring pixels
  for (const [k, t] of Object.entries(maps)) { const q = t.image, w = q.width, h = q.height, p = q.getContext('2d').getImageData(0, 0, w, h).data, px = (x, y) => (p[(y * w + x) * 4] + p[(y * w + x) * 4 + 1] + p[(y * w + x) * 4 + 2]) / 3, dx = (a, b) => { let s = 0; for (let y = 0; y < h; y++) s += Math.abs(px(a, y) - px(b, y)); return s / h; }, dy = (a, b) => { let s = 0; for (let x = 0; x < w; x++) s += Math.abs(px(x, a) - px(x, b)); return s / w; }; let ix = 0, iy = 0; for (let i = 0; i < 40; i++) { const a = Math.floor((w - 2) * (i + 0.5) / 40), b = Math.floor((h - 2) * (i + 0.5) / 40); ix += dx(a, a + 1) / 40; iy += dy(b, b + 1) / 40; } out.seams[k] = { across: +(dx(w - 1, 0) / Math.max(0.5, ix)).toFixed(2), down: +(dy(h - 1, 0) / Math.max(0.5, iy)).toFixed(2) }; await send(`textures/${k}.png`, await new Promise(ok => q.toBlob(ok, 'image/png'))); }
  say('Textures saved'); document.body.dataset.done = '1'; return out;
})();
