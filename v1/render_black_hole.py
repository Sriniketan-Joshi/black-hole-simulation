#!/usr/bin/env python3
"""
Schwarzschild black-hole ray tracer.

This first v1 renderer traces null geodesics around a non-spinning black hole
and shades an idealized optically thick accretion disk. Units use G = c = M = 1,
so the event horizon is at r = 2 and the photon sphere is at r = 3.
"""

from __future__ import annotations

import argparse
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
from PIL import Image, ImageFilter


ACTIVE = np.int8(0)
DISK_HIT = np.int8(1)
CAPTURED = np.int8(2)
BACKGROUND = np.int8(3)
UNFINISHED = np.int8(4)


@dataclass(frozen=True)
class RenderConfig:
    width: int = 640
    height: int = 400
    samples: int = 1
    seed: int = 7
    mass: float = 1.0
    observer_radius: float = 60.0
    inclination_degrees: float = 72.0
    horizontal_fov_degrees: float = 42.0
    disk_inner_radius: float = 6.0
    disk_outer_radius: float = 32.0
    emissivity_power: float = 2.25
    dphi: float = 0.004
    max_phi: float = 8.0 * math.pi
    background_radius: float = 90.0
    exposure: float = 4.0
    bloom: bool = True
    bloom_radius: float = 7.0
    bloom_strength: float = 0.28
    texture_strength: float = 0.11


def normalize(v: np.ndarray, axis: int = -1, eps: float = 1.0e-12) -> np.ndarray:
    norm = np.linalg.norm(v, axis=axis, keepdims=True)
    return v / np.maximum(norm, eps)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def camera_basis(inclination_degrees: float) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Return observer radial, forward, right, and up unit vectors."""
    inc = math.radians(inclination_degrees)
    observer_radial = np.array([0.0, -math.sin(inc), math.cos(inc)], dtype=np.float64)
    forward = -observer_radial
    right = np.array([1.0, 0.0, 0.0], dtype=np.float64)
    up = normalize(np.cross(right, forward))
    return observer_radial, forward, right, up


def make_camera_rays(
    config: RenderConfig,
    jitter_x: np.ndarray | float,
    jitter_y: np.ndarray | float,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Create flattened camera rays and their geodesic plane bases."""
    h, w = config.height, config.width
    observer_radial, forward, right, up = camera_basis(config.inclination_degrees)

    xs = np.arange(w, dtype=np.float64)
    ys = np.arange(h, dtype=np.float64)
    xx, yy = np.meshgrid(xs, ys)

    if np.isscalar(jitter_x):
        jx = float(jitter_x)
        jy = float(jitter_y)
    else:
        jx = jitter_x.reshape(h, w)
        jy = jitter_y.reshape(h, w)

    aspect = w / h
    tan_half_fov = math.tan(math.radians(config.horizontal_fov_degrees) * 0.5)
    screen_x = (((xx + jx) / w) * 2.0 - 1.0) * tan_half_fov
    screen_y = (1.0 - ((yy + jy) / h) * 2.0) * tan_half_fov / aspect

    directions = normalize(
        forward[None, None, :]
        + screen_x[:, :, None] * right[None, None, :]
        + screen_y[:, :, None] * up[None, None, :]
    ).reshape(-1, 3)

    cos_psi = -np.sum(directions * observer_radial[None, :], axis=1)
    transverse = directions + cos_psi[:, None] * observer_radial[None, :]
    sin_psi = np.linalg.norm(transverse, axis=1)

    tangent = np.zeros_like(transverse)
    non_radial = sin_psi > 1.0e-12
    tangent[non_radial] = transverse[non_radial] / sin_psi[non_radial, None]
    tangent[~non_radial] = right
    return directions, observer_radial, tangent, np.clip(sin_psi, 0.0, 1.0)


