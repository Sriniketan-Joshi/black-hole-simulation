# Black Hole Simulation v2

Real-time GPU ray tracer for a spinning (Kerr) black hole, running in the
browser with WebGL2. v1 (`../v1`) is the Python reference implementation.

Units and conventions match v1: `G = c = M = 1`, the disk lies in the plane
`z = 0`, and the camera's inclination is measured from `+z`. The default camera
(r = 60, inclination 72°, azimuth −90°, horizontal FOV 42°) is v1's camera.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

Controls: drag to orbit, scroll to zoom, `R` to reset the camera, `H` to hide
the UI. The panel on the right has the spin slider (0 to 0.998), disk settings,
brightness, bloom, samples per pixel, Save PNG and Copy link. Keys: `K` disk
on/off, `T` thin/thick disk, `B` exact shadow outline (Bardeen), `D` cycle views (image, ray outcome,
steps per ray, drift in the Hamiltonian).

While you drag, the tracer runs at half resolution with coarse steps. 150 ms
after you stop it renders full resolution and keeps refining: each frame adds
one more sample per pixel at a different spot inside the pixel, averaged in,
until the chosen number of samples (default 16) is reached; then it idles. The
address bar always holds the current view, so a copied link reopens it.

`how-it-works.html` (the "How it works" button) explains the physics for
visitors, with the equations typeset by KaTeX and links that open the
simulator at matching views.

URL options (also used by the checks in `tools/`): `?spin=0.9&inc=90&az=-90&r=60`,
`?nodisk`, `?shadow`, `?view=1`, `?retro`, `?thick&hr=0.08&tau=3`, `?shading=v1`, `?tref=4000`,
`?bright=1`, `?bloom=0.35`, `?samples=16`, `?tex=0`, `?w=640&h=400` (fixed size),
`?clean` (no UI). The v1 comparison uses `?samples=1&bloom=0` (one ray through
each pixel centre, no bloom, as v1 with `--samples 1 --no-bloom`).

## Layout

| File | Role |
| --- | --- |
| `src/shaders/fullscreen.vert` | One screen-covering triangle; no vertex buffers |
| `src/shaders/trace.frag` | The ray tracer: one invocation per pixel |
| `src/camera.ts` | Orbit camera and its basis vectors (same maths as v1's `camera_basis`) |
| `src/kerr.ts` | Kerr–Schild metric, the camera's local frame (tetrad), Bardeen's shadow curve |
| `src/disk.ts` | ISCO, circular orbits, Page–Thorne flux, disk temperature table |
| `src/blackbody.ts` | Planck spectrum → CIE XYZ → sRGB colour table |
| `src/controls.ts` | Mouse/touch orbit and zoom |
| `src/gl.ts` | Shader compile/link helpers with readable errors |
| `src/main.ts` | UI, URL state, render loop, HUD, physics parameters |
| `src/renderer.ts` | Off-screen images, progressive accumulation, bloom, final display pass |
| `src/shaders/bright.frag`, `blur.frag`, `display.frag` | Bloom (bright pass, separable Gaussian blur) and tone mapping |
| `tools/compare_to_v1.py` | Pixel-by-pixel comparison of a v2 render with a v1 render |
| `tools/check_shadow.py` | M3 gate: traced shadow vs Bardeen's exact outline |
| `tools/check_disk_physics.py` | M4: `disk.ts` vs numerical integration and the energy budget |
| `tools/check_thick_limit.py` | M6: the thick disk turns into the thin disk as H → 0 |
| `how-it-works.html`, `src/how-it-works.*` | Explainer page for visitors |
| `vite.config.ts` | Two pages; relative paths so `dist/` works from any folder (GitHub Pages) |

## Milestones

| | Milestone | Done when | Status |
| --- | --- | --- | --- |
| M1 | Scaffold: WebGL2 page, full-screen shader, orbit camera, star sky | Smooth orbiting of the star sky | Done |
| M2 | Port v1's Schwarzschild tracer to GLSL | Matches v1's PNG at spin 0 | Done |
| M3 | Kerr geodesics (Hamiltonian, Kerr–Schild), spin slider | Shadow fills Bardeen's curve | Done |
| M4 | Kerr disk: ISCO from spin, blackbody colour, physical emissivity | Spin-0 disk matches M2 | Done |
| M5 | Progressive rendering, bloom, UI, debug views | Smooth drag, sharp when still | Done |
| M6 | Thick disk, explainer page, GitHub Pages | Public link | Thick disk and explainer done; deploy pending |

## Notes on M1

- The star field follows v1's design (1200 × 600 longitude/latitude cells,
  about 0.3% hold a star) but uses an integer hash instead of
  `fract(sin(x) * 43758.5)`, which loses precision in 32-bit GPU floats. Star
  positions therefore differ from v1; compare v1 and v2 on the disk and
  shadow, not on individual stars.
