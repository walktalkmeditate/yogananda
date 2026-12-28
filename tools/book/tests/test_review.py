import re

from book.review import review_files, write_review


class TestReviewFiles:
    def test_one_file_per_chapter_zero_padded(self, fixture_work):
        files = review_files(fixture_work)
        assert list(files) == ["ch01.txt", "ch02.txt"]

    def test_one_unit_per_line(self, fixture_work):
        files = review_files(fixture_work)
        assert len(files["ch01.txt"]) == 7

    def test_line_format_is_address_hash_text(self, fixture_work):
        # #given the first line of chapter 1's review file
        line = review_files(fixture_work)["ch01.txt"][0]
        # #then it reads: address [16-hex] text
        expected = (
            r"aoay\.1946\.ch01\.b1\.u1 \[[0-9a-f]{16}\] "
            r"Sri Yukteswar greeted Mr\. Wright at the hermitage door\."
        )
        assert re.fullmatch(expected, line)

    def test_stanza_lines_appear_as_units(self, fixture_work):
        lines = review_files(fixture_work)["ch02.txt"]
        assert any("aoay.1946.ch02.b2.u1 [" in line for line in lines)

    def test_notes_do_not_appear(self, fixture_work):
        lines = review_files(fixture_work)["ch01.txt"]
        assert not any("The note continues" in line for line in lines)


class TestWriteReview:
    def test_writes_files_to_directory(self, tmp_path, fixture_work):
        # #when
        write_review(fixture_work, tmp_path)
        # #then
        assert sorted(p.name for p in tmp_path.glob("*.txt")) == ["ch01.txt", "ch02.txt"]

    def test_files_end_with_trailing_newline(self, tmp_path, fixture_work):
        write_review(fixture_work, tmp_path)
        assert (tmp_path / "ch01.txt").read_text(encoding="utf-8").endswith("\n")