def geodesic_rk4_step(
    u: np.ndarray,
    p: np.ndarray,
    h: float,
    mass: float,
) -> Tuple[np.ndarray, np.ndarray]:
    """Advance u = 1/r and p = du/dphi for d2u/dphi2 + u = 3Mu^2."""

    def accel(x: np.ndarray) -> np.ndarray:
        return 3.0 * mass * x * x - x

    k1_u = p
    k1_p = accel(u)

    u2 = u + 0.5 * h * k1_u
    p2 = p + 0.5 * h * k1_p
    k2_u = p2
    k2_p = accel(u2)

    u3 = u + 0.5 * h * k2_u
    p3 = p + 0.5 * h * k2_p
    k3_u = p3
    k3_p = accel(u3)

    u4 = u + h * k3_u
    p4 = p + h * k3_p
    k4_u = p4
    k4_p = accel(u4)

    next_u = u + (h / 6.0) * (k1_u + 2.0 * k2_u + 2.0 * k3_u + k4_u)
    next_p = p + (h / 6.0) * (k1_p + 2.0 * k2_p + 2.0 * k3_p + k4_p)
    return next_u, next_p


def positions_from_plane(
    radius: np.ndarray,
    phi: np.ndarray,
    observer_radial: np.ndarray,
    ray_tangent: np.ndarray,
) -> np.ndarray:
    cos_phi = np.cos(phi)
    sin_phi = np.sin(phi)
    basis = cos_phi[:, None] * observer_radial[None, :] + sin_phi[:, None] * ray_tangent
    return radius[:, None] * basis


def photon_direction_static_frame(
    radius: np.ndarray,
    phi: np.ndarray,
    p: np.ndarray,
    impact_parameter: np.ndarray,
    observer_radial: np.ndarray,
    ray_tangent: np.ndarray,
    mass: float,
) -> np.ndarray:
    """Approximate spatial photon direction in the local static orthonormal frame.

    The returned vector points along the backwards-traced ray. Negate it to get
    the emitted photon direction toward the camera.
    """
    cos_phi = np.cos(phi)
    sin_phi = np.sin(phi)
    e_r = cos_phi[:, None] * observer_radial[None, :] + sin_phi[:, None] * ray_tangent
    e_phi = -sin_phi[:, None] * observer_radial[None, :] + cos_phi[:, None] * ray_tangent

    f = np.maximum(1.0 - 2.0 * mass / radius, 1.0e-6)
    dr_dlambda = -p * impact_parameter
    dphi_dlambda = impact_parameter / np.maximum(radius * radius, 1.0e-12)

    radial_component = (dr_dlambda / np.sqrt(f))[:, None] * e_r
    angular_component = (radius * dphi_dlambda)[:, None] * e_phi
    return normalize(radial_component + angular_component)


def shade_disk(
    config: RenderConfig,
    radius: np.ndarray,
    position: np.ndarray,
    photon_forward_static: np.ndarray,
) -> np.ndarray:
    """Shade the first intersection with the thin disk."""
    mass = config.mass
    x = position[:, 0]
    y = position[:, 1]
    azimuth = np.arctan2(y, x)

    orbital_hat = normalize(np.stack((-y, x, np.zeros_like(x)), axis=1))
    orbital_speed = np.sqrt(np.clip(mass / np.maximum(radius - 2.0 * mass, 1.0e-6), 0.0, 0.92 * 0.92))
    gamma = 1.0 / np.sqrt(np.maximum(1.0 - orbital_speed * orbital_speed, 1.0e-6))
    cos_theta = np.sum(orbital_hat * photon_forward_static, axis=1)

    grav = np.sqrt(np.maximum(1.0 - 2.0 * mass / radius, 1.0e-6))
    grav /= math.sqrt(max(1.0 - 2.0 * mass / config.observer_radius, 1.0e-6))
    doppler = 1.0 / np.maximum(gamma * (1.0 - orbital_speed * cos_theta), 1.0e-4)
    redshift = np.clip(grav * doppler, 0.05, 4.0)

    inner = config.disk_inner_radius
    outer = config.disk_outer_radius
    edge = smoothstep(inner, inner + 0.8, radius) * (1.0 - smoothstep(outer - 3.0, outer, radius))
    emissivity = np.power(inner / np.maximum(radius, inner), config.emissivity_power)

    texture = 1.0
    if config.texture_strength > 0.0:
        bands = np.sin(9.0 * azimuth + 0.75 * radius) + 0.55 * np.sin(17.0 * azimuth - 1.15 * radius)
        texture += config.texture_strength * bands
        texture = np.clip(texture, 0.65, 1.35)

    heat = np.clip(redshift * np.power(inner / np.maximum(radius, inner), 0.55), 0.0, 1.6)
    warm = np.array([1.0, 0.28, 0.055], dtype=np.float64)
    hot = np.array([1.0, 0.86, 0.42], dtype=np.float64)
    white = np.array([1.0, 0.97, 0.83], dtype=np.float64)
    mix_hot = np.clip((heat - 0.34) / 0.72, 0.0, 1.0)
    mix_white = np.clip((heat - 1.02) / 0.45, 0.0, 1.0)
    base = (1.0 - mix_hot[:, None]) * warm + mix_hot[:, None] * hot
    base = (1.0 - mix_white[:, None]) * base + mix_white[:, None] * white

    intensity = config.exposure * emissivity * edge * np.power(redshift, 3.0) * texture
    return base * intensity[:, None]


