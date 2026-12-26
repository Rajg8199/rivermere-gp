import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { rng } from './spec.js';
import { W } from './sky.js';
// Rain and snow in a box of air that travels with the camera, so they always fall from the top of the picture to the bottom.
// Driving fast only leans them back a little; drops that stood still in the world would fly straight at the viewer.
export class Falling {
  constructor(scene) {
    const N = this.N = 5200, R = rng(4), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < N * 4; i++) seed[i] = R(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    this.U = { cam: { value: new THREE.Vector3() }, move: { value: new THREE.Vector3() }, streak: { value: new THREE.Vector3(0, -1, 0) }, box: { value: new THREE.Vector3(26, 15, 26) }, width: { value: 0.01 }, amt: { value: 0 }, sway: { value: 0 }, round: { value: 0 }, col: { value: new THREE.Vector4(1, 1, 1, 0.3) }, uAmb: W.uAmb, uTime: W.uTime, uNight: W.uNight };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.U, vertexShader: `attribute vec4 seed; uniform vec3 cam,move,streak,box; uniform float width,amt,sway,uTime,uNight; varying vec2 q; varying float a,sky;
      void main(){ vec3 p=seed.xyz*box+move*(.8+.1*floor(seed.w*4.99)); p.xz+=sway*vec2(sin(uTime*(.8+seed.x)+seed.w*6.3),cos(uTime*(.7+seed.y)+seed.z*6.3)); p=mod(p,box)-box*.5+cam; vec3 to=cam-p; float d=length(to); vec3 dir=normalize(streak), side=normalize(cross(dir,to/d)); float w=width*(.6+.8*seed.w)*max(1.,d*.09); p+=streak*position.y+side*position.x*w; if(length(streak)<w) p+=dir*position.y*(w-length(streak));
        sky=smoothstep(-.4,2.2,p.y-cam.y)*(1.-uNight); q=position.xy; a=step(seed.w,amt)*smoothstep(.5,1.6,d)*smoothstep(13.5,8.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: '/* a snowflake is white against the road but darker than a bright sky behind it */ uniform vec4 col; uniform vec3 uAmb; uniform float round; varying vec2 q; varying float a,sky; void main(){ float r=length(q)*2., k=mix(smoothstep(.5,.0,abs(q.x))*smoothstep(.5,.2,abs(q.y)),smoothstep(1.,.35,r),round); gl_FragColor=vec4(mix(col.rgb,vec3(.47,.52,.60),sky*round)*(uAmb*.8+.2),col.a*a*k); if(gl_FragColor.a<.004) discard; }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh); this.v = new THREE.Vector3(); this.lean = new THREE.Vector3();
  }
  // vel: how fast the camera itself is moving
  update(dt, cam, vel, rain, snow, share) {
    const k = Math.max(rain, snow), U = this.U; this.mesh.visible = k > 0.02; if (!this.mesh.visible) return; const s = snow > rain, down = s ? 3.4 : 13, h = Math.hypot(vel.x, vel.z), tilt = Math.min(h * 0.05, down * 0.24) / Math.max(h, 0.1); // at most about 14 degrees of lean, however fast the car goes
    this.lean.lerp(this.v.set((s ? 0.3 : 0.8) - vel.x * tilt, 0, (s ? 0.2 : 0.4) - vel.z * tilt), 1 - Math.exp(-dt * 3)); const fall = this.v.set(this.lean.x, -down, this.lean.z); U.move.value.addScaledVector(fall, dt); for (const a of ['x', 'y', 'z']) U.move.value[a] %= U.box.value[a] * 10;
    U.cam.value.copy(cam.position); U.streak.value.copy(fall).multiplyScalar(s ? 0.012 : 0.034); U.width.value = s ? 0.072 : 0.013; U.sway.value = s ? 0.5 : 0; U.round.value = s ? 1 : 0; U.amt.value = k * share; U.col.value.set(...(s ? [0.95, 0.97, 1, 0.92] : [0.80, 0.86, 0.94, 0.5]));
  }
}
// Keeps a half-size copy of the finished scene, with distance in the alpha channel, for the wet road to mirror next frame.
export class Grab extends Pass {
  constructor(cam, main) { super(); this.needsSwap = false; this.cam = cam; this.main = main; this.enabled = false; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { c: { value: null }, d: { value: null }, n: { value: 0.1 }, f: { value: 9000 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D c,d; uniform float n,f; void main(){ float z=texture2D(d,u).r*2.-1.; gl_FragColor=vec4(min(texture2D(c,u).rgb,vec3(40.)),2.*n*f/(f+n-z*(f-n))); }' })); }
  get parts() { return [[this.q._mesh, false]]; }
  setSize(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(r, _, read) { const deep = this.main().depthTexture; if (!deep) return; const U = this.q.material.uniforms; U.c.value = read.texture; U.d.value = deep; U.n.value = this.cam.near; U.f.value = this.cam.far; r.setRenderTarget(this.rt); this.q.render(r); W.uPrev.value = this.rt.texture; W.uPrevVP.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); }
}
