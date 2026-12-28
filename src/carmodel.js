import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEAN, helmet, led, tyreSheet, treadSheet, tyreWall } from './tex.js';
import { livery } from './livery.js';
import { shape, driverShape, hubShape, camBar, FX, RX, WR, FZ, RZ, FLAP, LAMP, HEAD, HANDS } from './bodywork.js';
import { tyreShape, rimShape } from './wheelshape.js';
import { Kit, Shade, from, lathe, lid, join, move, turn } from './shape.js';
import { coarse, texel } from './pieces.js';
import { TEAMS } from './spec.js';
import { weatherize, W } from './sky.js';
import { partAt } from './breakage.js';
export { FX, RX, WR, LAMP };
const col = c => new THREE.Color(c), COMPOUND = { soft: '#e8201c', medium: '#ffc61a', hard: '#f1f1ee', inter: '#1fae4b', wet: '#1f7bff' }, WHEELS = [[FX, FZ, 0.3], [RX, RZ, 0.4]];
export const compoundColour = c => COMPOUND[c];

// ---- one material for the whole car. Each point says how rough, how metallic and how lacquered it is, and whether it is paint or carbon fibre
const CARV = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin; varying vec3 vPo,vNo; flat varying vec3 vAx,vAy,vAz;').replace('#include <begin_vertex>', `#include <begin_vertex>
  vFin=fin; vPo=position; vNo=normal; { mat3 nm=normalMatrix;
  #ifdef USE_INSTANCING
  nm=nm*mat3(instanceMatrix);
  #endif
  vAx=nm[0]; vAy=nm[1]; vAz=nm[2]; }`); };
const CARF = q => { q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
  varying vec4 vFin; varying vec3 vPo,vNo; flat varying vec3 vAx,vAy,vAz; uniform vec4 uFin; uniform vec2 uShow; float cH(vec3 p){ uvec3 q=uvec3(ivec3(floor(p)+4096.))*uvec3(1597334677u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334677u; return float((n^(n>>15))>>8)/16777216.; }`).replace('#include <map_fragment>', `
  vec3 cPaint=pow(vColor.rgb,vec3(2.2)); float cDrawn=step(.25,vFin.w)*step(vFin.w,.75), cWeave=step(.75,vFin.w); { vec3 t=texture2D(map,vMapUv).rgb; if(cDrawn>.5){ cPaint=t; cWeave=1.-smoothstep(.0085,.018,max(t.r,max(t.g,t.b))); } }
  // carbon fibre: two bands over, two under, each a little rounded, so the cloth glints one way and then the other
  vec3 cA=abs(vNo); bool cTop=cA.y>max(cA.x,cA.z), cSide=cA.z>cA.x; vec2 cW=(cTop?vPo.xz:cSide?vPo.xy:vPo.zy)*190.; float cFw=length(fwidth(cW)), cFade=cWeave*(1.-smoothstep(.45,1.5,cFw)); vec2 cI=floor(cW), cF=fract(cW)-.5; float cOver=step(mod(cI.x+cI.y,4.),1.5), cSpark=(1.-cWeave)*cDrawn*(1.-smoothstep(.3,1.1,length(fwidth(vPo*700.))));
  cPaint*=mix(1.,cOver>.5?1.75-2.2*cF.y*cF.y:.7-1.4*cF.x*cF.x,cFade);
  // the finish of the paint, on everything that is painted: uFin is how rough, metallic and lacquered it is and how much it glitters; uShow how much it changes colour, and how much of a mirror it is
  float cCoat=max(cDrawn*(1.-cWeave),step(.95,vFin.z)*step(vFin.w,.25)*step(vFin.y,.5))*step(0.,uFin.x), cTurn=0.; if(uShow.x>0.){ cTurn=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.15)*cCoat; vec3 cHue=.5+.5*cos(6.2832*(cTurn*.95+vec3(.02,.36,.69))+dot(cPaint,vec3(2.1,1.2,3.4))); cPaint=mix(cPaint,cHue*(.22+.6*dot(cPaint,vec3(.3,.59,.11))+.18*max(cPaint.r,max(cPaint.g,cPaint.b))),uShow.x*smoothstep(.04,.75,cTurn)); }
  cPaint=mix(cPaint,mix(cPaint,vec3(1.),.42)*1.15,uShow.y*cCoat); diffuseColor.rgb=cPaint;`).replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(vFin.x,mix(vFin.x,cOver>.5?.34:.5,cFade),cWeave),uFin.x,cCoat);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(mix(vFin.y,.35,cWeave*cDrawn),uFin.y,cCoat);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if(cFade>.01){ vec3 a=cTop||cSide?vAx:vAz, b=cTop?vAz:vAy; normal=normalize(normal+(cOver>.5?b*cF.y:a*cF.x)*.62*cFade); } else if(cSpark>.01){ vec3 p=vPo*700.; normal=normalize(normal+(vec3(cH(p),cH(p+91.),cH(p+37.))-.5)*.16*cSpark); }
  if(uFin.w*cCoat>.01){ vec3 p=vPo*330.; float k=1.-smoothstep(.5,2.6,length(fwidth(p))); normal=normalize(normal+(vec3(cH(p),cH(p+91.),cH(p+37.))-.5)*uFin.w*k); }`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat*=vFin.z*mix(1.,uFin.z,cCoat);').replace('#include <aomap_fragment>', `#include <aomap_fragment>
  { float ao=vColor.a, nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.), so=clamp(pow(nv+ao,exp2(-16.*material.roughness-1.))-1.+ao,0.,1.); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=so; reflectedLight.directDiffuse*=mix(.5,1.,ao); reflectedLight.directSpecular*=mix(.35,1.,ao); clearcoatSpecularIndirect*=clamp(pow(nv+ao,.32)-1.+ao,0.,1.); clearcoatSpecularDirect*=mix(.3,1.,ao); }`); };
// roughness, metal, lacquer and glitter of each finish, then how much it changes colour and how much of a mirror it is. Below zero: every part keeps its own
const FINISH = { gloss: [-1, 0, 1, 0, 0, 0], satin: [0.46, 0.12, 0.05, 0, 0, 0], flake: [0.3, 0.72, 1, 0.55, 0, 0], pearl: [0.3, 0.35, 1, 0.12, 0.85, 0], chrome: [0.055, 1, 0, 0, 0, 1] };
const finishAs = (m, name) => { const f = FINISH[name] || FINISH.gloss; m.userData.fin.value.set(f[0], f[1], f[2], f[3]); m.userData.show.value.set(f[4], f[5]); return m; };
export const lacquer = map => { const fin = { value: new THREE.Vector4() }, show = { value: new THREE.Vector2() }, m = new THREE.MeshPhysicalMaterial({ name: 'car', map, vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.045, envMapIntensity: 1.15, onBeforeCompile: q => { q.uniforms.uFin = fin; q.uniforms.uShow = show; CARV(q); CARF(q); } }); Object.assign(m.userData, { fin, show }); return weatherize(finishAs(m), 'car'); };
// rubber: print on the sides in the colour of the compound, grain or grooves on the tread
const rubberMat = font => { const m = new THREE.MeshStandardMaterial({ name: 'rubber', color: 0xffffff, roughness: 0.86, envMapIntensity: 0.9 }), U = { tSide: { value: tyreSheet(font) }, tTread: { value: treadSheet() } }; U.tSide.value.anisotropy = 16; m.onBeforeCompile = q => { Object.assign(q.uniforms, U);
  q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 print; attribute vec3 look; varying vec3 vPrint,vLook,vPo; varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPrint=print; vLook=look; vPo=position; vT=uv;');
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vPrint,vLook,vPo; varying vec2 vT; uniform sampler2D tSide,tTread; float tPrint=0., tWorn=0., tDeep=0.;').replace('#include <map_fragment>', `
  { float r=length(vPo.xy); vec2 su=vPo.xy/.732+.5; if(vPo.z<0.) su.x=1.-su.x; vec3 s=texture2D(tSide,su).rgb, t=texture2D(tTread,vec2(vT.x*1.,vT.y)).rgb; float side=1.-smoothstep(.345,.3545,r); tPrint=mix(s.r,s.b,vLook.y)*side; tDeep=(1.-t.g)*vLook.x*(1.-side); tWorn=1.-side;
    vec3 rub=vec3(.0125,.0125,.0135)*mix(.72+.62*t.r*(1.+vLook.z*.5),s.g*2.05,side)*(1.-.82*tDeep); diffuseColor.rgb=mix(rub,vPrint*.86,tPrint); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.72,.6,tWorn),.5,tPrint)+.25*tDeep;'); }; return weatherize(m, 'car'); };

