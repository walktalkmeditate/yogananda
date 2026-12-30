"""Turns the year's 366 lines into what thepilgrimage's clone_tts.py reads: a script and a score.

    tools/book/.venv/bin/python tools/voice/lines.py                      every line, to private/voice/lines.*
    tools/book/.venv/bin/python tools/voice/lines.py again 01-02 03-09    only those days, to private/voice/again.*

directions/lines.yaml says how each day is read. It holds only dates and moods, so it carries none of the lines.
"""
import re
import sys

import yaml

from script import ROOT, names_as_said, quiet, said, write


def aloud(text: str, run_on: bool = False) -> str:
    """A day's words, read quietly, with a rest between its sentences too."""
    return re.sub(r"(?<!\.)\.\s+(?=\S)", "... ", quiet(text, run_on))


def mood_by_day(days: list[str], direction: dict) -> dict[str, str]:
    moods, chosen = direction["moods"], {}
    for mood, named in direction.get("days", {}).items():
        for day in named:
            if day not in days:
                raise SystemExit(f"{day} is {mood}, but it has no line")
            if day in chosen:
                raise SystemExit(f"{day} has two moods")
            chosen[day] = moods[mood]
    first = next(iter(moods.values()))
    return {day: chosen.get(day, first) for day in days}


def to_read(lines: dict[str, str], direction: dict, names: dict[str, str]) -> list[dict]:
    moods, run_on = mood_by_day(list(lines), direction), direction.get("run_on", [])
    return [{"id": day, "text": said(aloud(text, day in run_on), names), "note": moods[day], "printed": text} for day, text in lines.items()]


def year() -> dict[str, dict]:
    """Every day's line and whose it is."""
    files = [*(ROOT / "content/lines").glob("*.yaml"), *(ROOT / "private/lines").glob("*.yaml")]
    lines = {line["day"]: {"text": line["text"], "master": file.stem} for file in files for line in yaml.safe_load(file.read_text("utf-8")) or []}
    return dict(sorted(lines.items()))


def directed() -> tuple[list[dict], dict[str, str]]:
    """The year as the voice should read it now, and the names it respells."""
    names = names_as_said()
    direction = yaml.safe_load((ROOT / "tools/voice/directions/lines.yaml").read_text("utf-8"))
    return to_read({day: line["text"] for day, line in year().items()}, direction, names), names


def main() -> None:
    reading, _ = directed()
    name, only = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("lines", [])
    write(reading, name, only)


if __name__ == "__main__":
    main()
