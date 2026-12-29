import json
import sys
from pathlib import Path
from typing import NamedTuple

from book import BookError
from book.emit import to_json
from book.gospels import parse_gospels
from book.hashing import parse_version
from book.mend import load_mending, mend_work
from book.overrides import apply_overrides, load_overrides
from book.parse import EXPECTED_CHAPTERS, Work, iter_units, parse_work
from book.review import write_review
from book.scans import build_scans
from book.segment import segment_work
from book.source import BIBLE_URL, BOOK_URL, cut_boilerplate, downloader, fetch_if_missing, read_pinned

TOOL = Path(__file__).resolve().parents[2]


class Paths(NamedTuple):
    private: Path = TOOL.parents[1] / "private" / "book"
    pin: Path = TOOL / "pg7452.sha256"
    mended: Path = TOOL / "mended.yaml"
    overrides: Path = TOOL / "overrides"
    frozen: Path = TOOL / "aoay-1946.frozen"


class Counts(NamedTuple):
    chapters: int
    blocks: int
    sentences: int


def run_build(paths: Paths, expected_chapters: int = EXPECTED_CHAPTERS) -> Counts:
    html = paths.private / "pg7452.html"
    fetch_if_missing(html, paths.pin, downloader(BOOK_URL))
    body = cut_boilerplate(read_pinned(html, paths.pin))
    work = mend_work(parse_work(body, expected_chapters), load_mending(paths.mended))
    work = segment_work(work)
    work = apply_overrides(work, load_overrides(paths.overrides))
    _check_frozen(work, paths.frozen)
    (paths.private / "aoay-1946.json").write_text(to_json(work), encoding="utf-8")
    write_review(work, paths.private / "review")
    return Counts(
        chapters=len(work.chapters),
        blocks=sum(len(c.blocks) for c in work.chapters),
        sentences=sum(1 for _ in iter_units(work)),
    )


def fingerprint(work: Work) -> str:
    """Changes when a sentence does, or the place it is found at."""
    return parse_version(f"{chapter.ordinal}.{block.ordinal}.{unit.ordinal} {unit.content_hash} " for chapter, block, unit in iter_units(work))


def _check_frozen(work: Work, frozen: Path) -> None:
    """Saved sentences point at these ids, so a sentence that changes must be a decision."""
    if not frozen.exists():
        return
    version = fingerprint(work)
    if version != frozen.read_text(encoding="utf-8").strip():
        raise BookError(f"the sentences changed, and saved sentences point at them. If you mean it, write {version} in {frozen.name}")


def run_gospels(private: Path, pin: Path) -> int:
    text = private / "pg10.txt"
    fetch_if_missing(text, pin, downloader(BIBLE_URL))
    gospels = parse_gospels(read_pinned(text, pin))
    (private / "kjv.json").write_text(
        json.dumps(gospels, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    return sum(len(b["units"]) for c in gospels["chapters"] for b in c["blocks"])


def main() -> int:
    try:
        counts = run_build(Paths())
        verses = run_gospels(Paths().private, TOOL / "pg10.sha256")
        scans = build_scans(TOOL / "scans.yaml", Paths().private.parent)
    except BookError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    print(f"{counts.chapters} chapters, {counts.blocks} blocks, {counts.sentences} sentences")
    print(f"{verses} verses of the Gospels")
    for id, pages in scans.items():
        print(f"{pages} pages of {id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