const shared = {};
// the shape of each team's car at one level of detail, built the first time it is needed
const LEVEL = { show: 1, near: 0.6, mid: 0.34, far: 0.17 }, PARTS = ['near', 'mid', 'far'];
const plain = (kit, shade) => kit.build(shade);
const BIT = 5000; // so many points are shaded in one step
function* carSteps(team, level) {
  const q = LEVEL[level], { body, flap } = shape(team, q); yield; const b = plain(body), f = plain(flap); yield;
  if (q > 0.3) {
    const S = new Shade([-2.4, 0, -1.05], [3.05, 1.25, 1.05], q > 0.5 ? 0.028 : 0.034).fill(b).fill(f, ...FLAP); for (const [x, z, w] of WHEELS) for (const s of [1, -1]) S.fill(wheelBlock(w), x, WR, s * z); yield;
    for (let n = b.attributes.position.count, from = 0; from < n; from += BIT) { S.bake(b, { swift: true, from, to: Math.min(n, from + BIT) }); yield; } S.bake(f, { dx: FLAP[0], dy: FLAP[1], dz: FLAP[2], swift: true });
    if (level === 'near') { yield; const d = driverGeo(team); S.fill(d.driver); S.bake(d.driver, { swift: true }); S.bake(d.wheel, { dx: HANDS[0], dy: HANDS[1], swift: true }); }
  } else soften(b);
  for (const g of [b, f]) g.computeBoundingSphere(); return { body: b, flap: f };
}
// makes one piece of a shape, and says whether it is finished. making: the ones that have been begun
const advance = k => { const g = shared.making[k[0]] ||= carSteps(k[1], k[2]), r = g.next(); if (r.done) { shared.geo[k[0]] = r.value; delete shared.making[k[0]]; } return r.done; };
export function carGeo(team, level) { const k = team + level; if (!shared.geo[k]) while (!advance([k, team, level])); return shared.geo[k]; }
// the same shell with some parts missing: it keeps all its points and leaves out the triangles that belong to those parts
const tags = g => g.userData.tags ||= (() => { const P = g.attributes.position.array, I = g.index.array, t = new Uint16Array(I.length / 3); for (let i = 0; i < t.length; i++) { const [a, b, c] = [I[i * 3] * 3, I[i * 3 + 1] * 3, I[i * 3 + 2] * 3]; t[i] = partAt((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3); } return t; })();
const sift = (g, keep) => { const T = tags(g), I = g.index.array, o = []; for (let i = 0; i < T.length; i++) if (keep(T[i])) o.push(I[i * 3], I[i * 3 + 1], I[i * 3 + 2]); const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new THREE.BufferAttribute(new I.constructor(o), 1)); n.boundingSphere = g.boundingSphere?.clone() || null; return n; };
const shellOf = (team, level, lost) => { const g = carGeo(team, level).body; return lost ? shared.geo[team + level + '-' + lost] ||= sift(g, t => !(t & lost)) : g; };
// such a shape is large, so it goes as soon as no car wears it any more. Its points belong to the whole car and stay
const worn = {}, wear = (team, lost, n) => { if (!lost) return; const w = `${team}-${lost}`; if (worn[w] = (worn[w] || 0) + n) return; delete worn[w]; for (const l of PARTS) { const k = `${team}${l}-${lost}`, g = shared.geo[k]; if (!g) continue; for (const o of [shared['sh' + g.uuid], g]) if (o) { for (const a of Object.keys(o.attributes)) o.deleteAttribute(a); o.dispose(); } delete shared['sh' + g.uuid]; delete shared.geo[k]; } };
// one part, to fly through the air: its shape, its middle and its size. The rear wing takes the flap with it
export function pieceOf(team, bit) { return shared.pieces[team + '-' + bit] ||= (() => { const q = carGeo(team, 'near'), geo = sift(q.body, t => t === bit), P = geo.attributes.position.array, lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of geo.index.array) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); } const mid = lo.map((v, k) => (v + hi[k]) / 2); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...mid), 1.2); return { skin: skinOf(team), mid, size: Math.max(...lo.map((v, k) => hi[k] - v)) / 2, meshes: [[geo, 0, 0, 0], ...(bit === 64 ? [[q.flap, ...FLAP]] : [])] }; })(); }
// far away, shade by height and by which way a surface faces
const soften = g => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; for (let i = 0; i < P.count; i++) C.array[i * 4 + 3] = 255 * Math.max(0.12, Math.min(1, 0.35 + 0.35 * N.getY(i) + 0.55 * P.getY(i))); };
const wheelBlock = w => shared['wb' + w] ||= new Kit().add(lathe([[0.001, -w / 2], [WR, -w / 2], [WR, w / 2], [0.001, w / 2]], 32), '#000', [0, 0, 0, 0]).build();
const driverGeo = team => shared.driver[team] ||= (() => { const d = driverShape(team, 0.8); const q = { driver: plain(d.driver), wheel: plain(d.wheel) }; q.few = coarse(q.driver, 0.03); return q; })();
// The whole car in one simple shape, for when it is only a few dozen points long on the screen: wings, driver and wheels belong to it and do not move
const SIZES = [0.075, 0.2], block = (n, both = true) => { const k = new Kit(); for (const [x, z, w] of WHEELS) for (const s of [1, -1]) { k.add(move(lathe([[WR * 0.5, w / 2], [WR, w * 0.4], [WR, -w * 0.4], [WR * 0.5, -w / 2]], n), x, WR, s * z), '#141417', [0.8, 0, 0, 0]); if (both) k.add(move(lid(Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [Math.cos(a) * WR * 0.6, Math.sin(a) * WR * 0.6, s * w * 0.47]; }), [0, 0, s]), x, WR, s * z), '#33363b', [0.4, 0.4, 0, 0]); } return k; };
const small = (team, i) => shared.geo[team + 'small' + i] ||= (() => { const s = SIZES[i], q = carGeo(team, 'far'), k = block(i ? 7 : 12); k.add(from(new THREE.SphereGeometry(0.145, i ? 6 : 10, i ? 4 : 7).translate(...HEAD)), TEAMS[team].main, [0.3, 0, 1, 0]); return mergeGeometries([coarse(q.body, s), coarse(q.flap, s).translate(...FLAP), coarse(driverGeo(team).driver, s), coarse(k.build(), 0.002)]); })();
// a soft shadow under the car, darkest where the car is closest to the road
function contactMap(g) {
  const w = 256, h = 112, a = new Float32Array(w * h), P = g.attributes.position, put = (x, y, z, k = 1) => { const i = (x + 2.95) / 6.4 * w | 0, j = (z + 1.4) / 2.8 * h | 0; if (i < 0 || j < 0 || i >= w || j >= h) return; const v = k * Math.max(0, 1 - y / 0.42, y < 0.45 ? 0.86 - y * 0.55 : 0); if (v > a[j * w + i]) a[j * w + i] = v; }, I = g.index.array; for (let t = 0; t < I.length; t += 3) { const [A, B, C] = [I[t], I[t + 1], I[t + 2]]; for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) { const p = u / 6, q = v / 6, r = 1 - p - q; put(P.getX(A) * p + P.getX(B) * q + P.getX(C) * r, P.getY(A) * p + P.getY(B) * q + P.getY(C) * r, P.getZ(A) * p + P.getZ(B) * q + P.getZ(C) * r, 0.92); } }
  for (const [x, z, t] of WHEELS) for (const s of [1, -1]) for (let i = -20; i <= 20; i++) for (let j = -12; j <= 12; j++) put(x + i / 20 * 0.2, 0, s * z + j / 12 * t / 2, 1 - 0.35 * Math.abs(i / 20));
  let src = a; for (let n = 0; n < 3; n++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(w * h), R = 3; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) { const X = x + dx * k, Y = y + dy * k; if (X >= 0 && Y >= 0 && X < w && Y < h) s += src[Y * w + X]; } o[y * w + x] = s / (2 * R + 1); } src = o; }
  const d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) d[i * 4 + 3] = 255 * Math.min(1, src[i] * 0.98); const t = new THREE.DataTexture(d, w, h); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Paint and helmets are made the first time a team is needed. One sheet of paint at full size takes 28 MB, so the teams that only join the bigger grids get it at half size, and phones at a third.
