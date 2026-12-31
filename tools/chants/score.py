"""A chant as it is printed: its lines, each with its words, notes and chords, and the order in which they are sung.

A line's notes look like "[C]E4 E4 E4:e E4:e E4 | [G]D4:h.^". A note alone is one beat; :e is half of one, :s a quarter, :h two,
:w four, a dot adds half, and a number is so many beats. "~" carries the syllable before it on, and "^" is a note to be held.
"""
import re
from dataclasses import dataclass
from pathlib import Path

import yaml

LENGTHS = {"s": 0.25, "e": 0.5, "q": 1.0, "h": 2.0, "w": 4.0}
NAMES_OF_LENGTHS = {beats * (1.5 if dot else 1): name + dot for name, beats in LENGTHS.items() for dot in ("", ".")}
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
NOTE = re.compile(r"(?:\[(?P<chord>[^\]]+)\])?(?P<on>~)?(?P<step>[A-G])(?P<bent>[#b]?)(?P<octave>\d)(?::(?P<long>[sehqw]\.?|[\d.]+))?(?P<held>\^)?")


@dataclass(frozen=True)
class Note:
    midi: int
    beats: float
    syllable: int
    held: bool = False


@dataclass(frozen=True)
class Line:
    notes: list[Note]
    chords: list[tuple[float, str]]
    words: list[tuple[str, int]]
    """Each word, with the note on which it begins."""

    @property
    def beats(self) -> float:
        return sum(n.beats for n in self.notes)

    @property
    def text(self) -> str:
        return " ".join(word for word, _ in self.words)


def pitch(step: str, bent: str, octave: int) -> int:
    return 12 * (octave + 1) + STEPS[step] + {"": 0, "#": 1, "b": -1}[bent]


def name_of(midi: int) -> str:
    return f"{'C C# D D# E F F# G G# A A# B'.split()[midi % 12]}{midi // 12 - 1}"


def _length(said: str | None) -> float:
    if not said:
        return 1.0
    if said[0].isdigit():
        return float(said)
    return LENGTHS[said[0]] * (1.5 if said.endswith(".") else 1)


def line_of(words: str, notes: str) -> Line:
    read: list[Note] = []
    chords: list[tuple[float, str]] = []
    at, syllable = 0.0, -1
    for said in notes.replace("|", " ").split():
        found = NOTE.fullmatch(said)
        if not found:
            raise ValueError(f"cannot read the note {said}")
        syllable += not found["on"]
        if found["chord"]:
            chords.append((at, found["chord"]))
        beats = _length(found["long"])
        read.append(Note(pitch(found["step"], found["bent"], int(found["octave"])), beats, syllable, bool(found["held"])))
        at += beats
    sung = [word.split("-") for word in words.split()]
    count = sum(map(len, sung))
    if count != syllable + 1:
        raise ValueError(f"{count} syllables on {syllable + 1} notes: {words}")
    first = {n.syllable: i for i, n in reversed(list(enumerate(read)))}
    placed, k = [], 0
    for parts in sung:
        placed.append(("".join(parts), first[k]))
        k += len(parts)
    return Line(read, chords, placed)


@dataclass(frozen=True)
class Score:
    id: str
    title: str
    by: str
    beat: float
    """How long a beat is, in seconds."""
    up: int
    """How many half steps above the page it is played."""
    drone: tuple[str, str]
    pages: list[int]
    lines: dict[str, Line]
    together: list[str]
    softer: list[str]
    within: list[str]
    free: bool = False
    pulse: float = 0.5
    """How many beats the harp takes for each string."""
    timed: dict[str, list[list[float]]] | None = None
    """When a player really began each note, for each time a line is sung in one verse."""

    @staticmethod
    def of(said: dict, id: str) -> "Score":
        lines = {name: line_of(words, notes) for name, (words, notes) in said["lines"].items()}
        parts = {part: said[part].split() for part in ("together", "softer", "within")}
        for name in (n for names in parts.values() for n in names):
            if name not in lines:
                raise ValueError(f"{id} has no line {name}")
        own = {k: said[k] for k in ("free", "pulse", "timed") if k in said}
        return Score(id, said["title"], said["by"], said["beat"], said.get("up", 0), tuple(said["drone"].split()), said["pages"], lines, **parts, **own)


def load(scores: Path) -> list[Score]:
    """The chants of a folder's order.yaml, or of another list in it."""
    listed = scores / "order.yaml" if scores.is_dir() else scores
    return [Score.of(yaml.safe_load((listed.parent / f"{id}.yaml").read_text("utf-8")), id) for id in yaml.safe_load(listed.read_text("utf-8"))]