def hash01(x: np.ndarray) -> np.ndarray:
    return np.mod(np.sin(x) * 43758.5453123, 1.0)


def sample_background(direction: np.ndarray) -> np.ndarray:
    """Analytic distant sky used for rays that escape instead of hitting the disk."""
    d = normalize(direction)
    lon = np.arctan2(d[:, 1], d[:, 0])
    lat = np.arcsin(np.clip(d[:, 2], -1.0, 1.0))

    band_center = 0.10 * np.sin(2.0 * lon) + 0.045 * np.sin(5.0 * lon + 1.8)
    milky_band = np.exp(-np.square((lat - band_center) / 0.085))
    sky = np.zeros((direction.shape[0], 3), dtype=np.float64)
    sky += milky_band[:, None] * np.array([0.030, 0.036, 0.052], dtype=np.float64)

    cell_x = np.floor((lon / (2.0 * math.pi) + 0.5) * 1200.0)
    cell_y = np.floor((lat / math.pi + 0.5) * 600.0)
    rnd = hash01(cell_x * 127.1 + cell_y * 311.7)
    stars = rnd > 0.9972
    star_strength = np.square((rnd - 0.9972) / (1.0 - 0.9972))
    star_color = np.stack(
        (
            0.9 + 0.2 * hash01(cell_x * 19.1 + cell_y * 7.7),
            0.86 + 0.14 * hash01(cell_x * 3.3 + cell_y * 91.7),
            0.75 + 0.25 * hash01(cell_x * 47.2 + cell_y * 11.3),
        ),
        axis=1,
    )
    sky += stars[:, None] * star_strength[:, None] * star_color * 0.50
    return sky


