/**
 * Colour of a blackbody, for the disk's physical shading.
 *
 * Planck's law gives the spectrum; the CIE 1931 colour-matching functions
 * (multi-lobe Gaussian fit of Wyman, Sloan & Shirley 2013) turn it into XYZ,
 * then into linear sRGB.
 *
 * Key fact used by the shader: a blackbody at temperature T seen with
 * redshift factor g looks exactly like a blackbody at temperature g T
 * (I_nu / nu^3 is invariant), so one table indexed by temperature is enough.
 */

const HC_OVER_K_NM = 1.4387769e7; // hc / k in nm·K

function lobe(l: number, mu: number, s1: number, s2: number): number {
  const t = (l - mu) / (l < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}

function cie(l: number): [number, number, number] {
  const x = 1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2);
  const y = 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1);
  const z = 1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8);
  return [x, y, z];
}

/** Planck spectral radiance B_lambda (arbitrary overall scale), lambda in nm. */
function planck(lNm: number, T: number): number {
  const e = HC_OVER_K_NM / (lNm * T);
  if (e > 700) return 0;
  return 1 / (Math.pow(lNm * 1e-3, 5) * Math.expm1(e));
}

/** CIE XYZ of a blackbody at temperature T (arbitrary but consistent scale). */
export function blackbodyXYZ(T: number): [number, number, number] {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let l = 380; l <= 780; l += 2) {
    const b = planck(l, T);
    const [x, y, z] = cie(l);
    X += b * x;
    Y += b * y;
    Z += b * z;
  }
  return [X, Y, Z];
}

function xyzToLinearSRGB([X, Y, Z]: [number, number, number]): [number, number, number] {
  return [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ];
}

export interface BlackbodyTable {
  /** RGBA per entry: linear sRGB chromaticity scaled to luminance 1, and log10(Y). */
  data: Float32Array;
  size: number;
  log10TMin: number;
  log10TMax: number;
}

/**
 * Table over log10(T). Very hot or cool blackbodies fall outside the sRGB
 * gamut (a negative channel); those are desaturated towards white just enough
 * to fit, keeping their luminance.
 */
export function buildBlackbodyTable(size = 512, tMin = 500, tMax = 200000): BlackbodyTable {
  const log10TMin = Math.log10(tMin);
  const log10TMax = Math.log10(tMax);
  const data = new Float32Array(size * 4);
  for (let i = 0; i < size; i++) {
    const T = Math.pow(10, log10TMin + ((log10TMax - log10TMin) * i) / (size - 1));
    const xyz = blackbodyXYZ(T);
    const Y = Math.max(xyz[1], 1e-300);
    let rgb = xyzToLinearSRGB([xyz[0] / Y, 1, xyz[2] / Y]);
    const lo = Math.min(...rgb);
    if (lo < 0) {
      // Mix with white (1,1,1), which has luminance 1, until no channel is negative.
      const t = -lo / (1 - lo);
      rgb = rgb.map((c) => c * (1 - t) + t) as [number, number, number];
    }
    data.set([rgb[0], rgb[1], rgb[2], Math.log10(Y)], i * 4);
  }
  return { data, size, log10TMin, log10TMax };
}

/** log10 of the blackbody luminance Y at temperature T, on the table's scale. */
export function log10Luminance(T: number): number {
  return Math.log10(Math.max(blackbodyXYZ(T)[1], 1e-300));
}
