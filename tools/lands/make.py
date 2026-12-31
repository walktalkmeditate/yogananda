"""Makes the sheets that stand behind the altars out of photographs of the 1890s: python make.py benares galilee …

Each sheet is one part of a photograph with the rest cut away, so that the sky, the water, the boats and the mist around
it can be alive. sheets.json says which part of the photograph each one is.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from parts import K, Cutter, Photograph, bled, filled, sky_behind, to_edges, without_sky

OUT = Path(__file__).resolve().parents[2] / "apps/web/src/lands"
DENSITY = 1.4
QUALITY = 74
cutter = Cutter()


def keep(name: str, photo: Photograph, color: np.ndarray, solid: np.ndarray, box: tuple, density: float = DENSITY, quality: int = QUALITY) -> None:
    """Writes one sheet, and which part of the photograph it is."""
    left, top, right, bottom = (round(v * K) for v in box)
    size = (round((box[2] - box[0]) * density), round((box[3] - box[1]) * density))
    clean = bled(color, solid)[top:bottom, left:right]
    whole = np.dstack([clean, np.clip(solid, 0, 1)[top:bottom, left:right]])
    Image.fromarray((np.clip(whole, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").resize(size, Image.LANCZOS).save(OUT / f"{name}.webp", quality=quality, alpha_quality=86 if quality == QUALITY else 70, method=6, exact=True)
    known = json.loads((OUT / "sheets.json").read_text("utf-8")) if (OUT / "sheets.json").exists() else {}
    known[name] = {"box": list(box)}
    (OUT / "sheets.json").write_text(json.dumps(dict(sorted(known.items())), indent=2) + "\n", "utf-8")
    print(name, size, (OUT / f"{name}.webp").stat().st_size // 1000, "KB")


def rows(photo: Photograph) -> np.ndarray:
    return np.arange(photo.shape[0])[:, None] / K


def columns(photo: Photograph) -> np.ndarray:
    return np.arange(photo.shape[1])[None, :] / K


def skyless(photo: Photograph, color: np.ndarray, sure: np.ndarray, part: np.ndarray, dark: float, inward: int = 14) -> tuple[np.ndarray, np.ndarray]:
    return without_sky(color, sky_behind(color, sure), part, dark, inward)


def above(photo: Photograph, line: list[tuple[float, float]], soft: float = 2) -> np.ndarray:
    """What is over a line drawn from point to point across the photograph, such as where the water begins."""
    level = np.interp(columns(photo)[0], [x for x, _ in line], [y for _, y in line])[None, :]
    return np.clip((level - rows(photo)) / soft + 0.5, 0, 1)


def outlined(photo: Photograph, points: list[tuple[float, float]]) -> np.ndarray:
    """What is inside a line drawn by hand, for a thing whose parts are too unlike each other to be found by themselves."""
    mask = Image.new("L", photo.shape[::-1])
    ImageDraw.Draw(mask).polygon([(x * K, y * K) for x, y in points], fill=255)
    return np.asarray(mask, "f4") / 255


def galilee() -> None:
    photo = Photograph("2002725060")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 48) & (x < 1456) & (y > 44) & (y < 1074)
    hull = cutter.cut(photo, (240, 560, 1300, 860), [(600, 745), (1000, 740), (1190, 650)], [(700, 640), (300, 700), (640, 850)])
    wading = cutter.cut(photo, (240, 630, 380, 840), [(295, 720), (300, 770)], [(260, 700)])
    oar = cutter.cut(photo, (1000, 640, 1380, 840), [(1250, 773), (1310, 805), (1180, 740)], [(1250, 700), (1250, 810)])
    lake = 0.0128 * (y - 613)
    aboard = np.clip((near - np.maximum(lake, 0) - 0.55) / 0.35, 0, 1) * (y < 735) * (x > 338) * (x < 1212)
    sure = inside & (near < 0.02) & (y < 470)
    boat = np.max([hull, oar, aboard], 0)
    against_sky, clean = skyless(photo, photo.color, sure, (near > 0.6).astype("f4"), 0.3)
    high = 1 - np.clip((y - 455) / 30, 0, 1)
    solid = to_edges(photo, boat, 4) * (1 - high) + against_sky * high * (x > 730) * (x < 1060)
    keep("galilee-boat", photo, clean * high[..., None] + photo.color * (1 - high[..., None]), solid * inside, (325, 44, 1355, 830), 1.5)

    stones = np.max([cutter.cut(photo, box, yes, no) for box, yes, no in [
        ((44, 740, 520, 1080), [(350, 960), (120, 940), (240, 1035), (380, 860), (160, 850), (240, 865)], [(500, 900), (600, 1000)]),
        ((520, 790, 720, 900), [(620, 850)], [(540, 890)]),
        ((1000, 890, 1160, 980), [(1080, 940)], [(1010, 900)]),
        ((90, 740, 280, 840), [(150, 780), (220, 765), (230, 820)], [(100, 750)]),
    ]] + [wading], 0)
    keep("galilee-stones", photo, photo.color, to_edges(photo, stones, 4) * inside, (46, 640, 1160, 1074), 1.3)

    behind = filled(photo.color, np.maximum(boat, wading), (228, 0, 1357, 1129))
    land = 1 - above(photo, [(40, 318), (110, 336), (180, 372), (270, 425), (310, 470), (400, 490), (620, 482), (780, 488), (870, 478), (1010, 482), (1160, 492), (1290, 511), (1460, 505)])
    hills, clean = skyless(photo, behind, sure, land, 0.16, 8)
    keep("galilee-hills", photo, clean, hills * above(photo, [(0, 602), (1500, 600)]) * inside, (48, 306, 1456, 606), 1.2)


def benares() -> None:
    photo = Photograph("2017658166")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 22) & (x < 1476) & (y > 20) & (y < 1146)
    river = cutter.cut(photo, (0, 780, 1500, 1169), [(300, 1000), (1000, 1050), (1300, 1000), (700, 930)], [(340, 870), (900, 850), (1300, 880), (460, 850)])
    boat = cutter.cut(photo, (150, 740, 560, 960), [(340, 865), (380, 800), (330, 790), (410, 905)], [(500, 920), (250, 930), (460, 820)])
    oars = cutter.cut(photo, (160, 850, 300, 920), [(230, 888), (200, 895)], [(230, 860), (230, 910)])
    keep("benares-boat", photo, photo.color, to_edges(photo, np.maximum(boat, oars), 3), (170, 763, 500, 930), 1.8)
    behind = filled(photo.color, np.maximum(boat, oars), (120, 700, 520, 1100))
    sure = inside & (near < 0.02) & (y < 420)
    city, clean = skyless(photo, behind, sure, ((near > 0.12) | (y > 560)).astype("f4"), 0.2)
    shore = above(photo, [(0, 832), (150, 842), (290, 850), (440, 862), (640, 893), (820, 905), (950, 912), (1180, 922), (1200, 946), (1500, 948)])
    boat_was = (x > 150) & (x < 520)
    keep("benares-city", photo, clean, city * np.where(boat_was, shore, np.minimum(shore, 1 - to_edges(photo, river, 3))) * inside, (22, 40, 1476, 950))


def hooghly() -> None:
    photo = Photograph("2017658180")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 24) & (x < 1476) & (y > 20) & (y < 1112)
    river = cutter.cut(photo, (0, 470, 1500, 1165), [(850, 560), (1100, 640), (400, 640), (640, 790)], [(850, 690), (300, 720), (1400, 640), (700, 950), (1200, 900)])
    boats = {
        "red": cutter.cut(photo, (16, 530, 660, 790), [(300, 735), (120, 690), (560, 720), (250, 590)], [(500, 580), (420, 790)]),
        "waders": np.max([cutter.cut(photo, box, [at]) for box, at in [((410, 700, 470, 790), (440, 742)), ((345, 725, 410, 830), (376, 775)), ((85, 745, 150, 865), (118, 800)), ((110, 720, 160, 780), (133, 746))]], 0),
        "ferry": cutter.cut(photo, (400, 540, 770, 660), [(520, 620), (610, 600), (640, 630)], [(700, 560)]),
        "wood": cutter.cut(photo, (590, 600, 1100, 760), [(720, 680), (860, 680), (980, 730)], [(1000, 640), (640, 740)]),
        "right": cutter.cut(photo, (1200, 550, 1480, 780), [(1400, 720), (1340, 630), (1420, 660)], [(1250, 740), (1230, 600)]),
        "far": cutter.cut(photo, (590, 490, 760, 545), [(670, 521)], [(600, 500)]),
    }
    afloat = np.max(list(boats.values()), 0)
    hull = outlined(photo, [(42, 655), (70, 700), (110, 735), (170, 757), (250, 766), (350, 771), (470, 770), (540, 760), (590, 735), (628, 692), (560, 697), (420, 688), (300, 690), (180, 680), (80, 660)])
    load = outlined(photo, [(614, 644), (650, 641), (700, 633), (745, 631), (778, 648), (800, 655), (846, 640), (852, 613), (865, 613), (869, 640), (905, 665), (962, 708), (1078, 722), (1080, 731), (1000, 744), (850, 741), (720, 729), (652, 700)])
    red = np.max([boats["red"], boats["waders"] * (x > 340) * (x < 470), hull], 0)
    for name, mask, box in [("red", red, (24, 530, 660, 868)), ("wood", np.maximum(boats["wood"], load), (590, 600, 1100, 764)), ("ferry", np.maximum(boats["ferry"], boats["far"]), (400, 490, 770, 662)), ("right", boats["right"], (1200, 545, 1476, 780))]:
        keep(f"hooghly-{name}", photo, photo.color, to_edges(photo, mask, 3) * inside, box, 1.4)
    behind = filled(filled(photo.color, np.maximum(afloat, 0), (0, 430, 600, 1030)), np.maximum(afloat, 0), (560, 380, 1130, 950))
    sure = inside & (near < 0.02) & (y < 400)
    apart = np.abs(behind - sky_behind(behind, sure)).max(2)
    bank, clean = skyless(photo, behind, sure, ((y > 468) | ((y > 396) & (apart > 0.09))).astype("f4"), 0.16, 10)
    keep("hooghly-bank", photo, clean, bank * above(photo, [(0, 522), (120, 516), (400, 506), (640, 497), (900, 495), (1500, 491)]) * inside, (24, 395, 1476, 524), 1.4)
    people = [cutter.cut(photo, box, yes, no) for box, yes, no in [
        ((740, 780, 830, 960), [(778, 850), (782, 915)], [(750, 850)]),
        ((1310, 840, 1420, 1070), [(1358, 920), (1360, 990)], [(1320, 1000)]),
        ((990, 700, 1050, 800), [(1014, 745)], [(1000, 790)]),
        ((650, 720, 750, 800), [(680, 755), (715, 765)], [(660, 795)]),
        ((1200, 700, 1260, 790), [(1226, 740)], [(1210, 780)]),
    ]]
    bank_top = above(photo, [(0, 838), (250, 838), (480, 843), (700, 840), (800, 838), (1000, 838), (1120, 812), (1300, 806), (1500, 826)])
    shore = np.max([(1 - river) * (1 - bank_top), *people], 0)
    keep("hooghly-shore", photo, photo.color, to_edges(photo, shore, 3) * inside, (24, 700, 1476, 1112), 1.4)


def snows() -> None:
    photo = Photograph("2017657606")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 36) & (x < 1476) & (y > 24) & (y < 1150)
    sure = inside & (y < 170 - 0.0 * x) & (near < 0.02)
    land = (near > 0.035).astype("f4") * (y > 175)
    solid, clean = skyless(photo, photo.color, sure, land, 0.1, 10)
    keep("snows", photo, clean, solid * inside, (36, 170, 1476, 936), 1.4)
    hill = cutter.cut(photo, (0, 900, 1500, 1179), [(300, 1000), (900, 1050), (1250, 1080), (600, 980), (1400, 1040)], [(700, 905), (1200, 960), (1000, 930)])
    keep("snows-hill", photo, photo.color, to_edges(photo, hill, 4) * inside, (36, 930, 1476, 1100), 1.4)


def valley() -> None:
    photo = Photograph("2017657605")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 26) & (x < 1476) & (y > 24) & (y < 1150)
    sure = inside & (near < 0.02) & (y < 470)
    trees = np.clip((near - 1.05) / 0.5, 0, 1)
    solid, clean = skyless(photo, photo.color, sure, (near > 0.5).astype("f4"), 0.34, 10)
    high = 1 - np.clip((y - 470) / 60, 0, 1)
    keep("valley-trees", photo, clean * high[..., None] + photo.color * (1 - high[..., None]), np.maximum(solid * high, to_edges(photo, trees, 4)) * inside, (26, 24, 1476, 1150), 1.05, 55)
    behind = bled(photo.color, 1 - np.clip(trees * 3, 0, 1))
    snow = 1 - above(photo, [(0, 562), (130, 556), (260, 552), (370, 520), (430, 512), (520, 528), (600, 512), (720, 488), (840, 540), (880, 512), (960, 535), (1050, 552), (1120, 530), (1200, 540), (1330, 600), (1500, 625)])
    solid, clean = skyless(photo, behind, sure, snow, 0.12, 8)
    keep("valley-snows", photo, clean, solid * inside, (26, 470, 1476, 1100), 1.3)


def surf() -> None:
    photo = Photograph("2008678112")
    near, x, y = photo.distances(), columns(photo), rows(photo)
    inside = (x > 26) & (x < 1470) & (y > 20) & (y < 716)
    land = 1 - above(photo, [(0, 403), (880, 408), (922, 354), (1050, 347), (1140, 350), (1216, 335), (1330, 333), (1500, 338)])
    solid, clean = skyless(photo, photo.color, inside & (y < 390) & (y > 330) & (x < 860), land, 0.12, 6)
    keep("surf", photo, clean, solid * inside, (26, 326, 1470, 716), 1.42)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:]:
        globals()[name]()


if __name__ == "__main__":
    main()
