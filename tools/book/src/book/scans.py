import json
import re
from pathlib import Path
from typing import NamedTuple

import yaml

from book import BookError
from book.hashing import content_hash

_NUMBER_ALONE = re.compile(r"\W*\d{1,3}\W*")


class Scan(NamedTuple):
    id: str
    title: str
    folder: str
    pages: list[list[int]]
    """Runs of pages in reading order: first and last page of the scan, and the number printed on the first."""
    fixes: list[dict]


def load_scans(settings: Path) -> list[Scan]:
    books = yaml.safe_load(settings.read_text(encoding="utf-8"))
    return [Scan(id=id, **{"fixes": [], **book}) for id, book in books.items()]


def parse_scan(scan: Scan, ocr: dict[int, str]) -> dict:
    """An old book read from its page scans, one id per printed page: songs.1923.p8."""
    prefix = scan.id.replace("-", ".")
    texts: dict[str, str] = {}
    for first, last, printed in scan.pages:
        for page in range(first, last + 1):
            if page not in ocr:
                raise BookError(f"{scan.id}: page {page} of the scan has no text")
            texts[f"{prefix}.p{printed + page - first}"] = _clean(ocr[page], scan.title)
    for fix in scan.fixes:
        _apply(fix, f"{prefix}.p{fix['page']}", texts)
    blocks = [
        {"id": id, "type": "page", "units": [{"id": id, "hash": content_hash(text), "text": text}]}
        for id, text in texts.items()
        if text
    ]
    return {"id": prefix, "title": scan.title, "chapters": [{"id": prefix, "number": "1", "title": scan.title, "blocks": blocks}]}


def build_scans(settings: Path, private: Path) -> dict[str, int]:
    counts = {}
    for scan in load_scans(settings):
        files = sorted((private / "sources" / scan.folder / "ocr").glob("*.txt"))
        book = parse_scan(scan, {int(file.stem): file.read_text(encoding="utf-8") for file in files})
        (private / "book" / f"{scan.id}.json").write_text(
            json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
        counts[scan.id] = len(book["chapters"][0]["blocks"])
    return counts


def _clean(ocr: str, title: str) -> str:
    head = re.compile(rf"\W*(\d+\W+)?{re.escape(title)}(\W+\d+)?\W*", re.IGNORECASE)
    lines = [" ".join(line.split()) for line in ocr.splitlines()]
    kept = "\n".join(line for line in lines if not head.fullmatch(line) and not _NUMBER_ALONE.fullmatch(line))
    whole = re.sub(r"(?<=\w)-\n(?=\w)", "", kept)
    typeset = re.sub(r"(?<=\w)'", "’", whole)
    return re.sub(r"\n{3,}", "\n\n", typeset).strip()


def _apply(fix: dict, page: str, texts: dict[str, str]) -> None:
    if page not in texts:
        raise BookError(f"a fix names {page}, which is not in the book")
    was = re.compile(r"\s+".join(re.escape(word) for word in fix["was"].split()))
    texts[page], found = was.subn(lambda _: fix["now"], texts[page])
    if found != 1:
        raise BookError(f"{page}: found {fix['was']!r} {found} times, not once")
