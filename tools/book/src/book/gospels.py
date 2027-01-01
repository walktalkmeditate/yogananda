import re

from book import BookError
from book.hashing import content_hash
from book.source import cut_boilerplate

GOSPELS = ("Matthew", "Mark", "Luke", "John")
_VERSE_RE = re.compile(r"(\d+):(\d+)\s")


def parse_gospels(raw: str) -> dict:
    """The four Gospels of the King James Bible, one sentence id per verse: kjv.john.21.12."""
    body = cut_boilerplate(raw)
    ends = [f"The Gospel According to Saint {name}" for name in GOSPELS[1:]] + ["The Acts of the Apostles"]
    chapters = []
    for name, end in zip(GOSPELS, ends):
        start = body.rfind(f"The Gospel According to Saint {name}\n")
        stop = body.rfind(f"{end}\n")
        if start < 0 or stop < start:
            raise BookError(f"'{end}' was not found after the Gospel of {name}")
        chapters.extend(_chapters(name, body[body.index("\n", start) : stop]))
    return {"id": "kjv", "title": "King James Bible", "chapters": chapters}


def _chapters(name: str, text: str) -> list[dict]:
    parts = _VERSE_RE.split(text)[1:]
    verses: dict[int, list[dict]] = {}
    for chapter, verse, words in zip(parts[0::3], parts[1::3], parts[2::3]):
        line = " ".join(words.split())
        unit = {"id": f"kjv.{name.lower()}.{chapter}.{verse}", "hash": content_hash(line), "text": line}
        verses.setdefault(int(chapter), []).append(unit)
    return [
        {
            "id": f"kjv.{name.lower()}.{chapter}",
            "number": chapter,
            "title": name,
            "blocks": [{"id": f"kjv.{name.lower()}.{chapter}.all", "type": "paragraph", "units": units}],
        }
        for chapter, units in verses.items()
    ]
