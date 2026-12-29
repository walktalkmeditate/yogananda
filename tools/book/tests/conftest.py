import copy
import hashlib
from pathlib import Path

import pytest

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "sample_book.html"
FIXTURE_CHAPTERS = 2


@pytest.fixture(scope="session")
def fixture_raw() -> str:
    return FIXTURE_PATH.read_text(encoding="utf-8")


@pytest.fixture(scope="session")
def fixture_body(fixture_raw):
    from book.source import cut_boilerplate

    return cut_boilerplate(fixture_raw)


@pytest.fixture(scope="session")
def _session_work(fixture_body):
    from book.parse import parse_work
    from book.segment import segment_work

    return segment_work(parse_work(fixture_body, expected_chapters=FIXTURE_CHAPTERS))


@pytest.fixture
def fixture_work(_session_work):
    return copy.deepcopy(_session_work)


def make_paths(tmp_path: Path, html_text: str):
    from book.cli import Paths

    private = tmp_path / "private"
    private.mkdir()
    html = private / "pg7452.html"
    html.write_text(html_text, encoding="utf-8")
    pin = tmp_path / "pg7452.sha256"
    pin.write_text(f"{hashlib.sha256(html.read_bytes()).hexdigest()}  pg7452.html\n", "utf-8")
    mended = tmp_path / "mended.yaml"
    mended.write_text("dashes: []\ncapitals: []\n", "utf-8")
    overrides = tmp_path / "overrides"
    overrides.mkdir()
    return Paths(private=private, pin=pin, mended=mended, overrides=overrides, frozen=tmp_path / "frozen")


@pytest.fixture
def fixture_paths(tmp_path, fixture_raw):
    return make_paths(tmp_path, fixture_raw)
