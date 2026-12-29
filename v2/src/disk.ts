/**
 * Thin accretion disk around a Kerr black hole (units G = c = M = 1).
 *
 * The disk is geometrically thin, in the equatorial plane, made of gas on
 * circular orbits from the ISCO outwards (Novikov & Thorne 1973). Its local
 * flux F(r) follows Page & Thorne (1974), and each ring radiates as a
 * blackbody with sigma T^4 = F.
 *
 * "prograde" means the gas orbits in the same direction as the hole spins.
 * A retrograde disk around spin a behaves exactly like a prograde disk around
 * spin -a, so formulas below take a signed spin `as` = +a or -a.
 *
 * tools/check_disk_physics.py tests these functions against direct numerical
 * integration and the known efficiency 1 - E_ISCO.
 */

export function signedSpin(a: number, prograde: boolean): number {
  return prograde ? a : -a;
}

/** Innermost stable circular orbit (Bardeen, Press & Teukolsky 1972). */
export function iscoRadius(a: number, prograde: boolean): number {
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const root = Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
  return 3 + z2 + (prograde ? -root : root);
}

/** Energy E, angular momentum L (per unit mass) and angular speed of a circular orbit. */
export function circularOrbit(r: number, as: number): { E: number; L: number; Omega: number } {
  const sr = Math.sqrt(r);
  const r32 = r * sr;
  const denom = Math.pow(r, 0.75) * Math.sqrt(r32 - 3 * sr + 2 * as);
  return {
    E: (r32 - 2 * sr + as) / denom,
    L: (r * r - 2 * as * sr + as * as) / denom,
    Omega: 1 / (r32 + as),
  };
}

/** Fraction of rest-mass energy radiated before the gas reaches the ISCO. */
export function efficiency(a: number, prograde: boolean): number {
  return 1 - circularOrbit(iscoRadius(a, prograde), signedSpin(a, prograde)).E;
}

/**
 * Page–Thorne flux from one face of the disk, closed form, for accretion
 * rate 1. With x = sqrt(r), x0 = sqrt(r_ISCO) and x1, x2, x3 the roots of
 * x^3 - 3x + 2a = 0:
 *   F = 3 / (8 pi) * B(x) / (x^4 (x^3 - 3x + 2a))
 *   B = x - x0 - 3/2 a ln(x/x0) - sum_i 3 (x_i - a)^2 / (x_i (x_i - x_j)(x_i - x_k)) ln((x - x_i)/(x0 - x_i))
 * Far out this tends to the Newtonian 3 / (8 pi r^3). F = 0 at the ISCO.
 */
export function pageThorneFlux(r: number, a: number, prograde: boolean): number {
  const as = signedSpin(a, prograde);
  const rIn = iscoRadius(a, prograde);
  if (r <= rIn) return 0;
  const x = Math.sqrt(r);
  const x0 = Math.sqrt(rIn);
  const th = Math.acos(as);
  const roots = [2 * Math.cos((th - Math.PI) / 3), 2 * Math.cos((th + Math.PI) / 3), -2 * Math.cos(th / 3)];
  let b = x - x0 - 1.5 * as * Math.log(x / x0);
  for (let i = 0; i < 3; i++) {
    const xi = roots[i];
    const xj = roots[(i + 1) % 3];
    const xk = roots[(i + 2) % 3];
    // For a = 0 one root is 0 and its coefficient tends to 0.
    if (Math.abs(xi) < 1e-9) continue;
    const c = (3 * (xi - as) ** 2) / (xi * (xi - xj) * (xi - xk));
    b -= c * Math.log((x - xi) / (x0 - xi));
  }
  return (3 / (8 * Math.PI)) * b / (x ** 4 * (x ** 3 - 3 * x + 2 * as));
}

export interface TemperatureProfile {
  /** T / T_ref sampled uniformly in r from rIn to rOut (exceeds 1 for spinning holes). */
  table: Float32Array;
  rIn: number;
  rOut: number;
  /** Radius where the disk is hottest. */
  rPeak: number;
  /** Hottest temperature as a multiple of T_ref. */
  tPeakRatio: number;
}

let fluxPeakSchwarzschild = 0;

/**
 * Peak Page–Thorne flux of a disk around a non-spinning hole, used as the
 * fixed reference: temperatures are T_ref * (F / F_ref)^(1/4), so changing the
 * spin at a fixed accretion rate leaves the outer disk almost unchanged and
 * heats the inner disk, as it should.
 */
function referenceFlux(): number {
  if (!fluxPeakSchwarzschild) {
    for (let r = 6; r < 30; r += 0.001) fluxPeakSchwarzschild = Math.max(fluxPeakSchwarzschild, pageThorneFlux(r, 0, true));
  }
  return fluxPeakSchwarzschild;
}

/** Disk temperature relative to T_ref (the peak temperature of a non-spinning disk), as a 1D texture. */
export function temperatureProfile(a: number, prograde: boolean, rOut: number, n = 1024): TemperatureProfile {
  const rIn = iscoRadius(a, prograde);
  const fRef = referenceFlux();
  const table = new Float32Array(n);
  let fMax = 0;
  let rPeak = rIn;
  for (let i = 0; i < n; i++) {
    const r = rIn + ((rOut - rIn) * i) / (n - 1);
    const f = Math.max(pageThorneFlux(r, a, prograde), 0);
    if (f > fMax) {
      fMax = f;
      rPeak = r;
    }
    table[i] = Math.pow(f / fRef, 0.25);
  }
  return { table, rIn, rOut, rPeak, tPeakRatio: Math.pow(fMax / fRef, 0.25) };
}
