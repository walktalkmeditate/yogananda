"""Chooses between takes of a line, from what hear.py heard."""
import math
import re
import statistics

from names_heard import names_in, straying
from numbers_said import in_words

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
    {"mien", "mean"},
    {"duty's", "duties"},
    {"considerest", "considerst"},
    {"good by", "goodbye"},
    {"counsel", "council"},
    {"son", "sun"},
    {"sole", "soul"},
    {"rows", "rose"},
    {"lo", "low"},
    {"ocher", "ochre"},
    {"krishna", "k a"},
    {"krishna's", "k a's"},
]
"""Words a speech recognizer can't tell apart, or spells its own way: "k a" is Kṛṣṇa without its marks."""
UNHURRIED_WPM = 115


def words(text: str) -> list[str]:
    text = re.sub(r"\$(\d+(?:,\d{3})*)", r"\1 dollars", text)
    return re.sub(r"[^a-z0-9' ]", " ", in_words(text).lower().replace("’", "'")).split()


def sounds(text: str) -> list[str]:
    """Its words, without the apostrophes that nobody can hear: mother's and mothers', but not we'll."""
    return [re.sub("'(?=s?$)", "", word.lstrip("'")) for word in words(text)]


def bare(text: str) -> list[str]:
    """Its words, with a name's possessive taken off."""
    return [word.removesuffix("'s") for word in words(text)]


def runs_through(part: list[str], whole: list[str]) -> bool:
    return any(whole[i : i + len(part)] == part for i in range(len(whole) - len(part) + 1))


def misheard(wrong: list[list[str]], text: str, names: dict[str, str]) -> list[list[str]]:
    """What was truly heard wrong. A respelled name is left to the author's ear: the recognizer can't spell it."""
    here = [sound for sound in map(words, names.values()) if runs_through(sound, bare(text))]

    def is_name(said: list[str]) -> bool:
        return bool(said) and any(runs_through(said, sound) or runs_through(sound, said) for sound in here)

    return [[said, heard] for said, heard in wrong if sounds(said) != sounds(heard) and not is_name(bare(said)) and not any({said, heard} <= alike for alike in ALIKE)]


def cost(take: dict, usual_pitch: float) -> float:
    words = sum(max(len(said.split()), len(heard.split())) for said, heard in take["wrong"])
    semitones = abs(12 * math.log2(take["pitch"] / usual_pitch)) if take["pitch"] else 12
    whispered = max(0, 0.55 - take["voiced"]) * 20
    hurried = max(0, take["wpm"] - UNHURRIED_WPM) / 20
    misnamed = 5 * sum(take.get("astray", {}).values())
    return 4 * words + max(0, semitones - 1) + whispered + hurried + misnamed


def best(takes: dict[str, dict], usual_pitch: float) -> str:
    return min(sorted(takes), key=lambda name: cost(takes[name], usual_pitch))


def takes_of(reading: list[dict], given: dict[str, str], heard: dict[str, dict], names: dict[str, str], sounds: dict[str, str] | None = None, phones: dict[str, str] | None = None) -> dict[str, dict[str, dict]]:
    """For each line, the takes that say it with the words it has now, what was heard wrong in them, and how far its names are from the way they should sound."""
    sounds, phones, found = sounds or {}, phones or {}, {}
    for line in reading:
        here = {name: sound for name, sound in names.items() if name in line.get("printed", name)}
        takes = {
            name: heard[name]
            | {"wrong": misheard(heard[name]["wrong"], line["text"], here)}
            | {"astray": straying(line["printed"], sounds, phones[name]) if name in phones else {}}
            for name, text in given.items()
            if text == line["text"]
        }
        if takes:
            found[line["id"]] = takes
    return found


def unchecked(reading: list[dict], found: dict[str, dict[str, dict]], sounds: dict[str, str], phones: dict[str, str]) -> list[str]:
    """The takes of a line with a name in it whose sounds were never written down. Nothing would be held against them."""
    named = [line["id"] for line in reading if names_in(line["printed"], sounds)]
    return [take for id in named for take in found.get(id, {}) if take not in phones]


def choose(found: dict[str, dict[str, dict]], choices: dict[str, str]) -> dict[str, str]:
    """The take to use for each line: the author's choice, or the best of them."""
    usual = statistics.median(take["pitch"] for takes in found.values() for take in takes.values())
    return {id: choices.get(id) or best(takes, usual) for id, takes in found.items()}
