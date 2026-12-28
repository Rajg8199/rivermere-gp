import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { W } from './sky.js';
// The last step of every frame. From the finished scene it works out the soft shade where things meet, spreads the glow of bright parts, then develops the picture like film:
// speed blur, sun in the lens, contrast, colour for the time of day. All in one pass over the full picture; everything else runs at half size or less.
// The window may be finer than the scene was drawn (pace.js). Then the picture is enlarged with care for its edges, and in any case sharpened a little on its way to the screen.
const FULL = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', mat = (frag, U, o = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: FULL, fragmentShader: frag, uniforms: U, ...o }), val = v => ({ value: v });
const DEPTH = 'uniform highp sampler2D tDepth; uniform vec2 uClip; uniform vec4 uRay; float dist(float d){ d=d*2.-1.; return 2.*uClip.x*uClip.y/(uClip.y+uClip.x-d*(uClip.y-uClip.x)); }\n';
const ENLARGE = `varying vec2 u; uniform sampler2D t; uniform vec4 size; uniform float time; ivec2 M; float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); } vec3 at(ivec2 p){ return texelFetch(t,clamp(p,ivec2(0),M),0).rgb; } float lum(vec3 c){ return c.r*.5+c.g+c.b*.5; }
  void lean(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){ float x=max(abs(d-c),abs(c-b)), dx=d-b, y=max(abs(e-c),abs(c-a)), dy=e-a; dir+=vec2(dx,dy)*w; float lx=clamp(abs(dx)/max(x,1e-5),0.,1.), ly=clamp(abs(dy)/max(y,1e-5),0.,1.); len+=(lx*lx+ly*ly)*w; }
  void tap(inout vec3 C,inout float W,vec2 o,vec2 dir,vec2 len,float lob,float clp,vec3 c){ vec2 v=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*len; float d=min(dot(v,v),clp), b=.4*d-1., a=lob*d-1.; b*=b; a*=a; b=1.5625*b-.5625; float w=b*a; C+=c*w; W+=w; }
  // most of a picture is smooth: sky, road, walls. There the four nearest points are enough, and the work goes into edges and fine detail
  void main(){ M=ivec2(size.xy)-1; vec2 p=gl_FragCoord.xy*size.xy/size.zw-.5, f=floor(p); p-=f; ivec2 q=ivec2(f);
    vec3 F=at(q), g=at(q+ivec2(1,0)), j=at(q+ivec2(0,1)), k=at(q+ivec2(1,1)), low=min(min(F,g),min(j,k)), high=max(max(F,g),max(j,k)), range=high-low, C=vec3(0.);
    if(max(range.r,max(range.g,range.b))<.022) C=mix(mix(F,g,p.x),mix(j,k,p.x),p.y); else {
      vec3 b=at(q+ivec2(0,-1)), c=at(q+ivec2(1,-1)), e=at(q+ivec2(-1,0)), h=at(q+ivec2(2,0)), i=at(q+ivec2(-1,1)), l=at(q+ivec2(2,1)), n=at(q+ivec2(0,2)), o=at(q+ivec2(1,2));
      float lb=lum(b), lc=lum(c), le=lum(e), lf=lum(F), lg=lum(g), lh=lum(h), li=lum(i), lj=lum(j), lk=lum(k), ll=lum(l), ln=lum(n), lo=lum(o); vec2 dir=vec2(0.); float len=0.;
      lean(dir,len,(1.-p.x)*(1.-p.y),lb,le,lf,lg,lj); lean(dir,len,p.x*(1.-p.y),lc,lf,lg,lh,lk); lean(dir,len,(1.-p.x)*p.y,lf,li,lj,lk,ln); lean(dir,len,p.x*p.y,lg,lj,lk,ll,lo);
      float r=dot(dir,dir); dir=r<3.0517578e-5?vec2(1.,0.):dir*inversesqrt(r); len*=.5; len*=len; float s=dot(dir,dir)/max(abs(dir.x),abs(dir.y)); vec2 L=vec2(1.+(s-1.)*len,1.-.5*len); float lob=.5-.29*len, clp=1./lob, W=0.;
      tap(C,W,vec2(0.,-1.)-p,dir,L,lob,clp,b); tap(C,W,vec2(1.,-1.)-p,dir,L,lob,clp,c); tap(C,W,vec2(-1.,1.)-p,dir,L,lob,clp,i); tap(C,W,vec2(0.,1.)-p,dir,L,lob,clp,j); tap(C,W,-p,dir,L,lob,clp,F); tap(C,W,vec2(-1.,0.)-p,dir,L,lob,clp,e); tap(C,W,vec2(1.,1.)-p,dir,L,lob,clp,k); tap(C,W,vec2(2.,1.)-p,dir,L,lob,clp,l); tap(C,W,vec2(2.,0.)-p,dir,L,lob,clp,h); tap(C,W,vec2(1.,0.)-p,dir,L,lob,clp,g); tap(C,W,vec2(1.,2.)-p,dir,L,lob,clp,o); tap(C,W,vec2(0.,2.)-p,dir,L,lob,clp,n);
      C=clamp(C/W,low,high); }
    gl_FragColor=vec4(C+(grain(u*1.7)-.5)*.018,1.); }`;
