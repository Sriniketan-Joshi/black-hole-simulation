#!/usr/bin/env python3
"""Compare a v2 render against a v1 reference image, pixel by pixel.

Both images must be the same size, rendered with the same camera and without
bloom (v1: --no-bloom). Stars are placed differently in v1 and v2, so isolated
star pixels show up as differences by design; the "disk" statistics restrict
the comparison to pixels where v1 shows the accretion disk.

Usage:
    python3 compare_to_v1.py v1.png v2.png [--diff diff.png]
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def load(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float64) / 255.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("v1", type=Path)
    parser.add_argument("v2", type=Path)
    parser.add_argument("--diff", type=Path, help="write an amplified difference image here")
    parser.add_argument("--disk-threshold", type=float, default=0.08,
                        help="v1 luminance above which a pixel counts as disk (default 0.08)")
    args = parser.parse_args()

    a, b = load(args.v1), load(args.v2)
    if a.shape != b.shape:
        raise SystemExit(f"size mismatch: v1 {a.shape[1]}x{a.shape[0]}, v2 {b.shape[1]}x{b.shape[0]}")

    diff = np.abs(a - b).max(axis=2)  # worst channel per pixel, 0..1
    lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    disk = lum > args.disk_threshold

    def report(name: str, mask: np.ndarray) -> None:
        d = diff[mask] * 255.0
        print(
            f"{name:<6} pixels={mask.sum():>7}  mean={d.mean():5.2f}/255  "
            f"p99={np.percentile(d, 99):5.1f}/255  max={d.max():5.1f}/255  "
            f">8/255: {100.0 * (d > 8).mean():5.2f}%"
        )

    report("all", np.ones_like(disk))
    report("disk", disk)

    if args.diff:
        amplified = np.clip(diff * 8.0, 0.0, 1.0)
        Image.fromarray(np.uint8(amplified * 255.0), mode="L").save(args.diff)
        print(f"diff image (x8) saved to {args.diff}")


if __name__ == "__main__":
    main()
