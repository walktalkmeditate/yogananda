"""Plays a performance on recorded instruments: a flute for the tune, a harp and low strings for its chords, over a tanpura."""
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

from perform import LEAD_S, Performance, Sung, pitch_class, tonic_strings, triad
from score import Score
from tanpura import RATE, tanpura

SETTLES_S = 15.0
"""How long the drone takes to go, after the last word."""
FLUTE_ABOVE = 4
"""The flute is a low one: each note comes from a recording this many half steps higher, slowed."""
HARP = (0.34, 0.2)
STRINGS = (("cello", 0.34, 0.25), ("viola", 0.22, -0.2), ("viola", 0.19, 0.1))
DRONE = 0.3
BELL_AT_S = 1.2


@dataclass
class Recording:
    file: Path
    midi: float
    start: float


class Instruments:
    def __init__(self, folder: Path) -> None:
        self.kept: dict[str, list[Recording]] = {}
        for name, heard in json.loads((folder / "heard.json").read_text("utf-8")).items():
            self.kept.setdefault(name.split("/")[0], []).append(Recording(folder / name, heard["midi"], heard["start"]))

    @lru_cache(maxsize=400)
    def sound(self, instrument: str, midi: int, above: int = 0, turn: int = 0) -> np.ndarray:
        """The nearest recording brought to a pitch, all equally loud. Where there are two of a note, they take turns."""
        nearest = min((abs(r.midi - midi - above) for r in self.kept[instrument]))
        near = [r for r in self.kept[instrument] if abs(r.midi - midi - above) < nearest + 0.5]
        one = near[turn % len(near)]
        sound, rate = sf.read(one.file, always_2d=True)
        sound = np.repeat(sound, 2, 1)[:, :2] if sound.shape[1] == 1 else sound[:, :2]
        sound = sound[max(0, int((one.start - 0.004) * rate)) :]
        speed = 2 ** ((midi - one.midi) / 12) * rate / RATE
        at = np.arange(int(len(sound) / speed)) * speed
        sound = np.stack([np.interp(at, np.arange(len(sound)), sound[:, c]) for c in (0, 1)], 1)
        body = sound[int(0.1 * RATE) : 2 * RATE]
        return (sound / (np.sqrt((body**2).mean()) + 1e-9) * 0.1).astype(np.float32)

    def tone(self, instrument: str, midi: int, seconds: float, rises: float, falls: float, above: int = 0, skip: float = 0.0, turn: int = 0) -> np.ndarray:
        sound = self.sound(instrument, midi, above, turn)[int(skip * RATE) :]
        long = int((seconds + falls) * RATE)
        if instrument not in ("harp", "bell"):
            sound = _carried_on(sound, long)
        sound = sound[:long].copy()
        up, down = min(len(sound), max(1, int(rises * RATE))), min(len(sound), max(1, int(falls * RATE)))
        sound[:up] *= np.sin(np.linspace(0, np.pi / 2, up))[:, None]
        sound[-down:] *= np.cos(np.linspace(0, np.pi / 2, down))[:, None]
        return sound


def _carried_on(sound: np.ndarray, long: int) -> np.ndarray:
    """A note that outlasts its recording goes on from its own middle."""
    first, last, over = int(0.35 * len(sound)), int(0.85 * len(sound)), int(0.4 * RATE)
    if len(sound) >= long:
        return sound
    rise = np.sin(np.linspace(0, np.pi / 2, over))[:, None]
    out = sound[:last].copy()
    while len(out) < long:
        out[-over:] = out[-over:] * np.sqrt(1 - rise**2) + sound[first : first + over] * rise
        out = np.concatenate([out, sound[first + over : last]])
    return out


def _put(track: np.ndarray, sound: np.ndarray, at: float, gain: float, side: float = 0.0) -> None:
    i = max(0, int(at * RATE))
    sound = sound[: max(0, len(track) - i)]
    track[i : i + len(sound)] += sound * (gain * 2**0.5 * np.array([np.cos((side + 1) * np.pi / 4), np.sin((side + 1) * np.pi / 4)], np.float32))


def _flute(track: np.ndarray, played: Instruments, line: Sung, up: int, chance: np.random.Generator) -> list[tuple[float, int]]:
    notes, tune = line.line.notes, []
    for i, (note, at) in enumerate(zip(notes, line.at)):
        last = i == len(notes) - 1
        ends = min(line.end - 0.12, at + 5.0) if last else line.at[i + 1]
        again = i > 0 and notes[i - 1].midi == note.midi
        parted = 0.05 if not last and notes[i + 1].midi == note.midi else 0.0
        fresh = i == 0 or again
        arch = 1 + 0.10 * np.sin(np.pi * (i + 0.5) / len(notes)) + 0.006 * (note.midi - 62) + chance.uniform(-0.02, 0.02)
        sound = played.tone("flute", note.midi + up, max(0.08, ends - at - parted), 0.05 if fresh else 0.07, 0.5 if last else 0.12, FLUTE_ABOVE, 0.0 if fresh else 0.06, i)
        _put(track, sound, at, line.gain * arch)
        tune.append((round(at, 3), note.midi + up))
    return tune


def _chords(performance: Performance) -> list[tuple[float, str]]:
    """When each chord begins. One that goes on into the next line isn't begun again."""
    found = [(line.when(beat), chord) for line in performance.lines for beat, chord in line.line.chords]
    return [one for i, one in enumerate(found) if i == 0 or one[1] != found[i - 1][1]]


