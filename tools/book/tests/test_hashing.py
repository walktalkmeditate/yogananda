import pytest

from book.hashing import content_hash, parse_version


class TestContentHash:
    def test_returns_16_hex_chars(self):
        # #given / #when
        digest = content_hash("Some sentence.")
        # #then
        assert len(digest) == 16 and all(c in "0123456789abcdef" for c in digest)

    def test_collapses_internal_whitespace(self):
        # #given two texts differing only in whitespace
        a = "The  guru\n  spoke."
        b = "The guru spoke."
        # #then
        assert content_hash(a) == content_hash(b)

    def test_ignores_leading_and_trailing_whitespace(self):
        assert content_hash("  word  ") == content_hash("word")

    def test_applies_nfc_normalization(self):
        # #given the same accented word in composed and decomposed forms
        composed = "café"
        decomposed = "café"
        # #then
        assert content_hash(composed) == content_hash(decomposed)

    def test_preserves_case(self):
        assert content_hash("Guru") != content_hash("guru")

    def test_preserves_punctuation(self):
        assert content_hash("He left.") != content_hash("He left")

    def test_is_deterministic(self):
        assert content_hash("stable") == content_hash("stable")


class TestParseVersion:
    def test_returns_16_hex_chars(self):
        digest = parse_version(["aaaa", "bbbb"])
        assert len(digest) == 16 and all(c in "0123456789abcdef" for c in digest)

    def test_depends_on_order(self):
        assert parse_version(["aaaa", "bbbb"]) != parse_version(["bbbb", "aaaa"])

    def test_changes_when_any_hash_changes(self):
        assert parse_version(["aaaa", "bbbb"]) != parse_version(["aaaa", "cccc"])

    def test_accepts_any_iterable(self):
        assert parse_version(iter(["aaaa", "bbbb"])) == parse_version(["aaaa", "bbbb"])