const THIRD = 0.34, paintOf = (team, size) => livery(TEAMS[team], shared.font, size), skinOf = team => shared.skins[team] ||= (() => { const size = shared.small ? THIRD : team > 3 ? 0.5 : 1, m = finishAs(lacquer(paintOf(team, size)), TEAMS[team].look?.finish); m.userData.size = size; return m; })(), helmetSkin = team => shared.helmets[team] ||= weatherize(new THREE.MeshPhysicalMaterial({ map: helmet(TEAMS[team]), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }), 'car');
// the player's own car is seen from close by, so it always gets the large sheet. On a phone that is the one of half size, and the car before gives its own back
export function sharpen(team) { const best = shared.small ? 0.5 : 1, sheet = (t, size) => { const m = skinOf(t); if (m.userData.size === size) return; m.map.dispose(); m.map = paintOf(t, size); m.userData.size = size; }; if (shared.small && shared.sharp !== undefined && shared.sharp !== team && shared.skins[shared.sharp]) sheet(shared.sharp, THIRD); shared.sharp = team; sheet(team, best); }
// a car has new parts (see shop.js): only what they touch is made again, when it is next needed
const BODY = ['front', 'rear', 'cover', 'mirrors', 'halo', 'exhaust'], DRIVER = ['suit', 'helmet'];
export function refit(team, kinds) {
  const m = shared.skins[team], h = shared.helmets[team], any = l => kinds.some(k => l.includes(k)); if (m && any(['finish'])) finishAs(m, TEAMS[team].look?.finish); if (m && any(['decal'])) { m.map.dispose(); m.map = paintOf(team, m.userData.size); } if (h && any(['helmet'])) { h.map.dispose(); h.map = helmet(TEAMS[team]); }
  if (any(DRIVER) && shared.driver[team]) { for (const g of Object.values(shared.driver[team])) g.dispose(); delete shared.driver[team]; } if (any(BODY)) unbuild(team); if (any(['rims'])) unrim(team);
}
const unbuild = team => { const mine = new RegExp(`^${team}(near|mid|far|show|small|-)`); for (const k of Object.keys(shared.making)) if (mine.test(k)) delete shared.making[k]; for (const all of [shared.geo, shared.pieces]) for (const k of Object.keys(all)) if (mine.test(k)) { for (const g of [all[k], all[k].body, all[k].flap, ...(all[k].meshes || []).map(q => q[0])]) if (g?.isBufferGeometry) { shared['sh' + g.uuid]?.dispose(); delete shared['sh' + g.uuid]; g.dispose(); } delete all[k]; } };
const unrim = team => { for (const w of shared.sets) for (const a of w.axles) { for (const o of a.rim[team] || []) { w.scene.remove(o); o.geometry.dispose(); o.dispose(); } delete a.rim[team]; } };
// a team has new colours: its paint, helmet, rims and coloured parts are made again when they are next needed
export function repaint(team) {
  refit(team, ['decal', 'finish', 'rims', ...BODY, ...DRIVER]);
}
// makes the next missing piece of a team's car, and says whether there was one
function piece(teams) { for (const t of teams) { if (!shared.skins[t]) { skinOf(t); helmetSkin(t); return true; } for (const k of PARTS) { const g = shared.geo[t + k]; if (!g) { advance([t + k, t, k]); return true; } if (!g.body.userData.tags) { tags(g.body); return true; } } for (const i of [0, 1]) if (!shared.geo[t + 'small' + i]) { small(t, i); return true; } } return false; } // sorting the shell into its parts now means no hitch when the first one breaks off
// works on the missing pieces for a hundredth of a second, and says whether there was anything to do: the menu calls this now and then, so that a big grid does not have to be built all at once
export function ready(teams) { const t = performance.now(); let some = false; while (piece(teams)) { some = true; if (performance.now() - t > 10) break; } return some; }
// what all cars share, in small steps, see worldSteps in world.js
export function* carMaterialSteps(font) {
  shared.font = font; shared.small = LEAN; shared.geo = {}; shared.making = {}; shared.pieces = {}; shared.driver = {}; shared.sets = []; shared.skins = []; shared.helmets = []; shared.rubber = rubberMat(font); yield; shared.led = led();
  [shared.helmetG, shared.helmetF] = [[36, 26], [18, 12]].map(n => new THREE.SphereGeometry(0.137, ...n).scale(1.12, 1, 0.96).rotateY(0.4)); shared.bar = [camBar(1).build(), camBar(0.4).build()]; yield; carGeo(0, 'mid'); yield;
  shared.blob = new THREE.MeshBasicMaterial({ map: contactMap(carGeo(0, 'mid').body), transparent: true, depthWrite: false, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }); { const g = shared.blobG = new THREE.PlaneGeometry(6.4, 2.8).rotateX(-Math.PI / 2).translate(0.25, 0.012, 0), u = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < 4; i++) u.setXY(i, (P.getX(i) + 2.95) / 6.4, (P.getZ(i) + 1.4) / 2.8); }
  return shared;
}
export const carMaterials = font => { for (const g = carMaterialSteps(font); ;) { const r = g.next(); if (r.done) return r.value; } };
// the soft shadow under a car, stretched to fit another one
export const shadowUnder = (x, z) => { const m = new THREE.Mesh(shared.blobG, shared.blob); m.scale.set(x, 1, z); m.renderOrder = 2; return m; };
export const helmetOf = team => [new THREE.SphereGeometry(0.145, 28, 20).scale(1.14, 1, 0.96).rotateY(0.4), helmetSkin(team)];
// The ghost of a saved lap: the shape of the car in light, brightest where the surface turns away
export class GhostView {
  constructor() {
    const g = carGeo(0, 'mid'), m = this.mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { fade: { value: 1 }, uAmb: W.uAmb }, vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,v; uniform float fade; uniform vec3 uAmb; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.6); gl_FragColor=vec4(vec3(.50,.82,1.)*(.55+1.1*f)*(uAmb*.5+.5),(.13+.62*f)*fade); if(gl_FragColor.a<.01) discard; }' });
    this.root = new THREE.Group(); this.root.rotation.order = 'YZX'; const add = (geo, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.renderOrder = 4; this.root.add(q); }; add(g.body); add(g.flap, ...FLAP); add(shared.helmetG, ...HEAD); for (const [x, z, w] of WHEELS) for (const s of [1, -1]) add(new THREE.CylinderGeometry(WR, WR, w, 30).rotateX(Math.PI / 2), x, WR, s * z); this.root.visible = false;
  }
}
export class CarView {
  constructor(team, second = false, show = false) {
    const root = this.root = new THREE.Group(), body = this.body = new THREE.Group(), shell = this.shell = new THREE.Group(), skin = skinOf(team); root.add(body); body.add(shell); root.rotation.order = 'YZX'; this.team = team; this.level = -1; this.names = show ? ['show', ...PARTS] : PARTS; this.first = show ? -1 : 0;
    const mk = (geo, mat, to = shell) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; to.add(m); return m; };
    this.flap = new THREE.Group(); this.flap.position.set(...FLAP); shell.add(this.flap);
    // the car in the garage is only ever seen from close by, so its plainer shapes wait until somebody asks for them
    this.make = i => this.levels[i] ||= (() => { const g = carGeo(team, this.names[i]), a = mk(g.body, skin), b = mk(g.flap, skin, this.flap); a.visible = b.visible = false; return [a, b]; })(); this.levels = this.names.map(() => null); if (!show) this.names.forEach((_, i) => this.make(i));
    // plainer shapes that only the sun sees, for the shadow
    const far = carGeo(team, show ? 'show' : 'far'), bare = g => shared['sh' + g.uuid] ||= new THREE.BufferGeometry().setAttribute('position', g.attributes.position).setIndex(g.index), ghost = (g, to) => { const s = new THREE.Mesh(bare(g), shared.none ||= new THREE.MeshBasicMaterial()); s.castShadow = true; s.layers.set(1); to.add(s); return s; }; this.bare = bare; this.lost = 0; this.dark = ghost(carGeo(team, show ? 'show' : 'far').body, shell); this.tail = ghost(far.flap, this.flap);
    const d = driverGeo(team); this.driver = new THREE.Group(); shell.add(this.driver); this.man = mk(d.driver, skin, this.driver); this.head = mk(shared.helmetG, helmetSkin(team), this.driver); this.head.position.set(...HEAD);
    this.wheel = mk(d.wheel, skin); this.wheel.position.set(...HANDS); this.wheel.rotation.order = 'ZXY'; this.wheel.rotation.z = -0.32;
    // the second car of each team carries a yellow camera, as in the real thing
    this.bar = mk(shared.bar[0], shared['bar' + second] ||= weatherize(new THREE.MeshPhysicalMaterial({ color: second ? 0xe6f000 : 0x0d0e10, roughness: 0.42, clearcoat: 0.6 }), 'car'));
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0x1a0303, emissive: 0xff2416, emissiveMap: shared.led, emissiveIntensity: 1.2 }); const lamp = new THREE.Mesh(shared.lampG ||= new THREE.PlaneGeometry(0.086, 0.172).rotateY(-Math.PI / 2), this.lampMat); lamp.position.set(...LAMP); shell.add(lamp); this.lamp = lamp; this.show = show; if (!show) { this.mini = mk(small(team, 0), skin); this.mini.visible = false; small(team, 1); }
    const sh = this.under = new THREE.Mesh(shared.blobG, shared.blob); sh.renderOrder = 2; root.add(sh); this.spin = 0; this.lod(0);
  }
  // 0 is the most detailed shape this view has. After the last one come the two simple shapes, which only a car with all its parts can have
  lod(i) {
    const n = this.levels.length; if (this.show || this.lost || this.custom) i = Math.min(i, n - 1); if (i === this.level) return; const few = i >= n, far = i >= n - 1; if (!few) this.make(i); this.levels.forEach((l, k) => { if (l) l[0].visible = l[1].visible = k === i; }); if (few !== this.few) for (const o of [this.driver, this.wheel, this.bar, this.lamp]) o.visible = !few; this.level = i;
    if (this.mini) { this.mini.visible = few; if (few) this.mini.geometry = small(this.team, i - n); } if (!few) { const d = driverGeo(this.team); this.bar.geometry = shared.bar[far ? 1 : 0]; this.head.geometry = far ? shared.helmetF : shared.helmetG; this.man.geometry = far ? d.few : d.driver; }
  }
  get few() { return this.level >= this.levels.length; }
  // take parts off, or put them all back: lost holds one bit for each missing part, as in breakage.js
  strip(lost) { const old = this.lost; this.lost = lost; if (lost && this.few) this.lod(0); this.levels.forEach((l, i) => { if (l) l[0].geometry = shellOf(this.team, this.names[i], lost); }); this.dark.geometry = this.bare(shellOf(this.team, this.show ? 'mid' : 'far', lost)); this.flap.visible = !(lost & 64); wear(this.team, lost, 1); wear(this.team, old, -1); }
  // the car leaves the race for good
  leave() { wear(this.team, this.lost, -1); this.lost = 0; }
  get far() { return this.level >= this.levels.length - 1; }
  // picks the shape by how large the car is on the screen, in pixels per metre, with a little slack so it never flickers between two. k: how much detail is wanted
  detail(px, k = 1) { const edge = this.names.length > 3 ? [0, 95 / k, 34 / k] : [95 / k, 34 / k, 15 / Math.min(1.2, k ** 0.3), 5], now = this.level; let i = 0; while (i < edge.length && px < edge[i] * (now > i ? 1.15 : 0.9)) i++; this.lod(i); }
}

