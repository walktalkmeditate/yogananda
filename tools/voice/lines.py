"""Turns the year's 366 lines into what thepilgrimage's clone_tts.py reads: a script and a score.

    tools/book/.venv/bin/python tools/voice/lines.py                      every line, to private/voice/lines.*
    tools/book/.venv/bin/python tools/voice/lines.py again 01-02 03-09    only those days, to private/voice/again.*

directions/lines.yaml says how each day is read. It holds only dates and moods, so it carries none of the lines.
"""
import json
import re
import sys

import yaml

from script import ROOT, said


def aloud(text: str, run_on: bool = False) -> str:
    """The line as it should be read quietly: a rest at each turn, and nothing shouted."""
    text = text.translate(str.maketrans("“”‘’", '"\'\'\''))
    text = re.sub(r"(?<!\w)'|'(?!\w)|\"", "", text)
    text = re.sub(r"\s*\(([^)]*)\)(?=[.?!,;:]|$)", r", \1", text)
    text = re.sub(r"\s*\(([^)]*)\)", r", \1,", text)
    text = re.sub(r"!(?=—)", "", text)
    text = re.sub(r"(?<=\bO)!|!(?=\s+[a-z])", ",", text).replace("!", ".")
    text = re.sub(r"\b[A-Z]{2,}\b", lambda word: word[0].capitalize(), text)
    text = re.sub(r"(?<=\w)\n", "\n" if run_on else ",\n", text)
    text = re.sub(r"[,;:]?—\s*|[;:]\s+|\.\s+(?=\S)", "... ", text)
    return re.sub(r"\s+", " ", text).strip()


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
    return [{"day": day, "text": said(aloud(text, day in run_on), names), "note": moods[day]} for day, text in lines.items()]


def as_script(reading: list[dict]) -> tuple[str, dict]:
    """A script and score for clone_tts.py. It always reads a title first, which is thrown away."""
    script = "# The lines.\n\n" + "\n\n".join(line["text"] for line in reading) + "\n"
    return script, {"version": 2, "slug": "yogananda-lines", "paragraphs": {str(n): {"note": line["note"]} for n, line in enumerate(reading, 1)}}


def year() -> dict[str, dict]:
    """Every day's line and whose it is."""
    files = [*(ROOT / "content/lines").glob("*.yaml"), *(ROOT / "private/lines").glob("*.yaml")]
    lines = {line["day"]: {"text": line["text"], "master": file.stem} for file in files for line in yaml.safe_load(file.read_text("utf-8")) or []}
    return dict(sorted(lines.items()))


def directed() -> tuple[list[dict], dict[str, str]]:
    """The year as the voice should read it now, and the names it respells."""
    names = yaml.safe_load((ROOT / "tools/voice/names.yaml").read_text("utf-8"))
    names = dict(sorted(names.items(), key=lambda pair: -len(pair[0])))
    direction = yaml.safe_load((ROOT / "tools/voice/directions/lines.yaml").read_text("utf-8"))
    return to_read({day: line["text"] for day, line in year().items()}, direction, names), names


def main() -> None:
    reading, _ = directed()
    name, only = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("lines", [])
    if stray := set(only) - {line["day"] for line in reading}:
        raise SystemExit(f"no line on {', '.join(sorted(stray))}")
    reading = [line for line in reading if not only or line["day"] in only]
    script, score = as_script(reading)
    out = ROOT / "private/voice"
    (out / f"{name}.md").write_text(script, "utf-8")
    (out / f"{name}.direction.json").write_text(json.dumps(score, ensure_ascii=False, indent=1), "utf-8")
    (out / f"{name}.reading.json").write_text(json.dumps(reading, ensure_ascii=False, indent=1), "utf-8")
    print(f"{len(reading)} lines, {sum(len(line['text'].split()) for line in reading)} words")


if __name__ == "__main__":
    main()
