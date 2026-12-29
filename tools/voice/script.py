"""Turns a chapter and its direction into what thepilgrimage's clone_tts.py reads: a script and a score.

    python3 tools/voice/script.py 10          writes private/voice/ch10.md and ch10.direction.json
    python3 tools/voice/script.py 10 --lines  lists every line with its numbers, for writing the direction

The direction, tools/voice/directions/ch10.yaml, holds only numbers and notes, so it carries none of the book's text.
"""
import json
import os
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
CLONE = Path(os.environ.get("PILGRIMAGE", Path.home() / "GitHub/momentmaker/thepilgrimage")) / "tools/voice-clone"
NUMBERS = "Zero One Two Three Four Five Six Seven Eight Nine Ten".split()


def spoken(text: str) -> str:
    """The words as a reader needs them: no italics, straight quotes, whole words, and dashes as dashes."""
    text = text.replace("*", "").translate(str.maketrans("“”‘’", "\"\"''"))
    text = re.sub(r"(\w)- (\w)", r"\1-\2", text)
    text = text.replace("one-passing", "one—passing").replace("finding you-that", "finding you—that")
    return re.sub(r"\bSADHU", "sadhu", re.sub(r"'S\b", "'s", text)).strip()


def said(line: str, names: dict[str, str]) -> str:
    for name, sound in names.items():
        line = re.sub(rf"\b{name}\b", sound, line)
    return line


def main() -> None:
    number = int(sys.argv[1])
    book = json.loads((ROOT / "private/book/aoay-1946.json").read_text("utf-8"))
    chapter = next(c for c in book["chapters"] if int(c["number"]) == number)
    title = f"Chapter {NUMBERS[number]}. {chapter['title'].strip()}."
    paragraphs = [title] + [spoken(" ".join(u["text"] for u in b["units"])) for b in chapter["blocks"]]

    sys.path.insert(0, str(CLONE))
    from clone_tts import split_sentences

    lines = [split_sentences(p) for p in paragraphs]
    if "--lines" in sys.argv:
        for i, sentences in enumerate(lines):
            print(f"[{i}] " + " ".join(f"({k}) {s}" for k, s in enumerate(sentences)))
        return

    names = yaml.safe_load((ROOT / "tools/voice/names.yaml").read_text("utf-8"))
    names = dict(sorted(names.items(), key=lambda pair: -len(pair[0])))
    direction = yaml.safe_load((ROOT / f"tools/voice/directions/ch{number:02}.yaml").read_text("utf-8"))
    score: dict[str, dict] = {}
    for i, sentences in enumerate(lines):
        entry = direction.get(i, {})
        noted = {k: v for k, v in entry.items() if isinstance(k, int)}
        if stray := [k for k in noted if k >= len(sentences)]:
            raise SystemExit(f"paragraph {i} has no line {stray}")
        by_line = {str(k): dict(v) for k, v in noted.items()}
        for k, sentence in enumerate(sentences):
            if (say := said(sentence, names)) != sentence:
                by_line.setdefault(str(k), {})["say"] = say
        if entry.get("note") or by_line:
            score[str(i)] = {**({"note": entry["note"]} if entry.get("note") else {}), **({"lines": by_line} if by_line else {})}
    if stray := [i for i in direction if i >= len(paragraphs)]:
        raise SystemExit(f"no paragraph {stray}")
    rested = [("---\n\n" if direction.get(i, {}).get("break") else "") + p for i, p in enumerate(paragraphs)]

    out = ROOT / "private/voice"
    out.mkdir(parents=True, exist_ok=True)
    (out / f"ch{number:02}.md").write_text(f"# {title}\n\n" + "\n\n".join(rested[1:]) + "\n", "utf-8")
    (out / f"ch{number:02}.direction.json").write_text(
        json.dumps({"version": 2, "slug": f"aoay-ch{number:02}", "paragraphs": score}, ensure_ascii=False, indent=1), "utf-8"
    )
    print(f"{len(paragraphs)} paragraphs, {len(score)} with direction")


if __name__ == "__main__":
    main()
