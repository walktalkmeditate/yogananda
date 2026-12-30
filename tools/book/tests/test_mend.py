import pytest

from book import BookError
from book.mend import Mending, mend_work
from book.parse import Block, Chapter, Work


def mended(text: str, dashes: tuple[str, ...] = (), capitals: tuple[str, ...] = ()) -> str:
    work = Work("w", "1", "W", [Chapter(1, "One", [Block(1, "paragraph", text)])])
    return mend_work(work, Mending(dashes, capitals)).chapters[0].blocks[0].text


def test_a_listed_pair_gets_its_dash_back():
    assert mended("any miracle except one-passing an exam", dashes=("one—passing",)) == "any miracle except one—passing an exam"


def test_an_unlisted_pair_keeps_its_hyphen():
    assert mended("self-control and one-passing", dashes=("one—passing",)) == "self-control and one—passing"


def test_a_pair_is_not_found_inside_a_longer_one():
    text = "a life-on-earth and my life-on one condition"
    assert mended(text, dashes=("life—on one",)) == "a life-on-earth and my life—on one condition"


def test_a_listed_pair_that_is_not_in_the_book_stops_the_build():
    with pytest.raises(BookError, match="never—there"):
        mended("nothing here", dashes=("never—there",))


def test_a_word_broken_at_the_end_of_a_line_is_joined():
    assert mended("the soul- awakening") == "the soul-awakening"


def test_a_hyphen_after_a_closing_quote_is_a_dash():
    assert mended("“And the Word was God.”-*John* 1:1.") == "“And the Word was God.”—*John* 1:1."


def test_a_hyphen_before_an_opening_quote_is_a_dash():
    assert mended("a useful lesson-“How to Outwit a Mosquito.”") == "a useful lesson—“How to Outwit a Mosquito.”"


def test_a_hyphen_beside_italics_stays():
    assert mended("lentil-*dhal* and *maya* -delusion") == "lentil-*dhal* and *maya*-delusion"


def test_a_listed_pair_can_reach_into_italics():
    assert mended("in multicolored *saris*- their bangles", dashes=("*saris*—their",)) == "in multicolored *saris*—their bangles"


@pytest.mark.parametrize(
    ("typed", "meant"),
    [
        ("He said, ”Come,“ and went.", "He said, “Come,” and went."),
        ("the title of ”swami“ never", "the title of “swami” never"),
        ("(”Song Offerings“).", "(“Song Offerings”)."),
        ("it is finished.“’", "it is finished.”’"),
        ("glorified thereby.’“", "glorified thereby.’”"),
        ("the eyebrows. ”‘Keep your mind there.’", "the eyebrows. “‘Keep your mind there.’"),
        ("“’”Dear friend, come.”", "“‘“Dear friend, come.”"),
    ],
)
def test_quotation_marks_typed_the_wrong_way_round_are_turned(typed, meant):
    assert mended(typed) == meant


def test_an_apostrophe_at_the_start_of_a_word_is_left_alone():
    assert mended("’Tis a reproach") == "’Tis a reproach"


def test_a_space_before_a_stop_or_a_closing_quote_goes():
    assert mended("Bhagabati Charan Ghosh , said ‘I shall come. ’") == "Bhagabati Charan Ghosh, said ‘I shall come.’"


def test_a_dotted_pause_keeps_its_spaces():
    assert mended("shall she look . . . after me") == "shall she look . . . after me"


def test_a_title_set_in_small_letters_gets_its_capitals():
    assert mended("the *bhagavad gita* and a *yogi*", capitals=("Bhagavad Gita",)) == "the *Bhagavad Gita* and a *yogi*"


def test_a_word_shouted_by_the_markup_is_lowered():
    assert mended("the SADHU’S calm") == "the *sadhu’s* calm"


def test_a_footnote_is_mended_too():
    work = Work("w", "1", "W", [Chapter(1, "One", [Block(1, "paragraph", "Text.", note="1-1: By him.“")])])
    assert mend_work(work, Mending()).chapters[0].blocks[0].note == "1-1: By him.”"


def test_the_small_words_of_a_title_are_small():
    work = Work("w", "1", "W", [Chapter(1, "The Heart Of A Stone Image"), Chapter(2, "Luther Burbank — A Saint Amidst The Roses")])
    assert [chapter.title for chapter in mend_work(work, Mending()).chapters] == ["The Heart of a Stone Image", "Luther Burbank — A Saint Amidst the Roses"]


def test_a_hyphen_at_the_end_of_a_verse_was_a_dash():
    assert mended("And many a brightly smiling morn-\nBut still my soul") == "And many a brightly smiling morn—\nBut still my soul"
