"""Tells how far a name in a take is from the way it sounds when it is said right.

A speech recognizer can't judge a name, so these are compared by their sounds, as a phone recognizer writes them down.
"""
import re
from collections.abc import Iterable
from pathlib import Path

import yaml

from numbers_said import in_words

KINDS = [
    ["ə", "ɐ", "ʌ", "ɜː", "ɜ", "ɚ", "ᵻ"],
    ["ɑː", "a", "aː", "ɑ", "ɒ", "ɔ", "æ"],
    ["i", "iː", "ɪ", "ɨ"],
    ["u", "uː", "ʊ", "ʉ"],
    ["eɪ", "e", "eː", "ɛ"],
    ["oʊ", "o", "oː", "ɔː"],
    ["t", "d", "ɾ", "ð", "θ"],
    ["s", "z"],
    ["ʃ", "ʒ"],
    ["tʃ", "dʒ"],
    ["k", "ɡ"],
    ["p", "b"],
    ["f", "v", "w"],
    ["n", "ŋ", "m"],
    ["l", "əl"],
]
"""Sounds that the recognizer, or the ear, easily takes for each other."""
KIND = {sound: kind for kind, sounds in enumerate(KINDS) for sound in sounds}
NEAR_KINDS = [{KIND["ə"], KIND["ɑː"]}, {KIND["ɑː"], KIND["ɔː"]}]
VOWEL = re.compile("^[aeiouæɐɑɒɔəɚɛɜɨɪʉʊʌᵻ]")
TOKEN = re.compile("|".join(sorted(["aɪ", "aʊ", "ɔɪ", "oɪ", *KIND], key=len, reverse=True)) + "|.")
ALIKE, NEAR, GAP = 0.1, 0.5, 1
"""What it counts for when a sound is like the right one, near it, missing or one too many. A wrong sound counts for 1."""
WOBBLE = 0.4
"""What the recognizer gets wrong in a name by itself."""
NEARBY = 4, 0.04
"""How far from its place in the line a name is looked for: so many sounds, and this part of the line."""


def name_sounds() -> dict[str, str]:
    return yaml.safe_load((Path(__file__).parent / "name-sounds.yaml").read_text("utf-8"))


def places(printed: str, names: Iterable[str]) -> list[re.Match[str]]:
    longest_first = "|".join(map(re.escape, sorted(names, key=len, reverse=True)))
    return list(re.finditer(rf"\b(?:{longest_first})\b", printed)) if longest_first else []


def names_in(printed: str, names: Iterable[str]) -> list[str]:
    return sorted({place[0] for place in places(printed, names)})


def tokens(phones: str) -> list[str]:
    """The sounds, one by one. An r that closes a syllable is written "r": it is often not said, and more often not heard."""
    sounds = TOKEN.findall(phones.replace("/", "").replace(" ", ""))
    return ["r" if sound == "ɹ" and i and VOWEL.match(sounds[i - 1]) and not VOWEL.match(after) else sound for i, (sound, after) in enumerate(zip(sounds, [*sounds[1:], "."]))]


def apart(one: str, other: str) -> float:
    if one == other or {one, other} == {"r", "ɹ"}:
        return 0
    if one in KIND and other in KIND:
        if KIND[one] == KIND[other]:
            return ALIKE
        if {KIND[one], KIND[other]} in NEAR_KINDS:
            return NEAR
    return 1 if bool(VOWEL.match(one)) == bool(VOWEL.match(other)) else 1.5


def gap(sound: str) -> float:
    return ALIKE if sound == "r" else GAP


def astray(right: str, heard: str) -> float:
    """How many sounds are wrong in the nearest thing to a name in what was heard, past what the recognizer gets wrong by itself."""
    return nearest(right, tokens(heard))


def nearest(right: str, heard: list[str]) -> float:
    return max(0.0, min(distance(tokens(way), heard) for way in right.split(" or ")) - WOBBLE)


def distance(name: list[str], heard: list[str]) -> float:
    row = [0.0] * (len(heard) + 1)
    for sound in name:
        above, row = row, [row[0] + gap(sound)]
        for i, other in enumerate(heard):
            row.append(min(above[i] + apart(sound, other), above[i + 1] + gap(sound), row[i] + gap(other)))
    return min(row)


def straying(printed: str, sounds: dict[str, str], heard: str) -> dict[str, float]:
    """How far astray each name in a line is, where it is said worst. Each saying is looked for near its own place in the line."""
    text, spoken, worst = in_words(printed), tokens(heard), {}
    for place in places(text, sounds):
        start, end = (len(spoken) * at / len(text) for at in place.span())
        reach = NEARBY[0] + NEARBY[1] * len(spoken)
        here = spoken[max(0, int(start - reach)) : int(end + reach)]
        worst[place[0]] = max(worst.get(place[0], 0), round(nearest(sounds[place[0]], here), 2))
    return worst
