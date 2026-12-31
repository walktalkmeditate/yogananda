"""Makes the places of the listening room out of photographs of 1863 to 1905: python rooms.py street village …

Each is one sheet without its sky, so that the sky over it can be alive. With it go a small picture of where water and
leaves are, for the ripples and the wind, and how near everything is, on a coarse grid, for the depth.
"""
import base64
import json
import sys
from dataclasses import dataclass, field

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

from make import OUT, above, columns, keep, rows
from parts import K, Cutter, Photograph, filled, resized, sky_behind, to_edges, without_sky

Image.MAX_IMAGE_PIXELS = None
GRID = (33, 25)
PARTS_WIDE = 480
cutter = Cutter()


@dataclass
class Room:
    """In pixels of the photograph at 1500 wide."""
    number: str
    box: tuple
    """Above this line, drawn from point to point, there is nothing but sky."""
    sky: list
    """Below this one there is no sky at all."""
    land: list
    dark: float = 0.16
    """Over how many rows it fades into the sky, where a photograph has clouds of its own that hide the mountains."""
    fades: float = 0
    """Leaves or rigging against the sky, where only its color says what is sky. `washed`: that color is read row by row from the gaps."""
    airy: bool = False
    washed: bool = False
    """Boxes further down through which the sky is seen, and boxes where the print is damaged."""
    gaps: list = field(default_factory=list)
    worn: list = field(default_factory=list)
    water: list = field(default_factory=list)
    dry: list = field(default_factory=list)
    leaves: list = field(default_factory=list)
    """Where windows and lamps are lit after dark, and how many: left, top, right, bottom, many."""
    lamps: list = field(default_factory=list)
    bare: list = field(default_factory=list)