- Each star is a small Gaussian sized to one pixel, so stars stay steady while
  the camera moves instead of popping in and out.
- Frames are drawn only when the camera changes, not continuously.

## M2 validation against v1

```bash
# v1 reference, no bloom (v2 has no bloom yet)
python3 ../v1/render_black_hole.py --width 640 --height 400 --no-bloom --output /tmp/v1.png
# v2 at the same size, HUD hidden, v1 palette, one sample, no bloom (dev server running)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --window-size=640,400 --force-device-scale-factor=1 --virtual-time-budget=15000 \
  --screenshot=/tmp/v2.png "http://localhost:5173/?w=640&h=400&clean&shading=v1&samples=1&bloom=0"
python3 tools/compare_to_v1.py /tmp/v1.png /tmp/v2.png --diff /tmp/diff.png
```

Result at the default camera (2026-12-28):

| Pixels | Mean difference | 99th percentile | Differ by more than 8/255 |
| --- | --- | --- | --- |
| All (256,000) | 0.83 / 255 | 1 / 255 | 0.07% |
| Disk (203,640) | 0.95 / 255 | 1 / 255 | 0.05% |

The remaining differences are stars (placed differently by design) and a few
pixels on the photon ring, where rays are extremely sensitive and the GPU's
32-bit floats diverge from NumPy's 64-bit ones.

Lesson learned: GLSL's `pow(x, y)` is undefined for `x < 0`. Squaring a
possibly negative number must be written `x * x`.

## M3: Kerr ray tracing

Each ray is followed with Hamilton's equations, `dx/dλ = ∂H/∂p`,
`dp/dλ = −∂H/∂x`, with `H = ½ g^{μν} p_μ p_ν = 0`, in Cartesian Kerr–Schild
coordinates. The forces `∂H/∂x` are written out by hand in `geodesicRHS`
(`trace.frag`). Step size is `0.01 r` for still frames and `0.04 r` while
dragging. The camera's local frame is built on the CPU (`cameraTetrad` in
`kerr.ts`). Disk shading uses the exact redshift `g = 1 / (√(1−f_cam) u^t (1 − Ωξ))`,
brought forward from M4 because v1's plane-based Doppler angle has no Kerr
equivalent. The disk still spans 6M to 32M; tracking the ISCO is M4.

**Ingoing vs outgoing Kerr–Schild.** The textbook Kerr–Schild form is smooth
at the horizon for light moving *forward* in time. We trace rays *backwards*,
and in that form a backward ray never crosses the horizon: it piles up just
outside, and 32-bit rounding eventually throws it back out as a fake escape
(speckles inside the shadow). v2 uses the time-reversed, "outgoing" form,
`l_μ = (1, −(rx − ay)/(r²+a²), −(ry + ax)/(r²+a²), −z/r)` (time reversal also
flips the spin, hence `a → −a`). Energy and angular momentum, `p_t` and `p_φ`,
are the same in both forms, so nothing physical changes.

### Validation (2026-12-28)

