import pytest

from book import BookError
from book.hashing import content_hash
from book.overrides import Directive, apply_overrides, load_overrides


def first_unit(work):
    return work.chapters[0].blocks[0].units[0]


def unit_hash(work, chapter, block, unit):
    return work.chapters[chapter].blocks[block].units[unit].content_hash


class TestLoadOverrides:
    def test_empty_directory_yields_no_directives(self, tmp_path):
        assert load_overrides(tmp_path) == []

    def test_reads_split_and_merge_directives(self, tmp_path):
        # #given one file with one split and one merge
        (tmp_path / "fixes.yaml").write_text(
            "- action: split\n"
            "  unit: aaaaaaaaaaaaaaaa\n"
            "  at: 10\n"
            "- action: merge\n"
            "  units: [bbbbbbbbbbbbbbbb, cccccccccccccccc]\n",
            encoding="utf-8",
        )
        # #when
        directives = load_overrides(tmp_path)
        # #then
        assert [d.action for d in directives] == ["split", "merge"]

    def test_directive_records_its_file_and_index(self, tmp_path):
        (tmp_path / "fixes.yaml").write_text(
            "- action: split\n  unit: aaaaaaaaaaaaaaaa\n  at: 10\n", encoding="utf-8"
        )
        directives = load_overrides(tmp_path)
        assert "fixes.yaml" in directives[0].source and "0" in directives[0].source

    def test_files_load_in_name_order(self, tmp_path):
        (tmp_path / "b.yaml").write_text(
            "- action: split\n  unit: bbbbbbbbbbbbbbbb\n  at: 5\n", encoding="utf-8"
        )
        (tmp_path / "a.yaml").write_text(
            "- action: split\n  unit: aaaaaaaaaaaaaaaa\n  at: 5\n", encoding="utf-8"
        )
        directives = load_overrides(tmp_path)
        assert [d.hashes[0] for d in directives] == ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb"]

    @pytest.mark.parametrize(
        "content",
        [
            "- action: explode\n  unit: aaaaaaaaaaaaaaaa\n",
            "- action: split\n  at: 3\n",
            "- action: merge\n  units: [only-one]\n",
            "action: not-a-list\n",
        ],
        ids=["unknown-action", "split-missing-unit", "merge-needs-two", "not-a-list"],
    )
    def test_malformed_directives_abort_naming_the_file(self, tmp_path, content):
        (tmp_path / "bad.yaml").write_text(content, encoding="utf-8")
        with pytest.raises(BookError, match="bad.yaml"):
            load_overrides(tmp_path)


class TestApplySplit:
    def test_split_produces_two_units_at_the_offset(self, fixture_work):
        # #given a directive splitting the first sentence after "greeted"
        target = first_unit(fixture_work)
        directive = Directive(
            action="split", hashes=(target.content_hash,), at=22, source="fixes.yaml[0]"
        )
        # #when
        apply_overrides(fixture_work, [directive])
        # #then
        block = fixture_work.chapters[0].blocks[0]
        assert [u.text for u in block.units[:2]] == [
            "Sri Yukteswar greeted",
            "Mr. Wright at the hermitage door.",
        ]

    def test_split_renumbers_following_ordinals(self, fixture_work):
        target = first_unit(fixture_work)
        directive = Directive(
            action="split", hashes=(target.content_hash,), at=22, source="fixes.yaml[0]"
        )
        apply_overrides(fixture_work, [directive])
        block = fixture_work.chapters[0].blocks[0]
        assert [u.ordinal for u in block.units] == [1, 2, 3, 4]

    def test_split_recomputes_content_hashes(self, fixture_work):
        target = first_unit(fixture_work)
        directive = Directive(
            action="split", hashes=(target.content_hash,), at=22, source="fixes.yaml[0]"
        )
        apply_overrides(fixture_work, [directive])
        block = fixture_work.chapters[0].blocks[0]
        assert block.units[0].content_hash == content_hash("Sri Yukteswar greeted")

    def test_split_at_boundary_offset_aborts(self, fixture_work):
        target = first_unit(fixture_work)
        directive = Directive(
            action="split", hashes=(target.content_hash,), at=0, source="fixes.yaml[0]"
        )
        with pytest.raises(BookError, match=r"fixes\.yaml"):
            apply_overrides(fixture_work, [directive])


class TestApplyMerge:
    def test_merge_joins_two_adjacent_units(self, fixture_work):
        # #given the dialogue block's two units
        a = unit_hash(fixture_work, 0, 1, 0)
        b = unit_hash(fixture_work, 0, 1, 1)
        directive = Directive(action="merge", hashes=(a, b), at=None, source="fixes.yaml[0]")
        # #when
        apply_overrides(fixture_work, [directive])
        # #then
        block = fixture_work.chapters[0].blocks[1]
        assert [u.text for u in block.units] == [
            "“What a nuisance!” she said. The atlas slipped from my hand."
        ]

    def test_merge_of_non_adjacent_units_aborts_as_stale(self, fixture_work):
        a = unit_hash(fixture_work, 0, 0, 0)
        b = unit_hash(fixture_work, 0, 0, 2)
        directive = Directive(action="merge", hashes=(a, b), at=None, source="fixes.yaml[3]")
        with pytest.raises(BookError, match=r"fixes\.yaml\[3\]"):
            apply_overrides(fixture_work, [directive])


class TestConflictsAndStaleness:
    def test_two_directives_on_one_unit_abort_naming_both_sources(self, fixture_work):
        target = first_unit(fixture_work)
        d1 = Directive(action="split", hashes=(target.content_hash,), at=22, source="a.yaml[0]")
        d2 = Directive(action="split", hashes=(target.content_hash,), at=10, source="b.yaml[1]")
        with pytest.raises(BookError) as excinfo:
            apply_overrides(fixture_work, [d1, d2])
        assert "a.yaml[0]" in str(excinfo.value) and "b.yaml[1]" in str(excinfo.value)

    def test_stale_hash_aborts_naming_the_directive_location(self, fixture_work):
        directive = Directive(
            action="split", hashes=("deadbeefdeadbeef",), at=5, source="old.yaml[2]"
        )
        with pytest.raises(BookError, match=r"old\.yaml\[2\]"):
            apply_overrides(fixture_work, [directive])

    def test_untouched_units_keep_their_hashes(self, fixture_work):
        # #given a split in chapter 1
        before = unit_hash(fixture_work, 1, 3, 1)
        target = first_unit(fixture_work)
        directive = Directive(
            action="split", hashes=(target.content_hash,), at=22, source="fixes.yaml[0]"
        )
        # #when
        apply_overrides(fixture_work, [directive])
        # #then chapter 2's units are untouched
        assert unit_hash(fixture_work, 1, 3, 1) == before
