import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { LAY } from './finish.js';
// The blur of a real lens: whatever is nearer or further away than the point in focus is spread over a small disc. Only used for photographs, where the scene stands still.
export class LensBlur extends Pass {
  // finish: the last step, which knows the soft shade in the corners
  constructor(cam, main, finish) {
    super(); this.cam = cam; this.main = main; this.finish = finish; this.enabled = false; this.amount = 0; this.focus = 8; this.sharp = 2.4; this.turn = 0;
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, tDepth: { value: null }, uClip: { value: new THREE.Vector2(0.1, 9000) }, uF: { value: new THREE.Vector4() }, uTurn: { value: 0 }, tAO: { value: null }, uSoft: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 u; uniform sampler2D t,tDepth; uniform vec2 uClip; uniform vec4 uF; uniform float uTurn; ${LAY}
      float far(vec2 p){ float d=textureLod(tDepth,p,0.).r*2.-1.; return 2.*uClip.x*uClip.y/(uClip.y+uClip.x-d*(uClip.y-uClip.x)); }
      // how large the disc of a point is, from 0 to 1. uF: distance in focus, how much around it stays sharp, strength, height of the picture over its width
      float disc(float d){ return clamp(max(0.,abs(d-uF.x)-uF.y)/d*(d<uF.x?1.6:1.)*uF.z,0.,1.); }
      void main(){ float d0=far(u), c0=disc(d0), n=0., a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTurn)*6.2832; vec3 s=vec3(0.);
        for(int i=0;i<90;i++){ float r=sqrt((float(i)+.5)/90.), w=a+float(i)*2.39996; vec2 p=u+vec2(cos(w)*uF.w,sin(w))*r*.034; float d=far(p), c=disc(d); if(d>d0) c=min(c,c0*1.02); float k=smoothstep(r-.1,r+.02,c); s+=min(lit(textureLod(t,p,0.).rgb,p),vec3(30.))*k; n+=k; }
        vec3 own=lit(texture2D(t,u).rgb,u); float w=clamp(n/8.,0.,1.); gl_FragColor=vec4(n>0.?mix(own,s/n,w):own,1.); }` }));
  }
  get parts() { return [[this.q._mesh, false]]; }
  render(r, write, read) { const U = this.q.material.uniforms, F = this.finish(); U.uSoft.value = F.occlude(r); U.tAO.value = F.ao[0].texture; F.laid = true; U.t.value = read.texture; U.tDepth.value = this.main().depthTexture; U.uClip.value.set(this.cam.near, this.cam.far); U.uF.value.set(this.focus, this.sharp, this.amount, 1 / this.cam.aspect); U.uTurn.value = this.turn; r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r); }
  dispose() { this.q.material.dispose(); this.q.dispose(); }
}