def _harp(track: np.ndarray, played: Instruments, performance: Performance, score: Score, chords: list[tuple[float, str]], chance: np.random.Generator) -> None:
    def pluck(at: float, chord: str, turn: int, gain: float) -> None:
        root, third, fifth = triad(chord)
        low = 43 + (root + score.up - 43) % 12
        over = lambda pc: low + (pc - root) % 12
        strings = [low, over(fifth), low + 12, over(third) + 12, over(fifth) + 12, over(third) + 12, low + 12, over(fifth)]
        _put(track, played.tone("harp", strings[turn % 8], 2.6, 0.002, 0.8), at + chance.normal(0, 0.006), gain * chance.uniform(0.9, 1.08), -0.25 + 0.1 * (turn % 4))

    for turn in range(4):
        pluck(LEAD_S - (4 - turn) * score.pulse * score.beat * 1.1, chords[0][1], turn, 0.24)
    turn, before = 0, ""
    for line in performance.lines:
        pulse = {"together": score.pulse, "softer": score.pulse * 2, "within": line.line.beats}[line.stage]
        loud = {"together": 1.0, "softer": 0.75, "within": 0.7}[line.stage]
        for beat in np.arange(0, line.line.beats - 0.01, pulse):
            at = line.when(float(beat))
            chord = next((c for t, c in reversed(chords) if t <= at + 0.02), chords[0][1])
            turn = 0 if chord != before or line.stage == "within" else turn + 1
            before = chord
            pluck(at, chord, turn, HARP[0 if turn == 0 else 1] * loud)


def _strings(track: np.ndarray, played: Instruments, performance: Performance, score: Score, chords: list[tuple[float, str]]) -> None:
    """They come in a quarter of the way through, and go as the chant grows softer."""
    (begins, ends), (softer, _) = performance.stage("together"), performance.stage("softer")
    gone = softer + 14
    for i, (at, chord) in enumerate(chords):
        until = min(chords[i + 1][0] if i + 1 < len(chords) else gone, gone)
        loud = float(np.interp(at, [begins + 0.2 * (ends - begins), begins + 0.45 * (ends - begins), softer, gone], [0, 1, 0.8, 0]))
        if until - at < 0.15 or loud < 0.02:
            continue
        root, third, fifth = triad(chord)
        voices = (43 + (root + score.up - 43) % 12, 55 + (fifth + score.up - 55) % 12, 55 + (third + score.up - 55) % 12)
        for (instrument, gain, side), midi in zip(STRINGS, voices):
            _put(track, played.tone(instrument, midi, until - at, 0.45, 0.7), at - 0.12, gain * loud, side)


def _band(sound: np.ndarray, kind: str, at, order: int = 1) -> np.ndarray:
    return sosfilt(butter(order, at, kind, fs=RATE, output="sos"), sound, axis=0).astype(np.float32)


def _room(sound: np.ndarray, seconds: float, wet: float, bright: float) -> np.ndarray:
    long = int(seconds * RATE)
    t = np.arange(long) / RATE
    echo = np.random.default_rng(3).normal(size=(long, 2)) * 10 ** (-3 * t / seconds)[:, None]
    echo[: int(0.018 * RATE)] = 0
    echo = sosfilt(butter(2, [180, bright], "band", fs=RATE, output="sos"), echo, axis=0)
    echo /= np.sqrt((echo**2).sum(0))
    return (sound + wet * np.stack([fftconvolve(sound[:, c], echo[:, c])[: len(sound)] for c in (0, 1)], 1)).astype(np.float32)


def play(score: Score, performance: Performance, samples: Path) -> tuple[np.ndarray, np.ndarray, list[tuple[float, int]]]:
    """The chant, the same without its last stage and its drone low, for playing behind the book, and every note of its tune."""
    played, chance = Instruments(samples), np.random.default_rng(7)
    long = int((performance.end + SETTLES_S) * RATE)
    flute, harp, strings = (np.zeros((long, 2), np.float32) for _ in range(3))
    chords = _chords(performance)
    tune = [note for line in performance.lines if line.gain for note in _flute(flute, played, line, score.up, chance)]
    _harp(harp, played, performance, score, chords, chance)
    _strings(strings, played, performance, score, chords)

    begins, ends = (int(t * RATE) for t in performance.stage("together"))
    loud = float(np.sqrt((flute[begins:ends] ** 2).mean()))
    drone = tanpura(tonic_strings(score.drone, score.up), long / RATE + 0.1)[:long]
    drone *= DRONE * loud / float(np.sqrt((drone**2).mean()))
    seconds = np.arange(long) / RATE
    drone *= np.interp(seconds, [0, 4, performance.end, performance.end + SETTLES_S - 1], [0, 1, 1, 0])[:, None].astype(np.float32)
    bell = np.zeros((int(9 * RATE), 2), np.float32)
    _put(bell, played.tone("bell", 60 + pitch_class(score.drone[0]) + score.up, 6, 0.002, 3), BELL_AT_S, 0.16, 0.3)

    tuned = _room(flute, 2.6, 0.30, 5200) + _room(harp, 2.4, 0.28, 5000) + _room(_band(strings, "low", 3200), 2.8, 0.4, 3500)
    whole = tuned + drone
    whole[: len(bell)] += _room(bell, 5, 0.8, 6000)
    over = int((performance.stage("within")[0] + 1) * RATE)
    first = int((LEAD_S - 3) * RATE)
    behind = _band(tuned[first:over] + 0.5 * drone[first:over], "low", 3400)
    fade = 3 * RATE
    behind[:fade] *= np.linspace(0, 1, fade)[:, None] ** 2
    behind[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    return whole, behind, tune