def trace_sample(config: RenderConfig, jitter_x: np.ndarray | float, jitter_y: np.ndarray | float) -> Tuple[np.ndarray, Dict[str, int]]:
    directions, observer_radial, ray_tangent, sin_psi = make_camera_rays(config, jitter_x, jitter_y)
    count = directions.shape[0]

    mass = config.mass
    horizon = 2.0 * mass
    observer_f = 1.0 - horizon / config.observer_radius
    impact_parameter = config.observer_radius * sin_psi / math.sqrt(observer_f)
    u0 = 1.0 / config.observer_radius

    status = np.full(count, ACTIVE, dtype=np.int8)
    linear_rgb = np.zeros((count, 3), dtype=np.float64)
    u = np.full(count, u0, dtype=np.float64)
    phi = np.zeros(count, dtype=np.float64)
    p = np.zeros(count, dtype=np.float64)

    can_trace = impact_parameter > 1.0e-8
    initial_radical = np.maximum(1.0 / np.maximum(impact_parameter * impact_parameter, 1.0e-30) - u0 * u0 + 2.0 * mass * u0**3, 0.0)
    p[can_trace] = np.sqrt(initial_radical[can_trace])
    status[~can_trace] = CAPTURED

    h = config.dphi
    steps = max(1, int(math.ceil(config.max_phi / h)))

    for _ in range(steps):
        active_idx = np.flatnonzero(status == ACTIVE)
        if active_idx.size == 0:
            break

        old_u = u[active_idx]
        old_p = p[active_idx]
        old_phi = phi[active_idx]
        old_radius = 1.0 / np.maximum(old_u, 1.0e-30)
        old_position = positions_from_plane(old_radius, old_phi, observer_radial, ray_tangent[active_idx])
        old_z = old_position[:, 2]

        new_u, new_p = geodesic_rk4_step(old_u, old_p, h, mass)
        new_phi = old_phi + h
        valid = np.isfinite(new_u) & np.isfinite(new_p) & (new_u > 0.0)
        new_radius = np.empty_like(new_u)
        new_radius[valid] = 1.0 / new_u[valid]
        new_radius[~valid] = config.background_radius * 2.0
        new_position = positions_from_plane(new_radius, new_phi, observer_radial, ray_tangent[active_idx])
        new_z = new_position[:, 2]

        crosses_disk_plane = valid & (old_z * new_z <= 0.0) & (np.abs(old_z - new_z) > 1.0e-12)
        crossed_and_hit = np.zeros_like(valid)

        if np.any(crosses_disk_plane):
            local_cross = np.flatnonzero(crosses_disk_plane)
            t = np.clip(old_z[local_cross] / (old_z[local_cross] - new_z[local_cross]), 0.0, 1.0)
            hit_phi = old_phi[local_cross] + t * h
            hit_u = old_u[local_cross] + t * (new_u[local_cross] - old_u[local_cross])
            hit_p = old_p[local_cross] + t * (new_p[local_cross] - old_p[local_cross])
            hit_radius = 1.0 / np.maximum(hit_u, 1.0e-30)
            hit_position = positions_from_plane(hit_radius, hit_phi, observer_radial, ray_tangent[active_idx[local_cross]])
            disk_radius = np.linalg.norm(hit_position[:, :2], axis=1)
            disk_hit = (
                (disk_radius >= config.disk_inner_radius)
                & (disk_radius <= config.disk_outer_radius)
                & (hit_radius > horizon * 1.0005)
            )
            if np.any(disk_hit):
                hit_global = active_idx[local_cross[disk_hit]]
                back_dir = photon_direction_static_frame(
                    hit_radius[disk_hit],
                    hit_phi[disk_hit],
                    hit_p[disk_hit],
                    impact_parameter[hit_global],
                    observer_radial,
                    ray_tangent[hit_global],
                    mass,
                )
                linear_rgb[hit_global] = shade_disk(config, disk_radius[disk_hit], hit_position[disk_hit], -back_dir)
                status[hit_global] = DISK_HIT
                crossed_and_hit[local_cross[disk_hit]] = True

        alive = ~crossed_and_hit
        captured = alive & valid & (new_radius <= horizon * 1.0005)
        if np.any(captured):
            status[active_idx[captured]] = CAPTURED

        escaped = alive & (~captured) & ((~valid) | ((new_radius >= config.background_radius) & (new_p < 0.0)))
        if np.any(escaped):
            esc_global = active_idx[escaped]
            usable_radius = np.where(valid[escaped], new_radius[escaped], old_radius[escaped])
            usable_phi = np.where(valid[escaped], new_phi[escaped], old_phi[escaped])
            usable_p = np.where(valid[escaped], new_p[escaped], old_p[escaped])
            back_dir = photon_direction_static_frame(
                usable_radius,
                usable_phi,
                usable_p,
                impact_parameter[esc_global],
                observer_radial,
                ray_tangent[esc_global],
                mass,
            )
            linear_rgb[esc_global] = sample_background(back_dir)
            status[esc_global] = BACKGROUND

        still_active = alive & (~captured) & (~escaped)
        if np.any(still_active):
            update_global = active_idx[still_active]
            u[update_global] = new_u[still_active]
            p[update_global] = new_p[still_active]
            phi[update_global] = new_phi[still_active]

    unfinished = status == ACTIVE
    if np.any(unfinished):
        status[unfinished] = UNFINISHED
        idx = np.flatnonzero(unfinished)
        radius = 1.0 / np.maximum(u[idx], 1.0e-30)
        back_dir = photon_direction_static_frame(
            radius,
            phi[idx],
            p[idx],
            impact_parameter[idx],
            observer_radial,
            ray_tangent[idx],
            mass,
        )
        linear_rgb[idx] = sample_background(back_dir) * 0.35

    stats = {
        "disk_hits": int(np.count_nonzero(status == DISK_HIT)),
        "captured": int(np.count_nonzero(status == CAPTURED)),
        "background": int(np.count_nonzero(status == BACKGROUND)),
        "unfinished": int(np.count_nonzero(status == UNFINISHED)),
        "total_rays": int(count),
    }
    return linear_rgb.reshape(config.height, config.width, 3), stats


