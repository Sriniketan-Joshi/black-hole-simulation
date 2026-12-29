export type Vec3 = [number, number, number];

const DEG = Math.PI / 180;

function normalize(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export interface CameraBasis {
  position: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  tanHalfFov: number;
}

/**
 * Camera on a sphere around the black hole, always looking at the centre.
 *
 * inclination: angle from the +z axis (the disk's normal), as in v1.
 *   0 deg = looking straight down on the disk, 90 deg = edge-on.
 * azimuth: rotation about +z. The default -90 deg puts the camera on the
 *   -y side, which reproduces v1's camera exactly.
 */
export class OrbitCamera {
  static readonly DEFAULTS = {
    radius: 60,
    inclinationDeg: 72,
    azimuthDeg: -90,
    fovDeg: 42,
  };

  static readonly MIN_RADIUS = 8;
  static readonly MAX_RADIUS = 400;
  // Keep away from the poles, where the "up" direction is undefined.
  static readonly MIN_INCLINATION = 1;
  static readonly MAX_INCLINATION = 179;

  radius = OrbitCamera.DEFAULTS.radius;
  inclinationDeg = OrbitCamera.DEFAULTS.inclinationDeg;
  azimuthDeg = OrbitCamera.DEFAULTS.azimuthDeg;
  fovDeg = OrbitCamera.DEFAULTS.fovDeg;

  reset(): void {
    Object.assign(this, OrbitCamera.DEFAULTS);
  }

  orbit(dAzimuthDeg: number, dInclinationDeg: number): void {
    this.azimuthDeg = ((this.azimuthDeg + dAzimuthDeg + 540) % 360) - 180;
    this.inclinationDeg = Math.min(
      OrbitCamera.MAX_INCLINATION,
      Math.max(OrbitCamera.MIN_INCLINATION, this.inclinationDeg + dInclinationDeg),
    );
  }

  zoom(factor: number): void {
    this.radius = Math.min(OrbitCamera.MAX_RADIUS, Math.max(OrbitCamera.MIN_RADIUS, this.radius * factor));
  }

  basis(): CameraBasis {
    const inc = this.inclinationDeg * DEG;
    const az = this.azimuthDeg * DEG;
    const radial: Vec3 = [Math.sin(inc) * Math.cos(az), Math.sin(inc) * Math.sin(az), Math.cos(inc)];
    const position: Vec3 = [radial[0] * this.radius, radial[1] * this.radius, radial[2] * this.radius];
    const forward: Vec3 = [-radial[0], -radial[1], -radial[2]];
    const right = normalize(cross(forward, [0, 0, 1]));
    const up = normalize(cross(right, forward));
    return { position, forward, right, up, tanHalfFov: Math.tan((this.fovDeg * DEG) / 2) };
  }
}
