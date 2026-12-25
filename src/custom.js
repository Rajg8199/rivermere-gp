import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { WR } from './carmodel.js';
// Lets the player race their own .glb or .gltf car. The model is scaled to the real car's length, stood on the road,
// turned to face forwards, and its wheels are found by name so that they roll and steer.
const LENGTH = 5.25, MID = 0.28, WHEEL = /(wheel|tyre|tire|rim|roue|rueda|ruota)/i, NOT = /(steer|volant|arch|well|cover_?arch)/i;

export class CustomCar {
  static async read(data, name, turned = false) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); let gltf;
    try { gltf = await loader.parseAsync(data, ''); } catch (e) { const t = String(e?.message || e); throw new Error(/draco/i.test(t) ? 'This file uses Draco compression. Export it again without compression.' : /couldn't load|buffer|texture|fetch|http/i.test(t) ? 'This .gltf points to separate files. Export it as a single .glb instead.' : 'This file could not be read as a GLB model.'); }
    return new CustomCar(gltf.scene || gltf.scenes[0], name, turned);
  }
  constructor(scene, name, turned) {
    this.name = name; this.turned = turned; this.src = scene; const drop = []; let tris = 0, meshes = 0;
    scene.traverse(o => { if (o.isLight || o.isCamera) drop.push(o); if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = 8; if (m.transparent) m.depthWrite = m.opacity > 0.6; } } }); drop.forEach(o => o.removeFromParent());
    if (!meshes) throw new Error('This file has no 3D shapes in it.'); this.tris = Math.round(tris); this.body = new THREE.Group(); this.fit = new THREE.Group(); this.body.add(this.fit); this.fit.add(scene); this.pivots = []; this.place(); this.findWheels();
  }
  place() {
    const f = this.fit; f.position.set(0, 0, 0); f.rotation.set(0, 0, 0); f.scale.setScalar(1); f.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(f, true), s = b.getSize(new THREE.Vector3()); if (!(s.length() > 0) || !Number.isFinite(s.length())) throw new Error('This model has no size.');
    f.rotation.y = (s.x > s.z * 1.15 ? 0 : Math.PI / 2) + (this.turned ? Math.PI : 0); f.scale.setScalar(LENGTH / Math.max(s.x, s.z)); f.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(f, true), c = q.getCenter(new THREE.Vector3()); f.position.set(MID - c.x, -q.min.y, -c.z); f.updateMatrixWorld(true); this.size = q.getSize(new THREE.Vector3());
  }
  findWheels() { // top-most parts named like a wheel, sorted into the four corners
    const found = []; const walk = o => { if (o !== this.src && WHEEL.test(o.name) && !NOT.test(o.name)) { found.push(o); return; } o.children.forEach(walk); }; walk(this.src); const sets = [[], [], [], []];
    for (const o of found) { const b = new THREE.Box3().setFromObject(o, true), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); if (b.isEmpty() || s.x > 1.4 || b.min.y > 0.45 || Math.abs(c.z) < 0.25) continue; sets[(c.x > MID ? 0 : 2) + (c.z > 0 ? 1 : 0)].push([o, c, s]); }
    this.wheels = sets.every(q => q.length > 0); if (!this.wheels) return;
    sets.forEach((set, i) => { const big = set.reduce((a, b) => b[2].y > a[2].y ? b : a), p = new THREE.Group(); p.position.copy(big[1]); p.rotation.order = 'YZX'; p.userData = { y: big[1].y, r: big[2].y / 2, front: i < 2, i }; this.body.add(p); p.updateMatrixWorld(true); set.forEach(([o]) => p.attach(o)); this.pivots.push(p); });
  }
  mount(view) { view.custom = this; view.stock = [...view.body.children]; view.body.add(this.body); for (const p of this.pivots) view.root.add(p); this.show(view, true); }
  show(view, own) { this.body.visible = own; for (const p of this.pivots) p.visible = own; for (const o of view.stock) o.visible = !own; } // the cockpit view keeps the built-in cockpit
  pose(view, steer) { for (const p of this.pivots) { const u = p.userData; p.position.y = u.y + (view.lift ? view.lift[u.i] : 0); p.rotation.set(0, u.front ? -steer : 0, -view.spin * WR / Math.max(0.15, u.r)); } }
  turn() { this.turned = !this.turned; for (const p of this.pivots) { [...p.children].forEach(o => this.src.attach(o)); p.removeFromParent(); } this.pivots = []; this.place(); this.findWheels(); }
}

// The chosen file is remembered on this device, where the browser allows it.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('rivermere-gp', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const act = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); };
export const vault = { put: v => act('readwrite', s => s.put(v, 'car')).catch(() => {}), get: () => act('readonly', s => s.get('car')).catch(() => null), clear: () => act('readwrite', s => s.delete('car')).catch(() => {}) };
