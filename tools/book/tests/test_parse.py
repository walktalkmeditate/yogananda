import pytest

from book import BookError
from book.parse import block_address, chapter_address, parse_work, unit_address

from conftest import FIXTURE_CHAPTERS


@pytest.fixture(scope="module")
def work(fixture_body):
    return parse_work(fixture_body, expected_chapters=FIXTURE_CHAPTERS)


class TestChapterStructure:
    def test_finds_all_chapters(self, work):
        assert len(work.chapters) == 2

    def test_chapter_ordinals_follow_document_order(self, work):
        assert [c.ordinal for c in work.chapters] == [1, 2]

    def test_chapter_titles_come_from_chaptitle_heading(self, work):
        assert [c.title for c in work.chapters] == ["The Test Chapter", "The Verse Chapter"]

    def test_aborts_on_unexpected_chapter_count_naming_found_count(self, fixture_body):
        # #given a parse that expects the real book's 48 chapters
        # #then the found count is part of the failure message
        with pytest.raises(BookError, match=r"expected 48 chapters.*found 2"):
            parse_work(fixture_body, expected_chapters=48)

    def test_work_identity(self, work):
        assert (work.id, work.edition) == ("aoay", "1946")


class TestBlockStructure:
    def test_chapter1_has_three_blocks_skipping_graphics_and_empties(self, work):
        # #given ch1 contains 3 prose paragraphs + blockgraphic + empty p + bookfn
        assert len(work.chapters[0].blocks) == 3

    def test_prose_blocks_are_paragraph_typed(self, work):
        assert {b.type for b in work.chapters[0].blocks} == {"paragraph"}

    def test_caption_text_never_becomes_a_block(self, work):
        all_text = " ".join(b.text for c in work.chapters for b in c.blocks)
        assert "caption" not in all_text

    def test_poem_becomes_stanza_blocks_split_on_blank_lines(self, work):
        # #given ch2: paragraph, two-stanza poem, paragraph
        assert [b.type for b in work.chapters[1].blocks] == [
            "paragraph",
            "stanza",
            "stanza",
            "paragraph",
        ]

    def test_stanza_text_keeps_one_line_per_line(self, work):
        stanza = work.chapters[1].blocks[1]
        assert stanza.text.split("\n") == [
            "“If by bathing daily God could be realized",
            "Sooner would I be a whale in the deep;",
            "Mirabai knows the only indispensable is Love.”",
        ]

    def test_paragraph_text_is_whitespace_flattened(self, work):
        assert work.chapters[0].blocks[1].text == (
            "“What a nuisance!” she said. The atlas slipped from my hand."
        )

    def test_italics_survive_as_asterisk_markers(self, work):
        assert "*samadhi*" in work.chapters[0].blocks[0].text


class TestFootnotes:
    def test_note_attaches_to_referencing_block(self, work):
        note = work.chapters[0].blocks[0].note
        assert note is not None and note.startswith("1-1: A state of *samadhi* union.")

    def test_note_includes_continuation_paragraph(self, work):
        note = work.chapters[0].blocks[0].note
        assert "The note continues in a second paragraph." in note

    def test_footnote_marker_stripped_from_block_text(self, work):
        assert "1-1" not in work.chapters[0].blocks[0].text

    def test_blocks_without_reference_carry_no_note(self, work):
        assert work.chapters[0].blocks[1].note is None

    def test_footnote_text_never_becomes_a_block(self, work):
        all_text = " ".join(b.text for c in work.chapters for b in c.blocks)
        assert "The note continues" not in all_text


def two_chapters(marker: str, second_note: str):
    chapter = """<div class="chapter"><div class="chapnumber"><h2>CHAPTER: {n}</h2></div>
        <div class="chaptitle"><h3>Title</h3></div>{body}</div>"""
    note = '<div class="bookfn"><p><a id="{id}">note</a> {text}</p></div>'
    first = '<p>One <a href="#FN1-1" class="pginternal"><sup>1-1</sup></a></p>' + note.format(id="FN1-1", text="first")
    second = f'<p>Two <a href="#{marker}" class="pginternal"><sup>1-1</sup></a></p><p>Last</p>' + note.format(id=second_note, text="second")
    html = chapter.format(n=1, body=first) + chapter.format(n=2, body=second)
    return parse_work(html, expected_chapters=2).chapters[1].blocks


class TestFootnotesAcrossChapters:
    def test_a_marker_that_names_another_chapter_by_mistake_finds_its_own_note(self):
        blocks = two_chapters(marker="FN1-1", second_note="FN2-1")
        assert [block.note for block in blocks] == ["note second", None]

    def test_a_marker_may_send_the_reader_to_another_chapters_note(self):
        blocks = two_chapters(marker="FN1-1", second_note="FN2-9")
        assert blocks[0].note == "note first"


class TestBoilerplateExclusion:
    def test_preface_prose_is_excluded(self, work):
        all_text = " ".join(b.text for c in work.chapters for b in c.blocks)
        assert "Preface prose" not in all_text


class TestAddresses:
    def test_unit_address_zero_pads_chapter_only(self):
        assert unit_address("aoay", "1946", 3, 14, 2) == "aoay.1946.ch03.b14.u2"

    def test_block_address_format(self):
        assert block_address("aoay", "1946", 12, 5) == "aoay.1946.ch12.b5"

    def test_chapter_address_format(self):
        assert chapter_address("aoay", "1946", 48) == "aoay.1946.ch48"
