import json

from book.cli import run_build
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
