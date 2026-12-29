import { buildBlackbodyTable, log10Luminance } from './blackbody';
import { OrbitCamera } from './camera';
import { attachOrbitControls } from './controls';
import { efficiency, iscoRadius, temperatureProfile } from './disk';
import { createProgram, uniformLocations } from './gl';
import { bardeenShadow, cameraTetrad, horizonRadius } from './kerr';
import { PREV_TEXTURE_UNIT, Renderer, type Target } from './renderer';
import vertexSrc from './shaders/fullscreen.vert?raw';
import fragmentSrc from './shaders/trace.frag?raw';

const MAX_PIXEL_RATIO = 2;
const MAX_SPIN = 0.998;

/** Physics and image settings. Disk/image defaults are v1's RenderConfig defaults. */
const DEFAULTS = {
  spin: 0,
  // Step size is stepScale * r: small near the hole, large far away.
  stepScaleFull: 0.01, // used once the camera is still
  stepScalePreview: 0.04, // coarser while dragging, for smooth interaction
  maxStepsFull: 6000,
  maxStepsPreview: 1500,
  backgroundRadius: 90,
  showDisk: true,
  prograde: true,
  diskOuter: 32,
  diskModel: 0 as 0 | 1, // 0 thin sheet, 1 thick glowing gas
  diskAspect: 0.08, // thick disk: scale height H / R
  diskTau: 3, // thick disk: optical depth straight through // the inner edge is always the ISCO for the current spin
  shading: 0 as 0 | 1, // 0 physical blackbody, 1 v1 palette
  tRef: 4000, // peak temperature of a NON-spinning disk, kelvin (physical shading)
  brightness: 1, // multiplies both exposures below
  physExposure: 1, // physical shading: luminance of a blackbody at tRef is 1 * physExposure
  emissivityPower: 2.25, // v1 palette
  textureStrength: 0.11,
  exposure: 4, // v1 palette (v1's default)
  bloom: 0.35, // bloom strength, 0 = off
  samples: 16, // samples per pixel averaged once the camera is still
};
const params = { ...DEFAULTS };

/** Milliseconds without input before full-quality rendering starts. */
const SETTLE_MS = 150;

const LEGENDS: Record<number, string> = {
  0: '',
  1: 'orange disk · black captured\nblue sky · magenta unfinished',
  2: 'steps per ray: blue few → red many',
  3: 'log10 |H| at the end of each ray:\nblue ≤ 1e-8 → red ≥ 1e-2 (should be 0)',
};

/**
 * URL options. The page keeps the address bar in sync with the view, so a
 * copied link reopens it. The checks in tools/ also use these:
 *   ?w=640&h=400      fixed drawing size in pixels
 *   ?clean            hide the HUD and panel
 *   ?spin=0.9         spin a
 *   ?inc=90&az=-90&r=60   camera inclination, azimuth (degrees), distance
 *   ?nodisk           hide the disk (bare shadow)
 *   ?shadow           draw the exact shadow outline
 *   ?view=1           0 image, 1 outcome, 2 steps, 3 drift in H
 *   ?retro            retrograde disk
 *   ?thick            thick glowing-gas disk; ?hr=0.08 thickness H/R, ?tau=3 opacity
 *   ?shading=v1       v1's colour palette instead of blackbody colours
 *   ?tref=4000        peak temperature of a non-spinning disk, kelvin
 *   ?bright=1         brightness multiplier
 *   ?bloom=0.35       bloom strength (0 = off)
 *   ?samples=16       samples per pixel when still (1 = v1-style single sample)
 *   ?tex=0            texture strength (0 = smooth disk; v1 default 0.11)
 */
const query = new URLSearchParams(location.search);
const fixedWidth = Number(query.get('w')) || 0;
const fixedHeight = Number(query.get('h')) || 0;

function showError(message: string): void {
  const box = document.getElementById('error')!;
  box.textContent = message;
  box.hidden = false;
  console.error(message);
}

/** Halton low-discrepancy sequence: well-spread sub-pixel positions. */
function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}

