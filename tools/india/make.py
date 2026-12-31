"""India at night, from above: the relief, the heights and the rivers that the map of the book is drawn with. See README.md."""

import json
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.io import netcdf_file

SOUTH, NORTH, WEST, EAST = 4, 40, 62, 100
"""The part of the world that is kept, in degrees."""
PER_DEGREE = 48
WIDE, HIGH = (EAST - WEST) * PER_DEGREE, (NORTH - SOUTH) * PER_DEGREE
HEIGHTS = (190, 180)
HIGHEST_M = 8848
OUT = Path(__file__).parents[2] / "apps/web/src/map"

RIVERS = {
    "Ganges", "Yamuna", "Brahmaputra", "Indus", "Jhelum", "Chenab", "Ravi", "Beas", "Sutlej", "Ghaghara", "Gandak", "Gomati", "Son", "Chambal", "Betwa", "Kosi",
    "Narmada", "Tapi", "Mahanadi", "Godavari", "Krishna", "Kaveri", "Tungabhadra", "Hugli", "Hooghly", "Damodar", "Yarlung", "Meghna", "Padma", "Ganga", "Penner", "Wainganga", "Bhima", "Irrawaddy", "Karnali", "Tista", "Subarnarekha", "Brahmani", "Luni", "Mekong", "Salween",
}


def shapes(archive: Path):
    """The lines or outlines in a shapefile, each with what is known of it."""
    with zipfile.ZipFile(archive) as z:
        shp, dbf = (z.read(next(n for n in z.namelist() if n.endswith(end))) for end in (".shp", ".dbf"))
    count, header, size = struct.unpack("<IHH", dbf[4:12])
    fields, at = [], 32
    while dbf[at] != 0x0D:
        fields.append((dbf[at : at + 11].split(b"\0")[0].decode(), dbf[at + 16]))
        at += 32
    place = 100
    for i in range(count):
        row, known, k = dbf[header + i * size + 1 : header + (i + 1) * size], {}, 0
        for name, wide in fields:
            known[name] = row[k : k + wide].decode("utf-8", "replace").strip("\0 ")
            k += wide
        length = struct.unpack(">I", shp[place + 4 : place + 8])[0] * 2
        body = shp[place + 8 : place + 8 + length]
        place += 8 + length
        if struct.unpack("<I", body[:4])[0] == 0:
            continue
        parts, points = struct.unpack("<II", body[36:44])
        starts = [*struct.unpack(f"<{parts}I", body[44 : 44 + 4 * parts]), points]
        all_points = np.frombuffer(body, "<f8", points * 2, 44 + 4 * parts).reshape(-1, 2)
        yield known, [all_points[a:b] for a, b in zip(starts, starts[1:])]


def on_the_plate(points: np.ndarray, times: int = 1) -> list[tuple[float, float]]:
    return [((lon - WEST) * PER_DEGREE * times, (NORTH - lat) * PER_DEGREE * times) for lon, lat in points]


def near(points: np.ndarray, edge: float = 0) -> bool:
    (w, s), (e, n) = points.min(0), points.max(0)
    return e > WEST - edge and w < EAST + edge and n > SOUTH - edge and s < NORTH + edge


def land_mask(folder: Path) -> np.ndarray:
    plate = Image.new("L", (WIDE * 2, HIGH * 2), 0)
    draw = ImageDraw.Draw(plate)
    for name, fill in (("ne_10m_land", 255), ("ne_10m_lakes", 0)):
        for _, rings in shapes(folder / f"{name}.zip"):
            for ring in rings:
                if near(ring):
                    signed = np.sum(ring[:-1, 0] * ring[1:, 1] - ring[1:, 0] * ring[:-1, 1])
                    draw.polygon(on_the_plate(ring, 2), fill=fill if signed < 0 else 255 - fill)
    return np.asarray(plate.resize((WIDE, HIGH), Image.LANCZOS), float) / 255


def relief(heights: np.ndarray, land: np.ndarray) -> np.ndarray:
    """As the moon lights it from the upper left. Small hills are raised as well as great ones, or only the Himalaya would be seen."""
    up = np.maximum(heights, 0)
    light = np.zeros_like(up)
    for wide, much in ((0.8, 0.42), (2.5, 0.34), (8, 0.24)):
        soft = ndimage.gaussian_filter(up, wide)
        south, east = np.gradient(soft)
        slope = (east * 0.72 + south * 0.69) / wide**0.15
        usual = np.sqrt(ndimage.gaussian_filter(slope**2, 45)) + 5
        light += much * np.tanh(slope / usual * 0.75) * np.minimum(1, usual / 38) ** 0.42
    hollow = np.tanh((up - ndimage.gaussian_filter(up, 14)) / 620)
    high = np.clip(up / 6000, 0, 1)
    steep = np.sqrt(ndimage.gaussian_filter((up - ndimage.gaussian_filter(up, 7)) ** 2, 9))
    snow = np.clip((up - 4250) / 1100, 0, 1) * np.clip((steep - 130) / 330, 0, 1)
    snow = ndimage.gaussian_filter(snow, 0.7)
    lit = 0.17 + 0.10 * high**0.7 + 0.27 * light + 0.07 * hollow + snow * (0.36 + 0.5 * light)
    sea = 0.055 + 0.035 * np.clip(1 + heights / 3500, 0, 1)
    shore = np.clip(1 - ndimage.distance_transform_edt(land < 0.5) / 9, 0, 1) ** 2 * 0.05
    return np.clip(np.where(land > 0, lit * land, 0) + (1 - land) * (sea + shore), 0, 1)


