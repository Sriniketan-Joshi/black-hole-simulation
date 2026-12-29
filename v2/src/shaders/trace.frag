#version 300 es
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