ROOMS = {
    "street": Room("2017658177", (26, 16, 1482, 1108), [(0, 350), (1500, 350)], [(0, 470), (260, 440), (560, 460), (740, 420), (960, 450), (1190, 540), (1300, 520), (1500, 480)], lamps=[(60, 480, 560, 700, 20), (560, 400, 950, 470, 8), (740, 560, 1460, 770, 16)]),
    "village": Room("2017658188", (30, 26, 1478, 1096), [(0, 90), (120, 90), (260, 150), (480, 150), (660, 150), (760, 280), (880, 120), (960, 14), (1500, 14)], [(0, 500), (230, 520), (330, 520), (680, 560), (840, 520), (1000, 560), (1180, 480), (1300, 520), (1500, 520)], 0.2, airy=True, washed=True,
                    water=[(300, 1070), (700, 1085), (930, 1085), (560, 1060)], dry=[(400, 1000), (590, 1000), (800, 950), (200, 980)], leaves=[(110, 190), (300, 300), (600, 270), (700, 420), (1330, 150), (1250, 420), (1040, 420)], bare=[(850, 560), (300, 640), (1150, 560)], lamps=[(120, 590, 700, 690, 5), (760, 560, 1180, 680, 5)]),
    "ships": Room("2017658183", (18, 20, 1476, 1110), [(0, 380), (140, 330), (330, 310), (460, 360), (640, 300), (830, 210), (940, 300), (1100, 460), (1280, 460), (1500, 560)], [(0, 706), (50, 706), (56, 670), (500, 690), (512, 706), (655, 706), (660, 664), (810, 664), (1000, 690), (1010, 706), (1240, 706), (1250, 684), (1310, 684), (1320, 706), (1500, 706)], 0.13, airy=True, washed=True,
                  water=[(700, 960), (300, 980), (560, 760), (1130, 760), (200, 1040)], dry=[(330, 860), (640, 880), (780, 880), (1200, 980), (760, 710), (200, 720), (1270, 840)], lamps=[(70, 690, 510, 730, 8), (670, 680, 980, 730, 8), (1010, 700, 1450, 724, 12)]),
    "agra": Room("2017658158", (20, 16, 1456, 1128), [(0, 360), (340, 360), (360, 180), (480, 210), (650, 210), (790, 20), (940, 210), (1100, 220), (1200, 180), (1240, 360), (1500, 360)], [(0, 412), (572, 415), (640, 340), (703, 335), (706, 190), (790, 70), (876, 190), (880, 335), (940, 340), (1022, 415), (1500, 414)], 0.12,
                 water=[(790, 1060), (790, 720), (780, 850)], dry=[(700, 1000), (880, 1000), (790, 900)], leaves=[(200, 750), (1250, 700), (570, 950), (1040, 950), (670, 650), (900, 650)], bare=[(790, 560), (400, 900)], lamps=[(600, 440, 990, 560, 5), (300, 820, 1240, 960, 4)]),
    "south": Room("2017657628", (28, 20, 1480, 1084), [(0, 190), (1500, 190)], [(0, 320), (160, 300), (176, 226), (880, 234), (1170, 252), (1283, 284), (1302, 336), (1380, 356), (1500, 376)], gaps=[(1056, 296, 1146, 352)], leaves=[(200, 700), (120, 620)], bare=[(400, 700)], lamps=[(640, 860, 790, 960, 3), (940, 860, 1460, 1000, 8)]),
    "bombay": Room("2017658173", (28, 14, 1474, 1108), [(0, 110), (150, 110), (190, 280), (1500, 280)], [(0, 250), (100, 255), (116, 306), (190, 311), (1500, 311)], 0.14,
                   water=[(300, 390), (1000, 390), (1350, 330)], dry=[(100, 330), (850, 420), (300, 460), (1200, 460)], leaves=[(500, 800), (850, 800), (1250, 700), (200, 750), (1350, 950)], bare=[(800, 560), (400, 960)], lamps=[(240, 440, 1440, 560, 26), (160, 326, 1300, 376, 11)]),
    "boston": Room("2008679573", (26, 24, 1474, 1092), [(0, 270), (330, 280), (640, 480), (760, 560), (1000, 560), (1060, 330), (1160, 230), (1340, 190), (1500, 250)], [(0, 760), (1500, 760)], 0.24, airy=True,
                   water=[(700, 950), (300, 1000), (1200, 1000), (850, 1060)], dry=[(200, 860), (850, 820), (1250, 850)], leaves=[(250, 500), (1250, 500), (1320, 350), (760, 650), (560, 500)], bare=[(900, 680), (850, 800)], lamps=[(630, 740, 1040, 800, 8), (830, 650, 1040, 700, 6)]),
    "california": Room("2008678083", (36, 44, 1470, 758), [(1310, 0), (1330, 300), (1440, 480), (1500, 520)], [(0, 560), (290, 522), (400, 537), (480, 572), (640, 562), (690, 532), (750, 520), (830, 537), (900, 562), (1000, 557), (1080, 567), (1180, 572), (1290, 597), (1400, 537), (1500, 507)], 0.26, airy=True, washed=True,
                       leaves=[(400, 200), (1100, 250), (700, 200), (150, 250), (1320, 560)], bare=[(520, 640), (800, 600), (1200, 700)], lamps=[(770, 545, 950, 600, 6)]),
    "bavaria": Room("2002696317", (24, 36, 1474, 1042), [(0, 150), (1500, 150)], [(0, 290), (260, 250), (580, 225), (760, 220), (1000, 320), (1200, 370), (1500, 360)], 0.1, leaves=[(1420, 700), (900, 850), (1080, 850)], bare=[(700, 700), (760, 980)], lamps=[(30, 510, 1400, 600, 52)]),
    "london": Room("92518735", (36, 28, 1462, 1040), [(0, 440), (180, 420), (200, 140), (290, 30), (370, 140), (400, 440), (780, 440), (830, 330), (880, 440), (1130, 440), (1170, 340), (1210, 440), (1500, 540)], [(0, 640), (500, 560), (1500, 640)], 0.2, worn=[(1012, 628, 1068, 742)],
                   water=[(200, 950), (600, 1000), (700, 745), (1300, 1000), (500, 760)], dry=[(500, 840), (900, 860), (1200, 860), (320, 740), (700, 660)], lamps=[(215, 565, 1370, 684, 56), (1156, 478, 1178, 498, 1), (230, 726, 440, 744, 6), (75, 600, 200, 660, 6)]),
    "egypt": Room("2017656952", (24, 16, 1478, 1118), [(0, 280), (140, 280), (160, 400), (420, 400), (530, 320), (640, 400), (760, 300), (900, 130), (1020, 200), (1080, 320), (1120, 200), (1210, 160), (1260, 80), (1360, 60), (1500, 100)], [(0, 520), (720, 500), (1180, 486), (1290, 486), (1350, 410), (1500, 400)], 0.18,
                  water=[(500, 760), (900, 770), (300, 640), (1300, 770)], dry=[(700, 640), (800, 950), (350, 860), (150, 860), (590, 860), (200, 610)], leaves=[(900, 200), (830, 380), (1200, 230), (1350, 190), (1280, 320), (60, 350)], bare=[(1070, 420), (900, 480)], lamps=[(700, 510, 1460, 570, 9)]),
    "jerusalem": Room("2002725018", (54, 46, 1448, 1008), [(0, 10), (1500, 10)], [(0, 374), (250, 380), (600, 364), (900, 368), (1150, 357), (1300, 360), (1500, 374)], 0.2, airy=True, washed=True, lamps=[(260, 412, 1440, 486, 54), (940, 590, 1420, 760, 8)]),
    "srinagar": Room("1994.185", (10, 10, 1488, 1205), [(0, 120), (100, 150), (220, 260), (280, 290), (400, 380), (500, 520), (700, 600), (1300, 540), (1420, 480), (1500, 480)], [(0, 660), (1500, 660)], 0.2,
                     water=[(800, 1000), (1200, 900), (700, 800), (1000, 1100)], dry=[(150, 950), (650, 740), (950, 740)], leaves=[(260, 480), (380, 560)], bare=[(100, 400), (600, 670)], lamps=[(310, 650, 1280, 700, 24), (1300, 560, 1480, 720, 9)]),
    "lahore": Room("2024.5.26", (10, 10, 1490, 1120), [(0, 390), (1500, 370)], [(0, 560), (1500, 560)], 0.14, lamps=[(20, 610, 1460, 790, 30), (330, 980, 880, 1060, 5)]),
    "deodars": Room("2024.5.21", (10, 24, 1488, 1056), [(0, 10), (1500, 10)], [(0, 230), (180, 270), (380, 300), (470, 200), (640, 150), (780, 210), (900, 200), (1000, 160), (1120, 85), (1240, 130), (1330, 130), (1440, 110), (1500, 140)], fades=90),
}


