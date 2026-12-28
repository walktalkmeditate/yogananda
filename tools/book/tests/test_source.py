import hashlib

import pytest

from book import BookError
from book.source import cut_boilerplate, fetch_if_missing, read_pinned

START_MARKER = "*** START OF THE PROJECT GUTENBERG EBOOK AUTOBIOGRAPHY OF A YOGI ***"
END_MARKER = "*** END OF THE PROJECT GUTENBERG EBOOK AUTOBIOGRAPHY OF A YOGI ***"


def pin_for(tmp_path, content: bytes):
    pin = tmp_path / "book.sha256"
    pin.write_text(f"# a comment\n{hashlib.sha256(content).hexdigest()}  book.html\n", "utf-8")
    return pin


class TestReadPinned:
    def test_returns_text_when_hash_matches(self, tmp_path):
        html = tmp_path / "book.html"
        html.write_bytes(b"<html>content</html>")
        assert read_pinned(html, pin_for(tmp_path, b"<html>content</html>")) == "<html>content</html>"

    def test_aborts_on_hash_mismatch(self, tmp_path):
        html = tmp_path / "book.html"
        html.write_bytes(b"tampered")
        with pytest.raises(BookError, match="mismatch"):
            read_pinned(html, pin_for(tmp_path, b"original"))

    def test_aborts_when_pin_file_has_no_hash(self, tmp_path):
        html = tmp_path / "book.html"
        html.write_bytes(b"x")
        pin = tmp_path / "book.sha256"
        pin.write_text("# only comments\n", encoding="utf-8")
        with pytest.raises(BookError):
            read_pinned(html, pin)


class TestFetchIfMissing:
    def test_leaves_an_existing_copy_alone(self, tmp_path):
        html = tmp_path / "book.html"
        html.write_bytes(b"mine")
        fetch_if_missing(html, pin_for(tmp_path, b"mine"), download=lambda: b"theirs")
        assert html.read_bytes() == b"mine"

    def test_saves_a_download_that_matches_the_pin(self, tmp_path):
        html = tmp_path / "new" / "book.html"
        fetch_if_missing(html, pin_for(tmp_path, b"theirs"), download=lambda: b"theirs")
        assert html.read_bytes() == b"theirs"

    def test_refuses_a_download_that_differs_from_the_pin(self, tmp_path):
        html = tmp_path / "book.html"
        with pytest.raises(BookError, match="changed"):
            fetch_if_missing(html, pin_for(tmp_path, b"pinned"), download=lambda: b"edited")
        assert not html.exists()


class TestCutBoilerplate:
    def test_removes_header_boilerplate(self, fixture_raw):
        assert "must never reach the corpus" not in cut_boilerplate(fixture_raw)

    def test_keeps_chapter_content(self, fixture_raw):
        assert "Sri Yukteswar greeted" in cut_boilerplate(fixture_raw)

    def test_aborts_when_start_marker_missing(self, fixture_raw):
        with pytest.raises(BookError, match="START"):
            cut_boilerplate(fixture_raw.replace(START_MARKER, ""))

    def test_aborts_when_start_marker_duplicated(self, fixture_raw):
        with pytest.raises(BookError, match="START"):
            cut_boilerplate(fixture_raw.replace(END_MARKER, START_MARKER + "\n" + END_MARKER))

    def test_aborts_when_end_marker_missing(self, fixture_raw):
        with pytest.raises(BookError, match="END"):
            cut_boilerplate(fixture_raw.replace(END_MARKER, ""))
