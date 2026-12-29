# Black hole simulation

A ray tracer for black holes, built in two stages.

**[Open the live simulator](https://sriniketan-joshi.github.io/black-hole-simulation/)** ·
[How it works](https://sriniketan-joshi.github.io/black-hole-simulation/how-it-works.html)

## v2: real-time spinning (Kerr) black hole, in the browser

[`v2/`](v2) traces light through the spacetime of a spinning black hole on the GPU
(WebGL2, TypeScript, no 3D library), fast enough to orbit the camera and drag
the spin slider in real time.

- Light paths from Hamilton's equations in Kerr–Schild coordinates
- The shadow turns D-shaped with spin, matching Bardeen's exact outline
- Accretion disk from the ISCO outward, with Page–Thorne brightness,
  blackbody colours and exact relativistic redshift
- Optional thick, semi-transparent disk with step-by-step emission and absorption
- Validated against the v1 renderer and analytic results; see [`v2/README.md`](v2/README.md)

```bash
cd v2
npm install
npm run dev      # http://localhost:5173
```

## v1: non-spinning (Schwarzschild) black hole, in Python

[`v1/`](v1) renders a still image with NumPy. It integrates the orbit equation
`u'' + u = 3Mu²` for every pixel and serves as the reference v2 is checked
against.

```bash
cd v1
pip install -r requirements.txt
python3 render_black_hole.py --output output/black_hole.png
```
