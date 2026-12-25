"""Draws the backgrounds that come with the app. They are our own work, under the same license.

    python3 scripts/backgrounds/draw.py      (needs numpy and Pillow)

Words lie on top, so every picture is calm, dark in the middle and free of small detail.
"""

import pathlib
import numpy as np
from PIL import Image

W, H = 1920, 1080
OUT = pathlib.Path(__file__).parents[2] / "packages/ui/src/backgrounds"
Y, X = np.mgrid[0:H, 0:W].astype(np.float64)
U, V = X / W, Y / H
ASPECT = W / H


def color(code):
    return np.array([int(code[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float64)


def gradient(stops):
    """Blends colours from the top to the bottom. stops: (height from 0 to 1, colour)."""
    places = [place for place, _ in stops]
    colors = np.array([color(code) for _, code in stops])
    return np.stack([np.interp(V, places, colors[:, c]) for c in range(3)], axis=-1)


def blend(picture, code, amount):
    amount = np.clip(amount, 0, 1)[..., None]
    return picture * (1 - amount) + color(code) * amount


def light(picture, code, amount):
    """Adds light, as a lamp would."""
    return 255 - (255 - picture) * (1 - color(code) / 255 * np.clip(amount, 0, 1)[..., None])


def glow(x, y, size, power=2.0):
    distance = np.hypot((U - x) * ASPECT, V - y) / size
    return np.exp(-(distance**power))


def noise(rng, across, down, octaves=5):
    """Smooth clouds between 0 and 1."""
    total = np.zeros((H, W))
    weight = 0.0
    for octave in range(octaves):
        grid = rng.random((down * 2**octave + 3, across * 2**octave + 3)).astype(np.float32)
        layer = Image.fromarray(grid).resize((W, H), Image.Resampling.BICUBIC)
        total += np.asarray(layer) * 0.5**octave
        weight += 0.5**octave
    total /= weight
    return (total - total.min()) / (total.max() - total.min())


def ridge(rng, base, height, roughness):
    """A line of hills across the picture."""
    x = np.linspace(0, 1, W)
    line = np.zeros(W)
    for octave in range(8):
        frequency = 1.6 * 2**octave
        points = rng.random(int(frequency) + 4)
        place = x * frequency
        left = np.floor(place).astype(int)
        part = place - left
        part = part * part * (3 - 2 * part)
        line += (points[left] * (1 - part) + points[left + 1] * part) * roughness**octave
    line = (line - line.min()) / (line.max() - line.min())
    return base - line * height


def below(line, soft=1.5):
    return np.clip((Y - line[None, :] * H) / soft + 0.5, 0, 1)


def sunrise(rng):
    sky = gradient([(0, "#0b1838"), (0.35, "#2b3568"), (0.6, "#8a4f6d"), (0.78, "#e08a5b"), (1, "#f4b56a")])
    clouds = noise(rng, 2, 9)
    sky = blend(sky, "#2a1f45", (clouds - 0.45) * 1.5 * np.clip(1.15 - V, 0, 1))
    sky = light(sky, "#ffcf87", glow(0.5, 0.86, 0.42) * 0.75)
    for base, height, shade in [(0.88, 0.08, "#5a3350"), (0.94, 0.1, "#34203f"), (1.0, 0.1, "#150f26")]:
        sky = blend(sky, shade, below(ridge(rng, base, height, 0.42)))
    return sky


def mountains(rng):
    picture = gradient([(0, "#0a1730"), (0.4, "#1d3a63"), (0.62, "#7d9fbe"), (1, "#a9c2d3")])
    shades = ["#4f7397", "#365a80", "#234468", "#142e4e", "#091a33"]
    for index, shade in enumerate(shades):
        base = 0.7 + index * 0.085
        line = ridge(rng, base, 0.2 - index * 0.018, 0.5)
        hill = below(line)
        picture = blend(picture, shade, hill)
        mist = hill * np.exp(-((V - base - 0.05) ** 2) / 0.004)
        picture = blend(picture, "#8fb0cb", mist * (0.34 - index * 0.06))
    return picture


def parchment(rng):
    picture = gradient([(0, "#f3e8d2"), (1, "#e9d9bb")])
    picture = blend(picture, "#c9ae82", noise(rng, 4, 3, 7) * 0.32)
    edge = np.clip(np.hypot((U - 0.5) * 1.35, (V - 0.5) * 1.35) - 0.45, 0, 1)
    return blend(picture, "#8a6636", edge * 0.9)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for index, draw in enumerate([sunrise, mountains, parchment]):
        rng = np.random.default_rng(24 + index)
        picture = draw(rng)
        # A little grain hides the steps that a projector shows in a smooth sky.
        picture = np.clip(picture + rng.normal(0, 1.6, (H, W, 1)), 0, 255).astype(np.uint8)
        Image.fromarray(picture).save(OUT / f"{draw.__name__}.webp", quality=82, method=6)
        small = np.asarray(Image.fromarray(picture).resize((64, 36), Image.Resampling.BOX)) / 255
        linear = np.where(small <= 0.04045, small / 12.92, ((small + 0.055) / 1.055) ** 2.4)
        brightness = linear @ [0.2126, 0.7152, 0.0722]
        low, high = np.percentile(brightness, [5, 95])
        size = (OUT / f"{draw.__name__}.webp").stat().st_size // 1000
        print(f"{draw.__name__}: darkest {low:.3f}, brightest {high:.3f}, {size} kB")


main()
