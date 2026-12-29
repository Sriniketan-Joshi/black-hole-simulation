/**
 * Kerr black hole maths needed on the CPU side (units G = c = M = 1).
 *
 * Coordinates are Cartesian *outgoing* Kerr–Schild (t, x, y, z), spin along +z:
 *   g_{mu nu} = eta_{mu nu} + f l_mu l_nu
 *   f    = 2 r^3 / (r^4 + a^2 z^2)
 *   l_mu = (1, -(r x - a y)/(r^2 + a^2), -(r y + a x)/(r^2 + a^2), -z / r)
 * where r is the Boyer–Lindquist radius, found from
 *   (x^2 + y^2)/(r^2 + a^2) + z^2/r^2 = 1.
 *
 * Why outgoing: the textbook (ingoing) form, l_mu = (1, (r x + a y)/(..),
 * (r y - a x)/(..), z/r), is smooth at the horizon for light moving forward
 * in time. We trace rays backwards in time, and in ingoing coordinates those
 * never cross the horizon: they pile up just outside it and 32-bit rounding
 * eventually throws them back out. The outgoing form is the time reverse
 * (which also flips the spin, hence a -> -a). p_t and p_phi, which give the
 * photon's energy and angular momentum, are the same in both forms.
 * The shader (trace.frag) uses the same formulas.
 */

import type { Vec3 } from './camera';

export type Vec4 = [number, number, number, number];

export function ksRadius(x: number, y: number, z: number, a: number): number {
  const rho2 = x * x + y * y + z * z - a * a;
  const r2 = 0.5 * (rho2 + Math.sqrt(rho2 * rho2 + 4 * a * a * z * z));
  return Math.sqrt(Math.max(r2, 1e-12));
}

/** Covariant metric g_{mu nu} at a point, as a 4x4 array in (t, x, y, z) order. */
export function ksMetric(p: Vec3, a: number): { g: number[][]; f: number; r: number } {
  const [x, y, z] = p;
  const r = ksRadius(x, y, z, a);
  const r2 = r * r;
  const s = r2 + a * a;
  const l = [1, -(r * x - a * y) / s, -(r * y + a * x) / s, -z / r];
  const f = (2 * r * r2) / (r2 * r2 + a * a * z * z);
  const eta = [-1, 1, 1, 1];
  const g = [0, 1, 2, 3].map((m) => [0, 1, 2, 3].map((n) => (m === n ? eta[m] : 0) + f * l[m] * l[n]));
  return { g, f, r };
}

function dot4(g: number[][], u: Vec4, v: Vec4): number {
  let s = 0;
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) s += g[m][n] * u[m] * v[n];
  return s;
}

export interface Tetrad {
  /** 4-velocity of a static camera (contravariant). */
  u: Vec4;
  /** Orthonormal spatial axes of the camera's own frame (contravariant). */
  right: Vec4;
  up: Vec4;
  forward: Vec4;
  /** Kerr–Schild f at the camera; -g_tt = 1 - f there. */
  fCam: number;
}

/**
 * Local frame of a camera hovering at a fixed position ("static observer").
 * Built by Gram–Schmidt with the curved-space dot product, starting from the
 * camera's flat-space forward/right/up vectors, so that "forward" stays
 * pointed at the hole. Valid outside the ergosphere (r > 2 at the equator).
 */
export function cameraTetrad(pos: Vec3, forward: Vec3, right: Vec3, up: Vec3, a: number): Tetrad {
  const { g, f } = ksMetric(pos, a);
  const u: Vec4 = [1 / Math.sqrt(-g[0][0]), 0, 0, 0];

  const basis: Vec4[] = [];
  for (const v3 of [forward, right, up]) {
    let v: Vec4 = [0, v3[0], v3[1], v3[2]];
    // Remove the part along u (g(u,u) = -1) and along earlier axes.
    const gu = dot4(g, v, u);
    v = v.map((c, i) => c + gu * u[i]) as Vec4;
    for (const e of basis) {
      const ge = dot4(g, v, e);
      v = v.map((c, i) => c - ge * e[i]) as Vec4;
    }
    const n = Math.sqrt(dot4(g, v, v));
    basis.push(v.map((c) => c / n) as Vec4);
  }
  return { u, forward: basis[0], right: basis[1], up: basis[2], fCam: f };
}

/** Radius of the circular photon orbit in the equatorial plane. */
export function photonOrbitRadius(a: number, prograde: boolean): number {
  return 2 * (1 + Math.cos((2 / 3) * Math.acos(prograde ? -a : a)));
}

/** Event horizon radius r+ = 1 + sqrt(1 - a^2). */
export function horizonRadius(a: number): number {
  return 1 + Math.sqrt(1 - a * a);
}

/**
 * Exact shadow outline seen by a distant observer at inclination thetaObs
 * (radians, from the spin axis), after Bardeen (1973). Returns closed-curve
 * points (alpha, beta) in units of M: alpha horizontal (positive towards the
 * camera's right), beta along the projected spin axis.
 */
export function bardeenShadow(a: number, thetaObs: number, samples = 720): Array<[number, number]> {
  if (a < 1e-4) {
    const rc = 3 * Math.sqrt(3);
    return Array.from({ length: samples + 1 }, (_, i) => {
      const t = (2 * Math.PI * i) / samples;
      return [rc * Math.cos(t), rc * Math.sin(t)];
    });
  }
  const r1 = photonOrbitRadius(a, true);
  const r2 = photonOrbitRadius(a, false);
  const sinT = Math.sin(thetaObs);
  const cosT = Math.cos(thetaObs);
  const top: Array<[number, number]> = [];
  for (let i = 0; i <= samples; i++) {
    // Cosine spacing puts more samples near the ends, where the curve turns.
    const s = 0.5 - 0.5 * Math.cos((Math.PI * i) / samples);
    const r = r1 + (r2 - r1) * s;
    const xi = (r * r * (3 - r) - a * a * (r + 1)) / (a * (r - 1));
    const eta = (r ** 3 * (4 * a * a - r * (r - 3) ** 2)) / (a * a * (r - 1) ** 2);
    const beta2 = eta + a * a * cosT * cosT - (xi * xi * cosT * cosT) / (sinT * sinT);
    if (beta2 < 0) continue;
    top.push([-xi / sinT, Math.sqrt(beta2)]);
  }
  const bottom = top.map(([al, be]) => [al, -be] as [number, number]).reverse();
  return [...top, ...bottom, top[0]];
}
