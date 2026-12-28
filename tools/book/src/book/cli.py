import sys
from pathlib import Path
from typing import NamedTuple

from book import BookError
from book.emit import to_json
from book.overrides import apply_overrides, load_overrides
from book.parse import EXPECTED_CHAPTERS, iter_units, parse_work
from book.review import write_review
from book.segment import segment_work
from book.source import cut_boilerplate, fetch_if_missing, read_pinned

TOOL = Path(__file__).resolve().parents[2]


class Paths(NamedTuple):
    private: Path = TOOL.parents[1] / "private" / "book"
    pin: Path = TOOL / "pg7452.sha256"
    overrides: Path = TOOL / "overrides"


class Counts(NamedTuple):
    chapters: int
    blocks: int
    sentences: int


def run_build(paths: Paths, expected_chapters: int = EXPECTED_CHAPTERS) -> Counts:
    html = paths.private / "pg7452.html"
    fetch_if_missing(html, paths.pin)
    body = cut_boilerplate(read_pinned(html, paths.pin))
    work = segment_work(parse_work(body, expected_chapters))
    work = apply_overrides(work, load_overrides(paths.overrides))
    (paths.private / "aoay-1946.json").write_text(to_json(work), encoding="utf-8")
    write_review(work, paths.private / "review")
    return Counts(
        chapters=len(work.chapters),
        blocks=sum(len(c.blocks) for c in work.chapters),
        sentences=sum(1 for _ in iter_units(work)),
    )


def main() -> int:
    try:
        counts = run_build(Paths())
    except BookError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    print(f"{counts.chapters} chapters, {counts.blocks} blocks, {counts.sentences} sentences")
    return 0


if __name__ == "__main__":
    sys.exit(main())
