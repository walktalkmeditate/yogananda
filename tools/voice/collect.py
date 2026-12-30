"""Puts a finished recording of some lines with the other takes, each named for its line.

    python3 tools/voice/collect.py private/voice/lines.reading.json RENDERED lines
    python3 tools/voice/collect.py private/voice/ch10.reading.json RENDERED ch10

RENDERED is a copy of the folder clone_tts.py made on the mini, with its manifest and clips. The takes go to
private/voice/render-lines/ as MM-DD.tN.wav, or to render-ch10/ as NNN.tN.wav. A line that was recorded before gets new
numbers, so an old take is never mistaken for a new one, and takes.json there says which words each take was given.
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def collect(reading: list[dict], rendered: Path, takes: Path) -> int:
    lines = {line["text"]: line["id"] for line in reading}
    recorded = json.loads((rendered / "manifest.json").read_text("utf-8"))["units"][1:]
    units = [unit for unit in recorded if unit["text"] in lines]
    for unit in recorded:
        if unit["text"] not in lines:
            print(f"left out, since its words have changed: {unit['text']}")

    takes.mkdir(parents=True, exist_ok=True)
    index = takes / "takes.json"
    given = json.loads(index.read_text("utf-8")) if index.exists() else {}
    for unit in units:
        id = lines[unit["text"]]
        before = sum(name.startswith(f"{id}.") for name in given)
        for take in range(1, len(unit["takes_wer"]) + 1):
            name = f"{id}.t{before + take}"
            shutil.copy(rendered / f"clips/{unit['index']:04}.t{take}.wav", takes / f"{name}.wav")
            given[name] = unit["text"]
    index.write_text(json.dumps(dict(sorted(given.items())), ensure_ascii=False, indent=0), "utf-8")
    return len(units)


if __name__ == "__main__":
    print(collect(json.loads(Path(sys.argv[1]).read_text("utf-8")), Path(sys.argv[2]), ROOT / f"private/voice/render-{sys.argv[3]}"), "lines")