def length_of(line: np.ndarray) -> float:
    return float(np.sum(np.hypot(*np.diff(line, axis=0).T)))


def thinned(line: np.ndarray, off: float) -> np.ndarray:
    """The same line with fewer points, never further off than this (Douglas and Peucker)."""
    if len(line) < 3:
        return line
    (x0, y0), (x1, y1) = line[0], line[-1]
    along = np.hypot(x1 - x0, y1 - y0)
    far = np.abs((x1 - x0) * (line[:, 1] - y0) - (y1 - y0) * (line[:, 0] - x0)) / along if along else np.hypot(line[:, 0] - x0, line[:, 1] - y0)
    k = int(np.argmax(far))
    if far[k] <= off:
        return line[[0, -1]]
    return np.vstack([thinned(line[: k + 1], off)[:-1], thinned(line[k:], off)])


def rivers(folder: Path) -> list[dict]:
    kept = []
    for known, lines in shapes(folder / "ne_10m_rivers_lake_centerlines.zip"):
        rank = int(float(known.get("scalerank") or 9))
        for line in lines:
            if rank > 7 or not near(line, -1):
                continue
            inside = line[(line[:, 0] > WEST) & (line[:, 0] < EAST) & (line[:, 1] > SOUTH) & (line[:, 1] < NORTH)]
            if len(inside) > 1 and length_of(inside) > 0.6:
                kept.append({"name": known.get("name"), "rank": rank, "line": thinned(inside, 0.008)})
    return kept


SHORES = (66, 98, 5, 27)


def shores(folder: Path) -> list[list[float]]:
    """The coast of India and its neighbors, in pieces, for the photograph alone is too coarse from near."""
    west, east, south, north = SHORES
    kept = []
    for _, rings in shapes(folder / "ne_10m_land.zip"):
        for ring in rings:
            within = (ring[:, 0] > west) & (ring[:, 0] < east) & (ring[:, 1] > south) & (ring[:, 1] < north)
            for piece in np.split(ring, np.flatnonzero(np.diff(within.astype(int))) + 1):
                if len(piece) > 1 and west < piece[0, 0] < east and south < piece[0, 1] < north and length_of(piece) > 0.5:
                    kept.append([round(float(v), 2) for v in thinned(piece, 0.012).ravel()])
    return kept


def main(folder: Path) -> None:
    with netcdf_file(folder / "heights.nc", mmap=False) as file:
        heights = np.array(file.variables["altitude"][:], float)[::-1]
    heights = ndimage.zoom(heights, (HIGH / heights.shape[0], WIDE / heights.shape[1]), order=1)
    land = land_mask(folder)
    OUT.mkdir(exist_ok=True)
    Image.fromarray((relief(heights, land) * 255).round().astype("uint8")).save(OUT / "relief.webp", quality=76, method=6)
    low = ndimage.zoom(ndimage.gaussian_filter(np.maximum(heights, 0) * land, 4), (HEIGHTS[1] / HIGH, HEIGHTS[0] / WIDE), order=1)
    ground = ndimage.zoom(land, (HEIGHTS[1] / HIGH, HEIGHTS[0] / WIDE), order=1)
    shape = np.dstack([low / HIGHEST_M, ground, np.zeros_like(low)])
    Image.fromarray((np.clip(shape, 0, 1) * 255).round().astype("uint8")).save(OUT / "shape.webp", lossless=True)
    found = rivers(folder)
    lines = {"rivers": [[one["rank"], [round(float(v), 2) for v in one["line"].ravel()]] for one in found], "shores": shores(folder)}
    (OUT / "waters.json").write_text(json.dumps(lines, separators=(",", ":")))
    print(len(found), "rivers:", ", ".join(sorted({f"{one['name']} {one['rank']}" for one in found})))
    for file in sorted(OUT.glob("*.*")):
        print(file.name, file.stat().st_size // 1024, "KB")


main(Path(sys.argv[1]))