function main(): void {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const canvas = $<HTMLCanvasElement>('view');
  const overlay = $<HTMLCanvasElement>('overlay');
  const hud = $('hud');
  const panel = $('panel');
  const readout = $('readout');
  const spinInput = $<HTMLInputElement>('spin');
  const spinValue = $('spin-value');
  const diskInput = $<HTMLInputElement>('show-disk');
  const shadowInput = $<HTMLInputElement>('show-shadow');
  const viewSelect = $<HTMLSelectElement>('view-mode');
  const legend = $('legend');
  const orbitSelect = $<HTMLSelectElement>('orbit-dir');
  const shadingSelect = $<HTMLSelectElement>('shading');
  const modelSelect = $<HTMLSelectElement>('disk-model');
  const aspectInput = $<HTMLInputElement>('aspect');
  const aspectValue = $('aspect-value');
  const aspectRow = $('aspect-row');
  const tauInput = $<HTMLInputElement>('tau');
  const tauValue = $('tau-value');
  const tauRow = $('tau-row');
  const tPeakInput = $<HTMLInputElement>('tpeak');
  const tPeakValue = $('tpeak-value');
  const tPeakRow = $('tpeak-row');
  const brightInput = $<HTMLInputElement>('bright');
  const brightValue = $('bright-value');
  const bloomInput = $<HTMLInputElement>('bloom');
  const bloomValue = $('bloom-value');
  const samplesSelect = $<HTMLSelectElement>('samples');
  const saveButton = $<HTMLButtonElement>('save-png');
  const linkButton = $<HTMLButtonElement>('copy-link');

  const clean = query.has('clean');
  if (clean) hud.hidden = panel.hidden = true;
  if (fixedWidth && fixedHeight) {
    for (const c of [canvas, overlay]) {
      c.style.width = `${fixedWidth}px`;
      c.style.height = `${fixedHeight}px`;
    }
  }

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) {
    showError('WebGL2 is not available in this browser.');
    return;
  }
  const ctx2d = overlay.getContext('2d')!;
  const renderer = new Renderer(gl);

  const program = createProgram(gl, vertexSrc, fragmentSrc);
  const u = uniformLocations(gl, program, [
    'uResolution', 'uCamPos', 'uTanHalfFov', 'uTetU', 'uTetRight', 'uTetUp', 'uTetForward', 'uFCam',
    'uSpin', 'uHorizon', 'uStepScale', 'uMaxSteps', 'uBackgroundRadius',
    'uShowDisk', 'uDiskInner', 'uDiskOuter', 'uOrbitSign', 'uDiskModel', 'uDiskAspect', 'uDiskTau', 'uShading', 'uEmissivityPower',
    'uTextureStrength', 'uExposure', 'uPhysExposure', 'uDebugView',
    'uTempTex', 'uBlackbodyTex', 'uBBLogT', 'uTRef', 'uLogYRef',
    'uJitter', 'uPrev', 'uBlend',
  ] as const);
  const traceVao = gl.createVertexArray();

  // ---- lookup textures for physical shading (N x 1, linearly filtered)
  function makeTexture(): WebGLTexture {
    const tex = gl!.createTexture()!;
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    return tex;
  }
  const blackbody = buildBlackbodyTable();
  const bbTex = makeTexture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, blackbody.size, 1, 0, gl.RGBA, gl.FLOAT, blackbody.data);
  const tempTex = makeTexture();

  // Disk state that depends on spin and orbit direction; rebuilt on change.
  let disk = { key: '', rIn: 6, rPeak: 6, tPeakRatio: 1, efficiency: 0 };
  function updateDisk(): void {
    const key = `${params.spin}|${params.prograde}`;
    if (key === disk.key) return;
    const prof = temperatureProfile(params.spin, params.prograde, params.diskOuter);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, tempTex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R16F, prof.table.length, 1, 0, gl!.RED, gl!.FLOAT, prof.table);
    disk = {
      key,
      rIn: iscoRadius(params.spin, params.prograde),
      rPeak: prof.rPeak,
      tPeakRatio: prof.tPeakRatio,
      efficiency: efficiency(params.spin, params.prograde),
    };
  }
  let logYRef = { t: 0, value: 0 };
  function logLuminanceAtRef(): number {
    if (logYRef.t !== params.tRef) logYRef = { t: params.tRef, value: log10Luminance(params.tRef) };
    return logYRef.value;
  }

  const camera = new OrbitCamera();
  let viewMode = 0;
  let showShadow = false;

  // ---- initial state from the URL
  const num = (key: string) => (query.has(key) ? Number(query.get(key)) : undefined);
  params.spin = Math.min(MAX_SPIN, Math.max(0, num('spin') ?? params.spin));
  camera.inclinationDeg = num('inc') ?? camera.inclinationDeg;
  camera.azimuthDeg = num('az') ?? camera.azimuthDeg;
  camera.radius = num('r') ?? camera.radius;
  camera.orbit(0, 0); // clamp
  camera.zoom(1); // clamp
  params.showDisk = !query.has('nodisk');
  params.prograde = !query.has('retro');
  params.shading = query.get('shading') === 'v1' ? 1 : 0;
  params.diskModel = query.has('thick') ? 1 : 0;
  params.diskAspect = Math.min(0.3, Math.max(0.02, num('hr') ?? params.diskAspect));
  params.diskTau = Math.min(31.6, Math.max(0.1, num('tau') ?? params.diskTau));
  params.tRef = num('tref') ?? params.tRef;
  params.brightness = num('bright') ?? params.brightness;
  params.bloom = num('bloom') ?? params.bloom;
  params.samples = Math.max(1, Math.round(num('samples') ?? params.samples));
  params.textureStrength = num('tex') ?? params.textureStrength;
  showShadow = query.has('shadow');
  viewMode = Math.min(3, Math.max(0, num('view') ?? 0));

  /** Write the current view into the address bar (without reloading). */
  function writeUrl(): void {
    const q = new URLSearchParams();
    for (const key of ['w', 'h', 'clean']) if (query.has(key)) q.set(key, query.get(key)!);
    const d = OrbitCamera.DEFAULTS;
    if (params.spin !== DEFAULTS.spin) q.set('spin', params.spin.toFixed(3));
    if (camera.inclinationDeg !== d.inclinationDeg) q.set('inc', camera.inclinationDeg.toFixed(1));
    if (camera.azimuthDeg !== d.azimuthDeg) q.set('az', camera.azimuthDeg.toFixed(1));
    if (camera.radius !== d.radius) q.set('r', camera.radius.toFixed(1));
    if (!params.showDisk) q.set('nodisk', '');
    if (!params.prograde) q.set('retro', '');
    if (params.diskModel === 1) q.set('thick', '');
    if (params.diskAspect !== DEFAULTS.diskAspect) q.set('hr', params.diskAspect.toFixed(2));
    if (params.diskTau !== DEFAULTS.diskTau) q.set('tau', params.diskTau.toPrecision(3));
    if (params.shading === 1) q.set('shading', 'v1');
    if (params.tRef !== DEFAULTS.tRef) q.set('tref', String(params.tRef));
    if (params.brightness !== DEFAULTS.brightness) q.set('bright', params.brightness.toFixed(3));
    if (params.bloom !== DEFAULTS.bloom) q.set('bloom', String(params.bloom));
    if (params.samples !== DEFAULTS.samples) q.set('samples', String(params.samples));
    if (params.textureStrength !== DEFAULTS.textureStrength) q.set('tex', String(params.textureStrength));
    if (showShadow) q.set('shadow', '');
    if (viewMode) q.set('view', String(viewMode));
    const s = q.toString().replace(/=(?=&|$)/g, '');
    history.replaceState(null, '', s ? `?${s}` : location.pathname);
  }

  // ---- render state
  // While the user interacts, cheap half-resolution previews are drawn. Once
  // input stops for SETTLE_MS, full-resolution samples are traced one per
  // frame and averaged, until params.samples is reached; then the page idles.
  let interacting = false;
  let lastInput = 0;
  let previewDirty = false;
  let presentDirty = false;
  let samplesDone = 0;
  let sampleMs = 0;

  /** Continuous input (dragging, sliders): preview now, refine afterwards. */
  const touched = () => {
    interacting = true;
    lastInput = performance.now();
    previewDirty = true;
    samplesDone = 0;
  };
  /** A one-off change (toggle, menu): restart full-quality rendering. */
  const restart = () => {
    samplesDone = 0;
    if (interacting) previewDirty = true;
  };

  function syncPanel(): void {
    spinInput.value = String(params.spin);
    spinValue.textContent = params.spin.toFixed(3);
    diskInput.checked = params.showDisk;
    shadowInput.checked = showShadow;
    viewSelect.value = String(viewMode);
    legend.textContent = LEGENDS[viewMode];
    orbitSelect.value = params.prograde ? 'pro' : 'retro';
    shadingSelect.value = String(params.shading);
    modelSelect.value = String(params.diskModel);
    aspectInput.value = String(params.diskAspect);
    aspectValue.textContent = params.diskAspect.toFixed(2);
    tauInput.value = String(Math.log10(params.diskTau));
    tauValue.textContent = params.diskTau < 10 ? params.diskTau.toFixed(1) : params.diskTau.toFixed(0);
    aspectRow.hidden = tauRow.hidden = params.diskModel !== 1;
    tPeakInput.value = String(params.tRef);
    tPeakValue.textContent = `${params.tRef} K`;
    tPeakRow.hidden = params.shading !== 0;
    brightInput.value = String(Math.log10(params.brightness));
    brightValue.textContent = `×${params.brightness.toFixed(2)}`;
    bloomInput.value = String(params.bloom);
    bloomValue.textContent = params.bloom.toFixed(2);
    if (![...samplesSelect.options].some((o) => o.value === String(params.samples))) {
      samplesSelect.add(new Option(String(params.samples), String(params.samples)));
    }
    samplesSelect.value = String(params.samples);
  }
  syncPanel();

  attachOrbitControls(canvas, camera, touched);

  const onInput = (el: HTMLElement, apply: () => void, kind: 'touch' | 'restart' | 'present') => {
    el.addEventListener(el instanceof HTMLSelectElement || (el as HTMLInputElement).type === 'checkbox' ? 'change' : 'input', () => {
      apply();
      syncPanel();
      if (kind === 'touch') touched();
      else if (kind === 'restart') restart();
      else presentDirty = true;
      if (kind !== 'touch') writeUrl();
    });
  };
  onInput(spinInput, () => (params.spin = Number(spinInput.value)), 'touch');
  onInput(diskInput, () => (params.showDisk = diskInput.checked), 'restart');
  onInput(shadowInput, () => (showShadow = shadowInput.checked), 'present');
  onInput(orbitSelect, () => (params.prograde = orbitSelect.value === 'pro'), 'restart');
  onInput(modelSelect, () => (params.diskModel = modelSelect.value === '1' ? 1 : 0), 'restart');
  onInput(aspectInput, () => (params.diskAspect = Number(aspectInput.value)), 'touch');
  onInput(tauInput, () => (params.diskTau = Math.pow(10, Number(tauInput.value))), 'touch');
  onInput(shadingSelect, () => (params.shading = shadingSelect.value === '1' ? 1 : 0), 'restart');
  onInput(tPeakInput, () => (params.tRef = Number(tPeakInput.value)), 'touch');
  onInput(brightInput, () => (params.brightness = Math.pow(10, Number(brightInput.value))), 'touch');
  onInput(bloomInput, () => (params.bloom = Number(bloomInput.value)), 'present');
  onInput(samplesSelect, () => (params.samples = Number(samplesSelect.value)), 'present');
  onInput(viewSelect, () => (viewMode = Number(viewSelect.value)), 'restart');

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const key = e.key.toLowerCase();
    if (key === 'd') {
      viewMode = (viewMode + 1) % 4;
      restart();
    } else if (key === 'k') {
      params.showDisk = !params.showDisk;
      restart();
    } else if (key === 't') {
      params.diskModel = params.diskModel === 1 ? 0 : 1;
      restart();
    } else if (key === 'b') {
      showShadow = !showShadow;
      presentDirty = true;
    } else if (key === 'h' && !clean) {
      hud.hidden = panel.hidden = !panel.hidden;
      return;
    } else return;
    syncPanel();
    writeUrl();
  });

  saveButton.addEventListener('click', () => {
    // Composite the image and the shadow outline (a separate canvas).
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const c = out.getContext('2d')!;
    c.drawImage(canvas, 0, 0);
    c.drawImage(overlay, 0, 0);
    out.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `black-hole-a${params.spin.toFixed(3)}-i${camera.inclinationDeg.toFixed(0)}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  });

  linkButton.addEventListener('click', async () => {
    writeUrl();
    const label = linkButton.textContent;
    try {
      await navigator.clipboard.writeText(location.href);
      linkButton.textContent = 'Copied';
    } catch {
      linkButton.textContent = 'Copy failed: use the address bar';
    }
    setTimeout(() => (linkButton.textContent = label), 1500);
  });

  function resize(): void {
    const ratio = fixedWidth ? 1 : Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const w = fixedWidth || Math.round(canvas.clientWidth * ratio);
    const h = fixedHeight || Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = overlay.width = w;
      canvas.height = overlay.height = h;
    }
    if (renderer.resize(w, h)) restart();
  }

  /** Draw the trace program into the currently bound target. */
  function trace(target: Target, full: boolean, jitter: [number, number], blend: number): void {
    const b = camera.basis();
    const tet = cameraTetrad(b.position, b.forward, b.right, b.up, params.spin);
    updateDisk();
    gl!.useProgram(program);
    gl!.uniform2f(u.uResolution, target.w, target.h);
    gl!.uniform3fv(u.uCamPos, b.position);
    gl!.uniform1f(u.uTanHalfFov, b.tanHalfFov);
    gl!.uniform4fv(u.uTetU, tet.u);
    gl!.uniform4fv(u.uTetRight, tet.right);
    gl!.uniform4fv(u.uTetUp, tet.up);
    gl!.uniform4fv(u.uTetForward, tet.forward);
    gl!.uniform1f(u.uFCam, tet.fCam);
    gl!.uniform1f(u.uSpin, params.spin);
    gl!.uniform1f(u.uHorizon, horizonRadius(params.spin));
    gl!.uniform1f(u.uStepScale, full ? params.stepScaleFull : params.stepScalePreview);
    gl!.uniform1i(u.uMaxSteps, full ? params.maxStepsFull : params.maxStepsPreview);
    gl!.uniform1f(u.uBackgroundRadius, params.backgroundRadius);
    gl!.uniform1i(u.uShowDisk, params.showDisk ? 1 : 0);
    gl!.uniform1f(u.uDiskInner, disk.rIn);
    gl!.uniform1f(u.uDiskOuter, params.diskOuter);
    gl!.uniform1f(u.uOrbitSign, params.prograde ? 1 : -1);
    gl!.uniform1i(u.uShading, params.shading);
    gl!.uniform1i(u.uDiskModel, params.diskModel);
    gl!.uniform1f(u.uDiskAspect, params.diskAspect);
    gl!.uniform1f(u.uDiskTau, params.diskTau);
    gl!.uniform1f(u.uEmissivityPower, params.emissivityPower);
    gl!.uniform1f(u.uTextureStrength, params.textureStrength);
    gl!.uniform1f(u.uExposure, params.exposure * params.brightness);
    gl!.uniform1f(u.uPhysExposure, params.physExposure * params.brightness);
    gl!.uniform1i(u.uDebugView, viewMode);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, tempTex);
    gl!.uniform1i(u.uTempTex, 0);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, bbTex);
    gl!.uniform1i(u.uBlackbodyTex, 1);
    gl!.uniform2f(u.uBBLogT, blackbody.log10TMin, blackbody.log10TMax);
    gl!.uniform1f(u.uTRef, params.tRef);
    gl!.uniform1f(u.uLogYRef, logLuminanceAtRef());
    gl!.uniform1i(u.uPrev, PREV_TEXTURE_UNIT);
    gl!.uniform2f(u.uJitter, jitter[0], jitter[1]);
    gl!.uniform1f(u.uBlend, blend);
    gl!.bindVertexArray(traceVao);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  /**
   * Bardeen's exact shadow outline, projected onto the screen. (alpha, beta)
   * are impact parameters at infinity; a static camera at distance r sees a
   * ray of impact parameter b at angle psi with sin(psi) = b sqrt(1 - 2/r) / r
   * (exact for spin 0, accurate to order a^2/r^2 otherwise).
   */
  function drawOverlay(): void {
    ctx2d.clearRect(0, 0, overlay.width, overlay.height);
    if (!showShadow) return;
    const tanHalfFov = camera.basis().tanHalfFov;
    const W = overlay.width;
    const H = overlay.height;
    const aspect = W / H;
    const rObs = camera.radius;
    const pts = bardeenShadow(params.spin, (camera.inclinationDeg * Math.PI) / 180);
    ctx2d.beginPath();
    pts.forEach(([al, be], i) => {
      const bImp = Math.hypot(al, be);
      const sinPsi = Math.min(1, (bImp * Math.sqrt(1 - 2 / rObs)) / rObs);
      const tanPsi = sinPsi / Math.sqrt(1 - sinPsi * sinPsi);
      const sx = (tanPsi * al) / bImp;
      const sy = (tanPsi * be) / bImp;
      const px = (sx / tanHalfFov) * 0.5 * W + 0.5 * W;
      const py = 0.5 * H - (sy * aspect / tanHalfFov) * 0.5 * H;
      if (i === 0) ctx2d.moveTo(px, py);
      else ctx2d.lineTo(px, py);
    });
    ctx2d.strokeStyle = 'rgba(80, 220, 255, 0.95)';
    ctx2d.lineWidth = Math.max(1, W / 800);
    ctx2d.stroke();
  }

  function updateReadout(): void {
    let status: string;
    if (interacting) status = 'preview (half resolution)';
    else if (samplesDone < params.samples) status = `refining: sample ${samplesDone}/${params.samples}`;
    else status = `done: ${params.samples} sample${params.samples > 1 ? 's' : ''}/pixel`;
    readout.textContent =
      `spin a = ${params.spin.toFixed(3)} · horizon r+ = ${horizonRadius(params.spin).toFixed(3)} M\n` +
      `${params.diskModel === 1 ? `thick disk (H/R ${params.diskAspect.toFixed(2)}, τ ${params.diskTau.toPrecision(2)})` : 'thin disk'} ` +
      `${params.prograde ? 'prograde' : 'retrograde'} · ISCO ${disk.rIn.toFixed(3)} M · ` +
      `hottest at ${disk.rPeak.toFixed(2)} M\n` +
      (params.shading === 0 ? `peak temperature ${Math.round(disk.tPeakRatio * params.tRef)} K (before redshift)\n` : '') +
      `efficiency ${(100 * disk.efficiency).toFixed(1)}% of rest mass\n` +
      `camera r = ${camera.radius.toFixed(1)} M · inclination ${camera.inclinationDeg.toFixed(1)}° · ` +
      `azimuth ${camera.azimuthDeg.toFixed(1)}°\n` +
      `${canvas.width}×${canvas.height} px · ${status}` +
      (sampleMs > 0 ? ` · ${sampleMs.toFixed(0)} ms/sample` : '');
  }

  function frame(now: number): void {
    resize();
    if (interacting && now - lastInput > SETTLE_MS) {
      interacting = false;
      samplesDone = 0;
      writeUrl();
    }

    if (interacting) {
      if (previewDirty) {
        trace(renderer.beginPreview(), false, [0.5, 0.5], 1);
        renderer.present(true, viewMode, params.bloom);
        drawOverlay();
        previewDirty = presentDirty = false;
      } else if (presentDirty) {
        renderer.present(true, viewMode, params.bloom);
        drawOverlay();
        presentDirty = false;
      }
    } else if (samplesDone < params.samples) {
      // Sample 0 goes through the pixel centre (as v1); later ones are spread
      // over the pixel by the Halton sequence, and averaged in.
      const jitter: [number, number] = samplesDone === 0 ? [0.5, 0.5] : [halton(samplesDone, 2), halton(samplesDone, 3)];
      const t0 = performance.now();
      trace(renderer.beginSample(), true, jitter, 1 / (samplesDone + 1));
      renderer.endSample();
      renderer.present(false, viewMode, params.bloom);
      drawOverlay();
      gl!.finish(); // wait for the GPU so the timing below is real
      sampleMs = performance.now() - t0;
      samplesDone++;
      presentDirty = false;
    } else if (presentDirty) {
      renderer.present(false, viewMode, params.bloom);
      drawOverlay();
      presentDirty = false;
    }

    updateReadout();
    requestAnimationFrame(frame);
  }

  // Exposed for automated checks and debugging from the console.
  Object.assign(window, {
    bh: {
      camera,
      params,
      samplesDone: () => samplesDone,
      sampleMs: () => sampleMs,
      restart,
    },
  });

  requestAnimationFrame(frame);
}

try {
  main();
} catch (err) {
  showError(err instanceof Error ? err.message : String(err));
}