Spin 0 against v1 (`tools/compare_to_v1.py`): mean difference 0.82/255, 0.07% of
pixels differ by more than 8/255, the same as M2's dedicated Schwarzschild
integrator.

Shadow against Bardeen's exact outline (`tools/check_shadow.py --all`, 640×400,
camera at r = 60):

| Spin a | Inclination | IoU | Mismatched pixels | Farthest from exact edge |
| --- | --- | --- | --- | --- |
| 0 | 90° | 0.982 | 300 | 0.7 px |
| 0.5 | 90° | 0.982 | 296 | 0.7 px |
| 0.9 | 90° | 0.983 | 266 | 0.7 px |
| 0.998 | 90° | 0.982 | 262 | 0.7 px |
| 0.998 | 60° | 0.982 | 263 | 1.2 px |
| 0.998 | 17° | 0.981 | 268 | 1.3 px |

Every mismatched pixel sits on the edge itself; the IoU is below 1 only
because the shadow is about 145 px across and its edge pixels are split. The
extra fraction of a pixel at low inclination is consistent with projecting the
outline (exact for a camera at infinity) onto a camera at r = 60.

## M4: a physical Kerr disk

- **Inner edge = ISCO.** It follows the spin (Bardeen–Press–Teukolsky):
  6M at spin 0, down to 1.237M prograde or out to 8.994M retrograde at
  spin 0.998. The panel switches between prograde and retrograde disks.
- **Redshift for both directions:** `Ω = s/(r^{3/2} + s a)`, with `s = ±1`.
- **Brightness from disk theory.** Each ring radiates the Page–Thorne
  (Novikov–Thorne) flux F(r) and is a blackbody with σT⁴ = F. The temperature
  scale is fixed: the slider sets the peak temperature of a *non-spinning* disk
  (default 4000 K), and spinning disks fed at the same rate come out hotter in
  the middle (8926 K at spin 0.9, for example). The HUD shows the peak temperature
  and the efficiency, 1 − E_ISCO.
- **True colour.** A blackbody at T seen with redshift g looks exactly like a
  blackbody at gT, so each pixel is the colour and brightness of a blackbody
  at T_obs = gT: Planck spectrum → CIE 1931 colour matching (Wyman et al. 2013
  fit) → linear sRGB, precomputed as a texture. Real blackbodies at a few
  thousand kelvin look warm white, like a light bulb, rather than deep orange.
- **v1 palette** remains as a colour option; it keeps v1's g³ brightness and
  emissivity, now with the exact redshift and the ISCO inner edge.

### Validation (2026-12-28)

`tools/check_disk_physics.py` runs `disk.ts` in Node (compiled with esbuild)
and checks it independently:

| Spin | Disk | ISCO (known) | Flux vs direct integration | Efficiency 1 − E_ISCO | Light radiated (integral of F) |
| --- | --- | --- | --- | --- | --- |
| 0 | prograde | 6.000 (6.000) | 3.6e-5 | 5.72% | 5.72% |
| 0.5 | prograde | 4.233 (4.233) | 3.9e-5 | 8.21% | 8.22% |
| 0.9 | prograde | 2.321 (2.321) | 4.2e-5 | 15.58% | 15.58% |
| 0.998 | prograde | 1.237 (1.237) | 4.6e-5 | 32.10% | 32.10% |
| 0.5 | retrograde | 7.555 (7.555) | 3.5e-5 | 4.51% | 4.52% |
| 0.998 | retrograde | 8.994 (8.994) | 3.4e-5 | 3.78% | 3.78% |

Other checks:

- **Gate, spin 0 vs v1** (v1 palette, `?shading=v1`): unchanged from M2/M3,
  0.07% of pixels differ by more than 8/255.
- **Mirror test:** at spin 0 the retrograde disk is the left–right mirror of the
  prograde disk (mean difference 1/255 with `?tex=0`; the rest are stars),
  which confirms the sign of the retrograde redshift.
- **Shadow vs Bardeen** (`check_shadow.py`): unchanged, IoU 0.982 at spin 0.998.

