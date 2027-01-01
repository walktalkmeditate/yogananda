import json

import pytest

from book import BookError
from book.scans import Scan, build_scans, parse_scan

SCAN = Scan(id="songs-1923", title="Songs of the Soul", folder="songs", pages=[[13, 14, 7]], hyphens=[], fixes=[])


def page(ocr: str, **changes) -> str:
    scan = SCAN._replace(pages=[[13, 13, 7]], **changes)
    return parse_scan(scan, {13: ocr})["chapters"][0]["blocks"][0]["units"][0]["text"]


def test_a_page_is_named_by_the_number_printed_on_it():
    blocks = parse_scan(SCAN, {13: "At Thy feet", 14: "The shining stars"})["chapters"][0]["blocks"]
    assert [b["units"][0]["id"] for b in blocks] == ["songs.1923.p7", "songs.1923.p8"]


@pytest.mark.parametrize("head", ["SONGS OF THE SOUL", "36 SONGS OF THE SOUL", "SONGS OF THE SOUL 36"])
def test_the_running_head_is_not_the_books_words(head):
    assert page(f"{head}\n\nWhen I smile") == "When I smile"


@pytest.mark.parametrize("number", ["[8]", "[ 10 ]", "40"])
def test_a_number_alone_is_not_the_books_words(number):
    assert page(f"When I smile\n\n{number}\n") == "When I smile"


def test_a_word_cut_by_the_line_is_made_whole():
    assert page("the permanent avoid-\nance of pain") == "the permanent avoidance of pain"


def pages(*ocr: str) -> list[str]:
    scan = SCAN._replace(pages=[[13, 12 + len(ocr), 7]])
    blocks = parse_scan(scan, {13 + i: text for i, text in enumerate(ocr)})["chapters"][0]["blocks"]
    return [block["units"][0]["text"] for block in blocks]


def test_a_compound_cut_by_the_line_keeps_its_hyphen_if_the_book_writes_it_with_one():
    assert pages("the life-force flows", "all life-\nforce is one")[1] == "all life-force is one"


def test_a_compound_is_known_by_its_parts():
    assert pages("deep-sea-spaces", "the deep sea-\nspaces")[1] == "the deep sea-spaces"


def test_a_compound_may_be_named_when_the_book_writes_it_only_once():
    assert page("Love-\ndrunk eyes", hyphens=["love-drunk"]) == "Love-drunk eyes"


def test_a_word_the_book_mostly_writes_whole_is_made_whole():
    assert pages("today, today and to-day", "to-\nday")[1] == "today"


def test_a_word_cut_by_the_page_is_whole_on_the_first_page():
    assert pages("I beheld the resur-", "rection of all\nthings") == ["I beheld the resurrection", "of all\nthings"]


def test_only_the_rest_of_the_word_leaves_the_second_page():
    assert pages("the resur-", "rection\nof all") == ["the resurrection", "of all"]


def test_a_dash_at_the_end_of_a_page_is_not_a_cut_word():
    assert pages("wait—", "then go") == ["wait—", "then go"]


def test_a_cut_word_does_not_reach_over_a_gap_in_the_scan():
    scan = SCAN._replace(pages=[[13, 13, 7], [15, 15, 9]])
    blocks = parse_scan(scan, {13: "the resur-", 15: "rection"})["chapters"][0]["blocks"]
    assert blocks[1]["units"][0]["text"] == "rection"


def test_lines_and_stanzas_keep_their_shape():
    assert page("When I walk  \nThou art with me.\n\n\n\nThou dost smile") == "When I walk\nThou art with me.\n\nThou dost smile"


def test_an_apostrophe_is_always_the_printers_own():
    assert page("I'll lay my flower at pilgrims' feet") == "I’ll lay my flower at pilgrims’ feet"


def test_a_fix_reads_across_lines():
    fix = {"page": 7, "was": "when I[ dream, Thou", "now": "when I dream,\nThou"}
    assert page("But when I[ dream,\nThou art awake", fixes=[fix]) == "But when I dream,\nThou art awake"


@pytest.mark.parametrize("ocr", ["nothing like it", "a tbe and a tbe"])
def test_a_fix_must_find_its_words_exactly_once(ocr):
    with pytest.raises(BookError, match="tbe"):
        page(ocr, fixes=[{"page": 7, "was": "tbe", "now": "the"}])


def test_a_fix_must_name_a_page_of_the_book():
    with pytest.raises(BookError, match="p99"):
        page("words", fixes=[{"page": 99, "was": "a", "now": "b"}])


def test_a_missing_page_stops_the_build():
    with pytest.raises(BookError, match="14"):
        parse_scan(SCAN, {13: "words"})


def test_build_writes_each_scanned_book(tmp_path):
    ocr = tmp_path / "sources" / "songs" / "ocr"
    ocr.mkdir(parents=True)
    (ocr / "013.txt").write_text("At Thy feet", encoding="utf-8")
    (tmp_path / "book").mkdir()
    settings = tmp_path / "scans.yaml"
    settings.write_text(
        "songs-1923:\n  title: Songs of the Soul\n  folder: songs\n  pages: [[13, 13, 7]]\n", encoding="utf-8"
    )
    assert build_scans(settings, tmp_path) == {"songs-1923": 1}
    book = json.loads((tmp_path / "book" / "songs-1923.json").read_text("utf-8"))
    assert book["title"] == "Songs of the Soul"
