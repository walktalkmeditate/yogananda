"""Turns a printed chant into a performance: when each note begins, and how the chant goes inward.

It has three stages. Together, every instrument plays. Softer, the harp thins and the strings fall away. Within, the tune is
silent and only its words go by, for whoever goes on singing it inside.
"""
import re
from dataclasses import dataclass

import numpy as np

from score import STEPS, Line, Score

LEAD_S = 7.0
"""The drone alone, before the first word."""
SLOWER = {"together": 1.0, "softer": 1.05, "within": 1.1}
GAIN = {"together": 1.0, "softer": 0.72, "within": 0.0}
BETWEEN_BEATS = 2.0
HELD, BREATH_BEATS = 1.6, 0.7


@dataclass(frozen=True)
class Sung:
    name: str
    stage: str
    line: Line
    at: list[float]
    end: float
    """When the line is over, breath and all."""
    gain: float
    turn: float
    """How far through its stage it comes, 0 to 1."""

    def when(self, beat: float) -> float:
        beats = np.cumsum([0] + [n.beats for n in self.line.notes])
        return float(np.interp(beat, beats, [*self.at, self.end]))


@dataclass(frozen=True)
class Performance:
    lines: list[Sung]
    end: float

    def stage(self, name: str) -> tuple[float, float]:
        own = [line for line in self.lines if line.stage == name]
        return own[0].at[0], own[-1].end


def _steps(line: Line, score: Score, slower: float, last: bool) -> list[float]:
    """How long each note is: a line leans forward in its middle and settles at its end."""
    beats = np.array([n.beats for n in line.notes])
    middle = (np.cumsum(beats) - beats / 2) / beats.sum()
    bend = 1 + (0.06 if score.free else 0.025) * np.cos(2 * np.pi * middle)
    steps = beats * score.beat * slower * bend * beats.sum() / (beats * bend).sum()
    if score.free:
        steps *= [HELD if n.held else 1 for n in line.notes]
        steps[-1] += BREATH_BEATS * score.beat
    if last:
        steps[middle > 0.5] *= 1.12
    return list(steps)


def perform(score: Score) -> Performance:
    sung, t = [], LEAD_S
    for stage in ("together", "softer", "within"):
        names = getattr(score, stage)
        turns: dict[str, int] = {}
        for i, name in enumerate(names):
            line, slower = score.lines[name], SLOWER[stage]
            own = (score.timed or {}).get(name)
            if own:
                played = own[turns.get(name, 0) % len(own)]
                steps = [s * slower for s in np.diff(played)]
                turns[name] = turns.get(name, 0) + 1
            else:
                steps = _steps(line, score, slower, i == len(names) - 1)
            at = [t, *(t + np.cumsum(steps))]
            t = float(at[-1])
            sung.append(Sung(name, stage, line, [float(x) for x in at[:-1]], t, GAIN[stage], i / max(1, len(names) - 1)))
        t += BETWEEN_BEATS * score.beat
    return Performance(sung, t)


def pitch_class(name: str) -> int:
    return STEPS[name[0]] + {"#": 1, "b": -1}.get(name[1:2], 0)


def triad(chord: str) -> tuple[int, int, int]:
    """Its root, third and fifth. An open chord such as C5 has its root again for a third."""
    root, minor, kind = re.match(r"([A-G][#b]?)(m(?!aj))?(sus4|4|5)?", chord).groups()
    third = 0 if kind == "5" else 5 if kind else 3 if minor else 4
    return tuple((pitch_class(root) + step) % 12 for step in (0, third, 7))


def tonic_strings(drone: tuple[str, str], up: int) -> tuple[int, int, int, int]:
    """The four strings of the tanpura: the fifth, the tonic twice, and the tonic an octave below."""
    tonic = 44 + (pitch_class(drone[0]) + up - 44) % 12
    other = tonic - (pitch_class(drone[0]) - pitch_class(drone[1])) % 12
    return other, tonic, tonic, tonic - 12
