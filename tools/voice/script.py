"""Turns a chapter and its direction into what thepilgrimage's clone_tts.py reads: a script and a score.

    tools/book/.venv/bin/python tools/voice/script.py 10                  every phrase, to private/voice/ch10.*
    tools/book/.venv/bin/python tools/voice/script.py 10 again 007 123    only those phrases, to private/voice/again.*
    tools/book/.venv/bin/python tools/voice/script.py 10 --batches        what is still to record, to private/voice/queue/ch10-*.*
    tools/book/.venv/bin/python tools/voice/script.py 10 --lines          lists the lines with their numbers, for writing the direction

The direction, tools/voice/directions/ch10.yaml, holds only numbers and notes, so it carries none of the book's text.
"""
import json
import os
import re
import sys
from pathlib import Path

import yaml

from numbers_said import cardinal, in_words

ROOT = Path(__file__).resolve().parents[2]
VOICE = ROOT / "private/voice"
CLONE = Path(os.environ.get("PILGRIMAGE", Path.home() / "GitHub/momentmaker/thepilgrimage")) / "tools/voice-clone"
sys.path.insert(0, str(CLONE))
BATCH = 45
"""Phrases recorded in one go. A run that is stopped starts again from its first, so it can't be much longer."""
LONGEST = 220
"""Characters in a phrase, unless one line is longer. In a long phrase the voice forgets to be slow."""
SENTENCE_S, PARAGRAPH_S, SCENE_S, HELD_S = 0.45, 0.8, 1.6, 0.9
REST_S = {"breath": 0.7, "beat": 1.1, "held": 1.4}
"""How long the silences are, in seconds."""


