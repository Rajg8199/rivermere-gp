import * as THREE from 'three';
import { makeSun } from './sun.js';
import { LEAN } from './tex.js';
import { clamp, lerp, smooth } from './spec.js';
// Light, sky and air for every mix of time and weather, plus the shared controls that make each surface wet, snowy or floodlit.
export const SUN = new THREE.Vector3(-0.72, 0.4, 0.52).normalize(); // where the main light comes from; at night, the floodlights
export const W = { // one set of uniforms used by every material in the world
  uWet: { value: 0 }, uSnow: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uLamp: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  uPrev: { value: null }, uPrevVP: { value: new THREE.Matrix4() }, uSSR: { value: 0 }, uAmb: { value: new THREE.Color(1, 1, 1) },
  // a storm crossing the sky. uFront: wind direction, then its leading and trailing edge as the camera sees them; uEdges: the same edges over the middle of the circuit; uShade: turns a place on the ground into a place under the cloud
  uGloom: { value: 0 }, uFront: { value: new THREE.Vector4(1, 0, -9, -9) }, uEdges: { value: new THREE.Vector2(-9, -9) }, uShade: { value: new THREE.Vector4() }, uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uStormEnv: { value: null }, uStormE: { value: 1 },
};
export const FRONT = `uniform float uGloom,uStormE; uniform vec4 uFront,uShade; uniform vec2 uEdges;
  float over(vec3 v,float soft){ float s=dot(v.xz,uFront.xy)/(max(v.y,0.)+.25); return smoothstep(-soft,soft,uFront.z-s)*smoothstep(-soft,soft,s-uFront.w); }
  float shadeAt(vec3 p){ float s=dot(p.xz,uShade.xy)+uShade.z+.09*sin(p.x*.0071+p.z*.0043)+.06*sin(p.z*.013-p.x*.009); return smoothstep(-.2,.2,uEdges.x-s)*smoothstep(-.2,.2,s-uEdges.y); }\n`;
const V = (x, y, z) => new THREE.Vector3(x, y, z), mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------------------------------------------------------------- presets
const TIME = {
  day: { sun: [-0.46, 0.74, 0.5], light: 0xfff0dc, power: 5.1, hemi: [0xbdd4f0, 0x78765c, 0.95], env: 0.78, fog: [0.70, 0.78, 0.85], air: [420, 4600], exposure: 0.9, flare: 0.5, bloom: 0.12, hor: [0.80, 0.87, 0.94], mid: [0.44, 0.63, 0.87], zen: [0.09, 0.25, 0.56], glow: [1, 0.92, 0.74, 0.22], lit: [1.5, 1.44, 1.34], low: [0.46, 0.52, 0.62], high: [0.74, 0.79, 0.86], stars: 0 },
  sunset: { sun: [-0.76, 0.27, 0.5], light: 0xffb878, power: 4.7, hemi: [0xb0bfe0, 0x6d6048, 0.74], env: 0.74, fog: [0.80, 0.63, 0.50], air: [240, 3200], exposure: 1.02, flare: 1, bloom: 0.17, hor: [1.04, 0.68, 0.42], mid: [0.58, 0.60, 0.70], zen: [0.12, 0.23, 0.46], glow: [1, 0.52, 0.2, 0.5], lit: [1.5, 0.92, 0.56], low: [0.34, 0.35, 0.47], high: [0.60, 0.56, 0.60], stars: 0 },
  night: { sun: [-0.32, 0.88, 0.34], light: 0xeaf1ff, power: 3.1, hemi: [0x4a5e88, 0x22221f, 0.42], env: 0.62, fog: [0.028, 0.035, 0.055], air: [170, 2600], exposure: 1.12, flare: 0, bloom: 0.27, hor: [0.040, 0.050, 0.082], mid: [0.014, 0.021, 0.044], zen: [0.003, 0.006, 0.017], glow: [0.5, 0.6, 0.8, 0.03], lit: [0.09, 0.105, 0.15], low: [0.014, 0.017, 0.028], high: [0.03, 0.036, 0.054], stars: 1 },
};
const LID = { // what a lid of snow cloud does at each time of day
  day: { hor: [0.84, 0.87, 0.90], zen: [0.60, 0.64, 0.70] }, sunset: { hor: [0.86, 0.72, 0.64], zen: [0.44, 0.44, 0.52] }, night: { hor: [0.075, 0.075, 0.09], zen: [0.022, 0.025, 0.036] }, power: 0.2, hemi: 1.45, air: [55, 940],
};
const STORM = { // rain, and changing weather once the storm is overhead: how much sun, sky light and reflection is left, and how far the eye opens up again
  day: { hor: [0.34, 0.38, 0.42], zen: [0.115, 0.135, 0.165], lit: [1.25, 1.22, 1.18], tint: 0xb4c2d2, sun: 0.1, hemi: 1.9, env: 1.45, amb: 0.68, eye: 1.1 },
  sunset: { hor: [0.40, 0.29, 0.24], zen: [0.10, 0.105, 0.135], lit: [1.5, 0.8, 0.42], tint: 0xa9b0c6, sun: 0.08, hemi: 2, env: 1.6, amb: 0.7, eye: 1.1 },
  night: { hor: [0.046, 0.043, 0.050], zen: [0.010, 0.012, 0.017], lit: [0.07, 0.08, 0.11], tint: 0x4a5a7a, sun: 1, hemi: 1.35, env: 1.3, amb: 0.95, eye: 1.18 },
};
const GLOW = { woods: [0.03, 0.022, 0.018], city: [0.22, 0.13, 0.06], park: [0.04, 0.028, 0.018], desert: [0.07, 0.045, 0.024], alpine: [0.02, 0.018, 0.02] }; // town lights on the horizon at night

