"""Tells how far a name in a take is from the way it sounds when it is said right.

A speech recognizer can't judge a name, so these are compared by their sounds, as a phone recognizer writes them down.
"""
import re
from collections.abc import Iterable
from pathlib import Path

import yaml

KINDS = [
    ["ə", "ɐ", "ʌ", "ɜː", "ɚ"],
    ["ɑː", "a", "aː", "ɑ", "ɒ", "ɔ", "æ"],
    ["i", "iː", "ɪ", "ᵻ", "ɨ"],
    ["u", "uː", "ʊ"],
    ["eɪ", "e", "eː", "ɛ"],
    ["oʊ", "o", "oː", "ɔː"],
    ["ɑːɹ", "aʊɚ"],
    ["oːɹ", "ɔːɹ", "ʊɹ"],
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
VOWEL = re.compile("^[aeiouæɐɑɒɔəɚɛɜɨɪʊʌᵻ]")
TOKEN = re.compile("|".join(sorted(["aɪ", "aʊ", "ɔɪ", "oɪ", "ɪɹ", "ɛɹ", *KIND], key=len, reverse=True)) + "|.")
ALIKE, GAP = 0.2, 0.8


def name_sounds() -> dict[str, str]:
    return yaml.safe_load((Path(__file__).parent / "name-sounds.yaml").read_text("utf-8"))


def names_in(printed: str, names: Iterable[str]) -> list[str]:
    longest_first = "|".join(map(re.escape, sorted(names, key=len, reverse=True)))
    return sorted(set(re.findall(rf"\b(?:{longest_first})\b", printed))) if longest_first else []


def tokens(phones: str) -> list[str]:
    return TOKEN.findall(phones.replace("/", "").replace(" ", ""))


def apart(one: str, other: str) -> float:
    if one == other:
        return 0
    if one in KIND and KIND[one] == KIND.get(other):
        return ALIKE
    return 1 if bool(VOWEL.match(one)) == bool(VOWEL.match(other)) else 1.5


def astray(right: str, heard: str) -> float:
    """How far the nearest thing to a name in what was heard is from how it should sound: 0 is the same, 1 is nothing like it."""
    return min(distance(tokens(way), tokens(heard)) for way in right.split(" or "))


def distance(name: list[str], heard: list[str]) -> float:
    row = [0.0] * (len(heard) + 1)
    for sound in name:
        above, row = row, [row[0] + GAP]
        for i, other in enumerate(heard):
            row.append(min(above[i] + apart(sound, other), above[i + 1] + GAP, row[i] + GAP))
    return min(row) / len(name)