## M5: progressive rendering, bloom, UI

Each frame goes through a short GPU pipeline (`renderer.ts`):

1. **Trace** into an off-screen half-float (RGBA16F) image, which holds values
   above 1. While dragging, the image is half resolution with coarse steps.
   When still, it is full resolution: sample 0 goes through each pixel centre
   (as v1), later samples through Halton-sequence points inside the pixel, and
   the trace shader blends each into a running average, `mix(previous, new, 1/(n+1))`.
2. **Bloom**: bright pass at half resolution (v1's threshold of 0.45 after tone
   mapping), then a separable Gaussian blur (σ = 3.5 px at half resolution,
   about v1's 7 px at full resolution).
3. **Display**: v1's tone mapping (1 − e^−c, gamma 2.2), with the bloom added by
   a screen blend so it never clips. Debug views skip both.

Bloom remains a camera effect, not part of the physics; at 0 it is off.

### Validation (2026-12-28)

- **Spin 0 vs v1** (`?shading=v1&samples=1&bloom=0`): mean 0.81/255, 0.07% of
  pixels differ by more than 8/255, unchanged by the half-float pipeline.
- **Shadow vs Bardeen** (`check_shadow.py --all`, now with `samples=1`): unchanged
  (IoU 0.981–0.983, mismatches within 0.7–1.3 px of the exact edge).
- **Anti-aliasing**: with 16 samples the photon ring's jagged pixel staircase is
  gone.

## M6: thick disk and explainer page

**Thick disk** (`?thick`, or Model → Thick glowing gas, or `T`). The gas fills
a slab with density proportional to `exp(-z²/2H²)`, scale height `H = (H/R)·R`
(Thickness slider, 0.02–0.3), and optical depth `τ` straight through the disk
(Opacity slider, 0.1–31.6). Along each ray the shader solves the radiative
transfer exactly step by step: a step of optical depth `Δτ` adds
`(1 − e^−Δτ)·S` of the local source, dimmed by everything in front, and dims
what lies behind by `e^−Δτ`. The source `S` is the same as the thin disk's at
that radius: a blackbody seen at `gT` (or the v1 palette). Optical depth is
counted in the gas frame, `Δτ = α · E_gas · Δλ` with `E_gas = u^t(1 − Ωξ)`.
Assumptions: gas on circular orbits on cylinders about the spin axis, with the
thin disk's Ω and temperature at its cylindrical radius at all heights. Inside
the gas the step is limited to H/4 (H while dragging), so the cost stays close
to the thin disk's. The thin disk stays the default because the validation
gates are defined on it.

**Explainer page** (`how-it-works.html`): what the image shows, backward ray
tracing, the Kerr–Schild metric, Hamilton's equations, Bardeen's shadow, ISCO,
Page–Thorne flux, redshift and blackbody colour, the thick-disk transfer
equation, rendering, the validation results and what is not modelled.

### Validation (2026-12-29)

`tools/check_thick_limit.py` (thin disk vs opaque thick disk, `τ = 31.6`,
texture off, spin 0.9):

| View | H/R | Mean difference |
| --- | --- | --- |
| Inclination 20° (nearly face-on) | 0.02 | 1.3/255 |
| Inclination 72° (grazing) | 0.02 | 9.5/255 |
| Inclination 72° | 0.04 | 19.8/255 |
| Inclination 72° | 0.08 | 40.6/255 |

The grazing difference doubles when H doubles, so it vanishes as H → 0. It is
real geometry: the τ = 1 surface sits about 1.9 H above the midplane, so a
grazing ray meets it farther out on the near side (cooler gas) and farther in
on the far side (hotter gas).

Unchanged by M6: spin 0 vs v1 (0.81/255, 0.07% > 8/255), shadow vs Bardeen
(IoU 0.981–0.983, within 0.7–1.3 px), disk physics (all six cases pass).
Step-count view: the thick disk stays far below the step limit in every case
tried.
