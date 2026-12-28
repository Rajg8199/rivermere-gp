import * as THREE from 'three';
import { W } from './sky.js';
import { look } from './pieces.js';
import { PART } from './breakage.js';
// The two mirrors of the player's car. A small camera above the rear wing looks back; its picture is flipped, and each mirror shows the half on its own side.
const HALF = 0.46, WIDE = 768, TALL = 100, V3 = THREE.Vector3, P = new V3(), Q = new V3();
export class Mirrors {
  constructor() {
    this.on = true; this.n = 0; const cam = this.cam = new THREE.PerspectiveCamera(10.5, WIDE / TALL, 0.3, 420); cam.layers.enable(0);
    this.rt = new THREE.WebGLRenderTarget(WIDE, TALL, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer: true }); this.mat = new THREE.MeshBasicMaterial({ name: 'mirror', map: this.rt.texture, toneMapped: false, color: 0xd9dee2 });
    this.root = new THREE.Group(); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.157, 0.046), u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const x = u.getX(i); u.setX(i, s < 0 ? 1 - x * HALF : HALF * (1 - x)); } g.rotateY(-Math.PI / 2); const m = new THREE.Mesh(g, this.mat); m.position.set(0.5805, 0.812, s * 0.525); this.root.add(m); } this.root.visible = false;
  }
  // hide: what is too fine to be seen in so small a picture
  render(r, scene, v, hide) {
    if (this.root.parent !== v.shell) v.shell.add(this.root); this.root.visible = true; [PART.mirrorL, PART.mirrorR].forEach((bit, i) => { this.root.children[i].visible = !(v.lost & bit); }); /* the glass goes with its mirror */ if (this.n++ % 2 && !this.fresh) return; this.fresh = false; const c = this.cam, m = v.root.matrixWorld, was = [r.getRenderTarget(), r.shadowMap.autoUpdate, W.uSSR.value]; c.position.copy(P.set(-2.42, 1.14, 0).applyMatrix4(m)); c.up.set(0, 1, 0); c.lookAt(Q.set(-32, 0.75, 0).applyMatrix4(m)); c.updateMatrixWorld(); look(c, TALL);
    const off = hide.filter(o => o?.visible); for (const o of off) o.visible = false; this.root.visible = false; r.shadowMap.autoUpdate = false; W.uSSR.value = 0; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(was[0]); r.shadowMap.autoUpdate = was[1]; W.uSSR.value = was[2]; for (const o of off) o.visible = true; this.root.visible = true;
  }
  rest() { this.root.visible = false; this.fresh = true; }
}