// All wheels in the field share a few instanced meshes: tyres and hubs for everyone, rims by team.
export class Wheels {
  constructor(scene, n, show = false) {
    this.scene = scene; shared.sets.push(this); n += show ? 0 : 8; /* room for the wheels that the pit crews carry */ this.n = n * 2; const q = show ? 1 : 0.62, mk = (g, m, cast, count = n * 2) => { const o = new THREE.InstancedMesh(g, m, count); o.frustumCulled = false; o.count = 0; o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; }, tyre = (w, k) => { const g = new Kit().add(tyreShape(w, k), '#fff', [0, 0, 0, 0]).build(); for (const a of ['color', 'fin']) g.deleteAttribute(a); g.setAttribute('print', new THREE.InstancedBufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(n * 6), 3)); return g; };
    const skin = skinOf(0), S = kit => { const g = kit.build(), s = new Shade([-0.5, -0.5, -0.4], [0.5, 0.5, 0.4], 0.016).fill(g); return s.bake(g, { reach: 0.18, floor: 0 }); }; // a wheel shades itself; the ground is somewhere else each time it turns
    const lift = kit => { const g = kit.build(), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + 1); const s = new Shade([-0.5, 0.5, -0.5], [0.5, 1.5, 0.5], 0.02).fill(g); s.bake(g, { reach: 0.2 }); for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) - 1); return g; };
    this.axles = WHEELS.map(([, , w], ax) => ({ tyre: [mk(tyre(w, q), shared.rubber, false), mk(tyre(w, 0.3), shared.rubber, false)], hub: [1, -1].map(s => { const g = lift(hubShape(!ax, s, show ? 1 : 0.6)); return [mk(g, skin, false, n), mk(show ? g : coarse(g, 0.025), skin, false, n)]; }), rim: [], drum: (() => { const o = mk(wheelBlock(w), shared.none ||= new THREE.MeshBasicMaterial(), true); o.layers.set(1); return o; })(), glow: mk(join2(w), shared.glowM ||= new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), false) }));
    // rims are made when a team first turns up; there are four designs, painted in the team's own colour where the design has any
    this.rimsOf = team => { this.axles.forEach((a, ax) => { const w = WHEELS[ax][2], t = TEAMS[team], L = t.look, kind = L?.rims || team % 4, c = L?.rimC || t.main; a.rim[team] ||= [mk(S(rimShape(w, kind, c, q)), skin, false), mk(coarse(rimShape(w, kind, c, 0.3).build(), 0.022), skin, false)]; }); };
    for (const a of this.axles) { a.glow.setColorAt(0, new THREE.Color(1, 1, 1)); a.glow.renderOrder = 5; a.glow.receiveShadow = false; } this.m = new THREE.Matrix4(); this.q = new THREE.Matrix4(); this.e = new THREE.Euler(0, 0, 0, 'YZX'); this.c = new THREE.Color(); this.colors = Object.fromEntries(Object.entries(COMPOUND).map(([k, v]) => [k, col(v)]));
  }
  get all() { return this.axles.flatMap(a => [...a.tyre, ...a.hub.flat(), ...a.rim.flat(), a.drum, a.glow]); }
  begin() { for (const o of this.all) o.count = 0; }
  add(view, steer, compound, heat) {
    if (!this.axles[0].rim[view.team]) this.rimsOf(view.team);
    if (view.custom && !view.was) { view.custom.pose(view, steer); return; } if (view.few) return; // a loaded model brings its own wheels, and the simple shapes have theirs built in
    const far = view.far ? 1 : 0, fast = Math.min(1, Math.max(0, (Math.abs(view.speed || 0) - 5) / 9)), wet = compound === 'wet' ? 1 : compound === 'inter' ? 0.55 : 0, colour = this.colors[compound], put = (o, m) => { const i = o.count++; o.setMatrixAt(i, m); return i; }; this.c.setRGB(heat * heat * 1.1, heat ** 3 * 0.24, heat ** 5 * 0.03);
    WHEELS.forEach(([x, z], ax) => [1, -1].forEach((s, j) => {
      const A = this.axles[ax], n = ax * 2 + (s > 0 ? 1 : 0), broken = view.askew === n, st = (ax ? 0 : steer) + (broken ? s * 0.5 : 0), tilt = broken ? s * 0.42 : 0, X = x - (broken ? 0.12 : 0), Y = WR + (view.lift ? view.lift[n] : 0) - (broken ? 0.03 : 0), Z = s * (z + (broken ? 0.1 : 0)); this.e.set(tilt, -st, -view.spin); this.q.makeRotationFromEuler(this.e); this.q.setPosition(X, Y, Z); this.m.multiplyMatrices(view.root.matrixWorld, this.q);
      if (!(view.naked >> n & 1)) { const i = put(A.tyre[far], this.m), g = A.tyre[far].geometry; g.attributes.print.setXYZ(i, colour.r, colour.g, colour.b); g.attributes.look.setXYZ(i, wet, fast, view.worn || 0); put(A.rim[view.team][far], this.m); if (view.dark?.visible !== false) put(A.drum, this.m); } if (heat > 0.02) A.glow.setColorAt(put(A.glow, this.m), this.c);
      this.e.set(tilt, -st, 0); this.q.makeRotationFromEuler(this.e); this.q.setPosition(X, Y, Z); this.m.multiplyMatrices(view.root.matrixWorld, this.q); put(A.hub[j][far], this.m);
    }));
  }
  // a wheel that is not on a car. ax: 0 front, 1 rear
  loose(ax, team, m, compound, worn) { if (!this.axles[0].rim[team]) this.rimsOf(team); const A = this.axles[ax], t = A.tyre[0], i = t.count; if (i >= t.instanceMatrix.count) return; const c = this.colors[compound]; t.setMatrixAt(i, m); t.geometry.attributes.print.setXYZ(i, c.r, c.g, c.b); t.geometry.attributes.look.setXYZ(i, compound === 'wet' ? 1 : compound === 'inter' ? 0.55 : 0, 0, worn); t.count++; const r = A.rim[team][0]; r.setMatrixAt(r.count++, m); A.drum.setMatrixAt(A.drum.count++, m); }
  end() { for (const a of this.axles) { for (const o of a.tyre) { o.geometry.attributes.print.needsUpdate = o.geometry.attributes.look.needsUpdate = true; } a.glow.instanceColor.needsUpdate = true; } for (const o of this.all) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } }
}
// the glowing face of the brake disc, seen through the wheel from both sides
const join2 = w => { const g = join([1, -1].map(s => turn(lathe([[0.075, w / 2 - 0.088], [0.148, w / 2 - 0.088]], 40), new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)))), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setIndex([...g.ix]); return b; };

