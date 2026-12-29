#!/usr/bin/env python3
"""M4 check: test src/disk.ts against independent calculations.

1. ISCO radii against the known values (Bardeen, Press & Teukolsky 1972).
2. The closed-form Page–Thorne flux in disk.ts against a direct numerical
   evaluation of the Page–Thorne integral
       F(r) = -Omega'(r) / (4 pi r (E - Omega L)^2) * int_{r_isco}^{r} (E - Omega L) L'(r) dr
   using only the circular-orbit formulas, with derivatives by finite
   differences.
3. Energy budget: the light reaching infinity from both faces,
       int 4 pi r E(r) F(r) dr  from r_isco to infinity,
   must equal the efficiency 1 - E_isco.

disk.ts is compiled with esbuild (installed with Vite) and run in Node, so
the code under test is exactly what the browser runs.

Usage:  python3 tools/check_disk_physics.py
"""

from __future__ import annotations

import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

trapezoid = getattr(np, "trapezoid", None) or np.trapz

ROOT = Path(__file__).resolve().parent.parent
CASES = [(0.0, True), (0.5, True), (0.9, True), (0.998, True), (0.5, False), (0.998, False)]
KNOWN_ISCO = {(0.0, True): 6.0, (0.5, True): 4.233, (0.9, True): 2.321, (0.998, True): 1.237,
              (0.5, False): 7.555, (0.998, False): 8.994}


def run_disk_ts(radii_by_case: dict[str, list[float]]) -> dict:
    """Evaluate disk.ts functions in Node for the given cases and radii."""
    with tempfile.TemporaryDirectory() as tmp:
        bundle = Path(tmp) / "disk.mjs"
        subprocess.run(
            [str(ROOT / "node_modules/.bin/esbuild"), str(ROOT / "src/disk.ts"),
             "--format=esm", f"--outfile={bundle}"],
            check=True, capture_output=True,
        )
        script = f"""
import {{ iscoRadius, efficiency, pageThorneFlux }} from {json.dumps(str(bundle))};
const cases = {json.dumps(radii_by_case)};
const out = {{}};
for (const [key, radii] of Object.entries(cases)) {{
  const [a, pro] = JSON.parse(key);
  out[key] = {{
    isco: iscoRadius(a, pro),
    efficiency: efficiency(a, pro),
    flux: radii.map((r) => pageThorneFlux(r, a, pro)),
  }};
}}
console.log(JSON.stringify(out));
"""
        res = subprocess.run(["node", "--input-type=module", "-e", script], check=True,
                             capture_output=True, text=True)
        return json.loads(res.stdout)


def orbit(r: np.ndarray, a_s: float):
    sr = np.sqrt(r)
    r32 = r * sr
    den = r ** 0.75 * np.sqrt(r32 - 3 * sr + 2 * a_s)
    E = (r32 - 2 * sr + a_s) / den
    L = (r * r - 2 * a_s * sr + a_s * a_s) / den
    Om = 1 / (r32 + a_s)
    return E, L, Om


def numeric_flux(r_isco: float, a_s: float, r_eval: np.ndarray) -> np.ndarray:
    """Page–Thorne flux by direct integration on a fine grid (float64)."""
    r = np.geomspace(r_isco, r_eval.max(), 200001)
    E, L, Om = orbit(r, a_s)
    dL = np.gradient(L, r)
    dOm = np.gradient(Om, r)
    integrand = (E - Om * L) * dL
    cum = np.concatenate([[0], np.cumsum(0.5 * (integrand[1:] + integrand[:-1]) * np.diff(r))])
    F = -dOm / (4 * math.pi * r * (E - Om * L) ** 2) * cum
    return np.interp(r_eval, r, F)


def main() -> None:
    failures = 0
    radii_by_case: dict[str, list[float]] = {}
    for a, pro in CASES:
        r_isco_guess = KNOWN_ISCO[(a, pro)]
        radii = list(np.geomspace(r_isco_guess * 1.02, 2000.0, 60))
        radii_by_case[json.dumps([a, pro])] = radii

    ts = run_disk_ts(radii_by_case)

    print(f"{'spin':>6} {'orbit':>10} {'ISCO ts':>9} {'known':>7} {'flux max rel err':>17} "
          f"{'eff ts':>8} {'eff from flux':>14}")
    for a, pro in CASES:
        key = json.dumps([a, pro])
        res = ts[key]
        radii = np.array(radii_by_case[key])
        a_s = a if pro else -a

        isco_ok = abs(res["isco"] - KNOWN_ISCO[(a, pro)]) < 1.5e-3

        f_ts = np.array(res["flux"])
        f_num = numeric_flux(res["isco"], a_s, radii)
        rel = np.max(np.abs(f_ts - f_num) / np.abs(f_num))
        flux_ok = rel < 1e-3

        # Energy budget from the TS flux, integrated to large radius plus the
        # Newtonian tail beyond it (F ~ 3/(8 pi r^3), E ~ 1).
        r_fine = np.geomspace(res["isco"], 2000.0, 200001)
        E_fine, _, _ = orbit(r_fine, a_s)
        F_fine = numeric_flux(res["isco"], a_s, r_fine)
        lum = trapezoid(4 * math.pi * r_fine * E_fine * F_fine, r_fine) + 1.5 / 2000.0
        eff_ok = abs(lum - res["efficiency"]) / res["efficiency"] < 2e-3

        ok = isco_ok and flux_ok and eff_ok
        failures += not ok
        print(f"{a:6.3f} {'prograde' if pro else 'retrograde':>10} {res['isco']:9.4f} "
              f"{KNOWN_ISCO[(a, pro)]:7.3f} {rel:17.2e} {res['efficiency']:8.4f} {lum:14.4f}"
              f"  {'ok' if ok else 'FAIL'}")

    if failures:
        print(f"{failures} case(s) failed")
        sys.exit(1)
    print("all disk physics checks passed")


if __name__ == "__main__":
    main()
