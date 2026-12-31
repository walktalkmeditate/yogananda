"""check_scores.py BOOK.pdf SCORES: lays every score against its printed pages, and says where they differ."""
import difflib
import sys
from pathlib import Path

import pymupdf

from score import load
from sheet import read

NAMES = "C C# D D# E F F# G G# A A# B".split()


def printed(book, page: int) -> list[tuple[int, float]]:
    out: list[tuple[int, float]] = []
    for n in read(book[page - 1]).notes:
        if n.tied and out and out[-1][0] == n.midi:
            out[-1] = (n.midi, out[-1][1] + n.beats)
        elif not n.rest:
            out.append((n.midi, n.beats))
    return out


def missing(line: list[tuple[int, float]], page: list[tuple[int, float]]) -> str:
    """What a line has that the page has nowhere in that order: small notes the page offers beside it may be passed over."""
    best = None
    for start in range(len(page)):
        same = difflib.SequenceMatcher(None, page[start : start + len(line) + 4], line, False)
        lost = [n for tag, _, _, k, l in same.get_opcodes() if tag != "equal" for n in line[k:l]]
        best = lost if best is None or len(lost) < len(best) else best
    return " ".join(f"{NAMES[m % 12]}{m // 12 - 1}:{b:g}" for m, b in best or [])


if __name__ == "__main__":
    book = pymupdf.open(sys.argv[1])
    for score in load(Path(sys.argv[2])):
        pages = [[n for p in score.pages if (p < 140) == low for n in printed(book, p)] for low in (True, False)]
        lost = {name: min((missing([(n.midi, n.beats) for n in line.notes], page) for page in pages), key=len) for name, line in score.lines.items()}
        print(f"{score.title}: {len(lost)} lines,", "; ".join(f"line {name} has {what}" for name, what in lost.items() if what) or "all as printed")
