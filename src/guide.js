import * as THREE from 'three';
import { AHEAD, STRIDE, advise } from './advice.js';
import { W } from './sky.js';
import { smooth } from './spec.js';
// The racing line, painted on the road ahead: green arrows to accelerate, amber to hold the speed, red bars across the line to brake. The pattern changes as well as the colour, so it can be read without telling red from green.
const HALFW = 0.52, P = {};
export class Guide {
  constructor(scene) {
    const n = AHEAD * 2, g = this.geo = new THREE.BufferGeometry(), at = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a.array; }; this.p = at('position', 3); this.k = at('mark', 4); this.q = new Float32Array(AHEAD);
    const ix = []; for (let i = 0; i < AHEAD - 1; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setIndex(ix);
    const m = this.mat = new THREE.ShaderMaterial({ name: 'guide', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -20, uniforms: { uAmb: W.uAmb, corners: { value: 0 }, amount: { value: 1 } },
      // mark: place across the line, metres along the lap, what to do, how strongly to draw it
      vertexShader: 'attribute vec4 mark; varying vec4 v; void main(){ v=mark; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec4 v; uniform vec3 uAmb; uniform float corners,amount;
        void main(){ float q=v.z, stop=smoothstep(.56,.7,q), hold=smoothstep(.14,.3,q)*(1.-stop); vec3 c=mix(mix(vec3(.05,.72,.2),vec3(1.,.5,.03),hold),vec3(1.,.05,.035),stop);
          float d=v.y, blur=fwidth(d), x=fract((d+abs(v.x)*1.1)/2.5), arrow=smoothstep(0.,.05+blur*.4,x)*(1.-smoothstep(.56-blur*.2,.62+blur*.4,x)), y=fract(d/1.25), bar=smoothstep(0.,.06+blur*.8,y)*(1.-smoothstep(.56-blur*.4,.62+blur*.8,y));
          float a=mix(mix(arrow,.58,smoothstep(.5,1.3,blur)),mix(bar,.6,smoothstep(.25,.7,blur)),stop)*(1.-smoothstep(.84,1.,abs(v.x)))*v.w*amount*mix(.62,.86,stop); a*=mix(1.,smoothstep(.12,.32,q),corners); if(a<.01) discard; gl_FragColor=vec4(c*(uAmb*.62+.38),a); }` });
    const o = this.mesh = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; scene.add(o);
  }
  // mode: 0 off, 1 only where the driver has to slow down, 2 the whole line
  update(T, c, mode, pace, dt) {
    const m = this.mesh; this.on = Math.max(0, Math.min(1, (this.on || 0) + (mode ? dt * 3 : -dt * 5))); if (mode) this.mode = mode; m.visible = this.on > 0; if (!m.visible) return; this.mat.uniforms.amount.value = this.on; this.mat.uniforms.corners.value = this.mode === 1 ? 1 : 0; if (!mode) return;
    const q = advise(c, T, pace, this.q), p = this.p, k = this.k; for (let i = 0; i < AHEAD; i++) {
      const far = i * STRIDE, s = c.s + far, d = T.lerpAt(T.line, s), show = smooth(4.5, 11, far) * (1 - smooth(150, (AHEAD - 2) * STRIDE, far)); for (let e = 0; e < 2; e++) { const x = e ? 1 : -1, o = i * 2 + e; T.pose(s, d + x * HALFW, P); p[o * 3] = P.x; p[o * 3 + 1] = P.y + 0.03; p[o * 3 + 2] = P.z; k[o * 4] = x; k[o * 4 + 1] = c.s % 50 + far; /* the pattern repeats every 1.25 and 2.5 metres, so counting from the last 50 metre mark keeps it still on the road */ k[o * 4 + 2] = q[i]; k[o * 4 + 3] = show; }
    } this.geo.attributes.position.needsUpdate = this.geo.attributes.mark.needsUpdate = true;
  }
}