const SHARPEN = `varying vec2 u; uniform sampler2D t; uniform float amount,time,film; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy), M=textureSize(t,0)-1; vec3 e=texelFetch(t,p,0).rgb, b=texelFetch(t,clamp(p+ivec2(0,-1),ivec2(0),M),0).rgb, d=texelFetch(t,clamp(p+ivec2(-1,0),ivec2(0),M),0).rgb, f=texelFetch(t,clamp(p+ivec2(1,0),ivec2(0),M),0).rgb, k=texelFetch(t,clamp(p+ivec2(0,1),ivec2(0),M),0).rgb;
    vec3 lo=min(min(b,d),min(f,k)), hi=max(max(b,d),max(f,k)), a=min(lo,e)/max(4.*hi,1e-4), z=(1.-max(hi,e))/min(4.*lo-4.,vec3(-1e-4)), l=max(-a,z); float w=max(-.1875,min(max(l.r,max(l.g,l.b)),0.))*amount; gl_FragColor=vec4((w*(b+d+f+k)+e)/(4.*w+1.)+(h(u*1.7)-.5)*.018*film,1.); }`;
// for the shaders of whatever lies in front of the scene: the colour of a point with the soft shade on it. at: its place from 0 to 1
export const LAY = 'uniform sampler2D tAO; uniform float uSoft; vec3 lit(vec3 c,vec2 at){ return uSoft>.01?c*mix(1.,textureLod(tAO,at,0.).r,uSoft*(1.-.55*smoothstep(.5,2.5,dot(c,vec3(.33))))):c; }';
export class Finish extends Pass {
  constructor(view, main) {
    super(); this.view = view; this.main = main; this.needsSwap = false; this.shade = true; this.glow = true; const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.ao = [0, 1].map(() => rt({ type: THREE.UnsignedByteType })); this.down = Array.from({ length: 6 }, () => rt()); this.up = Array.from({ length: 5 }, () => rt());
    const D = this.D = { tDepth: val(null), uClip: val(new THREE.Vector2(0.1, 9000)), uRay: val(new THREE.Vector4()), uScale: val(500) };
    // how much of its surroundings each point can see: eleven looks around it on a spiral, turned a little from pixel to pixel
    this.mAO = new FullScreenQuad(mat(`varying vec2 u; ${DEPTH} uniform float uScale;
      vec3 at(ivec2 p,ivec2 F){ p=clamp(p,ivec2(0),F-1); float z=dist(texelFetch(tDepth,p,0).r); return vec3(((vec2(p)+.5)/vec2(F)*2.-1.+uRay.zw)*uRay.xy,-1.)*z; }
      void main(){ ivec2 F=textureSize(tDepth,0), q=ivec2(gl_FragCoord.xy)*2; vec3 P=at(q,F); float z=-P.z; if(z>150.){ gl_FragColor=vec4(1.); return; }
        vec3 l=P-at(q-ivec2(2,0),F), r=at(q+ivec2(2,0),F)-P, d=P-at(q-ivec2(0,2),F), t=at(q+ivec2(0,2),F)-P; vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
        float R=.55+z*.022, px=clamp(R*uScale/z,3.,64.), a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, s=0.;
        for(int i=0;i<11;i++){ float k=(float(i)+.5)/11., w=a+float(i)*2.39996; vec3 v=at(q+ivec2(vec2(cos(w),sin(w))*k*px),F)-P; float vv=dot(v,v), vn=dot(v,N)-.0016*z-.004, f=max(R*R-vv,0.)/(R*R); s+=f*f*f*max(vn,0.)/(vv+.012); }
        float o=max(0.,1.-s*R*.62); gl_FragColor=vec4(mix(o,1.,smoothstep(70.,150.,z)),fract(z*.5),0.,1.); }`, D));
    this.mBlur = new FullScreenQuad(mat(`varying vec2 u; uniform sampler2D tAO; ${DEPTH} uniform vec2 uDir; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), S=textureSize(tAO,0)-1; float z=dist(texelFetch(tDepth,p*2,0).r), s=0., w=0.; for(int i=-3;i<=3;i++){ ivec2 q=clamp(p+ivec2(uDir)*i,ivec2(0),S); float d=dist(texelFetch(tDepth,q*2,0).r), k=exp(-float(i*i)*.16)*step(abs(d-z),.05*z+.06); s+=texelFetch(tAO,q,0).r*k; w+=k; } gl_FragColor=vec4(s/max(w,1e-4),0.,0.,1.); }`, { ...D, tAO: val(null), uDir: val(new THREE.Vector2(1, 0)) }));
    // glow: the picture is halved again and again, then added back up, which spreads light wide and smooth for little work
    this.mDown = new FullScreenQuad(mat(`varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float first,cut; vec3 g(vec2 o){ return min(texture2D(t,u+o*px).rgb,vec3(60.)); } float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
      void main(){ vec3 a=g(vec2(-1,-1)), b=g(vec2(1,-1)), c=g(vec2(-1,1)), d=g(vec2(1,1)), e=(g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)))*.25, m=g(vec2(0));
        if(first>.5){ float wa=1./(1.+lum(a)), wb=1./(1.+lum(b)), wc=1./(1.+lum(c)), wd=1./(1.+lum(d)); vec3 k=(a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd); float L=lum(k); k*=clamp((L-cut)/max(L,1e-4),0.,1.); gl_FragColor=vec4(k,1.); } else gl_FragColor=vec4((a+b+c+d)*.17+e*.2+m*.12,1.); }`, { t: val(null), px: val(new THREE.Vector2()), first: val(0), cut: val(1) }));
    this.mUp = new FullScreenQuad(mat('varying vec2 u; uniform sampler2D t,o; uniform vec2 px; uniform float mixUp; void main(){ vec3 s=texture2D(t,u).rgb*.25; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; s+=texture2D(t,u+d*px).rgb*.125; } vec2 e=px*1.4; s+=(texture2D(t,u+vec2(e.x,0.)).rgb+texture2D(t,u-vec2(e.x,0.)).rgb+texture2D(t,u+vec2(0.,e.y)).rgb+texture2D(t,u-vec2(0.,e.y)).rgb)*.0625; gl_FragColor=vec4(texture2D(o,u).rgb+s*mixUp,1.); }', { t: val(null), o: val(null), px: val(new THREE.Vector2()), mixUp: val(0.8) }));
    const U = this.uniforms = { tScene: val(null), tAO: val(null), tGlow: val(null), shade: val(1), strength: val(0.1), expo: val(1), amt: val(0), cx: val(new THREE.Vector2(0.5, 0.5)), t: val(0), sun: val(new THREE.Vector3()), asp: val(1.6), drops: val(0), rush: val(0), sat: val(1.1), con: val(1.1), dark: val(new THREE.Vector3(1, 1, 1)), light: val(new THREE.Vector3(1, 1, 1)), edge: val(0.3), time: W.uTime };
    this.flat = rt({ type: THREE.UnsignedByteType }); this.crisp = rt({ type: THREE.UnsignedByteType });
    // enlarging: twelve points around each new one, weighted by a narrow wave that is stretched along the edge running through them (after AMD's FidelityFX Super Resolution 1, MIT licence)
    this.mWide = new FullScreenQuad(mat(ENLARGE, { t: val(null), size: val(new THREE.Vector4(1, 1, 1, 1)), time: val(0) }));
    // sharpening: each point is pushed away from its four neighbours, only as far as it stays within their range. The film grain goes on last, so it is as fine as the screen
    this.mSharp = new FullScreenQuad(mat(SHARPEN, { t: val(null), amount: val(0.5), time: val(0), film: val(1) }));
    this.out = new FullScreenQuad(mat(`varying vec2 u; uniform sampler2D tScene,tAO,tGlow; uniform float shade,strength,expo,amt,t,asp,drops,rush,sat,con,edge,time; uniform vec2 cx; uniform vec3 sun,dark,light;
      float s1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      // water on the lens: beads that bend the picture, then run down the glass, quicker as the car gathers speed
      vec2 bead(vec2 u,float n,float rate){ vec2 q=(u-.5)*vec2(asp,1.); vec2 g=q*n, id=floor(g), f=fract(g)-.5; float k=s1(id+n), life=fract(time*rate*(.5+k)+k*7.); vec2 o=(vec2(s1(id+3.1),s1(id+7.7))-.5)*.62-vec2(0.,life*life*(.18+.34*rush)); float r=(.08+.15*s1(id+1.7))*smoothstep(0.,.08,life)*smoothstep(1.,.45,life); vec2 d=f-o; return d*smoothstep(r,r*.25,length(d))*step(1.-drops*.6,k)/n; }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453); }
      // film: a soft foot, a straight middle and a long shoulder, so bright sky keeps its colour
      vec3 film(vec3 x){ const float a=1.02,m=.215,l=.42,c=1.3; vec3 L=m+a*(x-m), T=m*pow(x/m,vec3(c)); float l0=(1.-m)*l/a, S0=m+l0, S1=m+a*l0, C2=a/(1.-S1); vec3 S=1.-(1.-S1)*exp(-C2*(x-S0)), w0=1.-smoothstep(0.,m,x), w2=step(S0,x); return T*w0+L*(1.-w0-w2)+S*w2; }
      void main(){ vec2 u=u, bd=vec2(0.); if(drops>.02){ bd=bead(u,7.,.22)+bead(u+.37,15.,.4)*.8; u=clamp(u-bd*vec2(3.4/asp,3.4),.001,.999); } vec2 d=u-cx; float r=length(d*vec2(1.3,1.)), k=amt*smoothstep(.16,.85,r), j=h(u)*.9; vec3 c=vec3(0.);
        if(k>.002){ for(int i=0;i<6;i++){ vec2 q=u-d*k*((float(i)+j)/6.); vec3 s=min(texture2D(tScene,q).rgb,vec3(48.)); if(shade>.01) s*=mix(1.,texture2D(tAO,q).r,shade); c+=s; } c/=6.; } else { c=min(texture2D(tScene,u).rgb,vec3(48.)); if(shade>.01){ float a=texture2D(tAO,u).r; c*=mix(1.,a,shade*(1.-.55*smoothstep(.5,2.5,dot(c,vec3(.33))))); } }
        vec3 glow=texture2D(tGlow,u).rgb; c+=glow*strength;
        // the sun in the lens, only when the disc itself can be seen: a halo, thin rays and a few ghosts
        if(sun.z>0.){ float vis=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*.012; vis+=step(5.,dot(texture2D(tScene,clamp(sun.xy+o,.002,.998)).rgb,vec3(.33))); } vis*=.25*sun.z; if(vis>0.){ vec2 p=(u-sun.xy)*vec2(asp,1.); float q=length(p), a=atan(p.y,p.x); c+=vec3(1.,.74,.45)*vis*(.36*exp(-q*3.6)+.06*exp(-q*1.1)); float ray=pow(abs(cos(a*3.+.4)),90.)+.6*pow(abs(cos(a*4.+1.1)),140.); c+=vec3(1.,.8,.52)*vis*ray*smoothstep(.012,.07,q)*(.55*exp(-q*7.)+.1*exp(-q*2.4)); vec2 ax=(vec2(.5)-sun.xy)*vec2(asp,1.); for(int i=0;i<4;i++){ float k=.55+float(i)*.42, sz=.03+.028*float((i*3)%4), g=length(p-ax*k); c+=mix(vec3(.5,.8,1.),vec3(1.,.6,.35),float(i)/3.)*vis*.028*smoothstep(sz,sz*.75,g); } } }
        c*=expo*(1.+dot(bd,vec2(6.,-14.))); c*=1.-edge*smoothstep(.45,1.08,r); c=max(c,0.); float L=dot(c,vec3(.27,.62,.11)); c=mix(vec3(L),c,sat); c=max(c,0.); c*=mix(dark,light,smoothstep(.02,.55,L)); c=.18*pow(c/.18,vec3(con)); c=film(c);
        c=clamp(c,0.,1.); gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.); }`, U));
  }
  // the size of the window in real pixels
  window(w, h) { this.W = w; this.H = h; this.fit(); }
  fit() { if (!this.w || !this.W) return; this.flat.setSize(this.w, this.h); this.enlarge = this.W > this.w * 1.01 || this.H > this.h * 1.01; this.crisp.setSize(this.enlarge ? this.w : 4, this.enlarge ? this.h : 4); this.mWide.material.uniforms.size.value.set(this.w, this.h, this.W, this.H); }
  setSize(w, h) { this.w = w; this.h = h; this.fit(); const s = (t, d) => t.setSize(Math.max(1, Math.ceil(w / d)), Math.max(1, Math.ceil(h / d))); this.ao.forEach(t => s(t, 2)); this.down.forEach((t, i) => s(t, 2 << i)); this.up.forEach((t, i) => s(t, 2 << i)); }
  blit(r, q, to) { r.setRenderTarget(to); q.render(r); }
  // everything it draws, and whether that goes straight to the screen, see warm.js
  get parts() { return [...[this.mAO, this.mBlur, this.mDown, this.mUp, this.out, this.mSharp].map(q => [q._mesh, false]), [this.mSharp._mesh, true], [this.mWide._mesh, true]]; }
  // The soft shade in corners and under cars belongs to the scene itself. Smoke, spray and the blur of a lens lie in front of it, so the first of them lays it on (see LAY); laid on last, it would draw the outlines of hidden cars onto the smoke.
  // Gives its strength, 0 when there is none or when it is on already
  occlude(r) {
    const depth = this.main().depthTexture; if (this.laid || !this.shade || !depth) return 0; const { D, view } = this, cam = view.cam, P = cam.projectionMatrix.elements, B = this.mBlur.material.uniforms, old = r.autoClear, was = r.getRenderTarget(); r.autoClear = false;
    D.tDepth.value = depth; D.uClip.value.set(cam.near, cam.far); D.uRay.value.set(1 / P[0], 1 / P[5], P[8], P[9]); D.uScale.value = P[5] * this.h / 2; this.blit(r, this.mAO, this.ao[0]); B.tAO.value = this.ao[0].texture; B.uDir.value.set(1, 0); this.blit(r, this.mBlur, this.ao[1]); B.tAO.value = this.ao[1].texture; B.uDir.value.set(0, 1); this.blit(r, this.mBlur, this.ao[0]); r.autoClear = old; r.setRenderTarget(was); return this.uniforms.shade.value;
  }
  render(r, write, read) {
    const { uniforms: U } = this, shade = this.occlude(r), old = r.autoClear; this.laid = false; r.autoClear = false; U.expo.value = r.toneMappingExposure;
    if (this.glow) { const A = this.mDown.material.uniforms, B = this.mUp.material.uniforms; let src = read; this.down.forEach((t, i) => { A.t.value = src.texture; A.px.value.set(1 / src.width, 1 / src.height); A.first.value = i ? 0 : 1; this.blit(r, this.mDown, t); src = t; }); for (let i = 4; i >= 0; i--) { B.t.value = src.texture; B.o.value = this.down[i].texture; B.px.value.set(1 / src.width, 1 / src.height); this.blit(r, this.mUp, this.up[i]); src = this.up[i]; } }
    const was = U.shade.value; U.shade.value = shade; U.tScene.value = read.texture; U.tAO.value = this.ao[0].texture; U.tGlow.value = this.up[0].texture; const s = U.strength.value; if (!this.glow) U.strength.value = 0; this.blit(r, this.out, this.flat); U.strength.value = s; U.shade.value = was;
    // sharpened first, at the size it was drawn, then enlarged straight onto the screen: one big step instead of two
    const S = this.mSharp.material.uniforms, E = this.mWide.material.uniforms, big = this.enlarge; S.t.value = this.flat.texture; S.amount.value = big ? 0.8 : 0.35; S.film.value = big ? 0 : 1; S.time.value = U.t.value; this.blit(r, this.mSharp, big ? this.crisp : null); if (big) { E.t.value = this.crisp.texture; E.time.value = U.t.value; this.blit(r, this.mWide, null); } r.autoClear = old;
  }
}
