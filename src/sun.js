import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightShadow } from 'three/addons/lights/SunLightShadow.js';
import { texel } from './pieces.js';
// The sun, with two shadow maps side by side: a sharp one around whatever the picture is about, and a wide one for the stands, trees and barriers.
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), O = new V3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), c = new V3(), d = new V3();
class Shadow extends SunLightShadow {
  constructor() { super(); this.focus = new V3(); this.ahead = new V3(); this.herds = null; /* the copies that stand round the circuit, see herd.js */ this.span = [17, 135]; this.camera.layers.enable(1); } // layer 1: the plainer shapes that exist only to cast shadows
  updateMatrices(light) {
    const n = this.mapSize.x, e = 3 / n, res = n * (1 - 2 * e); d.copy(light.position).normalize(); M.lookAt(O, c.copy(d).negate(), UP); I.copy(M).transpose();
    [this.focus, this.ahead].forEach((f, i) => {
      this._viewports[i].set(i + e, e, 1 - 2 * e, 1 - 2 * e); const R = this.span[i], step = 2 * R / res; texel.set(this._frustums[i], step); const cam = this._cameras[i]; c.copy(f).applyMatrix4(I); c.x = Math.round(c.x / step) * step; c.y = Math.round(c.y / step) * step; c.applyMatrix4(M); // moves in whole steps, so edges do not crawl
      cam.position.copy(c).addScaledVector(d, 300); cam.quaternion.setFromRotationMatrix(M); cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = 620; cam.coordinateSystem = this.camera.coordinateSystem; cam._reversedDepth = this.camera.reversedDepth; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this._cascadeData[i].set(e / 2, 0.5 - e / 2, e, 1 - e); this._updateMatrix(cam, this._matrices[i], this._frustums[i], this._viewports[i]); if (this.herds) for (const h of this.herds) h.shine(i, this); this.cars?.shine(i, this);
    });
  }
}
export function makeSun() { const s = new SunLight(0xffffff, 1); s.shadow = new Shadow(); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.00035; s.shadow.normalBias = 0.018; s.shadow.radius = 1.7; return s; }

// which of the two maps covers a point, blending over the last stretch
const chunk = THREE.ShaderChunk.shadowmap_pars_fragment, a = chunk.indexOf('vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz'), b = chunk.indexOf('return shadow;', a); if (a < 0 || b < 0) throw new Error('sun shadows have changed in this version of three.js');
THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, a) + `
      int k=shadowIndex*SUN_LIGHT_CASCADES; vec4 t=sunShadowCascade[k], q=sunShadowMatrix[k]*vec4(vSunShadowWorldPosition.xyz+vSunShadowWorldNormal*sunLightShadow.shadowNormalBias,1.);
      vec2 e2=min(q.xy-t.xz,t.yw-q.xy); float e=min(e2.x*2.,e2.y), sharp=0., shadow=1.; if(q.z<1.&&e>.0) sharp=smoothstep(.0,.06,e);
      if(sharp<1.){ q=sunShadowMatrix[k+1]*vec4(vSunShadowWorldPosition.xyz+vSunShadowWorldNormal*sunLightShadow.shadowNormalBias*4.5,1.); e2=min(q.xy-t.xz-vec2(.5,0.),t.yw+vec2(.5,0.)-q.xy); e=min(e2.x*2.,e2.y); if(e>0.) shadow=mix(1.,getShadow(shadowMap,sunLightShadow.shadowMapSize,sunLightShadow.shadowIntensity,sunLightShadow.shadowBias*2.,sunLightShadow.shadowRadius*.8,q),smoothstep(.0,.08,e)); q=sunShadowMatrix[k]*vec4(vSunShadowWorldPosition.xyz+vSunShadowWorldNormal*sunLightShadow.shadowNormalBias,1.); }
      if(sharp>0.) shadow=mix(shadow,getShadow(shadowMap,sunLightShadow.shadowMapSize,sunLightShadow.shadowIntensity,sunLightShadow.shadowBias,sunLightShadow.shadowRadius,q),sharp);
      ` + chunk.slice(b);
