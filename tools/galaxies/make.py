"""make.py CATALOG.fits OUT.bin: where the galaxies are that shine the brightest in our sky, as the site draws them.

The catalog is the NASA/IPAC Extragalactic Database's Local Volume Sample (README.md says where it is). Of each galaxy only
four numbers are kept, each in two bytes: how far across, up and toward us it lies, in 10,000ths of a unit, and how bright it
truly is, in 100ths. The brightest come first.
"""
import sys
from pathlib import Path

import numpy as np

MANY = 45_000
UNIT_MPC = 130.0
FARTHEST_MPC = 320.0
NEAREST_MPC = 0.05
BYTES = {"A": "S", "D": ">f8", "E": ">f4", "L": "S1"}


def read(file: Path) -> np.ndarray:
    """The table of a FITS file, without loading what isn't asked for."""
    with file.open("rb") as f:
        def header() -> dict[str, str]:
            cards: dict[str, str] = {}
            while True:
                block = f.read(2880).decode("ascii")
                for i in range(0, 2880, 80):
                    card = block[i : i + 80]
                    if card.startswith("END "):
                        return cards
                    if card[8:10] == "= ":
                        cards[card[:8].strip()] = card[10:].split("/")[0].strip().strip("'").strip()

        header()
        table = header()
        begins = f.tell()
    fields = []
    for i in range(1, int(table["TFIELDS"]) + 1):
        form = table[f"TFORM{i}"]
        kind, many = form[-1], form[:-1]
        fields.append((table[f"TTYPE{i}"], BYTES[kind] + (many or "1") if kind == "A" else BYTES[kind]))
    return np.memmap(file, np.dtype(fields), "r", begins, (int(table["NAXIS2"]),))


def toward(ra: np.ndarray, dec: np.ndarray) -> np.ndarray:
    """Which way each is, in supergalactic measure: the great sheet of galaxies that ours is part of lies level."""
    galactic = np.array([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])
    sheet = np.array([[-0.7357425748, 0.6772612964, 0.0], [-0.0745537783, -0.0809914713, 0.9939225904], [0.6731453021, 0.7312711658, 0.1100812622]])
    ra, dec = np.radians(ra), np.radians(dec)
    return sheet @ galactic @ np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])


def chosen(table: np.ndarray) -> np.ndarray:
    """The brightest in the infrared, where our own galaxy's dust hides the least. Their distances were measured, not estimated from their colors."""
    far, seen = np.asarray(table["DistMpc"], float), np.asarray(table["m_Ks"], float)
    measured = np.char.startswith(np.char.strip(table["z_tech"].astype(str)), "SPEC") | (np.char.strip(table["ziDist_indicator"].astype(str)) != "")
    good = np.flatnonzero(np.isfinite(far) & np.isfinite(seen) & (seen > 0) & (far > NEAREST_MPC) & (far < FARTHEST_MPC) & measured)
    return good[np.argsort(seen[good])[:MANY]]


if __name__ == "__main__":
    table = read(Path(sys.argv[1]))
    rows = np.sort(chosen(table))
    far, seen = np.asarray(table["DistMpc"][rows], float), np.asarray(table["m_Ks"][rows], float)
    across, along, pole = toward(np.asarray(table["ra"][rows]), np.asarray(table["dec"][rows])) * far / UNIT_MPC
    light = 10 ** (-0.4 * (seen - 5 * np.log10(far)))
    bright = np.clip((light / np.median(light)) ** 0.33, 0.35, 3.2)
    first = np.argsort(-bright, kind="stable")
    numbers = np.stack([across * 10_000, pole * 10_000, -along * 10_000, bright * 100])[:, first].T.round().astype("<i2")
    Path(sys.argv[2]).write_bytes(numbers.tobytes())
    print(f"{len(numbers):,} galaxies, the middle one {np.median(far):.0f} million parsecs away, {len(numbers) * 8 // 1000} kB")
