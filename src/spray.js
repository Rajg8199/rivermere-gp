import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GRIDS, clamp, rng, smooth } from './spec.js';
import { lift } from './sight.js';
import { SUN, W, FRONT } from './sky.js';
import { LAMP } from './bodywork.js';
import { LAY } from './finish.js';
// Water thrown up by the cars. In the wet each car leaves a chain of clouds behind it, flung up by the tyres and the floor, that spread out and hang over the road.
// A cloud is a ball of mist, not a flat picture: every pixel works out how much mist lies between the eye and whatever is behind it. Cars and road sink into it
// without hard edges, and the camera can drive straight through. The clouds are added up at half size, in any order, and laid over the finished scene in one go.
const WIND = [1.1, 0.6], WRAP = 380 * Math.PI; // the clock starts over every 20 minutes, after a whole number of gusts
export const DRAG = 1.9, STOP = 4.2, CAP = 2400, SIZE = 16; // how quickly the air stops a cloud: along the road, then upwards and to the sides
const THICK = 3.6, LAMPS = Math.max(...GRIDS); // one red light for every car
export { lift };
// where the water comes from: along the car, to the side, height, forward share of the car's speed, upward speed, first size, growth, share of the water, spread to the sides
const FROM = { left: [-1.75, -0.78, 0.3, 0.42, 7.5, 0.3, 1.8, 1, 7.5], right: [-1.75, 0.78, 0.3, 0.42, 7.5, 0.3, 1.8, 1, 7.5], tail: [-2.3, 0, 0.5, 0.38, 17, 0.42, 2.1, 1.3, 9.5], front: [1.5, 0.95, 0.25, 0.5, 3, 0.2, 1, 0.4, 6] }, TURN = ['left', 'tail', 'right', 'front', 'tail', 'left', 'right']; // an odd number of turns, so every other cloud is still a fair mix

