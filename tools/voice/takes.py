"""Chooses between takes of a line, from what hear.py heard."""
import math

ALIKE = [
    {"labour", "labor"},
    {"neighbour", "neighbor"},
    {"thy", "thigh"},
    {"thee", "the"},
    {"o", "oh"},
    {"ye", "you", "yee"},
    {"e'er", "ere", "air"},
    {"cubit", "qubit"},
]
"""Words a speech recognizer can't tell apart, or spells its own way."""
UNHURRIED_WPM = 115


def misheard(wrong: list[list[str]], names: dict[str, str]) -> list[list[str]]:
    """What was truly heard wrong. A respelled name is left to the author's ear: the recognizer can't spell it."""
    respelled = {part for sound in names.values() for part in sound.lower().replace("-", " ").split()}
    return [
        [said, heard]
        for said, heard in wrong
        if not (said and set(said.split()) & respelled) and not any({said, heard} <= alike for alike in ALIKE)
    ]


def cost(take: dict, usual_pitch: float) -> float:
    words = sum(max(len(said.split()), len(heard.split())) for said, heard in take["wrong"])
    semitones = abs(12 * math.log2(take["pitch"] / usual_pitch)) if take["pitch"] else 12
    whispered = max(0, 0.55 - take["voiced"]) * 20
    hurried = max(0, take["wpm"] - UNHURRIED_WPM) / 20
    return 4 * words + max(0, semitones - 1) + whispered + hurried


def best(takes: dict[str, dict], usual_pitch: float) -> str:
    return min(sorted(takes), key=lambda name: cost(takes[name], usual_pitch))
