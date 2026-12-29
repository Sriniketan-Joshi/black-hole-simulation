# Black Hole Simulation v1

This is a first 2D-image renderer for a black hole. Each output pixel launches a
ray from the camera and integrates a Schwarzschild null geodesic,

```text
d2u/dphi2 + u = 3 M u^2, where u = 1 / r
```

in units where `G = c = M = 1`. The event horizon is at `r = 2M`, the photon
sphere is at `r = 3M`, and the default thin disk starts at `r = 6M`, the
Schwarzschild ISCO.

The current model is physically grounded but still idealized:

- non-spinning Schwarzschild black hole
- optically thick, geometrically thin accretion disk
- first disk hit wins, so disk self-occlusion is approximated
- gravitational redshift, Doppler beaming, and `I_obs ~ g^3 I_emit`
- analytic star-field background for escaped rays
- optional camera bloom as a post-process, not part of the ray physics

Kerr spin, full radiative transfer, disk thickness, polarization, and plasma
effects are intentionally left for later versions.

## Run

From this folder:

```bash
python3 render_black_hole.py --width 640 --height 400 --samples 1 --output output/black_hole.png
```

For a slower but smoother render:

```bash
python3 render_black_hole.py --width 960 --height 600 --samples 4 --dphi 0.003 --output output/black_hole_hq.png
```

Useful controls:

- `--inclination`: camera angle relative to the disk normal, in degrees
- `--fov`: horizontal field of view, in degrees
- `--disk-inner` and `--disk-outer`: disk radii in units of `M`
- `--dphi`: angular integration step; smaller is slower and more accurate
- `--max-phi`: maximum integrated geodesic angle before giving up
- `--no-bloom`: disables the visual post-process

