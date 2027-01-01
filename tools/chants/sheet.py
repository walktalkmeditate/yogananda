"""Reads a printed chant off its page: every note's pitch and length, the bars and repeats, the ties, and the chord over each note.

Works on the engraving itself (Petrucci noteheads, drawn stems and beams), so nothing is guessed from a picture.
"""
import re
from dataclasses import dataclass, field

STEPS = [0, 2, 4, 5, 7, 9, 11]
HEADS = {"œ": 1.0, "˙": 2.0, "w": 4.0}
RESTS = {"Œ": 1.0, "‰": 0.5, "Ó": 2.0, "∑": 4.0, "≈": 0.25}
FLAGS = {"j": 1, "J": 1, "˚": 1, "r": 2, "R": 2}
BEYOND_A_FLAG = 8.3
"""How far to the right of a note its dot may be."""
CHORD = re.compile(r"^\(?([A-G][#b]?)(m|7|m7|9|6|maj7|sus4|sus|dim|add9|2|4)*\)?(/[A-G][#b]?)?\)?$")


@dataclass
class Note:
    x: float
    y: float
    staff: int
    midi: int
    beats: float
    chord: str | None = None
    tied: bool = False
    hold: bool = False
    slurred: bool = False
    words: list[str] = field(default_factory=list)
    rest: bool = False


@dataclass
class Bar:
    x: float
    staff: int
    thick: bool = False
    opens: bool = False
    closes: bool = False


@dataclass
class Sheet:
    notes: list[Note]
    bars: list[Bar]
    staves: list[tuple[float, float, float, float]]
    flats_sharps: int
    time: str


def _chars(page) -> list[tuple[str, float, float, float, str, float]]:
    return [
        (c["c"], c["bbox"][0], c["bbox"][2], c["origin"][1], span["font"], span["size"])
        for block in page.get_text("rawdict")["blocks"]
        for line in block.get("lines", [])
        for span in line["spans"]
        for c in span["chars"]
        if c["c"].strip()
    ]


def _staves(lines) -> list[tuple[float, float, float, float]]:
    """(top, bottom, left, right) of each five-line staff."""
    flat = sorted({(round(r.y0, 1), round(r.x0, 1), round(r.x1, 1)) for r in lines if abs(r.y1 - r.y0) < 0.2 and r.x1 - r.x0 > 150})
    found, i = [], 0
    while i + 4 < len(flat):
        five = flat[i : i + 5]
        gaps = [b[0] - a[0] for a, b in zip(five, five[1:])]
        if max(gaps) - min(gaps) < 0.6 and max(gaps) < 9:
            found.append((five[0][0], five[4][0], five[0][1], five[0][2]))
            i += 5
        else:
            i += 1
    return found


def _key(fifths: int) -> dict[int, int]:
    """The steps that a key bends, and which way."""
    order = [3, 0, 4, 1, 5, 2, 6] if fifths > 0 else [6, 2, 5, 1, 4, 0, 3]
    return {step: (1 if fifths > 0 else -1) for step in order[: abs(fifths)]}


