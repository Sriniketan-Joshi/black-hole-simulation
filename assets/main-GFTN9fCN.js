var nt=Object.defineProperty;var it=(e,t,r)=>t in e?nt(e,t,{enumerable:!0,configurable:!0,writable:!0,value:r}):e[t]=r;var x=(e,t,r)=>it(e,typeof t!="symbol"?t+"":t,r);import"./modulepreload-polyfill-B5Qt9EMX.js";const ot=14387769;function H(e,t,r,o){const i=(e-t)/(e<t?r:o);return Math.exp(-.5*i*i)}function rt(e){const t=1.056*H(e,599.8,37.9,31)+.362*H(e,442,16,26.7)-.065*H(e,501.1,20.4,26.2),r=.821*H(e,568.8,46.9,40.5)+.286*H(e,530.9,16.3,31.1),o=1.217*H(e,437,11.8,36)+.681*H(e,459,26,13.8);return[t,r,o]}function at(e,t){const r=ot/(e*t);return r>700?0:1/(Math.pow(e*.001,5)*Math.expm1(r))}function Le(e){let t=0,r=0,o=0;for(let i=380;i<=780;i+=2){const s=at(i,e),[c,l,m]=rt(i);t+=s*c,r+=s*l,o+=s*m}return[t,r,o]}function st([e,t,r]){return[3.2406*e-1.5372*t-.4986*r,-.9689*e+1.8758*t+.0415*r,.0557*e-.204*t+1.057*r]}function ut(e=512,t=500,r=2e5){const o=Math.log10(t),i=Math.log10(r),s=new Float32Array(e*4);for(let c=0;c<e;c++){const l=Math.pow(10,o+(i-o)*c/(e-1)),m=Le(l),f=Math.max(m[1],1e-300);let h=st([m[0]/f,1,m[2]/f]);const g=Math.min(...h);if(g<0){const T=-g/(1-g);h=h.map(k=>k*(1-T)+T)}s.set([h[0],h[1],h[2],Math.log10(f)],c*4)}return{data:s,size:e,log10TMin:o,log10TMax:i}}function lt(e){return Math.log10(Math.max(Le(e)[1],1e-300))}const he=Math.PI/180;function Me(e){const t=Math.hypot(e[0],e[1],e[2])||1;return[e[0]/t,e[1]/t,e[2]/t]}function Ie(e,t){return[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]]}const y=class y{constructor(){x(this,"radius",y.DEFAULTS.radius);x(this,"inclinationDeg",y.DEFAULTS.inclinationDeg);x(this,"azimuthDeg",y.DEFAULTS.azimuthDeg);x(this,"fovDeg",y.DEFAULTS.fovDeg)}reset(){Object.assign(this,y.DEFAULTS)}orbit(t,r){this.azimuthDeg=(this.azimuthDeg+t+540)%360-180,this.inclinationDeg=Math.min(y.MAX_INCLINATION,Math.max(y.MIN_INCLINATION,this.inclinationDeg+r))}zoom(t){this.radius=Math.min(y.MAX_RADIUS,Math.max(y.MIN_RADIUS,this.radius*t))}basis(){const t=this.inclinationDeg*he,r=this.azimuthDeg*he,o=[Math.sin(t)*Math.cos(r),Math.sin(t)*Math.sin(r),Math.cos(t)],i=[o[0]*this.radius,o[1]*this.radius,o[2]*this.radius],s=[-o[0],-o[1],-o[2]],c=Me(Ie(s,[0,0,1])),l=Me(Ie(c,s));return{position:i,forward:s,right:c,up:l,tanHalfFov:Math.tan(this.fovDeg*he/2)}}};x(y,"DEFAULTS",{radius:60,inclinationDeg:72,azimuthDeg:-90,fovDeg:42}),x(y,"MIN_RADIUS",8),x(y,"MAX_RADIUS",400),x(y,"MIN_INCLINATION",1),x(y,"MAX_INCLINATION",179);let ee=y;const _e=.25,ct=.0015;function ht(e,t,r){let o=!1,i=0,s=0;e.addEventListener("pointerdown",l=>{o=!0,i=l.clientX,s=l.clientY,e.setPointerCapture(l.pointerId),e.classList.add("dragging")}),e.addEventListener("pointermove",l=>{if(!o)return;const m=l.clientX-i,f=l.clientY-s;i=l.clientX,s=l.clientY,t.orbit(-m*_e,-f*_e),r()});const c=l=>{o=!1,e.hasPointerCapture(l.pointerId)&&e.releasePointerCapture(l.pointerId),e.classList.remove("dragging")};e.addEventListener("pointerup",c),e.addEventListener("pointercancel",c),e.addEventListener("wheel",l=>{l.preventDefault(),t.zoom(Math.exp(l.deltaY*ct)),r()},{passive:!1}),window.addEventListener("keydown",l=>{(l.key==="r"||l.key==="R")&&(t.reset(),r())})}function Ue(e,t){return t?e:-e}function te(e,t){const r=1+Math.cbrt(1-e*e)*(Math.cbrt(1+e)+Math.cbrt(1-e)),o=Math.sqrt(3*e*e+r*r),i=Math.sqrt((3-r)*(3+r+2*o));return 3+o+(t?-i:i)}function dt(e,t){const r=Math.sqrt(e),o=e*r,i=Math.pow(e,.75)*Math.sqrt(o-3*r+2*t);return{E:(o-2*r+t)/i,L:(e*e-2*t*r+t*t)/i,Omega:1/(o+t)}}function ft(e,t){return 1-dt(te(e,t),Ue(e,t)).E}function Ce(e,t,r){const o=Ue(t,r),i=te(t,r);if(e<=i)return 0;const s=Math.sqrt(e),c=Math.sqrt(i),l=Math.acos(o),m=[2*Math.cos((l-Math.PI)/3),2*Math.cos((l+Math.PI)/3),-2*Math.cos(l/3)];let f=s-c-1.5*o*Math.log(s/c);for(let h=0;h<3;h++){const g=m[h],T=m[(h+1)%3],k=m[(h+2)%3];if(Math.abs(g)<1e-9)continue;const S=3*(g-o)**2/(g*(g-T)*(g-k));f-=S*Math.log((s-g)/(c-g))}return 3/(8*Math.PI)*f/(s**4*(s**3-3*s+2*o))}let Q=0;function pt(){if(!Q)for(let e=6;e<30;e+=.001)Q=Math.max(Q,Ce(e,0,!0));return Q}function mt(e,t,r,o=1024){const i=te(e,t),s=pt(),c=new Float32Array(o);let l=0,m=i;for(let f=0;f<o;f++){const h=i+(r-i)*f/(o-1),g=Math.max(Ce(h,e,t),0);g>l&&(l=g,m=h),c[f]=Math.pow(g/s,.25)}return{table:c,rIn:i,rOut:r,rPeak:m,tPeakRatio:Math.pow(l/s,.25)}}function gt(e){return e.split(`
`).map((t,r)=>`${String(r+1).padStart(4)}  ${t}`).join(`
`)}function Fe(e,t,r,o){const i=e.createShader(t);if(!i)throw new Error(`Could not create ${o} shader`);if(e.shaderSource(i,r),e.compileShader(i),!e.getShaderParameter(i,e.COMPILE_STATUS)){const s=e.getShaderInfoLog(i)??"(no log)";throw e.deleteShader(i),new Error(`${o} shader failed to compile:
${s}

${gt(r)}`)}return i}function j(e,t,r){const o=Fe(e,e.VERTEX_SHADER,t,"Vertex"),i=Fe(e,e.FRAGMENT_SHADER,r,"Fragment"),s=e.createProgram();if(!s)throw new Error("Could not create program");if(e.attachShader(s,o),e.attachShader(s,i),e.linkProgram(s),e.deleteShader(o),e.deleteShader(i),!e.getProgramParameter(s,e.LINK_STATUS))throw new Error(`Program failed to link:
${e.getProgramInfoLog(s)??"(no log)"}`);return s}function J(e,t,r){const o={};for(const i of r)o[i]=e.getUniformLocation(t,i);return o}function xt(e,t,r,o){const i=e*e+t*t+r*r-o*o,s=.5*(i+Math.sqrt(i*i+4*o*o*r*r));return Math.sqrt(Math.max(s,1e-12))}function vt(e,t){const[r,o,i]=e,s=xt(r,o,i,t),c=s*s,l=c+t*t,m=[1,-(s*r-t*o)/l,-(s*o+t*r)/l,-i/s],f=2*s*c/(c*c+t*t*i*i),h=[-1,1,1,1];return{g:[0,1,2,3].map(T=>[0,1,2,3].map(k=>(T===k?h[T]:0)+f*m[T]*m[k])),f,r:s}}function de(e,t,r){let o=0;for(let i=0;i<4;i++)for(let s=0;s<4;s++)o+=e[i][s]*t[i]*r[s];return o}function bt(e,t,r,o,i){const{g:s,f:c}=vt(e,i),l=[1/Math.sqrt(-s[0][0]),0,0,0],m=[];for(const f of[t,r,o]){let h=[0,f[0],f[1],f[2]];const g=de(s,h,l);h=h.map((k,S)=>k+g*l[S]);for(const k of m){const S=de(s,h,k);h=h.map((N,ne)=>N-S*k[ne])}const T=Math.sqrt(de(s,h,h));m.push(h.map(k=>k/T))}return{u:l,forward:m[0],right:m[1],up:m[2],fCam:c}}function Ae(e,t){return 2*(1+Math.cos(2/3*Math.acos(t?-e:e)))}function Pe(e){return 1+Math.sqrt(1-e*e)}function Tt(e,t,r=720){if(e<1e-4){const f=3*Math.sqrt(3);return Array.from({length:r+1},(h,g)=>{const T=2*Math.PI*g/r;return[f*Math.cos(T),f*Math.sin(T)]})}const o=Ae(e,!0),i=Ae(e,!1),s=Math.sin(t),c=Math.cos(t),l=[];for(let f=0;f<=r;f++){const h=.5-.5*Math.cos(Math.PI*f/r),g=o+(i-o)*h,T=(g*g*(3-g)-e*e*(g+1))/(e*(g-1)),S=g**3*(4*e*e-g*(g-3)**2)/(e*e*(g-1)**2)+e*e*c*c-T*T*c*c/(s*s);S<0||l.push([-T/s,Math.sqrt(S)])}const m=l.map(([f,h])=>[f,-h]).reverse();return[...l,...m,l[0]]}const Z=`#version 300 es
// One triangle that covers the whole screen, built from gl_VertexID alone:
// no vertex buffers needed. The fragment shader then runs once per pixel.
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`,kt=`#version 300 es
// Bloom, step 1: keep only the bright parts of the image, at half resolution.
// Like v1's tonemap(): threshold applied after tone mapping, rescaled to 0..1.
precision highp float;

uniform sampler2D uSrc;    // linear HDR image (any size; linearly filtered)
uniform vec2 uOutSize;     // this pass's size in pixels
uniform float uThreshold;  // v1: 0.45

out vec4 outColor;

vec3 toneMap(vec3 c) {
  vec3 mapped = 1.0 - exp(-max(c, 0.0));
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutSize;
  vec3 c = toneMap(texture(uSrc, uv).rgb);
  outColor = vec4(max(c - uThreshold, 0.0) / (1.0 - uThreshold), 1.0);
}
`,yt=`#version 300 es
// Bloom, step 2: Gaussian blur, run twice (horizontal, then vertical).
// A 2D Gaussian equals two 1D Gaussians, which is much cheaper.
precision highp float;

uniform sampler2D uSrc;
uniform vec2 uOutSize;   // pixels
uniform vec2 uDir;       // (1, 0) or (0, 1)
uniform float uSigma;    // standard deviation in pixels of this pass

out vec4 outColor;

void main() {
  vec2 texel = 1.0 / uOutSize;
  vec2 uv = gl_FragCoord.xy * texel;
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int i = -12; i <= 12; i++) {
    float x = float(i);
    float w = exp(-0.5 * x * x / (uSigma * uSigma));
    sum += w * texture(uSrc, uv + uDir * texel * x).rgb;
    wsum += w;
  }
  outColor = vec4(sum / wsum, 1.0);
}
`,Rt=`#version 300 es
// Final pass to the screen: tone map the linear HDR image (as v1's tonemap)
// and add the blurred bright parts ("bloom") with a screen blend, which
// brightens without ever pushing a channel past 1.
// Bloom is a camera effect, not part of the ray physics.
precision highp float;

uniform sampler2D uSrc;      // linear HDR image (accumulated or preview)
uniform sampler2D uBloom;    // blurred bright parts, already tone mapped
uniform vec2 uOutSize;
uniform int uDebugView;      // debug views are shown as-is
uniform float uBloomStrength;  // 0 disables bloom

out vec4 outColor;

vec3 toneMap(vec3 c) {
  vec3 mapped = 1.0 - exp(-max(c, 0.0));
  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOutSize;
  vec3 c = texture(uSrc, uv).rgb;
  if (uDebugView != 0) {
    outColor = vec4(c, 1.0);
    return;
  }
  vec3 base = toneMap(c);
  if (uBloomStrength > 0.0) {
    vec3 b = clamp(uBloomStrength * texture(uBloom, uv).rgb, 0.0, 1.0);
    base = 1.0 - (1.0 - base) * (1.0 - b);
  }
  outColor = vec4(base, 1.0);
}
`,pe=2;class wt{constructor(t){x(this,"gl");x(this,"vao");x(this,"bright");x(this,"blur");x(this,"display");x(this,"ub");x(this,"ul");x(this,"ud");x(this,"accum",null);x(this,"preview",null);x(this,"bloomA",null);x(this,"bloomB",null);x(this,"readIndex",0);x(this,"width",0);x(this,"height",0);if(!t.getExtension("EXT_color_buffer_float"))throw new Error("This browser cannot render to floating-point images (EXT_color_buffer_float), which v2 needs.");this.gl=t,this.vao=t.createVertexArray(),this.bright=j(t,Z,kt),this.blur=j(t,Z,yt),this.display=j(t,Z,Rt),this.ub=J(t,this.bright,["uSrc","uOutSize","uThreshold"]),this.ul=J(t,this.blur,["uSrc","uOutSize","uDir","uSigma"]),this.ud=J(t,this.display,["uSrc","uBloom","uOutSize","uDebugView","uBloomStrength"])}makeTarget(t,r){const o=this.gl,i=o.createTexture();o.bindTexture(o.TEXTURE_2D,i),o.texImage2D(o.TEXTURE_2D,0,o.RGBA16F,t,r,0,o.RGBA,o.HALF_FLOAT,null),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE);const s=o.createFramebuffer();o.bindFramebuffer(o.FRAMEBUFFER,s),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,i,0);const c=o.checkFramebufferStatus(o.FRAMEBUFFER);if(o.bindFramebuffer(o.FRAMEBUFFER,null),c!==o.FRAMEBUFFER_COMPLETE)throw new Error(`Off-screen image not usable (status 0x${c.toString(16)})`);return{tex:i,fb:s,w:t,h:r}}freeTarget(t){t&&(this.gl.deleteTexture(t.tex),this.gl.deleteFramebuffer(t.fb))}resize(t,r){if(t===this.width&&r===this.height)return!1;for(const s of[...this.accum??[],this.preview,this.bloomA,this.bloomB])this.freeTarget(s);this.width=t,this.height=r,this.accum=[this.makeTarget(t,r),this.makeTarget(t,r)],this.preview=this.makeTarget(Math.max(1,Math.ceil(t/2)),Math.max(1,Math.ceil(r/2)));const o=Math.max(1,Math.ceil(t/2)),i=Math.max(1,Math.ceil(r/2));return this.bloomA=this.makeTarget(o,i),this.bloomB=this.makeTarget(o,i),!0}beginPreview(){const t=this.gl,r=this.preview;return t.bindFramebuffer(t.FRAMEBUFFER,r.fb),t.viewport(0,0,r.w,r.h),t.activeTexture(t.TEXTURE0+pe),t.bindTexture(t.TEXTURE_2D,this.accum[0].tex),r}beginSample(){const t=this.gl,r=this.accum[1-this.readIndex];return t.bindFramebuffer(t.FRAMEBUFFER,r.fb),t.viewport(0,0,r.w,r.h),t.activeTexture(t.TEXTURE0+pe),t.bindTexture(t.TEXTURE_2D,this.accum[this.readIndex].tex),r}endSample(){this.readIndex=1-this.readIndex}drawQuad(){this.gl.bindVertexArray(this.vao),this.gl.drawArrays(this.gl.TRIANGLES,0,3)}present(t,r,o){const i=this.gl,s=t?this.preview:this.accum[this.readIndex],c=o>0&&r===0;if(c){const l=this.bloomA,m=this.bloomB;i.useProgram(this.bright),i.bindFramebuffer(i.FRAMEBUFFER,l.fb),i.viewport(0,0,l.w,l.h),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,s.tex),i.uniform1i(this.ub.uSrc,0),i.uniform2f(this.ub.uOutSize,l.w,l.h),i.uniform1f(this.ub.uThreshold,.45),this.drawQuad(),i.useProgram(this.blur),i.uniform2f(this.ul.uOutSize,l.w,l.h),i.uniform1f(this.ul.uSigma,3.5),i.uniform1i(this.ul.uSrc,0),i.bindFramebuffer(i.FRAMEBUFFER,m.fb),i.bindTexture(i.TEXTURE_2D,l.tex),i.uniform2f(this.ul.uDir,1,0),this.drawQuad(),i.bindFramebuffer(i.FRAMEBUFFER,l.fb),i.bindTexture(i.TEXTURE_2D,m.tex),i.uniform2f(this.ul.uDir,0,1),this.drawQuad()}i.useProgram(this.display),i.bindFramebuffer(i.FRAMEBUFFER,null),i.viewport(0,0,this.width,this.height),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,s.tex),i.activeTexture(i.TEXTURE1),i.bindTexture(i.TEXTURE_2D,this.bloomA.tex),i.uniform1i(this.ud.uSrc,0),i.uniform1i(this.ud.uBloom,1),i.uniform2f(this.ud.uOutSize,this.width,this.height),i.uniform1i(this.ud.uDebugView,r),i.uniform1f(this.ud.uBloomStrength,c?o:0),this.drawQuad()}}const St=`#version 300 es
// Black Hole v2 ray tracer, one invocation per pixel.
// Units: G = c = M = 1. Spin axis is +z; the disk lies in the plane z = 0.
//
// M3: Kerr (spinning) black hole. Each ray is followed with Hamilton's
// equations in Cartesian *outgoing* Kerr–Schild coordinates (see src/kerr.ts
// for why "outgoing", and for the same formulas on the CPU side):
//
//   g^{mu nu} = eta^{mu nu} - f l^mu l^nu
//   H = 1/2 g^{mu nu} p_mu p_nu = 0
//   dx/dlambda = dH/dp,   dp/dlambda = -dH/dx
//
// With spin a = 0 this reproduces v1's Schwarzschild image (checked by
// tools/compare_to_v1.py).
precision highp float;
precision highp int;

// Camera
uniform vec2 uResolution;   // drawing-buffer size in pixels
uniform vec3 uCamPos;       // camera position (Kerr–Schild x, y, z)
uniform float uTanHalfFov;  // tan(horizontal FOV / 2)
// Camera's local orthonormal frame (contravariant 4-vectors, t x y z order),
// computed on the CPU by cameraTetrad() in kerr.ts.
uniform vec4 uTetU;         // camera 4-velocity
uniform vec4 uTetRight;
uniform vec4 uTetUp;
uniform vec4 uTetForward;
uniform float uFCam;        // Kerr–Schild f at the camera

// Black hole and integration
uniform float uSpin;              // a, 0 <= a < 1
uniform float uHorizon;           // r+ = 1 + sqrt(1 - a^2)
uniform float uStepScale;         // step size = uStepScale * r
uniform int uMaxSteps;            // give up after this many steps
uniform float uBackgroundRadius;  // escaped beyond this radius (v1: 90)

// Disk and image
uniform bool uShowDisk;
uniform float uDiskInner;         // the ISCO for the current spin and direction
uniform float uDiskOuter;
uniform float uOrbitSign;         // +1 prograde disk, -1 retrograde
uniform int uDiskModel;           // 0 thin sheet at z = 0, 1 thick glowing gas
uniform float uDiskAspect;        // thick disk: scale height H / R
uniform float uDiskTau;           // thick disk: optical depth straight through it
uniform int uShading;             // 0 physical (blackbody), 1 v1 palette
uniform float uEmissivityPower;   // v1 palette only
uniform float uTextureStrength;
uniform float uExposure;          // v1 palette exposure
uniform float uPhysExposure;      // physical shading exposure
uniform int uDebugView;  // 0 image, 1 ray outcome, 2 step count, 3 drift in H

// Progressive rendering
uniform vec2 uJitter;             // ray position inside the pixel, (0.5, 0.5) = centre
uniform sampler2D uPrev;          // running average so far
uniform float uBlend;             // 1 / (samples so far + 1); 1 = ignore uPrev

// Physical shading tables (built on the CPU, see disk.ts and blackbody.ts)
uniform sampler2D uTempTex;       // T / T_ref vs r, uniform in r from inner to outer
uniform sampler2D uBlackbodyTex;  // rgb chromaticity (luminance 1), a = log10 Y; vs log10 T
uniform vec2 uBBLogT;             // log10 T at the first and last entries
uniform float uTRef;              // peak temperature of a non-spinning disk, kelvin
uniform float uLogYRef;           // log10 luminance of a blackbody at uTRef

out vec4 outColor;

const float PI = 3.14159265358979;
const float TWO_PI = 6.28318530717959;
// Hard loop bound required by GLSL ES; uMaxSteps is the real limit.
const int MAX_STEPS = 8000;

const int DISK_HIT = 1;
const int CAPTURED = 2;
const int BACKGROUND = 3;
const int UNFINISHED = 4;

// ---------------------------------------------------------------- hashing
// Integer hash (lowbias32). v1 used fract(sin(x) * 43758.5), which breaks
// down in 32-bit GPU floats for large x, so v2 hashes integer cell ids.
uint hashU(uint x) {
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  x ^= x >> 16;
  return x;
}

float hash01(ivec2 cell, uint salt) {
  uint h = hashU(uint(cell.x) * 0x8da6b343u ^ hashU(uint(cell.y) + salt * 0x9e3779b9u));
  return float(h >> 8) / 16777216.0;  // top 24 bits -> [0, 1)
}

// ------------------------------------------------------------- background
// v1: sample_background. Wavy Milky-Way band plus stars on a 1200 x 600
// longitude/latitude grid (about 0.3% of cells hold a star). Each star is a
// small Gaussian at a random spot in its cell, sized to the pixel, so it
// does not shimmer as the camera moves.
const vec2 STAR_GRID = vec2(1200.0, 600.0);
const float STAR_THRESHOLD = 0.9972;

vec3 sampleBackground(vec3 d, float pixelAngle) {
  d = normalize(d);
  float lon = atan(d.y, d.x);
  float lat = asin(clamp(d.z, -1.0, 1.0));

  float bandCenter = 0.10 * sin(2.0 * lon) + 0.045 * sin(5.0 * lon + 1.8);
  // Note: GLSL pow(x, y) is undefined for x < 0, so squares are written out.
  float bandX = (lat - bandCenter) / 0.085;
  float band = exp(-bandX * bandX);
  vec3 sky = band * vec3(0.030, 0.036, 0.052);

  vec2 g = vec2((lon / TWO_PI + 0.5) * STAR_GRID.x, (lat / PI + 0.5) * STAR_GRID.y);
  ivec2 base = ivec2(floor(g));
  float sigma = max(pixelAngle, 1.0e-5);
  float cosLat = cos(lat);

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      ivec2 cell = base + ivec2(dx, dy);
      if (cell.y < 0 || cell.y >= int(STAR_GRID.y)) continue;
      cell.x = (cell.x + int(STAR_GRID.x)) % int(STAR_GRID.x);

      float r = hash01(cell, 0u);
      if (r <= STAR_THRESHOLD) continue;
      float strength = pow((r - STAR_THRESHOLD) / (1.0 - STAR_THRESHOLD), 2.0);

      vec2 spot = vec2(cell) + vec2(hash01(cell, 1u), hash01(cell, 2u));
      float sLon = (spot.x / STAR_GRID.x - 0.5) * TWO_PI;
      float sLat = (spot.y / STAR_GRID.y - 0.5) * PI;
      float dLon = mod(lon - sLon + PI, TWO_PI) - PI;
      float dx2 = dLon * cosLat;
      float dy2 = lat - sLat;
      float dist2 = dx2 * dx2 + dy2 * dy2;

      vec3 tint = vec3(
        0.90 + 0.20 * hash01(cell, 3u),
        0.86 + 0.14 * hash01(cell, 4u),
        0.75 + 0.25 * hash01(cell, 5u)
      );
      sky += tint * strength * 1.2 * exp(-dist2 / (sigma * sigma));
    }
  }
  return sky;
}

// ---------------------------------------------------- Kerr–Schild geometry
// Boyer–Lindquist radius r at a Cartesian point:
//   r^4 - (x^2 + y^2 + z^2 - a^2) r^2 - a^2 z^2 = 0.
float ksRadius(vec3 x) {
  float a2 = uSpin * uSpin;
  float rho2 = dot(x, x) - a2;
  float r2 = 0.5 * (rho2 + sqrt(rho2 * rho2 + 4.0 * a2 * x.z * x.z));
  return sqrt(max(r2, 1.0e-12));
}

// f and the spatial part of l_mu (l_t = 1) at a point with radius r, for
// the OUTGOING Kerr–Schild form. It is the usual (ingoing) form time-reversed:
// time reversal flips the spin, so a -> -a, and flips the spatial l.
//   l = -( (r x - a y)/(r^2 + a^2), (r y + a x)/(r^2 + a^2), z / r )
// Backward-traced rays cross the horizon smoothly in these coordinates; in
// the ingoing form they would pile up just outside it.
void ksFields(vec3 x, float r, out float f, out vec3 l) {
  float a = -uSpin;
  float s = r * r + a * a;
  l = -vec3((r * x.x + a * x.y) / s, (r * x.y - a * x.x) / s, x.z / r);
  f = 2.0 * r * r * r / (r * r * r * r + a * a * x.z * x.z);
}

// Hamiltonian for the backward-traced ray. We integrate p_back = -p_photon,
// whose time component is fixed at p_t = +1 (photon energy E = 1):
//   H = 1/2 [ -p_t^2 + |p|^2 - f (-p_t + l.p)^2 ],  with p_t = 1.
float hamiltonian(vec3 x, vec3 p) {
  float r = ksRadius(x);
  float f;
  vec3 l;
  ksFields(x, r, f, l);
  float s = dot(l, p) - 1.0;
  return 0.5 * (-1.0 + dot(p, p) - f * s * s);
}

// Right-hand side of Hamilton's equations.
//   dx/dl = dH/dp  = p - f s l
//   dp/dl = -dH/dx = 1/2 grad(f s^2) = 1/2 s^2 grad f + f s grad(l.p)
// with s = l.p - 1. The gradients are written out by hand below.
void geodesicRHS(vec3 x, vec3 p, out vec3 dx, out vec3 dp) {
  float a = -uSpin;  // outgoing form: see ksFields
  float a2 = a * a;
  float r = ksRadius(x);
  float r2 = r * r;
  float f;
  vec3 l;
  ksFields(x, r, f, l);
  float s = dot(l, p) - 1.0;
  dx = p - f * s * l;

  // grad r, from differentiating r^4 - rho^2 r^2 - a^2 z^2 = 0.
  float D = r2 + a2 * x.z * x.z / r2;
  vec3 gr = vec3(x.x * r / D, x.y * r / D, x.z * (r2 + a2) / (r * D));

  // grad f, f = 2 r^3 / Q with Q = r^4 + a^2 z^2.
  float Q = r2 * r2 + a2 * x.z * x.z;
  vec3 gQ = 4.0 * r2 * r * gr + vec3(0.0, 0.0, 2.0 * a2 * x.z);
  vec3 gf = 2.0 * (3.0 * r2 * gr * Q - r2 * r * gQ) / (Q * Q);

  // grad(l.p), l.p = -(N/S + z p_z / r) with N = r A + a B, S = r^2 + a^2,
  // A = x p_x + y p_y, B = y p_x - x p_y (the minus: outgoing form).
  float A = x.x * p.x + x.y * p.y;
  float B = x.y * p.x - x.x * p.y;
  float N = r * A + a * B;
  float S = r2 + a2;
  vec3 gN = gr * A + vec3(r * p.x - a * p.y, r * p.y + a * p.x, 0.0);
  vec3 gNS = (gN * S - N * 2.0 * r * gr) / (S * S);
  vec3 gZ = vec3(0.0, 0.0, p.z / r) - (x.z * p.z / r2) * gr;
  vec3 glp = -(gNS + gZ);

  dp = 0.5 * s * s * gf + f * s * glp;
}

void rk4Step(inout vec3 x, inout vec3 p, float h) {
  vec3 k1x, k1p, k2x, k2p, k3x, k3p, k4x, k4p;
  geodesicRHS(x, p, k1x, k1p);
  geodesicRHS(x + 0.5 * h * k1x, p + 0.5 * h * k1p, k2x, k2p);
  geodesicRHS(x + 0.5 * h * k2x, p + 0.5 * h * k2p, k3x, k3p);
  geodesicRHS(x + h * k3x, p + h * k3p, k4x, k4p);
  x += (h / 6.0) * (k1x + 2.0 * k2x + 2.0 * k3x + k4x);
  p += (h / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);
}

// Lower a contravariant 4-vector with the metric at x: p_mu = g_mu nu k^nu.
vec4 lowerIndex(vec3 x, vec4 k) {
  float r = ksRadius(x);
  float f;
  vec3 l;
  ksFields(x, r, f, l);
  float lk = k.x + dot(l, k.yzw);  // l_mu k^mu with l_t = 1
  return vec4(-k.x, k.yzw) + f * lk * vec4(1.0, l);
}

// ------------------------------------------------------------ disk shading
float smoothstepV1(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

// Exact redshift g = (frequency at camera) / (frequency emitted) for gas on a
// circular orbit at radius r in the equatorial plane:
//   g = 1 / ( sqrt(1 - f_cam) * u^t * (1 - Omega xi) )
// u^t: how fast the gas's clock runs vs a distant clock; Omega: its angular
// speed; xi = L_z / E of the photon; sqrt(1 - f_cam) = sqrt(-g_tt) at the
// camera converts "seen from infinity" to "seen by the hovering camera".
// With s = +1 (prograde) or -1 (retrograde):
//   Omega = s / (r^{3/2} + s a),  u^t = (r^{3/2} + s a) / (r^{3/4} sqrt(r^{3/2} - 3 r^{1/2} + 2 s a))
//
// fluidEnergy is u^t (1 - Omega xi): the photon's energy measured by the gas,
// for a photon with energy 1 at infinity.
float fluidEnergy(float r, float xi) {
  float s = uOrbitSign;
  float as = s * uSpin;
  float r32 = r * sqrt(r);
  float omega = s / (r32 + as);
  float ut = (r32 + as) / (sqrt(r32) * sqrt(max(r32 - 3.0 * sqrt(r) + 2.0 * as, 1.0e-6)));
  return ut * max(1.0 - omega * xi, 1.0e-4);
}

float diskRedshift(float r, float xi) {
  return 1.0 / (sqrt(1.0 - uFCam) * fluidEnergy(r, xi));
}

float diskTexture(vec3 pos, float radius) {
  if (uTextureStrength <= 0.0) return 1.0;
  float azimuth = atan(pos.y, pos.x);
  float bands = sin(9.0 * azimuth + 0.75 * radius) + 0.55 * sin(17.0 * azimuth - 1.15 * radius);
  return clamp(1.0 + uTextureStrength * bands, 0.65, 1.35);
}

// Physical shading. Each ring of the disk is a blackbody at the Novikov–Thorne
// temperature T(r) (sigma T^4 = Page–Thorne flux). Seen with redshift g, a
// blackbody at T looks exactly like a blackbody at g T, so the pixel is the
// colour and brightness of a blackbody at T_obs = g T: no separate g^3 or g^4
// factor is needed. Temperatures use a fixed scale T_ref (peak of a
// non-spinning disk at the same accretion rate), and brightness is relative to
// a blackbody at T_ref, times uPhysExposure.
vec3 shadePhysical(float radius, vec3 pos, float gRaw) {
  float g = clamp(gRaw, 0.02, 20.0);
  float u = (radius - uDiskInner) / (uDiskOuter - uDiskInner);
  float tNorm = texture(uTempTex, vec2(u, 0.5)).r;
  float tObs = g * tNorm * uTRef;
  if (tObs <= 0.0) return vec3(0.0);

  float lt = (log(tObs) / log(10.0) - uBBLogT.x) / (uBBLogT.y - uBBLogT.x);
  if (lt <= 0.0) return vec3(0.0);  // too cool to see
  vec4 bb = texture(uBlackbodyTex, vec2(clamp(lt, 0.0, 1.0), 0.5));
  float luminance = exp((bb.a - uLogYRef) * log(10.0));

  float outerFade = 1.0 - smoothstepV1(uDiskOuter - 3.0, uDiskOuter, radius);
  return uPhysExposure * luminance * outerFade * diskTexture(pos, radius) * bb.rgb;
}

// v1 palette: v1's shade_disk, with g supplied by diskRedshift instead of
// v1's split into gravitational and Doppler factors. Same emissivity, texture,
// colours and g^3 brightness as v1.
vec3 shadeDisk(float radius, vec3 pos, float gRaw) {
  float g = clamp(gRaw, 0.05, 4.0);

  float edge = smoothstepV1(uDiskInner, uDiskInner + 0.8, radius)
             * (1.0 - smoothstepV1(uDiskOuter - 3.0, uDiskOuter, radius));
  float emissivity = pow(uDiskInner / max(radius, uDiskInner), uEmissivityPower);

  float tex = diskTexture(pos, radius);

  float heat = clamp(g * pow(uDiskInner / max(radius, uDiskInner), 0.55), 0.0, 1.6);
  const vec3 warm = vec3(1.0, 0.28, 0.055);
  const vec3 hot = vec3(1.0, 0.86, 0.42);
  const vec3 white = vec3(1.0, 0.97, 0.83);
  vec3 base = mix(warm, hot, clamp((heat - 0.34) / 0.72, 0.0, 1.0));
  base = mix(base, white, clamp((heat - 1.02) / 0.45, 0.0, 1.0));

  float intensity = uExposure * emissivity * edge * g * g * g * tex;
  return base * intensity;
}

// ------------------------------------------------------------- ray tracing
struct RayResult {
  vec3 radiance;
  int status;
  int steps;
  float hDrift;  // |H| at the end; should stay near 0
};

RayResult traceRay(vec3 dirLocal, float pixelAngle) {
  RayResult res;
  res.radiance = vec3(0.0);
  res.steps = 0;

  // Backward ray: past-directed, spatially along the viewing direction.
  vec4 k = -uTetU + dirLocal.x * uTetRight + dirLocal.y * uTetUp + dirLocal.z * uTetForward;
  vec4 pCov = lowerIndex(uCamPos, k);
  pCov /= pCov.x;  // normalise so p_t = +1

  vec3 x = uCamPos;
  vec3 p = pCov.yzw;
  float r = length(x);

  // Thick disk: light gathered so far, and the fraction of what lies behind
  // that still gets through (transmittance). xi = L_z / E is conserved.
  bool thick = uShowDisk && uDiskModel == 1;
  float xi = -(x.x * p.y - x.y * p.x);
  vec3 gathered = vec3(0.0);
  float transmit = 1.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    if (i >= uMaxSteps) break;
    res.steps = i + 1;

    r = ksRadius(x);
    float h = uStepScale * r;
    if (thick) {
      // Take small steps inside the gas so its vertical profile is resolved:
      // H / 4 for full frames (uStepScale 0.01), H while dragging (0.04).
      float cylR = sqrt(max(r * r - x.z * x.z, 0.0));
      float scaleH = uDiskAspect * max(cylR, uDiskInner);
      if (abs(x.z) < 5.0 * scaleH && cylR < uDiskOuter + 1.0) h = min(h, 25.0 * uStepScale * scaleH);
    }
    vec3 x1 = x, p1 = p;
    rk4Step(x1, p1, h);

    // 1a. Thick disk: emission and absorption along this step, at its midpoint.
    // Gas on circular orbits about the spin axis, at cylindrical radius R, with
    // density falling off as exp(-z^2 / 2H^2). Each step of optical depth dtau
    // adds (1 - e^-dtau) of the local blackbody (seen at temperature g T) and
    // dims everything behind it by e^-dtau. Optical depth is counted in the
    // gas's own frame: proper length = (photon energy seen by gas) * dlambda.
    if (thick) {
      vec3 xm = 0.5 * (x + x1);
      float rm = ksRadius(xm);
      float cylR = sqrt(max(rm * rm - xm.z * xm.z, 0.0));
      float scaleH = uDiskAspect * cylR;
      if (cylR > uDiskInner && cylR < uDiskOuter && abs(xm.z) < 5.0 * scaleH) {
        float zh = xm.z / scaleH;
        float edge = smoothstepV1(uDiskInner, uDiskInner + 0.3, cylR)
                   * (1.0 - smoothstepV1(uDiskOuter - 3.0, uDiskOuter, cylR));
        float alpha = uDiskTau * exp(-0.5 * zh * zh) / (2.5066283 * scaleH) * edge;
        float energy = fluidEnergy(cylR, xi);
        float dtau = alpha * energy * h;
        float g = 1.0 / (sqrt(1.0 - uFCam) * energy);
        vec3 source = uShading == 1 ? shadeDisk(cylR, xm, g) : shadePhysical(cylR, xm, g);
        float absorbed = exp(-dtau);
        gathered += transmit * (1.0 - absorbed) * source;
        transmit *= absorbed;
        if (transmit < 0.003) {
          res.status = DISK_HIT;
          res.radiance = gathered;
          res.hDrift = abs(hamiltonian(x1, p1));
          return res;
        }
      }
    }

    // 1b. Thin disk: crossed the plane z = 0 during this step?
    if (uShowDisk && !thick && x.z * x1.z <= 0.0 && x.z != x1.z) {
      float t = x.z / (x.z - x1.z);
      vec3 xh = mix(x, x1, t);
      vec3 ph = mix(p, p1, t);
      float rd = sqrt(max(dot(xh.xy, xh.xy) - uSpin * uSpin, 0.0));
      if (rd >= uDiskInner && rd <= uDiskOuter && rd > uHorizon) {
        // Photon's angular momentum about the spin axis: L_z = x p_y - y p_x
        // for the real photon, which is minus the backward ray's.
        float xi = -(xh.x * ph.y - xh.y * ph.x);
        res.status = DISK_HIT;
        float g = diskRedshift(rd, xi);
        res.radiance = uShading == 1 ? shadeDisk(rd, xh, g) : shadePhysical(rd, xh, g);
        res.hDrift = abs(hamiltonian(xh, ph));
        return res;
      }
    }

    float r1 = ksRadius(x1);

    // 2. Fell through the horizon?
    if (r1 < uHorizon * 1.01) {
      res.status = transmit < 0.5 ? DISK_HIT : CAPTURED;
      res.radiance = gathered;
      res.hDrift = abs(hamiltonian(x, p));
      return res;
    }

    // 3. Escaped to the sky? (Far away and moving outwards.) Far out f is
    // small, so p alone tells the direction of motion; the exact velocity
    // dx/dlambda is used for the sky lookup.
    if (r1 > uBackgroundRadius && dot(x1, p1) > 0.0) {
      vec3 vel, dummy;
      geodesicRHS(x1, p1, vel, dummy);
      res.status = transmit < 0.5 ? DISK_HIT : BACKGROUND;
      res.radiance = gathered + transmit * sampleBackground(vel, pixelAngle);
      res.hDrift = abs(hamiltonian(x1, p1));
      return res;
    }

    x = x1;
    p = p1;
  }

  // 4. Ran out of steps: a ray circling close to the photon orbit.
  vec3 v, dummy;
  geodesicRHS(x, p, v, dummy);
  res.status = UNFINISHED;
  res.radiance = gathered + transmit * sampleBackground(v, pixelAngle) * 0.35;
  res.hDrift = abs(hamiltonian(x, p));
  return res;
}

// ------------------------------------------------------------ debug colours
vec3 outcomeColour(int status) {
  if (status == DISK_HIT) return vec3(0.95, 0.55, 0.15);
  if (status == CAPTURED) return vec3(0.0);
  if (status == BACKGROUND) return vec3(0.10, 0.18, 0.40);
  return vec3(1.0, 0.0, 1.0);  // UNFINISHED
}

// Blue (low) -> yellow -> red (high) for the heat-map debug views.
vec3 heatColour(float t) {
  t = clamp(t, 0.0, 1.0);
  return mix(mix(vec3(0.05, 0.10, 0.45), vec3(1.0, 0.85, 0.2), smoothstep(0.0, 0.6, t)),
             vec3(0.85, 0.05, 0.05), smoothstep(0.6, 1.0, t));
}

void main() {
  // Pinhole camera, as v1's make_camera_rays (FOV is horizontal). uJitter is
  // where in the pixel the ray goes: (0.5, 0.5) is the centre, as in v1 with
  // one sample; progressive rendering moves it around to smooth edges.
  vec2 pixel = floor(gl_FragCoord.xy) + uJitter;
  vec2 ndc = pixel / uResolution * 2.0 - 1.0;
  float aspect = uResolution.x / uResolution.y;
  vec3 dirLocal = normalize(vec3(ndc.x * uTanHalfFov, ndc.y * uTanHalfFov / aspect, 1.0));

  float pixelAngle = 2.0 * uTanHalfFov / uResolution.x;
  RayResult res = traceRay(dirLocal, pixelAngle);

  vec3 colour;
  if (uDebugView == 1) {
    colour = outcomeColour(res.status);
  } else if (uDebugView == 2) {
    colour = heatColour(float(res.steps) / float(uMaxSteps));
  } else if (uDebugView == 3) {
    // log10 |H|: -8 or better = blue, -2 or worse = red.
    colour = heatColour((log(max(res.hDrift, 1.0e-12)) / log(10.0) + 8.0) / 6.0);
  } else {
    // Linear radiance; tone mapping and bloom happen in display.frag.
    colour = res.radiance;
  }

  // Half floats overflow to infinity above 65504 (and 0 * inf = NaN in the
  // blend below), so cap the radiance well below that.
  colour = min(colour, vec3(30000.0));

  // Progressive rendering: running average with the previous image.
  if (uBlend >= 1.0) {
    outColor = vec4(colour, 1.0);
  } else {
    vec4 previous = texelFetch(uPrev, ivec2(gl_FragCoord.xy), 0);
    outColor = mix(previous, vec4(colour, 1.0), uBlend);
  }
}
`,Et=2,Dt=.998,F={spin:0,stepScaleFull:.01,stepScalePreview:.04,maxStepsFull:6e3,maxStepsPreview:1500,backgroundRadius:90,showDisk:!0,prograde:!0,diskOuter:32,diskModel:0,diskAspect:.08,diskTau:3,shading:0,tRef:4e3,brightness:1,physExposure:1,emissivityPower:2.25,textureStrength:.11,exposure:4,bloom:.35,samples:16},n={...F},Mt=150,It={0:"",1:`orange disk · black captured
blue sky · magenta unfinished`,2:"steps per ray: blue few → red many",3:`log10 |H| at the end of each ray:
blue ≤ 1e-8 → red ≥ 1e-2 (should be 0)`},I=new URLSearchParams(location.search),Y=Number(I.get("w"))||0,fe=Number(I.get("h"))||0;function He(e){const t=document.getElementById("error");t.textContent=e,t.hidden=!1,console.error(e)}function ze(e,t){let r=1,o=0;for(let i=e;i>0;i=Math.floor(i/t))r/=t,o+=r*(i%t);return o}function _t(){const e=u=>document.getElementById(u),t=e("view"),r=e("overlay"),o=e("hud"),i=e("panel"),s=e("readout"),c=e("spin"),l=e("spin-value"),m=e("show-disk"),f=e("show-shadow"),h=e("view-mode"),g=e("legend"),T=e("orbit-dir"),k=e("shading"),S=e("disk-model"),N=e("aspect"),ne=e("aspect-value"),Be=e("aspect-row"),ie=e("tau"),Oe=e("tau-value"),Ne=e("tau-row"),oe=e("tpeak"),Xe=e("tpeak-value"),qe=e("tpeak-row"),re=e("bright"),Ge=e("bright-value"),ae=e("bloom"),$e=e("bloom-value"),X=e("samples"),Ve=e("save-png"),q=e("copy-link"),me=I.has("clean");if(me&&(o.hidden=i.hidden=!0),Y&&fe)for(const u of[t,r])u.style.width=`${Y}px`,u.style.height=`${fe}px`;const a=t.getContext("webgl2",{antialias:!1,alpha:!1,preserveDrawingBuffer:!0});if(!a){He("WebGL2 is not available in this browser.");return}const z=r.getContext("2d"),A=new wt(a),ge=j(a,Z,St),d=J(a,ge,["uResolution","uCamPos","uTanHalfFov","uTetU","uTetRight","uTetUp","uTetForward","uFCam","uSpin","uHorizon","uStepScale","uMaxSteps","uBackgroundRadius","uShowDisk","uDiskInner","uDiskOuter","uOrbitSign","uDiskModel","uDiskAspect","uDiskTau","uShading","uEmissivityPower","uTextureStrength","uExposure","uPhysExposure","uDebugView","uTempTex","uBlackbodyTex","uBBLogT","uTRef","uLogYRef","uJitter","uPrev","uBlend"]),Ke=a.createVertexArray();function xe(){const u=a.createTexture();return a.bindTexture(a.TEXTURE_2D,u),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),u}const G=ut(),We=xe();a.texImage2D(a.TEXTURE_2D,0,a.RGBA16F,G.size,1,0,a.RGBA,a.FLOAT,G.data);const ve=xe();let L={key:"",rIn:6,rPeak:6,tPeakRatio:1,efficiency:0};function Qe(){const u=`${n.spin}|${n.prograde}`;if(u===L.key)return;const p=mt(n.spin,n.prograde,n.diskOuter);a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,ve),a.texImage2D(a.TEXTURE_2D,0,a.R16F,p.table.length,1,0,a.RED,a.FLOAT,p.table),L={key:u,rIn:te(n.spin,n.prograde),rPeak:p.rPeak,tPeakRatio:p.tPeakRatio,efficiency:ft(n.spin,n.prograde)}}let se={t:0,value:0};function Ye(){return se.t!==n.tRef&&(se={t:n.tRef,value:lt(n.tRef)}),se.value}const v=new ee;let R=0,U=!1;const E=u=>I.has(u)?Number(I.get(u)):void 0;n.spin=Math.min(Dt,Math.max(0,E("spin")??n.spin)),v.inclinationDeg=E("inc")??v.inclinationDeg,v.azimuthDeg=E("az")??v.azimuthDeg,v.radius=E("r")??v.radius,v.orbit(0,0),v.zoom(1),n.showDisk=!I.has("nodisk"),n.prograde=!I.has("retro"),n.shading=I.get("shading")==="v1"?1:0,n.diskModel=I.has("thick")?1:0,n.diskAspect=Math.min(.3,Math.max(.02,E("hr")??n.diskAspect)),n.diskTau=Math.min(31.6,Math.max(.1,E("tau")??n.diskTau)),n.tRef=E("tref")??n.tRef,n.brightness=E("bright")??n.brightness,n.bloom=E("bloom")??n.bloom,n.samples=Math.max(1,Math.round(E("samples")??n.samples)),n.textureStrength=E("tex")??n.textureStrength,U=I.has("shadow"),R=Math.min(3,Math.max(0,E("view")??0));function $(){const u=new URLSearchParams;for(const M of["w","h","clean"])I.has(M)&&u.set(M,I.get(M));const p=ee.DEFAULTS;n.spin!==F.spin&&u.set("spin",n.spin.toFixed(3)),v.inclinationDeg!==p.inclinationDeg&&u.set("inc",v.inclinationDeg.toFixed(1)),v.azimuthDeg!==p.azimuthDeg&&u.set("az",v.azimuthDeg.toFixed(1)),v.radius!==p.radius&&u.set("r",v.radius.toFixed(1)),n.showDisk||u.set("nodisk",""),n.prograde||u.set("retro",""),n.diskModel===1&&u.set("thick",""),n.diskAspect!==F.diskAspect&&u.set("hr",n.diskAspect.toFixed(2)),n.diskTau!==F.diskTau&&u.set("tau",n.diskTau.toPrecision(3)),n.shading===1&&u.set("shading","v1"),n.tRef!==F.tRef&&u.set("tref",String(n.tRef)),n.brightness!==F.brightness&&u.set("bright",n.brightness.toFixed(3)),n.bloom!==F.bloom&&u.set("bloom",String(n.bloom)),n.samples!==F.samples&&u.set("samples",String(n.samples)),n.textureStrength!==F.textureStrength&&u.set("tex",String(n.textureStrength)),U&&u.set("shadow",""),R&&u.set("view",String(R));const b=u.toString().replace(/=(?=&|$)/g,"");history.replaceState(null,"",b?`?${b}`:location.pathname)}let B=!1,be=0,V=!1,P=!1,D=0,K=0;const Te=()=>{B=!0,be=performance.now(),V=!0,D=0},O=()=>{D=0,B&&(V=!0)};function ue(){c.value=String(n.spin),l.textContent=n.spin.toFixed(3),m.checked=n.showDisk,f.checked=U,h.value=String(R),g.textContent=It[R],T.value=n.prograde?"pro":"retro",k.value=String(n.shading),S.value=String(n.diskModel),N.value=String(n.diskAspect),ne.textContent=n.diskAspect.toFixed(2),ie.value=String(Math.log10(n.diskTau)),Oe.textContent=n.diskTau<10?n.diskTau.toFixed(1):n.diskTau.toFixed(0),Be.hidden=Ne.hidden=n.diskModel!==1,oe.value=String(n.tRef),Xe.textContent=`${n.tRef} K`,qe.hidden=n.shading!==0,re.value=String(Math.log10(n.brightness)),Ge.textContent=`×${n.brightness.toFixed(2)}`,ae.value=String(n.bloom),$e.textContent=n.bloom.toFixed(2),[...X.options].some(u=>u.value===String(n.samples))||X.add(new Option(String(n.samples),String(n.samples))),X.value=String(n.samples)}ue(),ht(t,v,Te);const w=(u,p,b)=>{u.addEventListener(u instanceof HTMLSelectElement||u.type==="checkbox"?"change":"input",()=>{p(),ue(),b==="touch"?Te():b==="restart"?O():P=!0,b!=="touch"&&$()})};w(c,()=>n.spin=Number(c.value),"touch"),w(m,()=>n.showDisk=m.checked,"restart"),w(f,()=>U=f.checked,"present"),w(T,()=>n.prograde=T.value==="pro","restart"),w(S,()=>n.diskModel=S.value==="1"?1:0,"restart"),w(N,()=>n.diskAspect=Number(N.value),"touch"),w(ie,()=>n.diskTau=Math.pow(10,Number(ie.value)),"touch"),w(k,()=>n.shading=k.value==="1"?1:0,"restart"),w(oe,()=>n.tRef=Number(oe.value),"touch"),w(re,()=>n.brightness=Math.pow(10,Number(re.value)),"touch"),w(ae,()=>n.bloom=Number(ae.value),"present"),w(X,()=>n.samples=Number(X.value),"present"),w(h,()=>R=Number(h.value),"restart"),window.addEventListener("keydown",u=>{if(u.target instanceof HTMLInputElement||u.target instanceof HTMLSelectElement)return;const p=u.key.toLowerCase();if(p==="d")R=(R+1)%4,O();else if(p==="k")n.showDisk=!n.showDisk,O();else if(p==="t")n.diskModel=n.diskModel===1?0:1,O();else if(p==="b")U=!U,P=!0;else if(p==="h"&&!me){o.hidden=i.hidden=!i.hidden;return}else return;ue(),$()}),Ve.addEventListener("click",()=>{const u=document.createElement("canvas");u.width=t.width,u.height=t.height;const p=u.getContext("2d");p.drawImage(t,0,0),p.drawImage(r,0,0),u.toBlob(b=>{if(!b)return;const M=document.createElement("a");M.href=URL.createObjectURL(b),M.download=`black-hole-a${n.spin.toFixed(3)}-i${v.inclinationDeg.toFixed(0)}.png`,M.click(),setTimeout(()=>URL.revokeObjectURL(M.href),1e3)},"image/png")}),q.addEventListener("click",async()=>{$();const u=q.textContent;try{await navigator.clipboard.writeText(location.href),q.textContent="Copied"}catch{q.textContent="Copy failed: use the address bar"}setTimeout(()=>q.textContent=u,1500)});function je(){const u=Y?1:Math.min(window.devicePixelRatio||1,Et),p=Y||Math.round(t.clientWidth*u),b=fe||Math.round(t.clientHeight*u);(t.width!==p||t.height!==b)&&(t.width=r.width=p,t.height=r.height=b),A.resize(p,b)&&O()}function ke(u,p,b,M){const _=v.basis(),C=bt(_.position,_.forward,_.right,_.up,n.spin);Qe(),a.useProgram(ge),a.uniform2f(d.uResolution,u.w,u.h),a.uniform3fv(d.uCamPos,_.position),a.uniform1f(d.uTanHalfFov,_.tanHalfFov),a.uniform4fv(d.uTetU,C.u),a.uniform4fv(d.uTetRight,C.right),a.uniform4fv(d.uTetUp,C.up),a.uniform4fv(d.uTetForward,C.forward),a.uniform1f(d.uFCam,C.fCam),a.uniform1f(d.uSpin,n.spin),a.uniform1f(d.uHorizon,Pe(n.spin)),a.uniform1f(d.uStepScale,p?n.stepScaleFull:n.stepScalePreview),a.uniform1i(d.uMaxSteps,p?n.maxStepsFull:n.maxStepsPreview),a.uniform1f(d.uBackgroundRadius,n.backgroundRadius),a.uniform1i(d.uShowDisk,n.showDisk?1:0),a.uniform1f(d.uDiskInner,L.rIn),a.uniform1f(d.uDiskOuter,n.diskOuter),a.uniform1f(d.uOrbitSign,n.prograde?1:-1),a.uniform1i(d.uShading,n.shading),a.uniform1i(d.uDiskModel,n.diskModel),a.uniform1f(d.uDiskAspect,n.diskAspect),a.uniform1f(d.uDiskTau,n.diskTau),a.uniform1f(d.uEmissivityPower,n.emissivityPower),a.uniform1f(d.uTextureStrength,n.textureStrength),a.uniform1f(d.uExposure,n.exposure*n.brightness),a.uniform1f(d.uPhysExposure,n.physExposure*n.brightness),a.uniform1i(d.uDebugView,R),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,ve),a.uniform1i(d.uTempTex,0),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,We),a.uniform1i(d.uBlackbodyTex,1),a.uniform2f(d.uBBLogT,G.log10TMin,G.log10TMax),a.uniform1f(d.uTRef,n.tRef),a.uniform1f(d.uLogYRef,Ye()),a.uniform1i(d.uPrev,pe),a.uniform2f(d.uJitter,b[0],b[1]),a.uniform1f(d.uBlend,M),a.bindVertexArray(Ke),a.drawArrays(a.TRIANGLES,0,3)}function W(){if(z.clearRect(0,0,r.width,r.height),!U)return;const u=v.basis().tanHalfFov,p=r.width,b=r.height,M=p/b,_=v.radius,C=Tt(n.spin,v.inclinationDeg*Math.PI/180);z.beginPath(),C.forEach(([Re,we],Ze)=>{const le=Math.hypot(Re,we),ce=Math.min(1,le*Math.sqrt(1-2/_)/_),Se=ce/Math.sqrt(1-ce*ce),et=Se*Re/le,tt=Se*we/le,Ee=et/u*.5*p+.5*p,De=.5*b-tt*M/u*.5*b;Ze===0?z.moveTo(Ee,De):z.lineTo(Ee,De)}),z.strokeStyle="rgba(80, 220, 255, 0.95)",z.lineWidth=Math.max(1,p/800),z.stroke()}function Je(){let u;B?u="preview (half resolution)":D<n.samples?u=`refining: sample ${D}/${n.samples}`:u=`done: ${n.samples} sample${n.samples>1?"s":""}/pixel`,s.textContent=`spin a = ${n.spin.toFixed(3)} · horizon r+ = ${Pe(n.spin).toFixed(3)} M
${n.diskModel===1?`thick disk (H/R ${n.diskAspect.toFixed(2)}, τ ${n.diskTau.toPrecision(2)})`:"thin disk"} ${n.prograde?"prograde":"retrograde"} · ISCO ${L.rIn.toFixed(3)} M · hottest at ${L.rPeak.toFixed(2)} M
`+(n.shading===0?`peak temperature ${Math.round(L.tPeakRatio*n.tRef)} K (before redshift)
`:"")+`efficiency ${(100*L.efficiency).toFixed(1)}% of rest mass
camera r = ${v.radius.toFixed(1)} M · inclination ${v.inclinationDeg.toFixed(1)}° · azimuth ${v.azimuthDeg.toFixed(1)}°
${t.width}×${t.height} px · ${u}`+(K>0?` · ${K.toFixed(0)} ms/sample`:"")}function ye(u){if(je(),B&&u-be>Mt&&(B=!1,D=0,$()),B)V?(ke(A.beginPreview(),!1,[.5,.5],1),A.present(!0,R,n.bloom),W(),V=P=!1):P&&(A.present(!0,R,n.bloom),W(),P=!1);else if(D<n.samples){const p=D===0?[.5,.5]:[ze(D,2),ze(D,3)],b=performance.now();ke(A.beginSample(),!0,p,1/(D+1)),A.endSample(),A.present(!1,R,n.bloom),W(),a.finish(),K=performance.now()-b,D++,P=!1}else P&&(A.present(!1,R,n.bloom),W(),P=!1);Je(),requestAnimationFrame(ye)}Object.assign(window,{bh:{camera:v,params:n,samplesDone:()=>D,sampleMs:()=>K,restart:O}}),requestAnimationFrame(ye)}try{_t()}catch(e){He(e instanceof Error?e.message:String(e))}