// The shadows of a whole field: what the sun sees of the cars, and the soft dark patch under each. All cars that still have their parts share one shape
export class Shades {
  constructor(scene, n) {
    this.n = n; this.list = []; const mk = (g, m) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); scene.add(o); return o; }, none = shared.none ||= new THREE.MeshBasicMaterial(), deep = new THREE.MeshDepthMaterial(), q = carGeo(0, 'far');
    let from = q.body; this.shapes = [0.03, 0.12, 0.35, 0.6].map((s, i) => { const l = [from = coarse(from, s), coarse(q.flap, Math.min(s, 0.12)).translate(...FLAP), coarse(block([24, 12, 8, 6][i], false).build(), 0.002)]; return [mergeGeometries(l.map(g => new THREE.BufferGeometry().setAttribute('position', g.attributes.position).setIndex(g.index))), s / 2]; });
    this.dark = [0, 1].map(() => { const o = mk(this.shapes[0][0], none); o.castShadow = true; o.layers.set(1); o.customDepthMaterial = deep; o.for = null; o.intersectsFrustum = f => f === o.for && o.count > 0; return o; }); this.under = mk(shared.blobG, shared.blob); this.under.renderOrder = 2; this.under.frustumCulled = false;
  }
  // after the cars have been placed
  set(views) { this.list = views; let n = 0; for (const v of views) { const own = !!(v.lost || v.custom); if (v.ownShade !== own) { v.ownShade = own; v.dark.visible = v.tail.visible = own; v.under.visible = false; } if (v.root.visible && n < this.n) this.under.setMatrixAt(n++, v.root.matrixWorld); } this.under.count = n; this.under.instanceMatrix.needsUpdate = true; }
  // S: see sun.js
  shine(i, S) { const o = this.dark[i], t = texel.get(o.for = S._frustums[i]), e = S._cameras[i].matrixWorld.elements, { x, y, z } = S._cameras[i].position, w = S.span[i] + 3; let n = 0, l = 0; for (const v of this.list) { if (!v.root.visible || v.ownShade || n >= this.n) continue; const m = v.shell.matrixWorld, q = m.elements, a = q[12] - x, b = q[13] - y, c = q[14] - z; if (Math.abs(a * e[0] + b * e[1] + c * e[2]) < w && Math.abs(a * e[4] + b * e[5] + c * e[6]) < w) o.setMatrixAt(n++, m); } while (l < this.shapes.length - 1 && this.shapes[l + 1][1] < t * 1.5) l++; o.geometry = this.shapes[l][0]; o.count = n; o.instanceMatrix.needsUpdate = true; }
}

