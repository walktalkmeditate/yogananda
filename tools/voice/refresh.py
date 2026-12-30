"""Writes the batches that are still waiting again, after a name or a direction has changed. take-in.sh then sends them.

    tools/book/.venv/bin/python tools/voice/refresh.py ch01-077     the batch the mini is on now, which is left alone
"""
import json
import sys

from script import ROOT, directed, write

QUEUE = ROOT / "private/voice/queue"


def main() -> None:
    now = set(sys.argv[1:])
    chapters: dict[str, dict[str, dict]] = {}
    for sent in sorted(QUEUE.glob("ch*.sent")):
        name = sent.stem
        if name in now or (QUEUE / f"{name}.taken").exists():
            continue
        chapter = name.split("-")[0]
        if chapter not in chapters:
            chapters[chapter] = {line["id"]: line for line in directed(int(chapter[2:]))[0]}
        old = json.loads((QUEUE / f"{name}.reading.json").read_text("utf-8"))
        new = [chapters[chapter].get(line["id"]) for line in old]
        if new == old:
            continue
        if None in new:
            raise SystemExit(f"{chapter} is cut into other phrases now. Write its batches again.")
        write(new, name, [], "queue")
        sent.unlink()


if __name__ == "__main__":
    main()