def read(page) -> Sheet:
    drawings = page.get_drawings()
    strokes = [d["rect"] for d in drawings if d["type"] == "s" and d["items"][0][0] == "l"]
    widths = {tuple(round(v, 1) for v in d["rect"]): d.get("width") or 0 for d in drawings if d["type"] == "s"}
    boxes = [d["rect"] for d in drawings if d["type"] == "s" and d["items"][0][0] == "re"]
    beams = [d["rect"] for d in drawings if d["type"] == "f" and len(d["items"]) >= 3 and d["items"][0][0] == "l"]
    curves = [d["rect"] for d in drawings if d["type"] == "f" and d["items"][0][0] == "c"]
    staves = _staves(strokes)
    chars = _chars(page)
    music = [c for c in chars if c[4] == "Petrucci"]
    if not staves:
        return Sheet([], [], [], 0, "")
    middle = [(top + bottom) / 2 for top, bottom, *_ in staves]
    staff_of = lambda y: min(range(len(staves)), key=lambda i: abs(middle[i] - y))
    space = (staves[0][1] - staves[0][0]) / 4

    heads = [c for c in music if c[0] in HEADS]
    is_a_note_s = lambda sign: any(staff_of(head[3]) == staff_of(sign[3]) and abs(head[3] - sign[3]) < 1.4 and -1 < head[1] - sign[2] < 5 for head in heads)
    first_head = {i: min((c[1] for c in music if c[0] in HEADS and staff_of(c[3]) == i), default=0) for i in range(len(staves))}
    signs = {i: [c for c in music if c[0] in "#b" and staff_of(c[3]) == i and c[1] < staves[i][2] + 75 and c[1] < first_head[i] - 6 and not is_a_note_s(c)] for i in range(len(staves))}
    fifths = {i: len(own) * (1 if own and own[0][0] == "#" else -1) for i, own in signs.items()}
    keys = {i: _key(many) for i, many in fifths.items()}
    time = "".join(c[0] for c in sorted((c for c in music if c[0].isdigit() and c[1] < staves[0][2] + 80 and staff_of(c[3]) == 0), key=lambda c: c[3]))

    uprights = [r for r in strokes if abs(r.x1 - r.x0) < 0.2 and r.y1 - r.y0 > 6]
    bars: list[Bar] = []
    for r in uprights:
        for i, (top, bottom, left, _) in enumerate(staves):
            if abs(r.y0 - top) < 0.6 and abs(r.y1 - bottom) < 0.6 and r.x0 > left + 25:
                bars.append(Bar(r.x0, i, widths.get(tuple(round(v, 1) for v in r), 0) > 1.5))
    dots = [c for c in music if c[0] == "."]
    paired = {d for d in dots for e in dots if d is not e and abs(d[1] - e[1]) < 0.6 and 4 < abs(d[3] - e[3]) < 6.5}
    for bar in bars:
        if bar.thick:
            near = [d[1] - bar.x for d in paired if staff_of(d[3]) == bar.staff and abs(d[1] - bar.x) < 13]
            bar.opens, bar.closes = any(n > 0 for n in near), any(n < 0 for n in near)
    is_bar = {(round(b.x, 1), b.staff) for b in bars}
    stems = [r for r in uprights if (round(r.x0, 1), staff_of((r.y0 + r.y1) / 2)) not in is_bar]

    accidentals = [c for c in music if c[0] in "#bn" and c not in signs[staff_of(c[3])]]
    holds = [c for c in music if c[0] in "Uu"]
    # Smaller notes are ones that the page leaves open.
    wide = sorted(c[2] - c[1] for c in music if c[0] == "œ")
    usual = wide[len(wide) // 2] if wide else 0
    notes: list[Note] = []
    for glyph, x0, x1, y, _, _size in music:
        i = staff_of(y)
        if glyph in RESTS:
            notes.append(Note(x0, y, i, 0, RESTS[glyph], rest=True))
            continue
        if glyph not in HEADS or any(b.x0 < x0 and x1 < b.x1 and b.y0 < y < b.y1 + 2 for b in boxes):
            continue
        if x1 - x0 < 0.93 * usual:
            continue
        up = round((staves[i][1] - y) / (space / 2))
        step, octave = (2 + up) % 7, 4 + (2 + up) // 7
        bent = [a for a in accidentals if abs(a[3] - y) < 1.4 and -1 < x0 - a[2] < 9]
        change = {"#": 1, "b": -1, "n": 0}[bent[0][0]] if bent else keys[i].get(step, 0)
        beats = HEADS[glyph]
        if glyph == "œ":
            stem = min((s for s in stems if (abs(s.x0 - x1) < 1.4 or abs(s.x0 - x0) < 1.4) and s.y0 - 2 < y < s.y1 + 2), key=lambda s: s.y1 - s.y0, default=None)
            if stem:
                rises = abs(stem.y1 - y) < abs(stem.y0 - y)
                end = stem.y0 if rises else stem.y1
                halvings = sum(1 for b in beams if b.x0 - 1 <= stem.x0 <= b.x1 + 1 and b.y0 - 5.5 <= end <= b.y1 + 5.5)
                halvings += sum(FLAGS[c[0]] for c in music if c[0] in FLAGS and abs(c[1] - stem.x0) < 2.2 and staff_of(c[3]) == i)
                beats /= 2**halvings
        if any(d not in paired and 0 < d[1] - x1 < BEYOND_A_FLAG and abs(d[3] - y) < 3.4 for d in dots):
            beats *= 1.5
        held = any(abs((h[1] + h[2]) / 2 - (x0 + x1) / 2) < 8 and staff_of(h[3]) == i for h in holds)
        notes.append(Note(x0, y, i, 12 * (octave + 1) + STEPS[step] + change, beats, hold=held))
    notes.sort(key=lambda n: (n.staff, n.x))
    _keep_accidentals(notes, bars, accidentals)

    for a, b in zip(notes, notes[1:]):
        if a.rest or b.rest or a.staff != b.staff:
            continue
        for c in curves:
            if staff_of((c.y0 + c.y1) / 2) == a.staff and c.x0 - 5 <= a.x + 3 and c.x1 + 5 >= b.x + 3 and min(abs(c.y0 - a.y), abs(c.y1 - a.y)) < 16:
                if a.midi == b.midi and c.x1 - c.x0 < b.x - a.x + 8:
                    b.tied = True
                else:
                    b.slurred = True

    words = page.get_text("words")
    names = [(w[0], (w[1] + w[3]) / 2, w[4]) for w in words if CHORD.match(w[4])]
    for i, (top, _, left, _) in enumerate(staves):
        above = [(x, w.strip("()")) for x, y, w in names if top - 34 < y < top + 1 and x > left + 20]
        for x, w in sorted(above):
            at = min((n for n in notes if n.staff == i), key=lambda n: abs(n.x - x), default=None)
            if at:
                at.chord = w
    return Sheet(notes, sorted(bars, key=lambda b: (b.staff, b.x)), staves, fifths[0], time)


def _keep_accidentals(notes: list[Note], bars: list[Bar], accidentals) -> None:
    """An accidental holds for its line until the next bar."""
    for a in accidentals:
        change = {"#": 1, "b": -1, "n": 0}[a[0]]
        owner = min((n for n in notes if not n.rest and abs(n.y - a[3]) < 1.4 and n.x > a[1]), key=lambda n: n.x - a[1], default=None)
        if not owner:
            continue
        ends = min((b.x for b in bars if b.staff == owner.staff and b.x > owner.x), default=1e9)
        natural = owner.midi - change
        for n in notes:
            if n is not owner and not n.rest and n.staff == owner.staff and abs(n.y - owner.y) < 0.3 and owner.x < n.x < ends:
                n.midi = natural + change