// ---------------------------------------------------------------- sky
// Two small blocks of numbers that repeat in every direction, worked out once: random numbers, and how close each point is to the nearest of many scattered ones.
// The clouds are built from them. Reading a block is about twenty times less work for the graphics chip than working the numbers out again for every point of every cloud, which kept slow chips busy for ten seconds
const h1 = (x, y, z) => { const n = Math.imul(Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(z, 2798796415), 1597334677); return ((n ^ (n >>> 15)) >>> 8) / 16777216; };
const block = (n, a) => Object.assign(new THREE.Data3DTexture(a, n, n, n), { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
const smoothBlock = () => { const n = 64, a = new Uint8Array(n ** 3), at = i => i < 48 ? i : i - n; for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[o++] = h1(at(i), at(j), at(k)) * 255.99; return block(n, a); };
const heapBlock = (cells = 8, fine = 9) => {
  const n = cells * fine, a = new Uint8Array(n ** 3), P = new Float32Array(cells ** 3 * 3), m = q => (q + cells) % cells; for (let k = 0, o = 0; k < cells; k++) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) for (const s of [0, 71, 137]) P[o++] = h1(i + s, j + s, k + s);
  const near = new Float32Array(81); for (let k = 0; k < cells; k++) for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    let q = 0; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const e = (m(i + d) + (m(j + b) + m(k + c) * cells) * cells) * 3; near[q++] = d + P[e]; near[q++] = b + P[e + 1]; near[q++] = c + P[e + 2]; }
    for (let z = 0; z < fine; z++) for (let y = 0; y < fine; y++) for (let x = 0; x < fine; x++) { const u = (x + 0.5) / fine, v = (y + 0.5) / fine, w = (z + 0.5) / fine; let l = 1; for (let e = 0; e < 81; e += 3) { const f = near[e] - u, g = near[e + 1] - v, h = near[e + 2] - w, r = f * f + g * g + h * h; if (r < l) l = r; } a[i * fine + x + (j * fine + y + (k * fine + z) * n) * n] = (1 - Math.sqrt(l)) * 255; }
  } return block(n, a);
};
// hashed with whole numbers: rounding in fractional maths differs between neighbouring cells on some graphics chips and leaves hard edges
const NOISE = `uniform highp sampler3D tSmooth,tHeaps; float h1(vec3 p){ uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334677u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334677u; return float((n^(n>>15))>>8)/16777216.; }
  float n3(vec3 x){ vec3 i=floor(x), f=x-i; f=f*f*(3.-2.*f); return textureLod(tSmooth,(i+f+.5)/64.,0.).r; }`;
