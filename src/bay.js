// Developer page: one car in a plain studio, from any side, for checking its shape and paint against the reference sheet.
import * as THREE from 'three';
import { carMaterials, CarView, Wheels, repaint } from './carmodel.js';
import { studioLight } from './garage.js';
import { livery } from './livery.js';
import { TEAMS, MINE } from './spec.js';
const FONT = '"Archivo Variable", sans-serif';
window.bay = (async () => {
  await document.fonts.load('800 40px "Archivo Variable"'); await document.fonts.load('italic 800 40px "Archivo Variable"');
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.append(c); document.body.style.margin = 0; const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const t0 = performance.now(); carMaterials(FONT); const made = performance.now() - t0, scene = new THREE.Scene(), wheels = new Wheels(scene, 8), views = []; let env = null;
  const look = (white = true) => { env?.dispose?.(); const s = studioLight(r, white); env = s.env; r.toneMappingExposure = white ? 0.8 : 1; scene.environment = env.texture; scene.environmentIntensity = s.level; scene.background = new THREE.Color(white ? 0xffffff : 0x0b0b0d); };
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1.5, 6, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 12 }); sun.shadow.normalBias = 0.01; scene.add(sun); const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 })); floor.receiveShadow = true; scene.add(floor);
  look(true); let car = null;
  const set = (team = 0, tyre = 'medium', o = {}) => { views.forEach(v => scene.remove(v.root)); views.length = 0; car = new CarView(team, o.second); scene.add(car.root); views.push(car); car.spin = 0.4; car.root.updateMatrixWorld(true); car.lod?.(o.lod ?? 0); wheels.begin(); wheels.add(car, o.steer || 0, tyre, 0); wheels.end(); car.flap.rotation.z = o.drs ? 0.52 : 0; };
  // the same car with accessories, for example dress({ rims: 'mesh', rimC: '#d8a33a', front: 'stack' }, 0): see shop.js for the names
  const dress = (look, base = 0, tyre, o) => { TEAMS[MINE] = { ...TEAMS[base], look, deep: '#ffc60b' }; repaint(MINE); set(MINE, tyre, o); };
  // draws one or more views side by side: [x, y, z, at x, at y, at z, width in metres or field of view, flat]
  const shoot = (list, cols = 1) => { const W = innerWidth, H = innerHeight, rows = Math.ceil(list.length / cols); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H, false); r.setScissorTest(true); list.forEach(([x, y, z, ax, ay, az, f, flat], i) => { const w = W / cols, h = H / rows, X = (i % cols) * w, Y = H - (Math.floor(i / cols) + 1) * h, cam = flat ? new THREE.OrthographicCamera(-f / 2, f / 2, f / 2 * h / w, -f / 2 * h / w, 0.1, 60) : new THREE.PerspectiveCamera(f, w / h, 0.05, 60); if (flat === 'top') cam.up.set(0, 0, -1); cam.position.set(x, y, z); cam.lookAt(ax, ay, az); r.setViewport(X, Y, w, h); r.setScissor(X, Y, w, h); r.render(scene, cam); }); return r.info.render.triangles; };
  const SIDES = { left: [0.25, 0.55, -20, 0.25, 0.55, 0, 5.8, true], right: [0.25, 0.55, 20, 0.25, 0.55, 0, 5.8, true], top: [0.25, 20, 0, 0.25, 0, 0, 5.8, 'top'], front: [9, 0.75, 0, 0, 0.55, 0, 15], rear: [-9, 0.95, 0, 0, 0.55, 0, 15], quarter: [5.6, 1.25, 3.4, 0.35, 0.42, 0, 32], back: [-5.2, 1.6, 3, -0.1, 0.45, 0, 34], chase: [-6.2, 1.95, 0, 6, 0.6, 0, 50] };
  const grid = on => { views[0] && (car.levels.flat()[0].material.map = livery(TEAMS[car.team], FONT, 1, on)); };
  set(0); return { r, grid, scene, set, dress, shoot, look, SIDES, wheels, sun, made, THREE, get car() { return car; }, show: (names, cols) => shoot(names.map(n => Array.isArray(n) ? n : SIDES[n]), cols) };
})();
