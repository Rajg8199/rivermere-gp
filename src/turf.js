import * as THREE from 'three';
import { rng } from './spec.js';
import { weatherize } from './sky.js';
// Grass along the track. A few thousand tufts travel with the camera: each keeps its place on the ground until it falls out of sight behind, then turns up again far ahead.
// Where a tuft may stand, how high the ground is and what colour it has are all looked up by distance round the lap, so nothing has to be planted or stored for a whole circuit.
// rings: [length of track covered, tufts, blades in each, joints in a blade, size of a tuft]
const RINGS = [[42, 8200, 7, 2, 0.17], [112, 7400, 5, 1, 0.25], [270, 6200, 4, 1, 0.42]], DEEP = 8.4;
// the average colour of a picture
const means = new WeakMap(), mean = t => { let m = means.get(t); if (m) return m; const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; m = new THREE.Vector3(); for (let i = 0; i < d.length; i += 4) m.add(new THREE.Vector3((d[i] / 255) ** 2.2, (d[i + 1] / 255) ** 2.2, (d[i + 2] / 255) ** 2.2)); m.multiplyScalar(4 / d.length); means.set(t, m); return m; };
export class Turf {
  constructor(T, ground, verge, dry, beds) {
    this.T = T; this.root = new THREE.Group(); const n = T.n, d = new Float32Array(n * 3 * 4); for (let i = 0; i < n; i++) { const [a, b, c, e] = beds(i); d.set([T.x[i], T.y[i], T.z[i], 0], i * 4); d.set([T.tx[i], T.tz[i], a, b], (n + i) * 4); d.set([c, e, 0, 0], (2 * n + i) * 4); }
    this.map = new THREE.DataTexture(d, n, 3, THREE.RGBAFormat, THREE.FloatType); this.map.needsUpdate = true; const R = rng(21); this.U = { tNode: { value: this.map }, tGround: { value: ground }, uN: { value: n }, uDs: { value: T.ds }, uVerge: { value: new THREE.Vector3(...verge) }, uMean: { value: mean(ground) }, uDry: { value: dry ? 1 : 0 }, uPx: { value: 0.001 }, uTan: { value: 1 }, uWind: { value: 0 } };
    this.rings = RINGS.map(([len, count, blades, joints, size], k) => {
      const g = new THREE.InstancedBufferGeometry(), p = [], b = [], ix = []; for (let j = 0; j < blades; j++) { const a = j * 2.39996, r = Math.sqrt((j + 0.4) / blades), face = R() * 6.28, o = p.length / 3, lean = 0.25 + R() * 0.75, tall = 0.62 + R() * 0.55; for (let q = 0; q <= joints; q++) for (const s of q < joints ? [-1, 1] : [0]) { p.push(Math.cos(a) * r, q / joints, Math.sin(a) * r); b.push(face, s, lean, tall); } for (let q = 0; q < joints; q++) { const c = o + q * 2; if (q < joints - 1) ix.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); else ix.push(c, c + 1, c + 2); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('blade', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(ix); const seat = new Float32Array(count * 4), look = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { seat.set([R() * len, R() * DEEP, R() < 0.5 ? -1 : 1, i / count], i * 4); look.set([R() * 6.28, 0.7 + R() * 0.6, R(), R()], i * 4); } g.setAttribute('seat', new THREE.InstancedBufferAttribute(seat, 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); g.instanceCount = count;
      const own = { uS: { value: 0 }, uLen: { value: len }, uSize: { value: size }, uWide: { value: k ? k > 1 ? 0.0085 : 0.0065 : 0.0048 }, uKeep: { value: 1 } }, m = new THREE.MeshStandardMaterial({ name: 'turf', roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.45 });
      m.onBeforeCompile = q => { Object.assign(q.uniforms, this.U, own); q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 blade,seat,look; uniform highp sampler2D tNode; uniform sampler2D tGround; uniform float uN,uDs,uDry,uPx,uS,uLen,uSize,uWide,uKeep,uWind,uTan; uniform vec3 uVerge,uMean; varying vec3 vTone; float gH(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float gN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y); }`).replace('#include <begin_vertex>', `
        float s=seat.x+uLen*floor((uS-seat.x)/uLen+.5), at=s/uDs, k0=floor(at), f=at-k0; int a=int(mod(k0,uN)), b=int(mod(k0+1.,uN)); vec4 p0=texelFetch(tNode,ivec2(a,0),0), p1=texelFetch(tNode,ivec2(b,0),0), q0=texelFetch(tNode,ivec2(a,1),0), q1=texelFetch(tNode,ivec2(b,1),0), r0=texelFetch(tNode,ivec2(a,2),0), r1=texelFetch(tNode,ivec2(b,2),0);
        vec2 bed=seat.z<0.?mix(q0.zw,q1.zw,f):mix(r0.xy,r1.xy,f), t=normalize(mix(q0.xy,q1.xy,f)); float d=bed.x+seat.y, room=bed.y-d, D=d*seat.z; vec3 root=mix(p0.xyz,p1.xyz,f)+vec3(-t.y*D,-.035,t.x*D);
        vec4 eye=viewMatrix*vec4(root,1.); vec3 transformed=vec3(0.,-1e5,0.); if(eye.z<.6&&abs(eye.x)<uTan*(1.5-eye.z)){ // nothing more to work out for a tuft that is out of the picture
        float edge=abs(s-uS)/uLen*2., show=(1.-smoothstep(.72,1.,edge))*step(seat.w,uKeep)*step(0.,room)*step(.5,bed.y); float rough=gN(root.xz*.55), patchy=gN(root.xz*.21+7.); if(uDry>.5) show*=step(.68,patchy+.25*rough)*step(1.2,seat.y);
        // short and even beside the road, longer where the mower cannot reach: against the walls and in odd corners
        float tall=mix(.05,.082,rough)+.11*smoothstep(.55,.0,room)+.05*smoothstep(.72,.95,patchy)*smoothstep(1.5,4.,seat.y); tall*=look.y*blade.w; if(uDry>.5) tall*=2.3;
        float ca=cos(look.x), sa=sin(look.x); vec2 o=mat2(ca,sa,-sa,ca)*position.xz*uSize*look.y; vec3 P=root+vec3(o.x,0.,o.y); float far=distance(P,cameraPosition), h=position.y; tall*=1.+.35*smoothstep(8.,60.,far);
        float w=max(uWide,far*uPx*1.1)*(1.-h*.82)*(1.+uDry); float fa=blade.x+look.x; vec2 side=vec2(cos(fa),sin(fa)), fwd=vec2(-side.y,side.x); float sway=.10*sin(uTime*2.3+root.x*.7+root.z*.45)+.05*sin(uTime*5.1+look.w*6.3), lean=(blade.z*.62+sway*uWind)*tall*h*h;
        if(show>.001) transformed=mix(P,P+vec3(side.x*blade.y*w+fwd.x*lean,tall*h*(1.-.16*blade.z*h),side.y*blade.y*w+fwd.y*lean),show);
        // the same colour as the ground it stands on, darker at the root and lighter at the tip
        vec2 gu=vec2(d/5.,s/5.); vec3 g1=uMean, g2=textureLod(tGround,gu*.173+.37,3.).rgb, g3=textureLod(tGround,gu*.029+.11,2.).rgb; float stripe=mod(floor(at/8.),2.)>.5?.94:1.04, mm=.5+.5*sin(at*.31)*sin(at*.053+D);
        vec3 tone=(uVerge*stripe+vec3(.04,.02,0.)*mm)*g1*(.3+g2*1.5)*(.25+g3*1.7)*1.25; float v=.82+.42*look.z+.16*(look.w-.5); tone*=v*mix(vec3(.62,.66,.55),vec3(1.62,1.52,1.3),h); tone=mix(tone,tone*vec3(1.35,1.08,.72),step(.86,look.w)*(.4+.6*h)); vTone=tone; }`).replace('#include <common>', '#include <common>\nuniform float uTime;');
        q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <map_fragment>', 'diffuseColor.rgb=vTone;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <opaque_fragment>', `
        // sun shining through the blades when you look towards it
        #if NUM_SUN_LIGHTS > 0
        { float back=pow(max(0.,dot(normalize(-vViewPosition),sunLights[0].direction)),3.); outgoingLight+=diffuseColor.rgb*vec3(.9,1.,.35)*reflectedLight.directDiffuse*back*2.2; }
        #endif
        #include <opaque_fragment>`); };
      weatherize(m, 'soft'); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; this.root.add(mesh); return { mesh, own, len, count };
    });
  }
  // s: distance round the lap of the camera, dir: which way along the lap it looks, keep: share of the tufts to draw, px: metres per pixel at one metre
  follow(s, dir, keep, px, wide, wind = 1) { this.U.uPx.value = px; this.U.uTan.value = wide * 1.12; this.U.uWind.value = wind; this.rings.forEach((r, i) => { r.mesh.visible = keep > 0.02; r.own.uS.value = s + dir * r.len * (i ? 0.43 : 0.4); const k = Math.min(1, keep); r.own.uKeep.value = k; r.mesh.geometry.instanceCount = Math.ceil(r.count * k); }); }
  dispose() { this.root.removeFromParent(); this.map.dispose(); for (const r of this.rings) { r.mesh.geometry.dispose(); r.mesh.material.dispose(); } }
}