const BAKE = `varying vec2 u; uniform vec3 sun,hor,mid,zen,lit,low,high,moon,town,oh,oz; uniform vec4 glow; uniform float cover,over,stars; ${NOISE}
  float worley(vec3 x){ return textureLod(tHeaps,x/8.,0.).r; }
  // heaps of cloud with a flat base: broad shapes, then rounded billows, then finer and finer ones eaten out of the edges
  float dens(vec3 p, bool fine){ float y=(p.y-1500.)/1800.; if(y<0.||y>1.) return 0.; vec3 q=p*.00034+vec3(3.7,0.,1.9); float b=n3(q)*.52+n3(q*2.03+5.)*.3+n3(q*4.1+9.)*.18, w=worley(q*vec3(2.6,3.1,2.6)+n3(q*1.7)*.7), cov=cover+.09*sin(p.x*.00011+1.)*cos(p.z*.00009), s=b*.66+w*.34-(1.-smoothstep(0.,.05,y))*.4-smoothstep(.2,1.,y)*.3*(1.4-n3(vec3(q.xz*.9,3.))), d=(s-cov)*4.2; if(d<=0.) return 0.;
    if(fine){ float e=worley(q*8.+n3(q*5.))*.5+worley(q*19.)*.3+n3(q*46.)*.2; d-=(1.-e)*1.1*(1.-smoothstep(.2,1.4,d)*.75); } return clamp(d,0.,1.); }
  void main(){ float az=u.x*6.2831853, el=u.y*u.y*1.6208-.05; vec3 v=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); float y=max(v.y,0.), c=max(dot(v,sun),0.);
    vec3 col=mix(hor,mid,smoothstep(0.,.2,y)); col=mix(col,zen,smoothstep(.1,.8,y)); col+=town*exp(-y*9.); col+=glow.rgb*(pow(c,5.)*glow.a*(1.-y)+pow(c,48.)*glow.a*1.7);
    if(stars>0.){ vec3 s=v*230.; vec3 id=floor(s); float r=h1(id+7.); if(r>.9935){ float d=length(fract(s)-.5); col+=vec3(.8,.88,1.)*smoothstep(.5,.0,d)*(r-.9935)*150.*stars*smoothstep(.02,.25,v.y); } col+=vec3(.05,.06,.09)*stars*pow(max(0.,1.-abs(dot(v,normalize(vec3(.5,.35,-.6))))),6.)*n3(v*9.)*n3(v*23.); float m=dot(v,moon); col+=vec3(.95,.97,1.)*smoothstep(.99965,.99975,m)*(1.6+.9*n3(v*160.))*stars+vec3(.16,.2,.3)*pow(max(m,0.),240.)*stars; }
    if(v.y>.012&&over<1.){ vec2 z=v.xz/(v.y+.1)*vec2(.9,2.6); float ci=smoothstep(.5,.95,n3(vec3(z*1.3,1.))*.55+n3(vec3(z*4.,2.))*.3+n3(vec3(z*9.,5.))*.15); col=mix(col,high*1.35,ci*.2*(1.-.8*stars)*smoothstep(.02,.2,v.y)*smoothstep(1.,.45,v.y));
      float t0=1500./v.y, t1=min(3300./v.y,t0+11000.), st=(t1-t0)/40., t=t0+st*h1(vec3(gl_FragCoord.xy,3.)), T=1.; vec3 L=vec3(0.); float ph=.55+.9*pow(c,6.)+1.6*pow(c,40.);
      for(int i=0;i<40;i++){ vec3 p=v*t; float d=dens(p,true); if(d>.01){ float s=0.; for(int k=1;k<5;k++) s+=dens(p+sun*float(k*k)*62.,false); float li=(exp(-s*1.7)+.22*exp(-s*.45))*(1.-.75*exp(-d*7.))*1.3; vec3 e=mix(.6,1.05,smoothstep(0.,.5,(p.y-1500.)/1800.))*lit*li*ph*1.28+mix(low,high,(p.y-1500.)/1500.)*(.5+.5*exp(-s*.5))*.78+town*.35; float a=1.-exp(-d*st*.0105); L+=T*a*e; T*=1.-a; if(T<.02) break; } t+=st; }
      float far=smoothstep(.02,.13,v.y); col=mix(col,col*T+L,far); }
    if(over>0.){ vec2 z=v.xz/(y+.16); float f=n3(vec3(z*1.1,4.))*.5+n3(vec3(z*2.7,9.))*.3+n3(vec3(z*6.,2.))*.2; vec3 g=mix(oh,oz,smoothstep(0.,.65,y))*(.74+.52*f)+town*1.5*exp(-y*4.)*(.6+.8*f); col=mix(col,g,over); }
    gl_FragColor=vec4(col,1.); }`;

// The storm's cloud, seen from below, as a tile that repeats without a seam: density, hanging bulges, wisps and broad patches.
const DECK = `varying vec2 u; uint H(uvec3 q){ q*=uvec3(1597334677u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334677u; return n^(n>>15); }
  float hf(vec2 i,float per,uint z){ return float(H(uvec3(uvec2(mod(i,per)),z))>>8)/16777216.; }
  float vn(vec2 p,float per,uint z){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hf(i,per,z),hf(i+vec2(1,0),per,z),f.x),mix(hf(i+vec2(0,1),per,z),hf(i+vec2(1,1),per,z),f.x),f.y); }
  float fb(vec2 u,float per,int oct,uint z){ float v=0.,g=.5,s=0.; for(int k=0;k<oct;k++){ v+=g*vn(u*per,per,z+uint(k)); s+=g; g*=.53; per*=2.; } return v/s; }
  float puff(vec2 u,float per,uint z){ vec2 p=u*per, i=floor(p), f=fract(p); float m=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); m+=exp(-7.*length(g+vec2(hf(i+g,per,z),hf(i+g,per,z+9u))-f)); } return clamp(1.+log(m)/7.,0.,1.); }
  void main(){ vec2 w=u+(vec2(fb(u,5.,4,40u),fb(u,5.,4,50u))-.5)*.11; float a=puff(w,9.,1u), b=puff(w,21.,3u); gl_FragColor=vec4(fb(w,6.,6,10u)*.66+a*.22+b*.12, a*.52+b*.26+fb(w,14.,5,20u)*.22, fb(w,34.,4,30u), fb(u,3.,3,60u)); }`;
