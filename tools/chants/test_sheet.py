from pymupdf import Rect

from draft import one_note
from sheet import Note, read


class Page:
    """An engraved page, drawn staff by staff: each has five lines 5 apart, the lowest of them E4."""

    def __init__(self, staves: int):
        self.bottoms = [120.0 + 100 * i for i in range(staves)]
        self.strokes = [Rect(50, b - 5 * line, 550, b - 5 * line) for b in self.bottoms for line in range(5)]
        self.chars: list[tuple[str, float, float, float]] = []

    def sign(self, glyph: str, x: float, staff: int, steps: int, wide: float = 5) -> None:
        self.chars.append((glyph, x, x + wide, self.bottoms[staff] - 2.5 * steps))

    def quarter(self, x: float, staff: int, steps: int) -> None:
        self.sign("œ", x, staff, steps)
        y = self.bottoms[staff] - 2.5 * steps
        self.strokes.append(Rect(x + 5, y - 17, x + 5, y))

    def eighth(self, x: float, staff: int, steps: int) -> None:
        self.quarter(x, staff, steps)
        self.chars.append(("j", x + 5, x + 9, self.bottoms[staff] - 2.5 * steps - 17))

    def get_drawings(self):
        return [{"rect": r, "type": "s", "items": [("l",)], "width": 0.5} for r in self.strokes]

    def get_text(self, kind: str):
        if kind == "words":
            return []
        chars = [{"c": c, "bbox": (x0, y - 5, x1, y), "origin": (x0, y)} for c, x0, x1, y in self.chars]
        return {"blocks": [{"lines": [{"spans": [{"font": "Petrucci", "size": 20, "chars": chars}]}]}]}


def test_a_dot_may_stand_beyond_the_flag_of_its_note():
    page = Page(1)
    page.eighth(200, 0, 3)
    page.sign(".", 213, 0, 3, 2)
    page.quarter(260, 0, 3)
    assert [n.beats for n in read(page).notes] == [0.75, 1.0]


def test_a_second_flag_halves_a_note_again():
    page = Page(1)
    page.eighth(200, 0, 3)
    page.sign("˚", 205, 0, 8)
    assert [n.beats for n in read(page).notes] == [0.25]


def test_each_staff_has_its_own_key():
    page = Page(2)
    page.sign("#", 70, 0, 8)
    page.quarter(200, 0, 1)
    page.quarter(200, 1, 1)
    assert [n.midi for n in read(page).notes] == [66, 65]


def test_a_chord_over_a_rest_belongs_to_the_next_note():
    rest, note = Note(10, 0, 0, 0, 1.0, chord="Em", rest=True), Note(20, 0, 0, 59, 1.0)
    assert one_note([rest, note])[0].chord == "Em"


def test_a_sharp_before_the_first_note_of_a_staff_is_that_note_s_own():
    page = Page(2)
    page.quarter(200, 0, 1)
    page.sign("#", 95, 1, 2)
    page.quarter(103, 1, 2)
    page.quarter(200, 1, 1)
    assert [n.midi for n in read(page).notes] == [65, 68, 65]
