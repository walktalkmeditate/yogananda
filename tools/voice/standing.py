"""Says where every chapter and the year's lines stand: directed, sent, brought back, and what a changed name would have recorded again.

    tools/book/.venv/bin/python tools/voice/standing.py
    tools/book/.venv/bin/python tools/voice/standing.py --to-finish     only the numbers of the chapters finish.py can make now
"""
import sys

import lines
from script import ROOT, VOICE, directed, queued, recorded


def standing(name: str, reading: list[dict]) -> str:
    here, sent = recorded(name), queued(name)
    done = sum(line["text"] in here for line in reading)
    waiting = sum(line["text"] not in here and line["text"] in sent for line in reading)
    missing = [line["id"] for line in reading if line["text"] not in here | sent]
    whole = (VOICE / f"chapters/{name}.json").exists()
    return f"{name}: {done} of {len(reading)} recorded, {waiting} with the mini" + (f", to send: {' '.join(missing)}" if missing else "") + (", on the site" if whole else "")


def to_finish(name: str, reading: list[dict]) -> bool:
    """Whether all of a chapter is recorded, and some of it since it was last finished."""
    made = VOICE / f"chapters/{name}.json"
    here = recorded(name)
    if any(line["text"] not in here for line in reading):
        return False
    return not made.exists() or made.stat().st_mtime < (VOICE / f"render-{name}/takes.json").stat().st_mtime


def main() -> None:
    chapters = {number: directed(number)[0] for number in range(1, 49) if (ROOT / f"tools/voice/directions/ch{number:02}.yaml").exists()}
    if sys.argv[1:] == ["--to-finish"]:
        print(*[number for number, reading in chapters.items() if to_finish(f"ch{number:02}", reading)])
        return
    print(standing("lines", lines.directed()[0]))
    for number, reading in chapters.items():
        print(standing(f"ch{number:02}", reading))


if __name__ == "__main__":
    main()