// A complete car as an ordinary scene graph with named parts, nose along +Z as glTF expects.
export function carScene(team, compound = 'medium') {
  const out = new THREE.Group(), car = new THREE.Group(), { body, flap } = shape(team, 0.75), d = driverShape(team, 0.8), std = o => new THREE.MeshPhysicalMaterial(o), mats = { paint: std({ name: 'Paint', map: skinOf(team).map, roughness: 0.36, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }), gloss: std({ name: 'Gloss', vertexColors: true, roughness: 0.36, metalness: 0.15, clearcoat: 1 }), carbon: std({ name: 'Carbon', vertexColors: true, roughness: 0.42, metalness: 0.3, clearcoat: 0.9 }), matt: std({ name: 'Matt', vertexColors: true, roughness: 0.8 }), metal: std({ name: 'Metal', vertexColors: true, roughness: 0.3, metalness: 1 }) };
  const kindOf = f => f[3] === 0.5 ? 'paint' : f[3] === 1 ? 'carbon' : f[1] > 0.9 ? 'metal' : f[2] > 0.5 ? 'gloss' : 'matt', put = (kit, name, to = car, at) => { const g = new THREE.Group(); g.name = name; if (at) g.position.set(...at); for (const k in mats) { const sub = new Kit(); sub.list = kit.list.filter(q => kindOf(q[2]) === k); if (sub.empty) continue; const geo = sub.build(), C = geo.attributes.color, a = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) for (let j = 0; j < 3; j++) a[i * 3 + j] = (C.array[i * 4 + j] / 255) ** 2.2; geo.deleteAttribute('fin'); if (k === 'paint') geo.deleteAttribute('color'); else { geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); } const m = new THREE.Mesh(geo, mats[k]); m.name = `${name}_${k}`; g.add(m); } to.add(g); return g; };
  out.name = `${TEAMS[team].name} car`; car.name = 'car'; car.rotation.y = -Math.PI / 2; out.add(car); put(body, 'bodywork'); put(flap, 'drs_flap', car, FLAP); put(d.driver, 'driver'); put(d.wheel, 'steering_wheel', car, HANDS).rotation.z = -0.32; put(camBar(1), 'roof_camera'); const h = new THREE.Mesh(shared.helmetG, helmetSkin(team)); h.name = 'helmet'; h.position.set(...HEAD); car.add(h);
  const rub = new THREE.MeshStandardMaterial({ name: 'Rubber', color: 0x17171a, roughness: 0.86 }), wall = new THREE.MeshStandardMaterial({ name: 'Sidewall', map: tyreWall(shared.font), color: COMPOUND[compound], transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [id, x, z, w, front] of [['FL', FX, -FZ, 0.3, true], ['FR', FX, FZ, 0.3, true], ['RL', RX, -RZ, 0.4, false], ['RR', RX, RZ, 0.4, false]]) { const q = new THREE.Group(); q.name = `wheel_${id}`; q.position.set(x, WR, z); const t = new Kit().add(tyreShape(w, 0.75), '#fff', [0, 0, 0, 0]).build(); for (const a of ['color', 'fin', 'uv']) t.deleteAttribute(a); const m = new THREE.Mesh(t, rub); m.name = `wheel_${id}_tyre`; q.add(m); put(rimShape(w, team % 4, TEAMS[team].main, 0.75), `wheel_${id}_rim`, q); for (const s of [1, -1]) { const g = new THREE.RingGeometry(0.262, 0.334, 56, 1), P = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < P.count; i++) u.setXY(i, 0.5 + P.getX(i) / 0.69, 0.5 + P.getY(i) / 0.69); if (s < 0) g.rotateY(Math.PI); g.translate(0, 0, s * (w / 2 + 0.004)); const r = new THREE.Mesh(g, wall); r.name = `wheel_${id}_sidewall_${s > 0 ? 'out' : 'in'}`; q.add(r); } car.add(q); put(hubShape(front, z > 0 ? 1 : -1, 0.75), `hub_${id}`, car, [x, WR, z]); } return out;
}
