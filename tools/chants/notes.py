"""notes.py SAMPLES OUT: the few notes that the site plays the songs of sittings with, one small file each, and the drone.

Every one is from the recordings that samples.py fetches, which were given to everyone (CC0). Each is brought exactly to its
pitch and to the same loudness, so that the browser only has to bend it a little.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

from play import Instruments
from tanpura import CENTS, GAINS, RATE, WAITS_S, _string

NOTES = {"flute": [60, 64, 69, 72, 76, 81, 84], "harp": [38, 44, 50, 56, 62, 68, 74, 80, 86], "cello": [40, 47, 53, 60, 67], "viola": [52, 59, 65, 72, 79], "bell": [76]}
SECONDS = {"flute": 4.6, "cello": 4.6, "viola": 4.6, "harp": 3.4, "bell": 5.0}
LOUD = 0.09
"""The songs are in D. The drone plucks the fifth below, the home note twice, and the one an octave under it."""
DRONE = (45, 50, 50, 38)
ROUNDS = 4
GOES_ON_S = 1.5
"""How far the drone goes on into the next round. A browser can't know where an MP3 begins to the sample, but it can jump back by exactly its rounds."""


def write(sound: np.ndarray, to: Path, kbps: int) -> None:
    channels = sound.shape[1]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(channels), "-i", "-", "-b:a", f"{kbps}k", "-write_xing", "0", str(to)], input=sound.astype(np.float32).tobytes(), check=True)


def note(played: Instruments, instrument: str, midi: int) -> np.ndarray:
    sound = played.sound(instrument, midi)[: int(SECONDS[instrument] * RATE)].mean(1)
    fades = int(0.35 * RATE)
    sound[-fades:] *= np.linspace(1, 0, fades) ** 2
    body = sound[int(0.05 * RATE) : int(1.2 * RATE)]
    sound = sound * LOUD / np.sqrt((body**2).mean())
    return (sound * min(1, 0.95 / np.abs(sound).max()))[:, None]


def drone() -> np.ndarray:
    """Some rounds of its four strings, and the beginning of them again. What still rings at the end goes on at the beginning, so that it can be played over and over."""
    chance = np.random.default_rng(11)
    strings = [_string(midi, cents, chance) for midi, cents in zip(DRONE, CENTS)]
    long = int(ROUNDS * sum(WAITS_S) * RATE)
    sound, at = np.zeros((long, 2)), 0.0
    for turn in range(4 * ROUNDS):
        string = strings[turn % 4] * GAINS[turn % 4] * chance.uniform(0.9, 1.05)
        np.add.at(sound, (int(at * RATE) + np.arange(len(string))) % long, string)
        at += WAITS_S[turn % 4]
    sound *= LOUD / np.sqrt((sound**2).mean())
    return np.concatenate([sound, sound[: int(GOES_ON_S * RATE)]])


if __name__ == "__main__":
    played, out = Instruments(Path(sys.argv[1])), Path(sys.argv[2])
    for instrument, all_ in NOTES.items():
        for midi in all_:
            write(note(played, instrument, midi), out / f"{instrument}-{midi}.mp3", 64)
    write(drone(), out / "drone.mp3", 96)
    print(sum(f.stat().st_size for f in out.glob("*.mp3")) // 1000, "kB")