def tonemap(linear_rgb: np.ndarray, config: RenderConfig) -> Image.Image:
    mapped = 1.0 - np.exp(-np.maximum(linear_rgb, 0.0))
    mapped = np.power(np.clip(mapped, 0.0, 1.0), 1.0 / 2.2)
    base = Image.fromarray(np.uint8(np.clip(mapped * 255.0, 0.0, 255.0)), mode="RGB")

    if not config.bloom:
        return base

    bright = np.maximum(mapped - 0.45, 0.0) / 0.55
    bright_img = Image.fromarray(np.uint8(np.clip(bright * 255.0, 0.0, 255.0)), mode="RGB")
    bloom = bright_img.filter(ImageFilter.GaussianBlur(radius=config.bloom_radius))
    return Image.blend(base, Image.blend(base, bloom, alpha=config.bloom_strength), alpha=0.65)


def render(config: RenderConfig) -> Tuple[Image.Image, Dict[str, int]]:
    rng = np.random.default_rng(config.seed)
    accumulator = np.zeros((config.height, config.width, 3), dtype=np.float64)
    total_stats = {"disk_hits": 0, "captured": 0, "background": 0, "unfinished": 0, "total_rays": 0}

    for sample in range(config.samples):
        if config.samples == 1:
            jitter_x: np.ndarray | float = 0.5
            jitter_y: np.ndarray | float = 0.5
        else:
            jitter_x = rng.random(config.width * config.height)
            jitter_y = rng.random(config.width * config.height)

        sample_rgb, stats = trace_sample(config, jitter_x, jitter_y)
        accumulator += sample_rgb
        for key in total_stats:
            total_stats[key] += stats[key]
        print(
            f"sample {sample + 1}/{config.samples}: "
            f"disk={stats['disk_hits']} captured={stats['captured']} "
            f"background={stats['background']} unfinished={stats['unfinished']}"
        )

    accumulator /= float(config.samples)
    return tonemap(accumulator, config), total_stats


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Render a 2D image of a Schwarzschild black hole.")
    parser.add_argument("--width", type=int, default=RenderConfig.width)
    parser.add_argument("--height", type=int, default=RenderConfig.height)
    parser.add_argument("--samples", type=int, default=RenderConfig.samples)
    parser.add_argument("--seed", type=int, default=RenderConfig.seed)
    parser.add_argument("--output", type=Path, default=Path("output/black_hole.png"))
    parser.add_argument("--inclination", type=float, default=RenderConfig.inclination_degrees)
    parser.add_argument("--fov", type=float, default=RenderConfig.horizontal_fov_degrees)
    parser.add_argument("--observer-radius", type=float, default=RenderConfig.observer_radius)
    parser.add_argument("--disk-inner", type=float, default=RenderConfig.disk_inner_radius)
    parser.add_argument("--disk-outer", type=float, default=RenderConfig.disk_outer_radius)
    parser.add_argument("--dphi", type=float, default=RenderConfig.dphi)
    parser.add_argument("--max-phi", type=float, default=RenderConfig.max_phi)
    parser.add_argument("--exposure", type=float, default=RenderConfig.exposure)
    parser.add_argument("--no-bloom", action="store_true")
    parser.add_argument("--texture-strength", type=float, default=RenderConfig.texture_strength)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    config = RenderConfig(
        width=args.width,
        height=args.height,
        samples=max(1, args.samples),
        seed=args.seed,
        observer_radius=args.observer_radius,
        inclination_degrees=args.inclination,
        horizontal_fov_degrees=args.fov,
        disk_inner_radius=args.disk_inner,
        disk_outer_radius=args.disk_outer,
        dphi=args.dphi,
        max_phi=args.max_phi,
        exposure=args.exposure,
        bloom=not args.no_bloom,
        texture_strength=args.texture_strength,
    )

    if config.disk_inner_radius <= 2.0 * config.mass:
        raise ValueError("The disk inner radius must be outside the event horizon.")
    if config.disk_outer_radius <= config.disk_inner_radius:
        raise ValueError("The disk outer radius must be larger than the disk inner radius.")

    output_path = args.output
    if not output_path.is_absolute():
        output_path = Path(__file__).resolve().parent / output_path
    output_path.parent.mkdir(parents=True, exist_ok=True)

    image, stats = render(config)
    image.save(output_path)
    print(f"saved {output_path}")
    print(
        "aggregate: "
        f"rays={stats['total_rays']} disk={stats['disk_hits']} "
        f"captured={stats['captured']} background={stats['background']} "
        f"unfinished={stats['unfinished']}"
    )


if __name__ == "__main__":
    main()
