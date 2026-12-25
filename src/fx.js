import * as THREE from 'three';
import { sprite } from './tex.js';
import { W } from './sky.js';
const N = 2400;
export class Particles {
  constructor(scene) {
    this.i = 0; this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N); this.life = new Float32Array(N); this.max = new Float32Array(N); this.grow = new Float32Array(N); this.a0 = new Float32Array(N); this.g = new Float32Array(N); this.k = new Float32Array(N);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    const m = this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: sprite() }, h: { value: 800 }, uAmb: W.uAmb },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 vc; uniform float h; void main(){ vc=col; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(420., size*h/max(.3,-q.z)); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 uAmb; varying vec4 vc; void main(){ float a=texture2D(map,gl_PointCoord).a*vc.a; if(a<.004) discard; gl_FragColor=vec4(max(vc.r,max(vc.g,vc.b))>1.6?vc.rgb:vc.rgb*uAmb,a); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, life, grow, grav = 0, drag = grav ? 0 : 1.4) { const i = this.i = (this.i + 1) % N; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([r, g, b, a], i * 4); this.a0[i] = a; this.s[i] = size; this.life[i] = this.max[i] = life; this.grow[i] = grow; this.g[i] = grav; this.k[i] = drag; }
  update(dt) { for (let i = 0; i < N; i++) { if (this.life[i] <= 0) { if (this.c[i * 4 + 3]) this.c[i * 4 + 3] = 0; continue; } this.life[i] -= dt; const k = i * 3, d = this.k[i] ? Math.exp(-dt * this.k[i]) : 1; this.v[k + 1] -= this.g[i] * dt; for (let j = 0; j < 3; j++) { this.p[k + j] += this.v[k + j] * dt; this.v[k + j] *= d; } this.s[i] = Math.max(0.01, this.s[i] + this.grow[i] * dt); this.c[i * 4 + 3] = this.a0[i] * Math.max(0, this.life[i] / this.max[i]); } for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true; }
}
const M = 2400;
export class Skids {
  constructor(scene) {
    this.i = 0; this.last = new Map(); const p = this.p = new Float32Array(M * 12), a = this.a = new Float32Array(M * 4), ix = []; for (let i = 0; i < M; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, vertexShader: 'attribute float alpha; varying float v; void main(){ v=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(.012,.012,.014,v); }' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; scene.add(o);
  }
  mark(key, x, y, z, nx, nz, w, a) {
    const q = this.last.get(key); if (a <= 0.02) { this.last.delete(key); return; }
    const L = [x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w, a]; if (!q) { this.last.set(key, L); return; }
    const d = Math.hypot(q[0] - L[0], q[2] - L[2]); if (d < 0.35) return; if (d < 6) { const i = this.i = (this.i + 1) % M; this.p.set([...q.slice(0, 6), ...L.slice(0, 6)], i * 12); this.a.set([q[6], q[6], a, a], i * 4); this.g.attributes.position.needsUpdate = this.g.attributes.alpha.needsUpdate = true; } this.last.set(key, L);
  }
  clear() { this.a.fill(0); this.last.clear(); this.g.attributes.alpha.needsUpdate = true; }
}
