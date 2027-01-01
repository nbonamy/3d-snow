"""Generate a distant winter land-cover texture from the same elevation data.

The horizon needs more detail than the geometry budget can support. Derive
snow retention, shaded rock and the treeline once per map, in world space.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from sources import glo_grid


def sat(x):
    return np.clip(x, 0, 1)


def buttresses(h, x, y, u):
    """Break up the smoothed walls of the 30 m grid outside the game line."""
    rock = np.random.default_rng(411).standard_normal((219, 219), dtype=np.float32)

    def field(e, n):
        return map_coordinates(rock, (e, n), order=1, mode="grid-wrap")

    # Intersect two sets of fractures, with finer debris on their flanks.
    # Texture detail only. The mesh follows the measured ridges.
    a, b = field(x / 210, y / 210), field(-y / 195, x / 195)
    e, n = x + 40 * a, y + 38 * b
    wide = 0.5 - np.abs(field(e / 121, n / 94))
    fine = 0.5 - np.abs(field((0.91 * e - 0.53 * n) / 47, (0.49 * e + 0.81 * n) / 44))
    faces = 28 * wide + 19 * fine + 6.5 * field(x / 28 + b, y / 26 + a)
    slope = np.hypot(*np.gradient(h, u, u))
    weight = sat((slope - 0.31) * 2.25) * sat((h - 3800) / 710)
    h += weight * np.clip(faces, -30, 30)


def alpine(h, u, sx, sy, slope, sun, grain, variation, noise):
    # Wind strips convex ribs first. Streak the remaining snow down the
    # fall line, with finer layers of exposed rock across the slope.
    step = np.gradient(u)
    spurs = (h - gaussian_filter(h, 3.8)) / np.sqrt(step[:, None] * step)
    streaks = noise(2) + 0.6 * grain
    v, w = np.indices(h.shape, dtype=np.float32)
    norm = np.maximum(slope, 0.06)
    dx, dy = sx / norm, sy / norm
    ribs = streaks.copy()
    for i in [-5, -3, -1, 1, 3, 5]:
        ribs += map_coordinates(streaks, (v + i * dy, w + i * dx), order=1, mode="nearest")
    detail = 0.32 * variation + 0.18 * ribs
    strata = np.sin(h * 0.27 + 0.029 * u + 1.6 * detail)
    bare = sat((slope - 1.11 + 0.35 * detail + 0.15 * spurs + 0.115 * grain + 0.175 * strata) * 5.5)
    ice = sat((slope - 0.53 + 0.17 * detail) * 1.8) * (1 - bare)
    snow = 0.97 + 0.052 * grain + 0.04 * variation
    rock = np.clip(0.09 + 0.014 * ribs + 0.035 * (strata + grain), 0.016, 0.32)
    # Shade the fine details missing from the distant mesh.
    yd, xd = np.gradient(gaussian_filter(detail, 0.6) + 0.18 * spurs)
    shade = np.clip(-1.28 * (sun[0] * xd + sun[2] * yd), -0.85, 0.56)
    weight = sat((slope - 0.37) * 1.75)
    light = (snow + (rock - snow) * bare) * (1 - 0.13 * weight) * (1 + shade * weight)
    return light[:, :, None] * np.stack(
        [0.99 - 0.29 * ice, 1 - 0.12 * ice, 1.015 + 0.05 * ice], axis=2
    )


def landscape(spec, coord, ground, x, y, profiles):
    """Blend the local survey into the horizon identically on every grid."""
    h = glo_grid(coord, x, y)
    bounds = spec["bounds"]
    fade = np.minimum(
        np.minimum(x - bounds[0], y - bounds[1]), np.minimum(bounds[2] - x, bounds[3] - y)
    )
    region = fade > 0
    z = ground(x[region], y[region])
    local = sat(fade[region] / 240)
    h[region] += local * (z - h[region])
    if profiles:
        profiles(x, y, h)
    return h, region, local, z


def winter(name, spec, coord, centre, ground, trees, land, profiles=None):
    glacier = spec.get("ungroomed")
    resolution = 3072 if glacier else 2048
    low, high = centre.min(axis=0), centre.max(axis=0)
    origin = np.rint((low + high) * 0.5)
    step = np.ceil((2 * spec.get("sight", 11200) + (high - low).max()) / resolution)
    size = step * resolution
    u = (np.arange(resolution, dtype=np.float32) + 0.5 - resolution / 2) * step
    # Reserve more of the existing texture for nearby mountains when a
    # long view includes both the opposite wall and a distant valley.
    focus = spec.get("map_focus", 1)
    if focus != 1:
        u = focus * u / (1 - 2 * (1 - focus) * np.abs(u) / size)
    x, y = np.meshgrid(origin[0] + u, origin[1] - u)
    h, region, local, z = landscape(spec, coord, ground, x, y, profiles)
    if spec.get("region") == "khumbu":
        buttresses(h, x, y, u)
    rng = np.random.default_rng(42)

    def noise(scale=1):
        a = rng.standard_normal((resolution // scale,) * 2, dtype=np.float32)
        return a if scale == 1 else zoom(a, scale, order=1)

    sy, sx = np.gradient(h, u, u) if focus != 1 else np.gradient(h, step)
    slope = np.hypot(sx, sy)
    sun = np.array(spec["sun"])
    shadow = np.zeros_like(h)
    for d in [2, 3, 5, 8, 13, 21, 34, 55, 89, 144]:
        dy, dx = -round(sun[2] * d), -round(sun[0] * d)
        neighbour = np.roll(h, (dy, dx), axis=(0, 1))
        distance = d * step
        if focus != 1:
            distance = np.hypot((u - np.roll(u, dy))[:, None], u - np.roll(u, dx))
        shadow = np.maximum(shadow, sat(((neighbour - h) / distance - sun[1] + 0.05) * 7))
    grain = noise()
    variation = noise(8) + 0.72 * noise(4) + 0.48 * noise(2)
    shelter = sat(0.5 + (h - gaussian_filter(h, 2.1)) / (2.2 * step))
    ice = sat((slope - 0.47 + variation * 0.105 + grain * 0.075) * 4)
    forest = sat((spec["treeline"] - h + variation * 77) / 208) * spec["forest"]
    if "woodland" in spec:
        # Keep the mosaic of stands and open fields across the valley
        # and the radial gullies on the flanks of the volcano.
        classes = land(x, y)
        forest = np.where(classes == 0, forest, (classes == 10).astype("float32"))
        forest = gaussian_filter(forest, 0.68) * sat((spec["treeline"] + 150 - h) / 178)
        base_height = gaussian_filter(h, 2)
        ice = sat(ice + (base_height - h) * 0.028)
    forest[region] += local * (trees(x[region], y[region], z) - forest[region])
    forest *= sat((1 - slope) * 2.1)
    k = sat(0.8 + variation * 0.08 + grain * 0.14) * forest
    base = 0.98 - 0.74 * ice - 0.65 * k + 0.064 * grain + 0.04 * variation
    light = np.clip(base * (0.66 + 0.48 * shelter), 0.08, 1.15)
    rgb = np.stack([light * 0.98, light, light * 1.03], axis=2)
    if glacier:
        high = alpine(h, u, sx, sy, slope, sun, grain, variation, noise)
        blend = sat((h - spec["treeline"] - 120) / 480)
        rgb += blend[:, :, None] * (high - rgb)
    if "woodland" in spec:
        rgb *= 1 - forest[:, :, None] * np.array([0.92, 0.87, 0.79]) * spec["woodland"]
    if "snowline" in spec:
        # Otago's exposed tussock slopes and lake shore sit well below
        # the snowline. Retain the mapped lake rather than flooding all
        # of the low-lying farmland at the same elevation.
        classes = land(x, y)
        # Wind strips the convex ribs first. Hold snow in the gullies and
        # show dark schist on the exposed faces above the tussock line.
        crest = h - gaussian_filter(h, 4)
        snow = sat((h - spec["snowline"] + variation * 68 - slope * 100 - 3 * crest + 85) / 206)
        rock = sat((slope - 0.39 + 0.012 * crest + 0.10 * variation + 0.08 * grain) * 3)
        rgb *= 1 - (0.76 * rock * sat((h - 1270) / 200))[:, :, None]
        pasture = np.array([0.29, 0.21, 0.102]) * (1.0 - 0.8 * sat(slope * 1.5))[:, :, None]
        pasture[classes == 10] = [0.042, 0.067, 0.049]
        pasture[classes == 40] = [0.23, 0.24, 0.096]
        pasture[classes == 50] = [0.31, 0.32, 0.35]
        field = pasture * (0.67 + 0.19 * grain + 0.1 * variation + 0.18 * shelter)[:, :, None]
        rgb = field + (rgb - field) * snow[:, :, None]
    if "evergreens" in spec:
        # Dense spruce stands stay dark between snow-laden crowns.
        canopy = sat(forest * (0.95 + 0.31 * variation + 0.1 * grain))
        rgb *= 1 - canopy[:, :, None] * np.array([0.89, 0.8, 0.69]) * spec["evergreens"]
    rgb *= 1 - shadow[:, :, None] * [0.62, 0.50, 0.32]
    if "snowline" in spec:
        lake = classes == 80
        water = lake.astype("float32")
        shore = 1 - gaussian_filter(water, 5)
        open_water = lake & (h < spec["snowline"])
        tint = 0.72 + 1.6 * shore + 0.03 * variation
        rgb[open_water] = np.array([0.006, 0.141, 0.25]) * tint[open_water, None]
        # Snow-covered ice on the high tarns softens the 10 m land-cover
        # pixels that are visible from the summit.
        frost = gaussian_filter(water, 2.4) * sat((h - spec["snowline"]) / 200)
        rgb += (np.array([0.37, 0.58, 0.7]) - rgb) * frost[:, :, None]
    elif land:
        lake = np.zeros_like(region)
        lake[region] = land(x[region], y[region]) == 80
        rgb[lake] = [0.077, 0.28, 0.35]
    if "water" in spec:
        rgb[h < spec["water"]] = [0.049, 0.26, 0.38]
    pixels = (sat(rgb) ** (1 / 2.2) * 255).astype("uint8")
    path = Path("src/tour/data") / (name + ".webp")
    Image.fromarray(pixels).save(path, quality=78 if glacier else 88)
    return [*origin, size, focus] if focus != 1 else [*origin, size]
