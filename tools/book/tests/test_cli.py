import json
import re

import pytest

from book import BookError
from book.cli import fingerprint, run_build
from book.parse import Block, Chapter, Unit, Work
from conftest import FIXTURE_CHAPTERS


def build(paths):
    return run_build(paths, expected_chapters=FIXTURE_CHAPTERS)


def hashes(paths):
    data = json.loads((paths.private / "aoay-1946.json").read_text("utf-8"))
    return {u["id"]: u["hash"] for c in data["chapters"] for b in c["blocks"] for u in b["units"]}


def test_build_writes_the_book(fixture_paths):
    build(fixture_paths)
    assert len(hashes(fixture_paths)) == 15


def test_build_writes_review_files(fixture_paths):
    build(fixture_paths)
    assert (fixture_paths.private / "review" / "ch02.txt").exists()


def test_build_reports_its_counts(fixture_paths):
    assert build(fixture_paths) == (2, 7, 15)


def test_an_override_changes_only_its_block(fixture_paths):
    build(fixture_paths)
    before = hashes(fixture_paths)
    pair = f"{before['aoay.1946.ch01.b2.u1']}, {before['aoay.1946.ch01.b2.u2']}"
    (fixture_paths.overrides / "qa.yaml").write_text(
        f"- action: merge\n  units: [{pair}]\n", encoding="utf-8"
    )
    build(fixture_paths)
    after = hashes(fixture_paths)
    changed = {k for k in before if after.get(k) != before[k]}
    assert changed == {"aoay.1946.ch01.b2.u1", "aoay.1946.ch01.b2.u2"}


def test_a_build_with_the_frozen_sentences_passes(fixture_paths):
    build(fixture_paths)
    fixture_paths.frozen.write_text("0000000000000000\n", "utf-8")
    with pytest.raises(BookError) as refused:
        build(fixture_paths)
    fixture_paths.frozen.write_text(re.search(r"write (\w{16})", str(refused.value)).group(1), "utf-8")
    build(fixture_paths)


def test_a_changed_sentence_stops_the_build_and_leaves_the_book_as_it_was(fixture_paths):
    build(fixture_paths)
    before = hashes(fixture_paths)
    fixture_paths.frozen.write_text("0000000000000000\n", "utf-8")
    fixture_paths.mended.write_text("dashes: []\ncapitals: [Hermitage]\n", "utf-8")
    with pytest.raises(BookError, match="saved sentences"):
        build(fixture_paths)
    assert hashes(fixture_paths) == before


def test_the_frozen_fingerprint_covers_where_each_sentence_is():
    def work(*blocks):
        units = [[Unit(ordinal=i, type="sentence", text=t, content_hash=t) for i, t in enumerate(block, 1)] for block in blocks]
        return Work("w", "1", "W", [Chapter(1, "One", [Block(i, "paragraph", "", units=u) for i, u in enumerate(units, 1)])])

    assert fingerprint(work(["a", "b"], ["c"])) != fingerprint(work(["a"], ["b", "c"]))
