"""draft.py BOOK.pdf PAGE...: drafts a chant's score from its pages, words and all, for a person to check against them.

It says beside each line what doesn't add up: a bar that is too long or short, or more syllables than notes.
"""
import re
import sys

import pymupdf

from score import NAMES_OF_LENGTHS, name_of
from sheet import Note, Sheet, read


def syllables(page, sheet: Sheet, staff: int) -> list[list[tuple[str, float, bool]]]:
    """The rows of words under a staff: each syllable, where its middle is, and whether its word goes on."""
    _, bottom, left, _ = sheet.staves[staff]
    below = sheet.staves[staff + 1][0] - 30 if staff + 1 < len(sheet.staves) else bottom + 62
    chars = [
        (c["c"], c["bbox"][0], c["bbox"][2], c["origin"][1])
        for block in page.get_text("rawdict")["blocks"]
        for line in block.get("lines", [])
        for span in line["spans"]
        if "Times" in span["font"] and span["size"] < 12
        for c in span["chars"]
        if bottom + 6 < c["origin"][1] < below and c["c"].strip() and c["bbox"][0] > left + 20
    ]
    rows: dict[int, list] = {}
    for c in sorted(chars, key=lambda c: c[3]):
        row = next((y for y in rows if abs(y - c[3]) < 3), None)
        rows.setdefault(c[3] if row is None else row, []).append(c)
    out = []
    for _, row in sorted(rows.items()):
        parts: list[list] = []
        for text, x0, x1, _ in sorted(row, key=lambda c: c[1]):
            if parts and x0 - parts[-1][2] < 1.6 and text != "-" and parts[-1][0] != "-":
                parts[-1][0] += text
                parts[-1][2] = x1
            else:
                parts.append([text, x0, x1])
        said = []
        for i, (text, x0, x1) in enumerate(parts):
            if set(text) <= set("-_") or re.fullmatch(r"\d\.", text):
                continue
            text = re.sub(r"^\d\.\s*", "", text)
            goes_on = i + 1 < len(parts) and parts[i + 1][0] == "-"
            said.append((text, (x0 + x1) / 2, goes_on))
        if said:
            out.append(said)
    return out


def laid(said: list[tuple[str, float, bool]], notes: list[Note]) -> list[int] | None:
    """The note of each syllable: in order, one to each, and as near below it as they can be."""
    many, high = len(said), len(notes)
    if many > high:
        return None
    best = [[0.0] * (high + 1)] + [[float("inf")] * (high + 1) for _ in range(many)]
    for i in range(1, many + 1):
        for j in range(i, high + 1):
            here = best[i - 1][j - 1] + abs(said[i - 1][1] - notes[j - 1].x - 3)
            best[i][j] = min(best[i][j - 1], here)
    at, j = [], high
    for i in range(many, 0, -1):
        while best[i][j] == best[i][j - 1]:
            j -= 1
        at.append(j - 1)
        j -= 1
    return at[::-1]


def written(notes: list[Note], sung: set[int] | None, bars: list[float]) -> str:
    out, k = [], 0
    for i, n in enumerate(notes):
        while k < len(bars) and bars[k] < n.x:
            out.append("|")
            k += 1
        long = NAMES_OF_LENGTHS.get(n.beats, f"{n.beats:g}")
        carried = "~" if sung is not None and i and i not in sung else ""
        out.append(f"{f'[{n.chord}]' if n.chord else ''}{carried}{name_of(n.midi)}{'' if long == 'q' else ':' + long}{'^' if n.hold else ''}")
    return " ".join(out).strip("| ")


def one_note(notes: list[Note]) -> list[Note]:
    """Tied notes are one, and a rest only makes the note before it longer."""
    out: list[Note] = []
    waiting = None
    for n in notes:
        if n.rest:
            waiting = n.chord or waiting
        else:
            n.chord, waiting = n.chord or waiting, None
        if out and (n.rest or (n.tied and n.midi == out[-1].midi)):
            out[-1].beats += n.beats
        elif not n.rest:
            out.append(n)
    return out


if __name__ == "__main__":
    book = pymupdf.open(sys.argv[1])
    for number in map(int, sys.argv[2:]):
        page = book[number - 1]
        sheet = read(page)
        print(f"# page {number}, {sheet.flats_sharps:+} , time {sheet.time}")
        for staff in range(len(sheet.staves)):
            bars = [b for b in sheet.bars if b.staff == staff]
            cuts = [0.0, *(b.x for b in bars if b.opens or b.closes or b.thick), 1e4]
            rows = syllables(page, sheet, staff)
            for left, right in zip(cuts, cuts[1:]):
                notes = one_note([n for n in sheet.notes if n.staff == staff and left < n.x < right])
                if not notes:
                    continue
                opens = any(b.opens and abs(b.x - left) < 9 for b in bars)
                closes = any(b.closes and abs(b.x - right) < 9 for b in bars)
                inner = [b.x for b in bars if left < b.x < right and not b.thick]
                print(f"{'|:' if opens else '  '} {written(notes, None, inner)} {':|' if closes else ''}")
                for row in rows:
                    said = [s for s in row if left - 6 < s[1] < right + 2]
                    if not said:
                        continue
                    at = laid(said, notes)
                    words = "".join(text + ("-" if on else " ") for text, _, on in said).strip()
                    print(f"     \"{words}\"" + ("  !! more syllables than notes" if at is None else "" if len(at) == len(notes) else f"   {written(notes, set(at), inner)}"))
