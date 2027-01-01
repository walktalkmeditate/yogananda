"""The cloths on the altars, from the Cleveland Museum of Art's own photographs, laid straight and lit evenly, and the marble under them.

    LANDS=private/lands PY tools/lands/cloths.py [NAME…]
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

MASTERS = Path(os.environ["LANDS"]) / "cloths"
OUT = Path(__file__).parents[2] / "apps/web/src/cloths"

# Which photograph, how far it is turned, how wide it is saved, and the corners of the part that is used: upper left,
# lower left, lower right, upper right, in the pixels of the museum's print-size file. The lower edge is the hem.
CLOTHS = {
    "altar": ("1916.1213", 0, 1024, [(390, 1780), (390, 3245), (2310, 3200), (2310, 1735)]),
    "jesus": ("1951.535", 0, 512, [(130, 90), (130, 3235), (1565, 3235), (1565, 90)]),
    "babaji": ("1934.199", 0, 1024, [(130, 215), (110, 2055), (3170, 2030), (3170, 260)]),
    "lahiri-mahasaya": ("1925.708", 0, 768, [(330, 165), (330, 1745), (2390, 1745), (2390, 165)]),
    "sri-yukteswar": ("1996.350", 0, 1280, [(560, 1335), (560, 2010), (2640, 2050), (2640, 1335)]),
    "yogananda": ("1953.374", 90, 900, [(110, 1900), (110, 3262), (1660, 3262), (1660, 1900)]),
    "within": ("1962.126", 0, 1024, [(135, 330), (130, 2235), (3235, 2235), (3250, 330)]),
    # What the altars wear on special days.
    "gold": ("1925.704", 0, 1024, [(905, 790), (875, 1580), (2725, 1580), (2735, 790)]),
    "christmas": ("1916.1447", 0, 1024, [(1036, 675), (1036, 1812), (2836, 1800), (2836, 646)]),
    "white": ("1929.76", 0, 1280, [(245, 2552), (212, 3292), (1502, 3337), (1505, 2597)]),
}


def evenly_lit(cloth: Image.Image) -> Image.Image:
    """Takes out the slow changes of light across the photograph, and leaves the cloth's own colors."""
    light = cloth.convert("L").filter(ImageFilter.GaussianBlur(cloth.width / 6))
    at = np.asarray(light, "f4")[..., None]
    return Image.fromarray(np.clip(np.asarray(cloth, "f4") * (at.mean() / np.maximum(at, 1)) ** 0.8, 0, 255).astype("u1"))


def save(picture: Image.Image, name: str, quality: int) -> None:
    file = OUT / f"{name}.webp"
    picture.save(file, quality=quality, method=6)
    print(name, *picture.size, f"{file.stat().st_size // 1024} KB")


def cloth(name: str) -> None:
    number, turned, wide, corners = CLOTHS[name]
    photo = Image.open(MASTERS / f"{number}.jpg").convert("RGB")
    if turned:
        photo = photo.rotate(turned, expand=True)
    (left, top), (_, bottom), (right, _), _ = corners
    high = round(wide * (bottom - top) / (right - left))
    flat = photo.transform((wide * 2, high * 2), Image.Transform.QUAD, [v for corner in corners for v in corner], Image.Resampling.BICUBIC)
    save(evenly_lit(flat.resize((wide, high), Image.Resampling.LANCZOS)), name, 66)


def plant() -> None:
    """One flowering bush out of a brocade, as the height of an inlay: 0 is the stone, and the gold rises toward its middle."""
    bush = Image.open(MASTERS / "1925.492.jpg").convert("RGB").crop((1330, 60, 1830, 700)).resize((1000, 1280), Image.Resampling.LANCZOS)
    red, green, _ = np.moveaxis(np.asarray(bush, "f4") / 255, 2, 0)
    gold = Image.fromarray((np.clip((green - 0.35 * red - 0.02) / 0.12, 0, 1) * 255).astype("u1"))
    # The slanting lines of the weave are filled, and the lines between petals are kept.
    whole = gold.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MedianFilter(5))
    soft = np.asarray(whole.filter(ImageFilter.GaussianBlur(2.5)), "f4") / 255
    round_ = np.asarray(whole.filter(ImageFilter.GaussianBlur(12)), "f4") / 255
    save(Image.fromarray((255 * soft * (0.45 + 0.55 * round_)).astype("u1")).resize((400, 512), Image.Resampling.LANCZOS), "plant", 80)


def marble() -> None:
    save(Image.open(MASTERS / "Marble012_Color.jpg").convert("RGB").resize((768, 768), Image.Resampling.LANCZOS), "marble", 62)


for name in sys.argv[1:] or [*CLOTHS, "plant", "marble"]:
    {"plant": plant, "marble": marble}.get(name, lambda name=name: cloth(name))()
