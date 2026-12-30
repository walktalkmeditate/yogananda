"""Writes the batches that are still waiting again, after a name or a direction has changed. take-in.sh then sends them.

    VOICE_MAC=user@address tools/book/.venv/bin/python tools/voice/refresh.py

A batch the mini has begun is left alone, or what it recorded couldn't be filed.
"""
import json
import os
import subprocess
from pathlib import Path

from script import ROOT, directed, write

QUEUE = ROOT / "private/voice/queue"


def still_wanted(old: list[dict], reading: list[dict]) -> list[dict]:
    """A batch as the chapter reads now. A longer line can cut a chapter into other phrases, so words count before numbers."""
    by_text, by_id = {line["text"]: line for line in reading}, {line["id"]: line for line in reading}
    new = [by_text.get(line["text"]) or by_id.get(line["id"]) for line in old]
    return list({line["id"]: line for line in new if line}.values())


def main() -> None:
    there = subprocess.run(["ssh", os.environ["VOICE_MAC"], "ls altar-voice/queue"], check=True, capture_output=True, text=True).stdout.split()
    begun = {Path(file).stem for file in there if file.endswith(".log")}
    chapters: dict[str, list[dict]] = {}
    for sent in sorted(QUEUE.glob("ch*.sent")):
        name = sent.stem
        if name in begun or (QUEUE / f"{name}.taken").exists():
            continue
        chapter = name.split("-")[0]
        if chapter not in chapters:
            chapters[chapter] = directed(int(chapter[2:]))[0]
        old = json.loads((QUEUE / f"{name}.reading.json").read_text("utf-8"))
        new = still_wanted(old, chapters[chapter])
        if [(line["text"], line["note"]) for line in new] == [(line["text"], line["note"]) for line in old]:
            continue
        write(new, name, [], "queue")
        sent.unlink()


if __name__ == "__main__":
    main()
