#!/usr/bin/env python3
"""M6 check: does the thick disk turn into the thin disk as it gets thinner?

Renders the thin disk and an opaque thick disk (tau = 31.6) at several
thicknesses H/R via headless Chrome against the running dev server, and
reports the mean pixel difference. Two things should hold:

  * seen nearly face-on, the thinnest opaque disk matches the thin disk to
    about 1/255 (its glowing surface is barely above the midplane);
  * at a grazing angle the difference is proportional to H/R, so it goes to
    zero as the disk gets thinner (halving H halves the difference).

Disk texture is off (tex=0): it would add a pattern shift on top.

Usage (dev server running on :5173):
    python3 check_thick_limit.py
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H = 640, 400
BASE = "clean&samples=1&bloom=0&bright=0.3&tex=0&spin=0.9"


def render(query: str, path: Path, profile: Path) -> np.ndarray:
    url = f"http://localhost:5173/?w={W}&h={H}&{BASE}&{query}"
    subprocess.run(
        [CHROME, "--headless=new", "--hide-scrollbars", f"--window-size={W},{H}",
         "--force-device-scale-factor=1", "--virtual-time-budget=30000",
         f"--screenshot={path}", f"--user-data-dir={profile}", url],
        check=True, capture_output=True,
    )
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float64)


def main() -> None:
    work = Path(tempfile.mkdtemp(prefix="bh_thick_"))
    profile = work / "chrome"
    ok = True

    thin = render("inc=20", work / "thin_face.png", profile)
    thick = render("inc=20&thick&hr=0.02&tau=31.6", work / "thick_face.png", profile)
    face = np.abs(thin - thick).mean()
    print(f"face-on (inc 20), H/R 0.02:  mean difference {face:5.2f}/255  (want < 2)")
    ok &= face < 2.0

    thin = render("inc=72", work / "thin_graze.png", profile)
    diffs = []
    for hr in (0.02, 0.04, 0.08):
        img = render(f"inc=72&thick&hr={hr}&tau=31.6", work / f"thick_{hr}.png", profile)
        diffs.append(np.abs(thin - img).mean())
        print(f"grazing (inc 72), H/R {hr:.2f}: mean difference {diffs[-1]:5.2f}/255")
    ratios = [diffs[i + 1] / diffs[i] for i in range(len(diffs) - 1)]
    print("ratio when H doubles: " + ", ".join(f"{q:.2f}" for q in ratios) + "  (want about 2)")
    ok &= all(1.7 < q < 2.3 for q in ratios)

    print(f"renders in {work}")
    print("thick-disk limit check passed" if ok else "thick-disk limit check FAILED")
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
