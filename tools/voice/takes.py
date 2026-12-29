"""Chooses between takes of a line, from what hear.py heard."""
import math
import re

ALIKE = [
    {"labour", "labor"},
    {"neighbour", "neighbor"},
    {"thy", "thigh"},
    {"thee", "the"},
    {"o", "oh"},
    {"ye", "you", "yee"},
    {"e'er", "ere", "air"},
    {"cubit", "qubit"},
    {"rite", "right"},
    {"mote", "moat"},
    {"hie", "high"},
    {"duty's", "duties"},
    {"considerest", "considerst"},
    {"good by", "goodbye"},
    {"twenty four", "24"},
]
"""Words a speech recognizer can't tell apart, or spells its own way."""
UNHURRIED_WPM = 115


def words(text: str) -> list[str]:
    return re.sub(r"[^a-z0-9' ]", " ", text.lower().replace("’", "'")).split()


def runs_through(part: list[str], whole: list[str]) -> bool:
    return any(whole[i : i + len(part)] == part for i in range(len(whole) - len(part) + 1))


def misheard(wrong: list[list[str]], text: str, names: dict[str, str]) -> list[list[str]]:
    """What was truly heard wrong. A respelled name is left to the author's ear: the recognizer can't spell it."""
    here = [sound for sound in map(words, names.values()) if runs_through(sound, words(text))]

    def is_name(said: list[str]) -> bool:
        return bool(said) and any(runs_through(said, sound) or runs_through(sound, said) for sound in here)

    return [[said, heard] for said, heard in wrong if not is_name(said.split()) and not any({said, heard} <= alike for alike in ALIKE)]


def cost(take: dict, usual_pitch: float) -> float:
    words = sum(max(len(said.split()), len(heard.split())) for said, heard in take["wrong"])
    semitones = abs(12 * math.log2(take["pitch"] / usual_pitch)) if take["pitch"] else 12
    whispered = max(0, 0.55 - take["voiced"]) * 20
    hurried = max(0, take["wpm"] - UNHURRIED_WPM) / 20
    return 4 * words + max(0, semitones - 1) + whispered + hurried


def best(takes: dict[str, dict], usual_pitch: float) -> str:
    return min(sorted(takes), key=lambda name: cost(takes[name], usual_pitch))
