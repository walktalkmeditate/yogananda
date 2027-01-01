"""A tanpura: four strings plucked in turn. Each is built from its own overtones, whose bright ones bloom after the pluck and
sink slowly, as they do over the instrument's curved bridge. Every pitch in it is an overtone of a tuned string.
"""
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 44100
RINGS_S = 9.0
GAINS = (0.75, 0.8, 0.8, 1.0)
WAITS_S = (1.25, 1.05, 1.05, 1.75)
CENTS = (1.5, -1.0, 1.0, 0.0)


def _string(midi: int, cents: float, chance: np.random.Generator) -> np.ndarray:
    pitch = 440 * 2 ** ((midi + cents / 100 - 69) / 12)
    t = np.arange(int(RINGS_S * RATE)) / RATE
    sound = np.zeros((len(t), 2))
    for k in range(1, int(min(46, 7500 / pitch)) + 1):
        bloom = np.exp(-(((np.log(k) - np.log(11 * np.exp(-t / 2.4) + 2.8)) / 0.62) ** 2))
        loud = np.exp(-t * (0.28 + 0.018 * k)) * (0.55 * k**-0.9 + 0.36 * bloom * k**-0.35) * (1 - np.exp(-t / (0.004 + 0.0009 * k)))
        sways = 0.05 * np.sin(2 * np.pi * (0.17 + 0.01 * k) * t)
        wave = np.sin(2 * np.pi * pitch * k * (1 + 3.5e-6 * k * k) * t + chance.uniform(-0.5, 0.5) + sways)
        side = 0.22 * np.sin(k * 1.7)
        sound += (loud * wave)[:, None] * [1 - side, 1 + side]
    fade = int(1.2 * RATE)
    sound[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return sound / np.abs(sound).max()


def tanpura(tuned: tuple[int, int, int, int], seconds: float) -> np.ndarray:
    chance = np.random.default_rng(11)
    strings = [_string(midi, cents, chance) for midi, cents in zip(tuned, CENTS)]
    sound = np.zeros((int((seconds + RINGS_S) * RATE), 2), np.float32)
    t, turn = 0.0, 0
    while t < seconds:
        string = strings[turn % 4]
        at = int(t * RATE)
        sound[at : at + len(string)] += (string * GAINS[turn % 4] * chance.uniform(0.88, 1.06)).astype(np.float32)
        t += WAITS_S[turn % 4] * chance.uniform(0.985, 1.015)
        turn += 1
    kept = sosfilt(butter(2, [55, 6500], "band", fs=RATE, output="sos"), sound, axis=0)[: int(seconds * RATE)]
    return (kept / np.abs(kept).max()).astype(np.float32)
