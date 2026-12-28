import json

import pytest

from book import BookError
from book.gospels import parse_gospels

TEXT = """*** START OF THE PROJECT GUTENBERG EBOOK THE KING JAMES VERSION OF THE BIBLE ***
The Gospel According to Saint Matthew
The Gospel According to Saint Mark
The Gospel According to Saint Luke
The Gospel According to Saint John
The Acts of the Apostles

The Gospel According to Saint Matthew


1:1 The book of the generation.

1:2 Abraham begat
Isaac; 1:3 And Judas begat Phares.

The Gospel According to Saint Mark

1:1 The beginning of the gospel.

The Gospel According to Saint Luke

1:1 Forasmuch as many.

The Gospel According to Saint John

1:1 In the beginning
was the Word.

2:1 And the third day.

The Acts of the Apostles

1:1 The former treatise.
*** END OF THE PROJECT GUTENBERG EBOOK THE KING JAMES VERSION OF THE BIBLE ***
"""


@pytest.fixture
def verses():
    chapters = parse_gospels(TEXT)["chapters"]
    return {u["id"]: u["text"] for c in chapters for b in c["blocks"] for u in b["units"]}


def test_verses_carry_their_place(verses):
    assert verses["kjv.john.2.1"] == "And the third day."


def test_a_verse_broken_across_lines_is_joined(verses):
    assert verses["kjv.john.1.1"] == "In the beginning was the Word."


def test_a_verse_starting_mid_line_is_found(verses):
    assert verses["kjv.matthew.1.3"] == "And Judas begat Phares."


def test_only_the_gospels_are_kept(verses):
    assert not any("former treatise" in text for text in verses.values())


def test_a_missing_gospel_aborts():
    with pytest.raises(BookError, match="Luke"):
        parse_gospels(TEXT.replace("The Gospel According to Saint Luke", "Luke"))


def test_the_same_text_gives_the_same_bytes():
    assert json.dumps(parse_gospels(TEXT)) == json.dumps(parse_gospels(TEXT))