const CLOUD = `uniform sampler2D deck; uniform vec4 slide; uniform vec3 sHor,sZen,sLit,sTown,boltAt; uniform float sunOut,patchy;
  vec4 storm(vec3 v,float bolt){ float y=max(v.y,0.); vec2 w=uFront.xy, q=v.xz/(y+.25); float s=dot(q,w), d=min(uFront.z-s,s-uFront.w); if(d<-1.) return vec4(0.);
    vec2 p=q*.17+slide.xy, r=q*.43+slide.zw, L=normalize(sun.xz); vec4 A=texture2D(deck,p), B=texture2D(deck,r); float n=clamp((A.r*.62+B.r*.25+B.b*.13-.5)*1.9+.5,0.,1.);
    // scattered clouds first, then a closed deck
    float thr=mix(1.02,-.25,smoothstep(-.9,1.2,d)), a=smoothstep(thr,thr+.2,n), thick=clamp((n-thr)*1.2,0.,1.);
    float rel=clamp((A.g*.62+B.g*.38-texture2D(deck,p+L*.014).g*.62-texture2D(deck,r+L*.022).g*.38)*5.,-1.,1.), far=exp(-y*6.5), open=1.-smoothstep(.2,2.6,d);
    vec3 c=mix(sZen,sHor,far)*mix(.52,1.38,clamp((A.a-.5)*2.4*patchy+.5,0.,1.))*(1.+.68*rel*(1.-.6*far))*(1.-.36*exp(-(d-1.25)*(d-1.25)*3.2)*(1.-.5*far)); // darkest just behind the leading edge
    c+=sLit*open*(.05+.12*max(rel,0.))*(.3+.7*sunOut); c=mix(c,sLit*(.55+.4*rel+.25*B.b),(1.-smoothstep(.04,.5,thick))*(.3+.6*sunOut));
    // rain hanging under the cloud, far away
    float az=atan(v.z,v.x), st=texture2D(deck,vec2(az*.9-y*.5,.21+y*.04)).r; c=mix(c,sHor*(.5+.8*st),smoothstep(.2,.02,y)*.55*smoothstep(.3,1.8,d));
    c+=sTown*exp(-y*4.)*(.6+.8*n)+vec3(.72,.82,1.08)*bolt*(.05+.62*exp(-20.*(1.-dot(v,boltAt))))*(.15+1.5*n*A.g); return vec4(c,a); }\n`;