def batches(reading: list[dict], size: int = BATCH) -> list[list[dict]]:
    """A chapter in parts of about the same length, none longer than `size`."""
    many = -(-len(reading) // size)
    short, longer = divmod(len(reading), many)
    starts = [i * short + min(i, longer) for i in range(many + 1)]
    return [reading[a:b] for a, b in zip(starts, starts[1:])]


def spoken(text: str) -> str:
    """The words as a reader needs them: no italics, and straight quotes."""
    return text.replace("*", "").translate(str.maketrans("“”‘’", "\"\"''")).strip()


def said(line: str, names: dict[str, str]) -> str:
    longest_first = sorted(names, key=len, reverse=True)
    return re.sub(rf"\b(?:{'|'.join(map(re.escape, longest_first))})\b", lambda name: names[name[0]], line) if names else line


def quiet(text: str, run_on: bool = False) -> str:
    """The words as they should be read quietly: a rest at each turn, and nothing shouted."""
    text = text.translate(str.maketrans("“”‘’", '"\"\'\''))
    text = re.sub(r"(?<!\w)'|'(?!\w)|\"", "", text)
    text = re.sub(r"\$(\d+(?:,\d{3})*)(?:\.(?!\d))?", r"\1 dollars", text)
    text = re.sub(r"\(\d\)\s*", "", text)
    text = text.replace("i.e.,", "that is,").replace("H.H.", "His Highness").replace("Drs.", "Doctors")
    for aside in (r"\s*\[([^]]*)\]", r"\s*\(([^)]*)\)"):
        text = re.sub(rf"{aside}(?=[.?!,;:]|$)", r", \1", text)
        text = re.sub(aside, r", \1,", text)
    text = re.sub(r"\s*\(", ", ", text).replace(")", "").removeprefix(", ")
    text = re.sub(r"!(?=—)", "", text)
    text = re.sub(r"(?<=\bO)!|!(?=\s+[a-z])", ",", text).replace("!", ".")
    text = in_words(text)
    text = re.sub(r"\b[A-Z]{2,}(?:'S)?\b", lambda word: word[0].capitalize(), text)
    text = re.sub(r"(?<=\w)\n", "\n" if run_on else ",\n", text)
    text = re.sub(r"[,;:]?—\s*|[;:]\s+", "... ", text)
    text = re.sub(r"(?:\s*\.){3,}", "...", re.sub(r"\s+", " ", text))
    return re.sub(r"(?<![A-Z.])\.(?=,)", "", re.sub(r"\s+(?=[,.?])", "", text)).strip()


def as_read(paragraphs: list[list[str]], direction: dict, names: dict[str, str]) -> list[list[dict]]:
    """How each line is read: the chapter's one way of reading, the shade the direction adds, and the names as they sound."""
    if stray := [i for i in direction if isinstance(i, int) and i >= len(paragraphs)]:
        raise SystemExit(f"no paragraph {stray}")
    read = []
    for i, sentences in enumerate(paragraphs):
        entry = direction.get(i, {})
        if stray := [k for k in entry if isinstance(k, int) and k >= len(sentences)]:
            raise SystemExit(f"paragraph {i} has no line {stray}")
        lines = [(sentence, entry.get(k, {})) for k, sentence in enumerate(sentences)]
        read.append(
            [
                {
                    "printed": sentence,
                    "text": said(quiet(sentence.rstrip(",") if line.get("runs_on") else sentence), names),
                    "note": ", ".join(filter(None, [direction["every"], line.get("note", entry.get("note"))])),
                    "after": line.get("after"),
                }
                for sentence, line in lines
            ]
        )
    return read


def phrases(paragraphs: list[list[dict]], breaks) -> list[dict]:
    """What the voice is given at a time: a line, or a few short ones that are read alike, and the rests around them."""
    found: list[dict] = []
    for i, lines in enumerate(paragraphs):
        if found:
            found[-1]["after"] = max(found[-1]["after"], SCENE_S if i in breaks else PARAGRAPH_S)
        joins = False
        for line in lines:
            held = line["after"] == "held"
            if joins and not held and found[-1]["note"] == line["note"] and len(found[-1]["text"]) + len(line["text"]) < LONGEST:
                found[-1]["text"] += " " + line["text"]
                found[-1]["printed"] += " " + line["printed"]
            else:
                found.append({"text": line["text"], "note": line["note"], "printed": line["printed"], "before": HELD_S if held else 0, "after": SENTENCE_S})
            if line["after"]:
                found[-1]["after"] = REST_S[line["after"]]
            joins = line["after"] is None
    return [{"id": f"{n:03}", **phrase} for n, phrase in enumerate(found, 1)]


def as_script(reading: list[dict]) -> tuple[str, dict]:
    """A script and score for clone_tts.py. It always reads a title first, which is thrown away."""
    script = "# The lines.\n\n" + "\n\n".join(line["text"] for line in reading) + "\n"
    return script, {"version": 2, "slug": "yogananda-lines", "paragraphs": {str(n): {"note": line["note"]} for n, line in enumerate(reading, 1)}}


def write(reading: list[dict], name: str, only: list[str], folder: str = "") -> None:
    """Writes a script, or only some of its lines, to private/voice/ or a folder in it."""
    if stray := set(only) - {line["id"] for line in reading}:
        raise SystemExit(f"no line {', '.join(sorted(stray))}")
    reading = [line for line in reading if not only or line["id"] in only]
    script, score = as_script(reading)
    out = VOICE / folder
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{name}.md").write_text(script, "utf-8")
    (out / f"{name}.direction.json").write_text(json.dumps(score, ensure_ascii=False, indent=1), "utf-8")
    (out / f"{name}.reading.json").write_text(json.dumps(reading, ensure_ascii=False, indent=1), "utf-8")
    print(f"{len(reading)} lines, {sum(len(line['text'].split()) for line in reading)} words")


def recorded(name: str) -> set[str]:
    """What has been recorded of a chapter, or of the daily lines."""
    takes = VOICE / f"render-{name}/takes.json"
    return set(json.loads(takes.read_text("utf-8")).values()) if takes.exists() else set()


def queued(name: str) -> set[str]:
    """What is in the batches that the mini still has to record."""
    batches_of = (VOICE / "queue").glob(f"{name}-*.reading.json")
    waiting = [file for file in batches_of if not any(file.with_name(file.name.replace("reading.json", mark)).exists() for mark in ("taken", "failed"))]
    return {line["text"] for file in waiting for line in json.loads(file.read_text("utf-8"))}


def names_as_said() -> dict[str, str]:
    return yaml.safe_load((ROOT / "tools/voice/names.yaml").read_text("utf-8"))


def unbroken(sentences: list[str]) -> list[str]:
    """The lines, with none cut after a title or an initial, which only look like an end."""
    whole: list[str] = []
    for sentence in sentences:
        if whole and re.search(r"\b(?:Mrs?|Mt|Drs?|St|A\.D|(?<!\bor )(?<!A\.)(?<!P\.)(?<!D\.)[A-HJ-Z])\.$", whole[-1]):
            whole[-1] += " " + sentence
        else:
            whole.append(sentence)
    return whole


def verses(units: list[str]) -> list[str]:
    """A poem's lines. One that ends without a mark still has a small rest, unless the direction says that it runs on."""
    *lines, last = [spoken(unit) for unit in units]
    return [re.sub(r"(?<=\w)$", ",", line) for line in lines] + [re.sub(r"(?<=\w),?$", ".", last)]


def in_breaths(paragraph: str) -> list[str]:
    """A paragraph's lines. One that is too long to be read at once even when it was cut at its dashes is cut again, as the mini would."""
    from clone_tts import MAX_PHRASE_CHARS, clause_split, split_sentences

    return [piece for line in split_sentences(paragraph) for piece in (clause_split(line) if len(line) > MAX_PHRASE_CHARS else [line])]


def lines_of(number: int) -> list[list[str]]:
    """The chapter's title and paragraphs, each cut into its lines."""
    book = json.loads((ROOT / "private/book/aoay-1946.json").read_text("utf-8"))
    chapter = next(c for c in book["chapters"] if int(c["number"]) == number)
    title = f"Chapter {cardinal(number).capitalize()}. {chapter['title'].strip()}."
    blocks = [(b["type"], [u["text"] for u in b["units"]]) for b in chapter["blocks"]]
    return [unbroken(in_breaths(title))] + [verses(units) if kind == "stanza" else unbroken(in_breaths(spoken(" ".join(units)))) for kind, units in blocks]


def directed(number: int) -> tuple[list[dict], dict[str, str]]:
    """The chapter's phrases as the voice should read them now, and the names it respells."""
    names = names_as_said()
    direction = yaml.safe_load((ROOT / f"tools/voice/directions/ch{number:02}.yaml").read_text("utf-8"))
    breaks = {i for i, entry in direction.items() if isinstance(i, int) and entry.get("break")}
    return phrases(as_read(lines_of(number), direction, names), breaks), names


def main() -> None:
    number, rest = int(sys.argv[1]), sys.argv[2:]
    if rest == ["--lines"]:
        for i, sentences in enumerate(lines_of(number)):
            print(f"[{i}] " + " ".join(f"({k}) {s}" for k, s in enumerate(sentences)))
        return
    reading, _ = directed(number)
    if rest == ["--batches"]:
        asked = recorded(f"ch{number:02}") | queued(f"ch{number:02}")
        missing = [line for line in reading if line["text"] not in asked]
        for part in batches(missing) if missing else []:
            name = f"ch{number:02}-{part[0]['id']}"
            while (VOICE / f"queue/{name}.md").exists():
                name += "-again"
            write(part, name, [], "queue")
        return
    write(reading, rest[0] if rest else f"ch{number:02}", rest[1:])


if __name__ == "__main__":
    main()
