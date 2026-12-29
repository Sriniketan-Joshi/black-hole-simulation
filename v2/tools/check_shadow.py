#!/usr/bin/env python3
"""M3 gate: does the ray-traced shadow fill Bardeen's exact outline?

Renders v2 with the disk hidden and the "ray outcome" view (captured rays are
pure black), via headless Chrome against the running dev server, then compares
the black region with Bardeen's (1973) analytic shadow curve projected with
the same camera. Reports intersection-over-union (IoU) and how far
mismatched pixels lie from the analytic edge.

Usage (dev server running on :5173):
    python3 check_shadow.py --spin 0.998 --inc 90
    python3 check_shadow.py --all          # the standard set of cases
"""

from __future__ import annotations

import argparse
import math
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H = 640, 400
R_OBS = 60.0
FOV_DEG = 42.0
CASES = [(0.0, 90), (0.5, 90), (0.9, 90), (0.998, 90), (0.998, 60), (0.998, 17)]


def photon_orbit(a: float, prograde: bool) -> float:
    return 2 * (1 + math.cos(2 / 3 * math.acos(-a if prograde else a)))


def bardeen(a: float, theta: float, n: int = 40000) -> list[tuple[float, float]]:
    if a < 1e-4:
        rc = 3 * math.sqrt(3)
        return [(rc * math.cos(t), rc * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n)]
    r1, r2 = photon_orbit(a, True), photon_orbit(a, False)
    s, c = math.sin(theta), math.cos(theta)
    top = []
    for i in range(n + 1):
        r = r1 + (r2 - r1) * (0.5 - 0.5 * math.cos(math.pi * i / n))
        xi = (r * r * (3 - r) - a * a * (r + 1)) / (a * (r - 1))
        eta = r**3 * (4 * a * a - r * (r - 3) ** 2) / (a * a * (r - 1) ** 2)
        b2 = eta + a * a * c * c - xi * xi * c * c / (s * s)
        if b2 >= 0:
            top.append((-xi / s, math.sqrt(b2)))
    return top + [(x, -y) for x, y in reversed(top)]


def to_pixels(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Same projection as drawOverlay() in src/main.ts."""
    tan_half = math.tan(math.radians(FOV_DEG) / 2)
    aspect = W / H
    out = []
    for al, be in points:
        b = math.hypot(al, be)
        sin_psi = min(1.0, b * math.sqrt(1 - 2 / R_OBS) / R_OBS)
        tan_psi = sin_psi / math.sqrt(1 - sin_psi * sin_psi)
        sx, sy = tan_psi * al / b, tan_psi * be / b
        out.append((sx / tan_half * 0.5 * W + 0.5 * W, 0.5 * H - sy * aspect / tan_half * 0.5 * H))
    return out


def render(spin: float, inc: float, path: Path, profile: Path) -> None:
    url = f"http://localhost:5173/?w={W}&h={H}&clean&nodisk&view=1&samples=1&bloom=0&spin={spin}&inc={inc}&r={R_OBS}"
    subprocess.run(
        [CHROME, "--headless=new", "--hide-scrollbars", f"--window-size={W},{H}",
         "--force-device-scale-factor=1", "--virtual-time-budget=20000",
         f"--screenshot={path}", f"--user-data-dir={profile}", url],
        check=True, capture_output=True,
    )


def check(spin: float, inc: float, workdir: Path) -> tuple[float, float, float]:
    png = workdir / f"shadow_a{spin}_i{inc}.png"
    render(spin, inc, png, workdir / "chrome")
    img = np.asarray(Image.open(png).convert("RGB")).astype(int)
    traced = img.sum(axis=2) < 30  # captured rays are drawn pure black

    poly = to_pixels(bardeen(spin, math.radians(inc)))
    mask_img = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask_img).polygon(poly, fill=1)
    exact = np.asarray(mask_img).astype(bool)

    iou = (traced & exact).sum() / max((traced | exact).sum(), 1)

    # Distance (in pixels) from each mismatched pixel to the analytic curve.
    curve = np.array(poly)
    ys, xs = np.nonzero(traced ^ exact)
    if len(xs):
        pts = np.stack([xs + 0.5, ys + 0.5], axis=1)
        d = np.sqrt(((pts[:, None, :] - curve[None, ::8, :]) ** 2).sum(axis=2)).min(axis=1)
        worst = float(d.max())
    else:
        worst = 0.0
    return float(iou), float(len(xs)), worst


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--spin", type=float, default=0.998)
    parser.add_argument("--inc", type=float, default=90.0)
    parser.add_argument("--all", action="store_true", help="run the standard set of cases")
    parser.add_argument("--keep", type=Path, help="directory to keep the renders in")
    args = parser.parse_args()

    cases = CASES if args.all else [(args.spin, args.inc)]
    workdir = args.keep or Path(tempfile.mkdtemp(prefix="bh_shadow_"))
    workdir.mkdir(parents=True, exist_ok=True)
    print(f"{'spin':>6} {'inc':>5} {'IoU':>8} {'mismatched px':>14} {'worst dist':>11}")
    for spin, inc in cases:
        iou, n, worst = check(spin, inc, workdir)
        print(f"{spin:6.3f} {inc:5.0f} {iou:8.4f} {n:14.0f} {worst:9.2f} px")
    print(f"renders in {workdir}")


if __name__ == "__main__":
    main()