// how thick the mist is right where the eye is, from what around() measured
export const soaked = S => S[0] <= 0 ? 0 : S[0] / (6.2832 * S[3] * S[4]) * Math.exp(-0.5 * ((S[1] / S[3]) ** 2 + (S[2] / S[4]) ** 2));
export class Spray {
  constructor() {
    this.R = rng(31); this.now = 0; this.until = -1; this.i = 0; this.fresh = 0; this.data = new Float32Array(CAP * SIZE); const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = CAP;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, SIZE); this.buf.setUsage(THREE.DynamicDrawUsage); ['pA', 'pB', 'pC', 'pD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); this.clear();
  }
  get live() { return this.until > this.now; }
  clear() { for (let i = 0; i < CAP; i++) this.data[i * SIZE + 3] = -1e4; this.until = -1; this.fresh = CAP; }
  step(dt) { this.now += dt; if (this.now > WRAP) { this.now -= WRAP; this.until -= WRAP; for (let i = 0; i < CAP; i++) this.data[i * SIZE + 3] -= WRAP; this.fresh = CAP; } }
  // one car for one frame. at: remembers where it was, so the clouds are spaced evenly along its path however long the frame took. away: metres to the eye.
  // Beyond 130 m half as many clouds carry the same water, and beyond 480 m there are none: they would be gone before anybody got there
  emit(at, c, x, y, z, h, dt, wet, away = 0) {
    const p = away > 480 ? 0 : lift(c.v, wet, c.surf), far = Math.hypot(x - at.x, z - at.z), ok = dt > 0 && far > c.v * dt * 0.2 && far < 4 + c.v * dt * 3; // not when it was put somewhere else, or stands still in a frozen scene
    if (ok && p > 0.012) { const rate = clamp(c.v * 0.82, 14, 54) * (away > 130 ? 0.5 : 1), a = at.n || 0, b = at.n = a + rate * dt; for (let k = Math.floor(a) + 1; k <= b; k++) { const f = (k - a) / (b - a); this.add(TURN[k % 7], k, c, at.x + (x - at.x) * f, at.y + (y - at.y) * f, at.z + (z - at.z) * f, h, this.now - dt * (1 - f), p, c.v / rate); } if (at.n > 8008) at.n -= 8008; } at.x = x; at.y = y; at.z = z;
  }
  // gap: metres of road each cloud has to cover, so the mist is as thick at any rate
  add(kind, k, c, x, y, z, h, born, p, gap) {
    // spread evenly rather than at random, or the mist would flicker as each cloud went by; slow gusts keep it from looking mechanical
    const u = [0.7549, 0.5698, 0.4302, 0.6180, 0.3247].map(w => (k * w + c.id * 0.37) % 1), gust = 1 + 0.16 * Math.sin(born * 5.1 + c.id * 2) + 0.12 * Math.sin(born * 11.7 + c.id), q = FROM[kind], ch = Math.cos(h), sh = Math.sin(h), side = kind === 'front' ? (k & 8 ? 1 : -1) * q[1] : q[1] + (kind === 'tail' ? (u[2] - 0.5) * 1.8 : 0), fw = c.v * q[3] * (0.8 + 0.4 * u[2]), out = (kind === 'tail' ? u[0] - 0.5 : Math.sign(side) * (0.15 + 0.95 * u[0])) * q[8], up = q[4] * (0.55 + 0.45 * p) * (0.35 + 0.95 * u[1]) * (0.7 + 0.3 * gust), life = 2.3 + 1.1 * u[3], i = this.i = (this.i + 1) % CAP;
    this.data.set([x + ch * q[0] - sh * side, y + q[2], z + sh * q[0] + ch * side, born, fw, up, out, c.isPlayer ? -life : life, q[5] * (0.85 + 0.3 * u[4]), q[6] * (0.8 + 0.45 * u[4]), THICK * q[7] * p * gap * gust, (this.R() + [0, 2, 1, 3][k & 3]) / 4, ch, sh, fw * (c.slopeAlong || 0), y], i * SIZE); this.fresh = Math.min(CAP, this.fresh + 1); this.until = Math.max(this.until, born + life);
  }
  // calls f for every cloud near a point, with where it is now, its size across, how much longer it is than that, its water and the way it lies
  each(at, reach, o, f) {
    const D = this.data, now = this.now; if (this.live) for (let i = 0; i < CAP * SIZE; i += SIZE) {
      const t = now - D[i + 3], last = Math.abs(D[i + 7]); if (t < 0 || t > last || (D[i + 7] < 0 && !o.own)) continue; const X = D[i] - at.x, Z = D[i + 2] - at.z; if (X * X + Z * Z > (reach + 25) ** 2) continue;
      const e = (1 - Math.exp(-DRAG * t)) / DRAG, g = (1 - Math.exp(-STOP * t)) / STOP, c = D[i + 12], s = D[i + 13], a = D[i + 4] * e, b = D[i + 6] * g; f(D[i] + c * a - s * b + WIND[0] * (t - e), D[i + 1] + D[i + 5] * g - 0.22 * t + D[i + 14] * e, D[i + 2] + s * a + c * b + WIND[1] * (t - e), D[i + 8] + D[i + 9] * (1 - Math.exp(-1.2 * t)), 1.5 + 1.5 * Math.exp(-3 * t), D[i + 10] * Math.exp(-o.fade * t) * (1 - smooth(0.55, 1, t / last)) * smooth(0, o.birth, t), c, s);
    }
  }
  // the mist around the eye, seen as a bank that lies along the road: water per metre, then its middle and width to the side and in height, measured from the eye
  around(cam, h, o, out) {
    const c = Math.cos(h), s = Math.sin(h); let w = 0, a = 0, b = 0, aa = 0, bb = 0;
    this.each(cam, 15, o, (x, y, z, r, _, m) => { x -= cam.x; y -= cam.y; z -= cam.z; const along = x * c + z * s; if (Math.abs(along) > 14) return; const side = z * c - x * s; m *= Math.exp(-along * along / 50) / 12.53; w += m; a += m * side; b += m * y; aa += m * (side * side + r * r); bb += m * (y * y + r * r); });
    if (w < 1e-5) { out[0] = 0; return out; } a /= w; b /= w; out[0] = w; out[1] = a; out[2] = b; out[3] = Math.sqrt(Math.max(0.2, aa / w - a * a)); out[4] = Math.sqrt(Math.max(0.2, bb / w - b * b)); return out;
  }
  // how much mist lies on the straight line between two points; 1 hides about two thirds of what is behind it, 3 nearly everything
  between(p, q, o) {
    let dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, sum = 0; const len = Math.hypot(dx, dy, dz) || 1e-6; dx /= len; dy /= len; dz /= len;
    this.each({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, len / 2 + 12, o, (x, y, z, r, k, m, c, s) => { k = 1 / k - 1; let X = p.x - x, Y = p.y - y, Z = p.z - z; const u = (X * c + Z * s) * k, v = (dx * c + dz * s) * k; X += c * u; Z += s * u; const A = dx + c * v, B = dz + s * v, a = A * A + dy * dy + B * B, t = -(X * A + Y * dy + Z * B) / a, d = (X + A * t) ** 2 + (Y + dy * t) ** 2 + (Z + B * t) ** 2; if (d > r * r * 5.3) return; const w = r / Math.sqrt(a); sum += m / (6.2832 * r * r * r / (1 + k)) * w * (Math.exp(-0.5 * d / (r * r)) - 0.071) * 1.12 * (phi((len - t) / w) - phi(-t / w)); }); return sum;
  }
  upload() { const n = this.fresh, i = this.i, b = this.buf; if (!n) return; this.fresh = 0; b.clearUpdateRanges(); if (n < CAP) { const a = i - n + 1; if (a >= 0) b.addUpdateRange(a * SIZE, n * SIZE); else { b.addUpdateRange(0, (i + 1) * SIZE); b.addUpdateRange((a + CAP) * SIZE, -a * SIZE); } } b.needsUpdate = true; }
}

// Tyre smoke, gravel dust and engine smoke are made of the same clouds, but each has its own colour, and warm smoke keeps rising
export class Smoke extends Spray {
  constructor() { super(); this.tone = new Float32Array(CAP * 4); this.tones = new THREE.InstancedBufferAttribute(this.tone, 4); this.tones.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('pE', this.tones); }
  // water: how thick; size: first size and growth; lift: how it goes on rising
  puff(x, y, z, vx, vy, vz, { rgb, mass, size = 0.3, grow = 1.6, life = 2.6, lift = 0.25, side = 0, ground = y }) {
    const v = Math.hypot(vx, vz), ch = v > 0.01 ? vx / v : 1, sh = v > 0.01 ? vz / v : 0, i = this.i = (this.i + 1) % CAP, life2 = life * (0.8 + this.R() * 0.4); this.data.set([x, y, z, this.now, v, vy, side, life2, size, grow * (0.8 + this.R() * 0.4), mass, (this.R() + [0, 2, 1, 3][this.i & 3]) / 4, ch, sh, 0, ground], i * SIZE); this.tone.set([...rgb, lift], i * 4); this.fresh = Math.min(CAP, this.fresh + 1); this.until = Math.max(this.until, this.now + life2);
  }
  upload() { if (this.fresh) this.tones.needsUpdate = true; super.upload(); }
}

// clouds fade out this close to the eye, where one smooth bank of mist takes over: single clouds would flicker past, and each would cover the whole picture
const NEAR = [7, 16];
const phi = x => 1 / (1 + Math.exp(-1.5976 * x - 0.07056 * x * x * x)); // share of a cloud that lies in front of a point
const DIST = 'uniform vec2 uClip; float dist(float d){ d=d*2.-1.; return 2.*uClip.x*uClip.y/(uClip.y+uClip.x-d*(uClip.y-uClip.x)); }\n';
// the ray through this pixel, and how far along it the scene begins; how bright mist is at a height; and how sun behind it lights it up
const EYE = 'ivec2 F=textureSize(tDepth,0), q=min(ivec2(gl_FragCoord.xy)*uN+uN/2,F-1); vec3 rd=vec3(((vec2(q)+.5)/vec2(F)*2.-1.+uRay.zw)*uRay.xy,-1.); float ln=length(rd); rd/=ln; float D=dist(texelFetch(tDepth,q,0).r)*ln;', LIT = h => `mix(.88,1.3,smoothstep(.2,5.,${h}))`, SUNNY = '(uNight>.5?1.:.4+2.2*pow(max(dot(rd,uSunV),0.),5.))';
const FULL = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }';
// Smoke is not smooth: it rolls, tears and has a sunny and a shaded side. The clouds only say how much of it there is; this turbulence, which stands still in the world
// and slowly boils upwards, gives it its shape. It is worked out once for each pixel, at half size, so it costs the same however many clouds lie on top of each other
const CURL = `uniform mat3 uCam; uniform vec3 uPos,uSunW; uniform vec4 uRay; uniform float uNow,uRough;
        vec3 hs(ivec3 p){ uvec3 q=uvec3(p+8192)*uvec3(1597334677u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334677u; n^=n>>15; return vec3(uvec3(n,n>>10,n>>20)&1023u)/1023.; }
        vec3 vn(vec3 p){ vec3 b=floor(p), f=p-b; f=f*f*(3.-2.*f); ivec3 i=ivec3(b); vec3 k=mix(hs(i),hs(i+ivec3(1,0,0)),f.x), l=mix(hs(i+ivec3(0,1,0)),hs(i+ivec3(1,1,0)),f.x), m=mix(hs(i+ivec3(0,0,1)),hs(i+ivec3(1,0,1)),f.x), n=mix(hs(i+ivec3(0,1,1)),hs(i+ivec3(1,1,1)),f.x); return mix(mix(k,l,f.y),mix(m,n,f.y),f.z); }
        // x: how thick the smoke is at a point, 0 to 1; y: how much light this side of the roll catches
        vec2 roll(vec3 p){ vec3 d=vec3(.7,-.55,.35)*uNow; p+=(vn(p*1.7+d.zxy)-.5)*.62; vec3 q=p+uSunW*.17; float c=vn(p*7.6+d*1.7).x*.18, n=vn(p*1.5+d*.5).x*.5+vn(p*3.4+d).y*.32, u=vn(q*1.5+d*.5).x*.5+vn(q*3.4+d).y*.32; return vec2(n+c,n-u); }
        // the smoke is taken to lie on upright sheets, a good metre apart: its depth changes too quickly around the tyres to follow it exactly
        vec2 sheets(vec3 rd,float o,float r,float dist){ float g=(o+r*dist)/1.3, k=floor(g); return mix(roll(uPos+rd*max(.2,(k*1.3-o)/r)),roll(uPos+rd*max(.2,((k+1.)*1.3-o)/r)),smoothstep(.15,.85,g-k)); }
        vec2 curl(vec2 px,vec2 size,float dist,float m){ vec3 rd=uCam*normalize(vec3((px/size*2.-1.+uRay.zw)*uRay.xy,-1.)); float w=smoothstep(-.13,.13,abs(rd.x)-abs(rd.z)); vec2 n=vec2(0.); if(w>0.) n+=w*sheets(rd,uPos.x,rd.x,dist); if(w<1.) n+=(1.-w)*sheets(rd,uPos.z,rd.z,dist);
          float far=smoothstep(45.,12.,dist), torn=smoothstep(.3,.66,n.x+.17*min(m,2.))*1.4; return vec2(mix(1.,torn,uRough*mix(.5,1.,far)),1.+(clamp(n.y*3.2,-.4,.4)-.14*smoothstep(.2,1.8,m))*uRough*mix(.5,1.,far)); }
`;
export class SprayPass extends Pass {
  // main: the target the scene was drawn into, for its depth
  // smoky: for smoke and dust, which carry their colour in a second picture and may come right up to the eye
  constructor(spray, view, main, smoky = false) {
    super(); this.smoky = smoky; const two = smoky ? { glslVersion: THREE.GLSL3 } : {}, OUT = smoky ? 'layout(location=0) out highp vec4 oA; layout(location=1) out highp vec4 oB; flat varying vec3 vTone;' : ''; this.spray = spray; this.view = view; this.main = main; this.enabled = false; this.N = 2; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, count: smoky ? 2 : 1 });
    const U = this.U = { tDepth: { value: null }, deck: { value: null }, uClip: { value: new THREE.Vector2(0.1, 9000) }, uRay: { value: new THREE.Vector4() }, uN: { value: 2 }, uPixel: { value: 0.002 }, uNow: { value: 0 }, uOwn: { value: 1 }, uGain: { value: 1 }, uBirth: { value: 0.05 }, uZoom: { value: 0 }, uFade: { value: 0.5 }, uAir: { value: new THREE.Vector2(100, 1000) }, uWind: { value: new THREE.Vector3(WIND[0], 0, WIND[1]) }, uBank: { value: new THREE.Vector4() }, uWide: { value: new THREE.Vector3(1, 1, 1) }, uSide: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector4() }, uNear: { value: new THREE.Vector2(0.9, 3.4) }, uUp: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3() }, ...W };
    const m = this.mat = new THREE.ShaderMaterial({ ...two, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: U,
      vertexShader: `${smoky ? 'attribute vec4 pE; flat varying vec3 vTone; uniform vec2 uNear;' : ''} attribute vec4 pA,pB,pC,pD; uniform float uNow,uOwn,uGain,uBirth,uFade,uZoom,uNight; uniform vec2 uAir; uniform vec3 uWind; uniform vec4 uBox; uniform sampler2D uLamp; uniform float uPixel; flat varying vec4 vC; flat varying vec3 vU,vR,vP; flat varying vec4 vS,vT; ${FRONT}
        void main(){ gl_Position=vec4(2.,2.,2.,1.); float t=uNow-pA.w, last=abs(pB.w); if(t<0.||t>last) return;
          // flung along by the car, slowed by the air, then carried off by the wind while it spreads
          float e=(1.-exp(-${DRAG}*t))/${DRAG}, f=(1.-exp(-${STOP}*t))/${STOP}, up=pB.y*f${smoky ? '+pE.w*t' : '-.22*t'}, s=pC.x+pC.y*(1.-exp(-1.2*t)), l=s*(1.5+1.5*exp(-3.*t)); vec3 p=pA.xyz+vec3(pD.x*pB.x*e-pD.y*pB.z*f,up+pD.z*e,pD.y*pB.x*e+pD.x*pB.z*f)+uWind*(t-e); vec3 C=(viewMatrix*vec4(p,1.)).xyz; float d=length(C), far=smoothstep(${smoky ? 'uNear.x,uNear.y' : NEAR.map(v => v.toFixed(1)).join()},d), z=C.z/(2.3*l); if(far<=0.||z>.5) return;
          float m=pC.z*uGain*exp(-uFade*t)*(1.-smoothstep(.55,1.,t/last))*smoothstep(0.,uBirth,t)*(1.-.9*smoothstep(uAir.x,uAir.y,-C.z)); if(pB.w<0.) m*=uOwn;
          // as they spread, one cloud takes over the work of two, and later of four; trackside cameras zoom in so far that this pays off sooner
          float size=uZoom*l/d, two=smoothstep(1.1,.6,t)*smoothstep(.26,.13,size), four=smoothstep(1.9,1.3,t)*smoothstep(.5,.26,size); m*=(pC.w<.5?two:(2.-two)*(pC.w<.75?2.-four:four))*far*smoothstep(.5,0.,z); if(m<=0.) return;
          vec3 v=C/max(d,.001), U=(viewMatrix*vec4(pD.x,0.,pD.y,0.)).xyz, a=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; vR=normalize(cross(v,a)); vP=cross(vR,v); vC=vec4(C,clamp(log2(1024.*(.07+.05*pC.w)/s*d*uPixel),0.,8.)); vU=U; vS=vec4(s,l,m/(6.2832*s*s*l),pA.y-pD.w+up); ${smoky ? 'vTone=pE.rgb;' : ''}
          vT=vec4(fract(pC.w*vec2(7.13,43.7))+t*vec2(.012,-.02),pC.w,uNight>.5?texture2D(uLamp,(p.xz-uBox.xy)*uBox.zw).r*1.5:1.-uShade.w*shadeAt(p));
          float k=s/l; vec3 c=C+U*dot(C,U)*(k-1.); float D=length(c), r=2.3*s; if(D<1.05*r){ gl_Position=vec4(position.xy,0.,1.); return; }
          c/=D; vec3 x=normalize(cross(c,abs(c.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))); c=c*D+(x*position.x+cross(x,c)*position.y)*r/sqrt(1.-r*r/(D*D)); gl_Position=projectionMatrix*vec4(c+U*dot(c,U)*(1./k-1.),1.); gl_Position.z=0.; }`,
      fragmentShader: `${OUT} uniform sampler2D tDepth,deck; uniform int uN; uniform vec4 uRay; uniform vec3 uUp,uSunV; uniform float uNight; flat varying vec4 vC; flat varying vec3 vU,vR,vP; flat varying vec4 vS,vT; ${DIST}
        float phi(float x){ x=clamp(x,-6.,6.); return 1./(1.+exp(-1.5976*x-.07056*x*x*x)); } // share of a cloud that lies in front of a point
        void main(){ ${EYE}
          // the cloud is longer than it is wide: squeeze space along it until it is round
          float k=vS.x/vS.y-1.; vec3 o=-vC.xyz-vU*dot(vC.xyz,vU)*k, d=rd+vU*dot(rd,vU)*k; float a=dot(d,d), t=-dot(o,d)/a; vec3 h=o+d*t; float g=(exp(-.5*dot(h,h)/(vS.x*vS.x))-.071)*1.12; if(g<=0.) discard;
          float sr=vS.x/sqrt(a), m=vS.z*sr*g*(phi((D-t)/sr)-phi(-t/sr)), fine=smoothstep(2.,11.,t), bulge=.5; if(fine>0.){ vec4 n=textureLod(deck,vec2(dot(h,vR),dot(h,vP))/vS.x*(.07+.05*vT.z)+vT.xy,vC.w); bulge=n.g; m*=mix(1.,smoothstep(-.05,.95,clamp((n.r*.6+n.b*.4-.5)*2.8+.5,0.,1.)+g*.7-.3)*1.55,fine); }
          float L=${LIT('vS.w+dot(h,uUp)')}*(1.+.5*(bulge-.5)*fine), S=vT.w*${SUNNY}, near=exp(-max(t,0.)/28.); ${smoky ? 'oA=vec4(m,m*near,m*near*L,m*near*S); oB=vec4(vTone*m*near,m*max(t,.2));' : 'gl_FragColor=vec4(m,m*near,m*near*L,m*near*S);'} }` });
    const o = new THREE.Mesh(spray.geo, m); o.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(o); this.near = [0, 0, 0, 2, 2]; this.seen = [0, 0, 0, 2, 2];
    const bank = this.bank = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: U,
      vertexShader: `uniform vec4 uEye,uBox; uniform float uNight; uniform sampler2D uLamp; flat varying float vS; ${FRONT} void main(){ vS=uNight>.5?texture2D(uLamp,(uEye.xz-uBox.xy)*uBox.zw).r*1.5:1.-uShade.w*shadeAt(uEye.xyz); gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `uniform sampler2D tDepth; uniform int uN; uniform vec4 uRay,uBank,uEye; uniform vec3 uWide,uSide,uUp,uSunV; uniform float uNight; flat varying float vS; ${DIST}
        void main(){ ${EYE} vec2 a=vec2(dot(rd,uSide),dot(rd,uUp)); float end=min(D,${NEAR[1].toFixed(1)}), m=0., b=0., L=0.; for(int i=0;i<7;i++){ float t=(float(i)+.5)/7.*end; vec2 p=(a*t-uBank.yz)/uWide.xy; float q=exp(-.5*dot(p,p))*(1.-smoothstep(${NEAR.map(v => v.toFixed(1)).join()},t)); m+=q; b+=q*exp(-t/28.); L+=q*exp(-t/28.)*${LIT('uEye.w+a.y*t')}; } vec3 k=vec3(m,b,L)*uBank.x*end/7.; gl_FragColor=vec4(k,k.y*vS*${SUNNY}); }` })); bank.frustumCulled = false; if (!smoky) this.scene.add(bank);
    // the red light on the back of each car: mist hides the lamp itself but spreads its light into a glow
    this.lights = Array.from({ length: LAMPS }, () => new THREE.Vector4()); const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', spray.geo.attributes.position); lg.setIndex(spray.geo.index); lg.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(LAMPS).map((_, i) => i), 1)); lg.instanceCount = LAMPS;
    this.glow = new THREE.Scene(); const gm = new THREE.Mesh(lg, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { tDepth: U.tDepth, tMist: { value: this.rt.texture }, uClip: U.uClip, uN: U.uN, uLights: { value: this.lights } },
      vertexShader: `attribute float id; uniform vec4 uLights[${LAMPS}]; uniform sampler2D tDepth,tMist; uniform int uN; varying vec2 q; varying float a; ${DIST}
        void main(){ gl_Position=vec4(2.,2.,2.,1.); q=position.xy; vec4 L=uLights[int(id)]; if(L.w<=.01) return; vec4 c=viewMatrix*vec4(L.xyz,1.), P=projectionMatrix*c; if(-c.z<.6||abs(P.x)>P.w*1.1||abs(P.y)>P.w*1.1) return;
          ivec2 F=textureSize(tDepth,0), H=textureSize(tMist,0); vec2 u=P.xy/P.w*.5+.5; float seen=0., m=0.; for(int i=0;i<5;i++){ ivec2 o=i==0?ivec2(0):ivec2(i<3?i*2-3:0,i<3?0:i*2-7); seen+=step(-c.z-.5,dist(texelFetch(tDepth,clamp(ivec2(u*vec2(F))+o*2,ivec2(0),F-1),0).r))*.2; m+=texelFetch(tMist,clamp(ivec2(u*vec2(H))+o,ivec2(0),H-1),0).x*.2; }
          a=L.w*seen*(1.-exp(-m*1.6))*exp(-m*.16); if(a<=.004) return; float r=max(.34+.2*min(m,4.),-c.z*.008); gl_Position=projectionMatrix*(c+vec4(position.xy*r*2.4,0.,0.)); gl_Position.z=0.; }`,
      fragmentShader: 'varying vec2 q; varying float a; void main(){ float r=dot(q,q); if(r>1.) discard; float g=exp(-r*5.)-.0067, c=exp(-r*60.); gl_FragColor=vec4((vec3(1.,.07,.035)*g*.8+vec3(1.3,.2,.1)*c)*a,1.); }' })); gm.frustumCulled = false; this.glow.add(gm);
    // full size again: each pixel takes the small samples that lie at its own distance. Where near meets far it is then blended with its neighbours, so the edges of cars stay smooth against bright mist
    this.over = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDepth: U.tDepth, uClip: U.uClip, uN: U.uN, tScene: { value: null }, tMist: { value: this.rt.texture }, tAO: { value: null }, uSoft: { value: 0 }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uMost: { value: 0.95 }, tTone: { value: smoky ? this.rt.textures[1] : null }, tCurl: { value: smoky ? (this.rc = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })).texture : null } }, vertexShader: FULL,
      fragmentShader: `uniform sampler2D tScene,tMist,tDepth${smoky ? ',tTone,tCurl' : ''}; uniform int uN; uniform vec3 uSky,uSun; uniform float uMost; ${DIST} ${LAY} vec3 seen(ivec2 p){ return lit(texelFetch(tScene,p,0).rgb,(vec2(p)+.5)/vec2(textureSize(tScene,0))); } ${smoky ? 'vec3 tone=vec3(1.);' : ''}
        vec3 lay(vec3 c,vec4 m){ return mix(c,(uSky*m.z+uSun*m.w)/max(m.y,1e-6)${smoky ? '*tone' : ''},uMost*(1.-exp(-m.x))); }
        void main(){ ivec2 P=ivec2(gl_FragCoord.xy), F=textureSize(tDepth,0), H=textureSize(tMist,0); vec2 g=(vec2(P)-float(uN/2))/float(uN), b=floor(g), f=g-b; vec4 s[4]; float z[4], w[4]; float lo=1e9, hi=0.;
          for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), h=clamp(ivec2(b)+o,ivec2(0),H-1); s[i]=texelFetch(tMist,h,0); z[i]=dist(texelFetch(tDepth,min(h*uN+uN/2,F-1),0).r); w[i]=(o.x>0?f.x:1.-f.x)*(o.y>0?f.y:1.-f.y); lo=min(lo,z[i]); hi=max(hi,z[i]); }
          ${smoky ? 'vec3 ts=vec3(0.); float tw=0.; for(int i=0;i<4;i++){ ivec2 h=clamp(ivec2(b)+ivec2(i&1,i>>1),ivec2(0),H-1); ts+=texelFetch(tTone,h,0).rgb; tw+=s[i].y; vec2 k=texelFetch(tCurl,h,0).xy*2.; s[i].x*=k.x; s[i].zw*=k.y; } if(tw>1e-5) tone=ts/tw;' : ''} vec3 c=seen(P); float me=dist(texelFetch(tDepth,P,0).r); lo=min(lo,me); hi=max(hi,me);
          if(hi-lo<.06*lo){ vec4 m=vec4(0.); for(int i=0;i<4;i++) m+=s[i]*w[i]; c=lay(c,m); }
          else { vec3 all=vec3(0.); for(int k=0;k<5;k++){ ivec2 Q=clamp(P+(k==0?ivec2(0):k<3?ivec2(k*2-3,0):ivec2(0,k*2-7)),ivec2(0),F-1); float y=k==0?me:dist(texelFetch(tDepth,Q,0).r), sum=0.; vec4 m=vec4(0.); for(int i=0;i<4;i++){ float q=(w[i]+.02)/(.004+abs(z[i]-y)/y); m+=s[i]*q; sum+=q; } all+=lay(k==0?c:seen(Q),m/sum)*(k==0?.44:.14); } c=all; }
          gl_FragColor=vec4(c,1.); }` }));
  }
  // the turbulence of the smoke, as a picture of half size: how thick and how bright it is at each point
  whirl() { return this.boil ||= new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tMist: { value: this.rt.texture }, tTone: { value: this.rt.textures[1] }, uCam: { value: new THREE.Matrix3() }, uPos: { value: new THREE.Vector3() }, uSunW: { value: SUN }, uRay: this.U.uRay, uNow: this.U.uNow, uRough: { value: 1 } }, vertexShader: FULL,
    fragmentShader: `uniform sampler2D tMist,tTone; ${CURL} void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float m=texelFetch(tMist,q,0).x; gl_FragColor=vec4(.5,.5,0.,1.); if(m>.008) gl_FragColor.xy=.5*curl(gl_FragCoord.xy,vec2(textureSize(tMist,0)),texelFetch(tTone,q,0).a/m,m); }` })); }
  // car i's light, by where it is, which way the car points and how bright it shines; it can only be seen from behind
  light(i, m, on) { const q = this.lights[i], e = m.elements, c = this.view.cam.position; if (!q) return; q.set(...LAMP, 1).applyMatrix4(m); const x = c.x - q.x, y = c.y - q.y, z = c.z - q.z; q.w = on * smooth(-0.05, 0.4, -(e[0] * x + e[1] * y + e[2] * z) / Math.max(0.1, Math.hypot(x, y, z))); }
  // measures the mist around the camera, smoothed a little so it swells and thins rather than jumps. From the driver's seat it is drawn thinner than it is, so your own car and the next few metres stay readable
  gauge(dt, h, cut, o) {
    const p = this.view.cam.position, N = this.spray.around(p, h, o, this.near), S = this.seen, k = cut ? 1 : 1 - Math.exp(-dt * 9), U = this.U, was = S[0]; S[0] += (N[0] - S[0]) * k; if (N[0]) for (let i = 1; i < 5; i++) S[i] += (N[i] - S[i]) * (was < 1e-4 ? 1 : k);
    this.bank.visible = S[0] > 0.002; U.uBank.value.set(S[0] * o.gain * (o.own ? 1 : 0.55) / (6.2832 * S[3] * S[4]), S[1], S[2], 0); U.uWide.value.set(S[3], S[4], 1); U.uSide.value.set(-Math.sin(h), 0, Math.cos(h)).transformDirection(this.view.cam.matrixWorldInverse); U.uEye.value.set(p.x, p.y, p.z, o.high); U.uGain.value = o.gain; U.uZoom.value = o.tv ? this.view.cam.projectionMatrix.elements[5] : 0; U.uBirth.value = o.birth; U.uFade.value = o.fade; U.uOwn.value = o.own;
  }
  get parts() { return [...this.scene.children, ...this.glow.children, this.over._mesh, ...(this.smoky ? [this.whirl()._mesh] : [])].map(o => [o, false]); }
  setSize(w, h) { this.w = w; this.h = h; for (const t of [this.rt, this.rc]) t?.setSize(Math.max(1, Math.ceil(w / this.N)), Math.max(1, Math.ceil(h / this.N))); }
  render(r, write, read) {
    const { U, view } = this, cam = view.cam, P = cam.projectionMatrix.elements, e = cam.matrixWorldInverse.elements, atm = view.atm, fog = view.scene.fog, O = this.over.material.uniforms, night = W.uNight.value > 0.5, old = r.autoClear;
    // from behind the wheel your own smoke must not hide the road, so it starts further from the eye
    this.spray.upload(); if (this.smoky) { U.uGain.value = 1; U.uOwn.value = 1; U.uFade.value = 0.42; U.uBirth.value = 0.08; U.uZoom.value = view.rig.tv ? P[5] : 0; U.uNear.value.set(...(view.rig.tv ? [0.9, 3.4] : [2.4, 7])); } U.tDepth.value = this.main().depthTexture; U.deck.value = atm.S.deck.value; U.uClip.value.set(cam.near, cam.far); U.uRay.value.set(1 / P[0], 1 / P[5], P[8], P[9]); U.uN.value = this.N; U.uPixel.value = 2 / P[5] * this.N / this.h; U.uNow.value = this.spray.now; U.uAir.value.set(fog.near, fog.far); U.uUp.value.set(e[4], e[5], e[6]); U.uSunV.value.copy(SUN).transformDirection(cam.matrixWorldInverse);
    r.getClearColor(this.cc ||= new THREE.Color()); const ca = r.getClearAlpha(); r.setClearColor(0, 0); r.autoClear = false; r.setRenderTarget(this.rt); r.clear(true, false, false); r.render(this.scene, cam); r.setClearColor(this.cc, ca);
    // water mist is a pale grey with only a hint of the haze around it, or it would look like dust at sunset; then comes whatever sun or floodlight reaches it
    const grey = fog.color.r * 0.3 + fog.color.g * 0.59 + fog.color.b * 0.11;
    if (this.smoky) { const q = this.whirl(), B = q.material.uniforms; B.uCam.value.setFromMatrix4(cam.matrixWorld); B.uPos.value.copy(cam.position); r.setRenderTarget(this.rc); q.render(r); } O.uSoft.value = view.finish.occlude(r); O.tAO.value = view.finish.ao[0].texture; view.finish.laid = true; O.tScene.value = read.texture; O.tMist.value = this.rt.texture; O.uSky.value.setRGB(grey * 0.98, grey, grey * 1.04).lerp(fog.color, 0.3).multiplyScalar((1.08 + 0.47 * atm.dark) * (1 + (atm.fl || 0) * 0.6)); O.uSun.value.copy(atm.sun.color).multiplyScalar(atm.sun.intensity * (night ? 0.085 : 0.055)); r.setRenderTarget(write); this.over.render(r); if (!this.smoky && this.lights.some(q => q.w > 0.01)) r.render(this.glow, cam); r.autoClear = old;
  }
}