def wash(photo: Photograph, open_: np.ndarray) -> np.ndarray:
    """These skies were printed as one wash that changes from the top down, so each row's brightest gaps say what color it has there."""
    light = photo.color.mean(2)
    found, at = [], []
    for row in range(0, photo.shape[0], 4):
        here = open_[row]
        if here.sum() < 60:
            continue
        low, high = np.percentile(light[row][here], (86, 98))
        found.append(np.median(photo.color[row][here & (light[row] >= low) & (light[row] <= high)], 0))
        at.append(row)
    every = np.stack([np.interp(np.arange(photo.shape[0]), at, gaussian_filter1d(np.array(found)[:, i], 9)) for i in range(3)], -1)
    return np.broadcast_to(every[:, None, :], photo.color.shape).astype("f4")


def sky_from(photo: Photograph, room: Room, inside: np.ndarray, near: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    if room.fades:
        line = np.interp(columns(photo)[0], [x for x, _ in room.land], [y for _, y in room.land])[None, :]
        t = np.clip((rows(photo) - line) / room.fades + 0.5, 0, 1)
        return t * t * (3 - 2 * t), photo.color
    sure = inside & (above(photo, room.sky) > 0.99)
    if sure.sum() < 20_000:
        sure = inside & (near < 0.01 * near.max()) & (above(photo, room.land) > 0.99)
    may = np.maximum(1 - above(photo, room.land), (1 - above(photo, room.sky)) * (near > 0.012 * near.max()))
    sky = wash(photo, inside & (above(photo, room.land, 1) > 0.99)) if room.washed else sky_behind(photo.color, sure)
    solid, clean = without_sky(photo.color, sky, may.astype("f4"), room.dark, 4000 if room.airy else 14)
    if room.airy:
        solid = np.clip((np.abs(photo.color - sky).max(2) - 0.05) / room.dark, 0, 1) * inside
    for left, top, right, bottom in room.gaps:
        here = (columns(photo) > left) & (columns(photo) < right) & (rows(photo) > top) & (rows(photo) < bottom)
        solid = np.where(here, np.clip((np.abs(photo.color - photo.color[round((top + bottom) / 2 * K), round((left + right) / 2 * K)]).max(2) - 0.08) / 0.16, 0, 1), solid)
    """Just over the land the sky was printed darker than anywhere, and what is left of it isn't taken out of the color."""
    by_land = above(photo, room.land, 6) - above(photo, [(x, y - 26) for x, y in room.land], 30)
    clean = np.where(by_land[..., None] > 0.02, np.maximum(clean, photo.color * 0.8), clean) if not room.washed else clean
    ground = 1 - above(photo, room.land, 6)
    if room.gaps:
        ground = np.minimum(ground, solid + (np.max([(columns(photo) > a) & (columns(photo) < c) & (rows(photo) > b) & (rows(photo) < d) for a, b, c, d in room.gaps], 0) == 0))
    return np.maximum(solid, ground), clean * (1 - ground[..., None]) + photo.color * ground[..., None]


def openings(photo: Photograph, boxes: list) -> list:
    """The darkest small places with light around them, which are windows and doors."""
    light = photo.color.mean(2)
    dark = gaussian_filter(light, 11 * K) - gaussian_filter(light, 2 * K)
    found = []
    for left, top, right, bottom, many in boxes:
        here = dark[round(top * K) : round(bottom * K) : 2, round(left * K) : round(right * K) : 2]
        apart = 0.62 * ((right - left) * (bottom - top) / many) ** 0.5
        order, mine = np.argsort(-here, axis=None), []
        for at in order[: here.size // 3]:
            row, column = divmod(int(at), here.shape[1])
            x, y = left + column * 2 / K, top + row * 2 / K
            if all((x - a) ** 2 + (y - b) ** 2 > apart**2 for a, b in mine):
                mine.append((x, y))
            if len(mine) == many:
                break
        found += [[round(x), round(y)] for x, y in mine]
    return found


def make(name: str) -> None:
    room = ROOMS[name]
    photo = Photograph(room.number)
    x, y = columns(photo), rows(photo)
    left, top, right, bottom = room.box
    inside = (x > left) & (x < right) & (y > top) & (y < bottom)
    for a, b, c, d in room.worn:
        crack = np.zeros(photo.shape, "f4")
        part = photo.color[round(b * K) : round(d * K), round(a * K) : round(c * K)].mean(2)
        crack[round(b * K) : round(d * K), round(a * K) : round(c * K)] = part > np.percentile(part, 88)
        photo.color = filled(photo.color, crack, ((a + c) / 2 - 150, (b + d) / 2 - 150, (a + c) / 2 + 150, (b + d) / 2 + 150))
    near = photo.distances()
    solid, clean = sky_from(photo, room, inside, near)
    keep(f"room-{name}", photo, clean, solid * inside, room.box, 1.2)

    crop = tuple(slice(round(a * K), round(b * K)) for a, b in ((top, bottom), (left, right)))
    small = (round(PARTS_WIDE * (bottom - top) / (right - left)), PARTS_WIDE)
    where = lambda yes, no: to_edges(photo, cutter.cut(photo, (0, 0, 1500, photo.shape[0] / K), yes, no), 4) if yes else np.zeros(photo.shape, "f4")
    water, leaves = where(room.water, room.dry), np.max([where([at], room.bare) for at in room.leaves] or [np.zeros(photo.shape, "f4")], 0)
    if name != "bombay":
        water = water * (y > min([at[1] for at in room.water] or [0]) - 120)
    parts = np.dstack([resized(part[crop], small, Image.BOX) for part in (water, leaves, np.zeros_like(water))])
    Image.fromarray((np.clip(parts, 0, 1) * 255).astype("u1")).save(OUT / f"room-{name}-parts.webp", quality=60, method=6)

    of_land = near[crop]
    """Smooth, because a coarse measure bends every straight line when the eye moves."""
    levels = gaussian_filter(resized(np.clip(of_land / np.percentile(of_land, 99.5), 0, 1), (GRID[1], GRID[0]), Image.BOX), 2.4, mode="nearest")
    known = json.loads((OUT / "deep.json").read_text("utf-8")) if (OUT / "deep.json").exists() else {}
    known[name] = {"near": base64.b64encode((np.clip(levels, 0, 1) * 255).astype("u1").tobytes()).decode(), "lamps": openings(photo, room.lamps)}
    (OUT / "deep.json").write_text(json.dumps(dict(sorted(known.items())), separators=(",", ":")) + "\n", "utf-8")


def main() -> None:
    for name in sys.argv[1:] or ROOMS:
        make(name)


if __name__ == "__main__":
    main()
