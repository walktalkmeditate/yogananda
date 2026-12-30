import pytest

from numbers_said import cardinal, in_words
from takes import words


@pytest.mark.parametrize(
    "number, said",
    [(0, "zero"), (17, "seventeen"), (48, "forty-eight"), (126, "one hundred twenty-six"), (18_000, "eighteen thousand"), (360_000_000, "three hundred sixty million")],
)
def test_a_number_is_said_in_full(number, said):
    assert cardinal(number) == said


@pytest.mark.parametrize(
    "printed, said",
    [
        ("in 1935, a", "in nineteen thirty-five, a"),
        ("started in 1700.", "started in seventeen hundred."),
        ("of 1908", "of nineteen oh eight"),
        ("since 2000 guests came", "since two thousand guests came"),
        ("a 2400-year period", "a twenty-four-hundred-year period"),
        ("King Baber (1483-1530)", "King Baber (fourteen eighty-three to fifteen thirty)"),
    ],
)
def test_four_digits_are_said_in_two_halves(printed, said):
    assert in_words(printed) == said


def test_a_number_with_commas_is_one_number():
    assert in_words("costs 41,250 dollars, or 186,000 miles") == "costs forty-one thousand two hundred fifty dollars, or one hundred eighty-six thousand miles"


@pytest.mark.parametrize("printed, said", [("March 8th by", "March eighth by"), ("his 17th century", "his seventeenth century"), ("June 19, 1936", "June nineteenth, nineteen thirty-six"), ("August 30.", "August thirtieth.")])
def test_a_day_of_the_month_is_said_as_an_ordinal(printed, said):
    assert in_words(printed) == said


def test_the_hour_is_said_without_its_minutes():
    assert in_words("The 7:00 P.M. prayer") == "The seven P.M. prayer"


def test_a_verse_is_said_after_its_chapter():
    assert in_words("Ezekiel says (43:1-2), Genesis 1:3") == "Ezekiel says (forty-three, one to two), Genesis one, three"


def test_the_numeral_of_a_war_is_said_as_a_number():
    assert in_words("World War II was Group III, and I left") == "World War Two was Group Three, and I left"


def test_a_number_heard_as_digits_is_the_number_that_was_said():
    assert words("in 1935") == words("in nineteen thirty-five")


def test_a_title_that_runs_into_a_year_is_said_after_a_rest():
    assert in_words("written in 1929-Whispers") == "written in nineteen twenty-nine... Whispers"


def test_the_first_of_two_wars_is_said_as_one_but_i_stay_myself():
    assert in_words("World War I. I had Group I, and I left") == "World War One. I had Group One, and I left"


def test_a_war_numbered_in_brackets_is_said_like_the_other():
    assert in_words("the Great War (I) failed") == "the Great War One failed"
