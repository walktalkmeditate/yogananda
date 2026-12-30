"""Says where every chapter and the year's lines stand: directed, sent, brought back, and what a changed name would have recorded again.

    tools/book/.venv/bin/python tools/voice/standing.py
"""
import json

import lines
from script import ROOT, directed

VOICE = ROOT / "private/voice"


def texts(name: str) -> set[str]:
    takes = VOICE / f"render-{name}/takes.json"
    return set(json.loads(takes.read_text("utf-8")).values()) if takes.exists() else set()


def queued(name: str) -> set[str]:
    return {line["text"] for file in (VOICE / "queue").glob(f"{name}-*.reading.json") for line in json.loads(file.read_text("utf-8"))}


def standing(name: str, reading: list[dict]) -> str:
    recorded, sent = texts(name), queued(name)
    done = sum(line["text"] in recorded for line in reading)
    waiting = sum(line["text"] not in recorded and line["text"] in sent for line in reading)
    missing = [line["id"] for line in reading if line["text"] not in recorded | sent]
    whole = (VOICE / f"chapters/{name}.json").exists()
    return f"{name}: {done} of {len(reading)} recorded, {waiting} with the mini" + (f", to send: {' '.join(missing)}" if missing else "") + (", on the site" if whole else "")


def main() -> None:
    print(standing("lines", lines.directed()[0]))
    for number in range(1, 49):
        if (ROOT / f"tools/voice/directions/ch{number:02}.yaml").exists():
            print(standing(f"ch{number:02}", directed(number)[0]))


if __name__ == "__main__":
    main()