export class Atmosphere {
  constructor(scene, renderer, light) {
    this.scene = scene; this.r = renderer; const w = this.w = light ? 2048 : 4096, h = this.h = light ? 512 : 1024; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter });
    const U = this.U = { sun: { value: SUN }, moon: { value: V(0.5, 0.42, -0.62).normalize() }, glow: { value: new THREE.Vector4() }, cover: { value: 0.545 }, over: { value: 0 }, stars: { value: 0 }, tSmooth: { value: smoothBlock() }, tHeaps: { value: heapBlock() } }; for (const k of ['hor', 'mid', 'zen', 'lit', 'low', 'high', 'town', 'oh', 'oz']) U[k] = { value: V(0, 0, 0) };
    this.baker = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: U, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: BAKE })); q.frustumCulled = false; this.baker.add(q); this.flat = new THREE.Camera(); this.tile = new THREE.Mesh(q.geometry, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: q.material.vertexShader, fragmentShader: DECK })); this.tile.frustumCulled = false;
    this.boltU = { value: 0 }; this.S = { deck: { value: null }, slide: { value: new THREE.Vector4() }, boltAt: { value: V(0, 0.3, 1) }, sunOut: { value: 1 }, patchy: { value: 1 } }; for (const k of ['sHor', 'sZen', 'sLit', 'sTown']) this.S[k] = { value: V(0, 0, 0) }; this.wind = V(1, 0, 0); this.mid = [0, 0]; this.dark = 0; this.disc = { value: 1 }; this.ground = { value: V(0.35, 0.36, 0.33) }; const mk = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, map: { value: this.rt.texture }, env: { value: env ? 1 : 0 }, disc: this.disc, night: W.uNight, ground: this.ground, bolt: this.boltU, ...this.S, ...W },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sun,ground; uniform sampler2D map; uniform float env,disc,night,bolt; ${FRONT}${CLOUD} void main(){ vec3 v=normalize(d); float el=asin(clamp(v.y,-1.,1.)); vec2 q=vec2(atan(v.z,v.x)/6.2831853, sqrt(clamp((el+.05)/1.6208,0.,1.))); if(night<.5) q+=(texture2D(deck,q*vec2(44.,11.)).rb-.5)*vec2(.0011,.0042); vec3 c=texture2D(map,q).rgb; c+=vec3(1.,.9,.72)*smoothstep(.99955,.9998,dot(v,sun))*mix(26.,60.,env)*disc; if(uGloom>.5){ vec4 k=storm(v,env>.5?0.:bolt); c=mix(c,k.rgb,k.a); }
        if(env>.5){ float r=.05+.022*sin(q.x*170.)*sin(q.x*61.); c=mix(ground*.16,c,smoothstep(r-.012,r+.012,v.y)); c=mix(c,ground*.32,smoothstep(.0,-.05,v.y)); float a=fract(q.x*7.); c+=vec3(6.5,7.,7.8)*night*smoothstep(.34,.12,abs(a-.5))*smoothstep(.11,.03,abs(v.y-.42)); } else { if(v.y<0.) c=mix(c,ground,smoothstep(0.,-.12,v.y)); if(uGloom<.5) c+=vec3(.42,.47,.6)*bolt*(.35+.65*smoothstep(-.1,.7,dot(v,normalize(vec3(.6,.3,-.7))))); } gl_FragColor=vec4(c,1.); }` });
    const geo = new THREE.SphereGeometry(1, 48, 32), sky = this.sky = new THREE.Mesh(geo, mk(false)); sky.frustumCulled = false; sky.renderOrder = -10; this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(geo, mk(true))); this.pm = new THREE.PMREMGenerator(renderer); scene.add(sky); scene.fog = new THREE.Fog(0xffffff, 260, 3300);
    scene.add(this.sun = makeSun()); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi);
  }
  // what is drawn once, before the first picture
  get parts() { return [this.baker.children[0], this.tile, this.envScene.children[0]]; }
  // a tile of cloud detail, drawn once: it roughens the edges of clouds and builds the storms
  detail() { const r = this.r, S = this.S; if (S.deck.value) return; const rt = this.deck = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); r.setRenderTarget(rt); r.render(this.tile, this.flat); r.setRenderTarget(null); S.deck.value = rt.texture; }
  // sky: dry | mixed | rain | snow
  set(time, sky, theme) {
    const key = [time, sky, theme].join(); if (key === this.key) return; this.key = key; this.detail(); const t = TIME[time] || TIME.sunset, snow = sky === 'snow', rain = sky === 'rain', o = snow ? LID : null, night = time === 'night', U = this.U, put = (k, a) => U[k].value.set(...a); SUN.set(...t.sun).normalize();
    for (const k of ['hor', 'mid', 'zen', 'lit', 'low', 'high']) put(k, t[k]);
    U.glow.value.set(...t.glow); put('town', night ? GLOW[theme] || GLOW.park : [0, 0, 0]); U.cover.value = sky === 'mixed' ? (theme === 'desert' ? 0.48 : 0.41) : { desert: 0.55, alpine: 0.45, city: 0.475, park: time === 'sunset' ? 0.435 : 0.455 }[theme] ?? 0.46; W.uGloom.value = 0; U.over.value = o ? 1 : 0; U.stars.value = o ? 0 : t.stars; if (o) { put('oh', o[time].hor); put('oz', o[time].zen); }
    // the sky is drawn once into a panorama, in small tiles so slow graphics chips stay responsive; it then costs nothing during a race. In rain the storm hides all of it
    const r = this.r, old = r.toneMapping, rt = this.rt, w = this.w, h = this.h; r.toneMapping = THREE.NoToneMapping; rt.scissorTest = true; for (let i = 0; i < (rain ? 0 : 16); i++) { rt.scissor.set(i * w / 16, 0, w / 16, h); r.setRenderTarget(rt); r.render(this.baker, this.flat); r.getContext().flush(); } rt.scissorTest = false; r.setRenderTarget(null);
    this.disc.value = o || night ? 0 : 1; W.uNight.value = night ? 1 : 0; const land = snow ? [0.72, 0.75, 0.8] : theme === 'desert' ? [0.5, 0.42, 0.32] : theme === 'city' ? [0.34, 0.34, 0.35] : [0.35, 0.36, 0.33], dim = night ? 0.06 : o ? 0.75 : 1; this.ground.value.set(...land.map(v => v * dim));
    this.kind = sky; this.dark = this.near = 0; const was = [this.env, this.envB]; this.env = rain ? null : this.pm.fromScene(this.envScene, 0, 0.1, 10, { size: LEAN ? 256 : 512 }); this.envB = this.stormy ? this.brew(time, land, night, theme) : null; W.uStormEnv.value = this.envB?.texture || null; for (const e of was) e?.dispose(); r.toneMapping = old; const S = this.scene; S.environment = (this.env || this.envB).texture;
    const cut = o && !night ? o.power : 1; this.sun.color.set(o && !night ? 0xe6ecf4 : t.light); this.sun.intensity = t.power * (o && night ? 0.85 : cut); this.hemi.color.set(o && !night ? 0xd5dde6 : t.hemi[0]); this.hemi.groundColor.set(snow ? (night ? 0x5a6478 : 0xc8d2de) : t.hemi[1]); this.hemi.intensity = t.hemi[2] * (o ? o.hemi : 1); S.environmentIntensity = t.env * (o ? 1.15 : 1);
    this.hemi0 = this.hemi.intensity; const air = o ? [...o.air] : rain ? [45, 1000] : sky === 'mixed' ? [t.air[0] * 0.8, t.air[1] * 0.85] : t.air, tint = o ? o[time].hor.map((v, i) => v * (night ? 0.8 : 0.92) + (night ? U.town.value.getComponent(i) * 0.25 : 0)) : theme === 'desert' && !night ? mix3(t.fog, [0.82, 0.70, 0.55], 0.5) : t.fog; S.fog.color.setRGB(...tint); S.fog.near = air[0]; S.fog.far = air[1] * (theme === 'alpine' && !o && !rain ? 1.5 : 1); this.clear = { near: S.fog.near, far: S.fog.far };
    r.toneMappingExposure = t.exposure * (snow && !night ? 0.86 : 1); this.flare = o || rain ? 0 : t.flare; this.bloom = t.bloom * ((o || rain) && night ? 1.15 : 1); this.time = time; const a = night ? 0.34 : time === 'sunset' ? 0.82 : 1; W.uAmb.value.setRGB(...(o ? [a * 0.86, a * 0.9, a * 0.95] : time === 'sunset' ? [a * 1.06, a * 0.94, a * 0.82] : [a, a, a * 1.02]));
    this.fair = { hemi: this.hemi.intensity, tint: this.hemi.color.clone(), fog: S.fog.color.clone(), amb: W.uAmb.value.clone(), ground: this.ground.value.clone(), exposure: r.toneMappingExposure }; W.uFogA.value.copy(S.fog.color);
  }
  get stormy() { return this.kind === 'mixed' || this.kind === 'rain'; }
  // the storm: its cloud, its light, and what it looks like in a reflection
  brew(time, land, night, theme) {
    const r = this.r, S = this.S, B = STORM[time], town = night ? GLOW[theme] || GLOW.park : [0, 0, 0], az = Math.atan2(SUN.z, SUN.x) + 0.6, w = this.wind.set(Math.cos(az), 0, Math.sin(az)); // storms come from the side away from the sun, so the light goes last
    S.sHor.value.set(...B.hor); S.sZen.value.set(...B.zen); S.sLit.value.set(...B.lit); S.sTown.value.set(...town); S.sunOut.value = 0; W.uStormE.value = B.env; W.uFogB.value.setRGB(...B.hor.map((v, i) => v * (night ? 0.8 : 0.92) + town[i] * 0.25));
    this.gloomy = { ...B, ground: V(...land.map(v => v * (night ? 0.05 : 0.38))), tint: new THREE.Color(B.tint) }; const g = this.ground.value.clone(); this.ground.value.copy(this.gloomy.ground); W.uGloom.value = 1; W.uFront.value.set(w.x, w.z, 99, -99);
    // always the same, evenly dark cloud: the light must not depend on which patch happened to be overhead just now
    S.slide.value.set(0.31, 0.47, 0.13, 0.72); S.patchy.value = 0; const env = this.pm.fromScene(this.envScene, 0, 0.1, 10, { size: LEAN ? 256 : 512 }); S.patchy.value = 1; this.ground.value.copy(g); return env;
  }
  // slides the storm across the sky and takes the light down with it, every frame. front: the storm's edges from the forecast; in rain it stays overhead
  weather(front, cam, time) {
    if (!this.stormy) return; const { lead, trail } = this.kind === 'rain' ? { lead: 9, trail: -9 } : front || { lead: -9, trail: -9 }, A = this.fair, B = this.gloomy, w = this.wind, H = 900, mid = (this.mid[0] * w.x + this.mid[1] * w.z) / H, at = (cam.x * w.x + cam.z * w.z) / H - mid, under = (SUN.x * w.x + SUN.z * w.z) / (SUN.y + 0.25), cover = e => smooth(-1.5, 1.5, e - at), k = this.dark = clamp(cover(lead) - cover(trail), 0, 1), S = this.scene, gone = trail - at > 1.5;
    this.near = lead - at < -2.4 || gone ? 0 : k > 0.6 ? 2 : 1; const t = TIME[this.time];
    W.uFront.value.set(w.x, w.z, lead - at, trail - at); W.uEdges.value.set(lead, trail); W.uShade.value.set(w.x / H, w.z / H, under - mid, 1 - B.sun); this.S.sunOut.value = clamp(1 - smooth(-0.2, 0.2, lead - at - under) + smooth(-0.2, 0.2, trail - at - under), 0, 1);
    const go = (f, v) => -((time * 0.045 * f * v) % 1); this.S.slide.value.set(w.x * go(0.17, 1), w.z * go(0.17, 1), w.x * go(0.43, 1.3), w.z * go(0.43, 1.3));
    this.hemi0 = lerp(A.hemi, t.hemi[2] * B.hemi, k); this.hemi.color.copy(A.tint).lerp(B.tint, k); this.ground.value.copy(A.ground).lerp(B.ground, k); S.fog.color.copy(A.fog).lerp(W.uFogB.value, k); W.uAmb.value.copy(A.amb).multiplyScalar(lerp(1, B.amb, k)); this.r.toneMappingExposure = A.exposure * lerp(1, B.eye, k);
  }
  // where the next flash comes from: inside the storm, low over the horizon while it is still on its way
  strike(power, near) { const w = this.wind, a = Math.atan2(-w.z, -w.x) + (near ? Math.random() * 6.28 : (Math.random() - 0.5) * 1.6), e = near ? 0.25 + Math.random() * 0.7 : 0.08 + Math.random() * 0.16; this.S.boltAt.value.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); this.fl = power; }
  // one soft flash of distant lightning; also used, more gently, for fireworks
  light(dt, extra = 0) { this.fl = Math.max((this.fl || 0) * Math.exp(-dt * 5.5), extra); this.boltU.value = this.fl; this.hemi.intensity = this.hemi0 * (1 + this.fl * (this.near === 1 ? 0.3 : 2.4)); }
  // rain that comes and goes thickens the air as it falls
  air(rain) { const f = this.scene.fog, c = this.clear; f.near = lerp(c.near, Math.min(c.near, 60), rain); f.far = lerp(c.far, Math.min(c.far, 1150), rain); }
}

// ---------------------------------------------------------------- surfaces
const HEAD = `varying vec3 vW; uniform float uWet,uSnow,uRain,uNight,uTime,uSSR; uniform sampler2D uLamp,uPrev; uniform vec4 uBox; uniform mat4 uPrevVP; uniform vec3 uAmb,uFogA,uFogB; uniform samplerCube uStormEnv; float gLm=1.;
  ${FRONT}  float wH(vec2 p){ uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334677u,3812015801u); uint n=(q.x^q.y)*1597334677u; return float((n^(n>>15))>>8)/16777216.; }
  float wN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y); }
  float wF(vec2 p){ return wN(p)*.55+wN(p*2.3+7.)*.3+wN(p*5.1+3.)*.15; }
  const vec3 SNOW=vec3(.80,.85,.93);\n`;
// in changing weather every reflection mixes the fair sky with the stormy one, by the direction it looks in; distant haze does the same
const ENV = [['envMapRotation * worldNormal, ENVMAP_MAX_LOD )', 'worldNormal', '2.'], ['envMapRotation * reflectVec, roughnessToMip( roughness ) )', 'reflectVec', 'mix(.35,2.,roughness)']].reduce((s, [a, dir, soft]) => { const from = `vec4 envMapColor = textureLod( envMap, ${a};`; if (!s.includes(from)) throw new Error('reflections have changed in this version of three.js'); return s.replace(from, `${from} if(uGloom>.5) envMapColor=mix(envMapColor,textureLod(uStormEnv,${a}*uStormE,over(${dir},${soft}));`); }, THREE.ShaderChunk.envmap_physical_pars_fragment);
const HAZE = THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', '(uGloom>.5?mix(uFogA,uFogB,over(vec3(vW.x-cameraPosition.x,0.,vW.z-cameraPosition.z)/max(1.,length(vW.xz-cameraPosition.xz)),1.2)):fogColor), fogFactor');
const UP = 'max(0., dot(normalize(vNormal), (viewMatrix*vec4(0.,1.,0.,0.)).xyz))';
const ALBEDO = {
  road: `float wP=0., wA=0., wS=0.; if(uWet>.003){ float e=abs(vRl); wA=uWet*(.62+.38*wF(vW.xz*.35)); wP=smoothstep(.5,.72,wF(vW.xz*vec2(.085,.085)+3.))*smoothstep(.25,.9,uWet)*(.4+.6*smoothstep(.4,3.2,e)); diffuseColor.rgb*=mix(1.,mix(.34,.16,wP),wA); }
    if(uSnow>.003){ float n=wF(vW.xz*.5), e=abs(vRl)+n*2.2-1.1; wS=uSnow*(smoothstep(1.5,4.4,e)*(.75+.25*n)+.16*smoothstep(.45,.8,wN(vW.xz*1.7))); diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.62,uSnow),SNOW*(.82+.2*n),clamp(wS,0.,1.)); wA=max(wA,uSnow*.5*(1.-wS)); }`,
  soft: `float wS=0.; if(uSnow>.003){ float n=wF(vW.xz*.22)*.6+wN(vW.xz*2.1)*.4; wS=clamp(smoothstep(.0,.42,uSnow*1.25-n*.62)*(.55+.45*${UP}),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*(.86+.16*n),wS); } diffuseColor.rgb*=mix(1.,.62,uWet); if(uNight>.5) diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.62)*.62;`,
  solid: `float wS=0.; if(uSnow>.003){ wS=uSnow*smoothstep(.55,.9,${UP})*.94; diffuseColor.rgb=mix(diffuseColor.rgb,SNOW,wS); } diffuseColor.rgb*=mix(1.,.8,uWet);`,
  leaf: `float wS=0.; if(uSnow>.003){ wS=uSnow*clamp(.18+${UP}*.95,0.,1.)*(.55+.45*wN(vW.xz*1.9+vW.y)); diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*vec3(.92,.95,1.),wS); } diffuseColor.rgb*=mix(1.,.82,uWet);`,
  plain: '', car: '',
};
const ROUGH = { road: 'roughnessFactor=mix(roughnessFactor,mix(.36,.05,wP),wA); roughnessFactor=mix(roughnessFactor,.85,wS);', soft: 'roughnessFactor=mix(roughnessFactor,.72,uWet*.6);', solid: 'roughnessFactor=mix(roughnessFactor,.28,uWet*.7); roughnessFactor=mix(roughnessFactor,.9,wS);', leaf: 'roughnessFactor=mix(roughnessFactor,.55,uWet*.7);', plain: '', car: '' };
// wet tarmac mirrors what was on screen a moment ago: march along the mirrored ray until it meets something
const MIRROR = `if(uSSR>.5&&wA>.04){ vec3 Vv=normalize(cameraPosition-vW), Nn=inverseTransformDirection(normal,viewMatrix), R=reflect(-Vv,Nn); R.y=max(R.y,.015); R=normalize(R); float F=.03+.97*pow(1.-clamp(dot(Vv,Nn),0.,1.),4.2), t=.55*(1.+.6*wH(gl_FragCoord.xy+floor(uTime*61.))), hit=0.; vec3 rc=vec3(0.);
  for(int i=0;i<13;i++){ vec4 c=uPrevVP*vec4(vW+R*t,1.); if(c.w<.15) break; vec2 q=c.xy/c.w*.5+.5; if(q.x<.0||q.x>1.||q.y<0.||q.y>1.) break; float dz=c.w-textureLod(uPrev,q,0.).a; if(dz>.02&&dz<.7+t*.5){ vec2 g=smoothstep(vec2(0.),vec2(.09),q)*smoothstep(vec2(1.),vec2(.94),q); hit=g.x*g.y; rc=textureLod(uPrev,q,mix(2.6,.6,wP)).rgb; break; } t*=1.46; }
  outgoingLight=mix(outgoingLight,min(rc,vec3(18.)),hit*F*mix(.62,1.,wP)*smoothstep(.04,.5,wA)); }\n`;
export function weatherize(m, kind = 'solid') {
  const custom = Object.hasOwn(m, 'onBeforeCompile'), before = custom ? m.onBeforeCompile : null, key = kind + (custom ? '|' + (m.name || m.uuid) : ''); m.userData.kind = kind; m.customProgramCacheKey = () => key; // surfaces of one kind share one shader
  m.onBeforeCompile = (q, r) => {
    before?.call(m, q, r); Object.assign(q.uniforms, W); const road = kind === 'road'; let v = q.vertexShader, f = q.fragmentShader;
    v = (road ? 'attribute float rl; varying float vRl;\n' : '') + 'varying vec3 vW;\n' + v.replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vW=(modelMatrix*wq).xyz; }${road ? ' vRl=rl;' : ''}`);
    f = f.replace('#include <common>', '#include <common>\n' + (road ? 'varying float vRl;\n' : '') + HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + ALBEDO[kind]).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ROUGH[kind]);
    if (road) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n if(wA>.01){ vec2 g=vec2(wN(vW.xz*3.1+uTime*.9)-.5,wN(vW.xz*3.1+19.-uTime*.8)-.5)*(.05+.10*uRain*wP)+vec2(wN(vW.xz*.9)-.5,wN(vW.xz*.9+31.)-.5)*.035; vec3 flatN=normalize((viewMatrix*vec4(-g.x,1.,-g.y,0.)).xyz); normal=normalize(mix(normal,flatN,wA*mix(.72,.98,wP)*(1.-wS))); }`).replace('#include <opaque_fragment>', MIRROR + '#include <opaque_fragment>');
    // at night the floodlights reach only as far as the lamp map says
    f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n if(uNight>.5){ float lm=texture2D(uLamp,(vW.xz-uBox.xy)*uBox.zw).r*1.5; gLm=lm; reflectedLight.directDiffuse*=lm; reflectedLight.directSpecular*=lm; reflectedLight.indirectDiffuse*=.3+.7*min(1.,lm); reflectedLight.indirectSpecular*=.35+.65*min(1.,lm); } else if(uGloom>.5){ float k=1.-uShade.w*shadeAt(vW); reflectedLight.directDiffuse*=k; reflectedLight.directSpecular*=k; }').replace('#include <envmap_physical_pars_fragment>', ENV).replace('#include <fog_fragment>', HAZE);
    q.vertexShader = v; q.fragmentShader = f;
  }; m.needsUpdate = true; return m;
}
// Where the floodlights reach, seen from above: a band along the circuit, brighter under every lamp.
export function lampMap(T, lamps, extra = [], pad = 170) {
  const N = 1024, a = new Float32Array(N * N), x0 = Math.min(...T.x) - pad, z0 = Math.min(...T.z) - pad, sx = N / (Math.max(...T.x) + pad - x0), sz = N / (Math.max(...T.z) + pad - z0); const splat = (x, z, r, p, max) => { const cx = (x - x0) * sx, cz = (z - z0) * sz, rx = r * 2.6 * sx, rz = r * 2.6 * sz; for (let j = Math.max(1, Math.floor(cz - rz)); j <= Math.min(N - 2, cz + rz); j++) for (let i = Math.max(1, Math.floor(cx - rx)); i <= Math.min(N - 2, cx + rx); i++) { const dx = (i - cx) / sx, dz = (j - cz) / sz, v = p * Math.exp(-(dx * dx + dz * dz) / (r * r)), k = j * N + i; a[k] = max ? Math.max(a[k], v) : a[k] + v; } };
  for (let i = 0; i < T.n; i += 6) splat(T.x[i], T.z[i], 32, 0.27, true); for (const [x, z, r, p] of extra) splat(x, z, r, p, true); for (const [x, z, r, p] of lamps) splat(x, z, r, p, false);
  const d = new Uint8Array(N * N); for (let i = 0; i < d.length; i++) d[i] = Math.min(255, Math.max(3, a[i] / 1.5 * 255)); const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; W.uLamp.value?.dispose(); W.uLamp.value = t; W.uBox.value.set(x0, z0, sx / N, sz / N);
  return { at: (x, z) => { const i = Math.round((x - x0) * sx), j = Math.round((z - z0) * sz); return i < 0 || j < 0 || i >= N || j >= N ? 0 : d[j * N + i] / 255 * 1.5; } };
}
