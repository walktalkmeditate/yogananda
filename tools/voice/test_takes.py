"""tools/book/.venv/bin/python -m pytest tools/voice"""
from takes import best, misheard

GOOD = {"wrong": [], "pitch": 104, "voiced": 0.75, "wpm": 110}


def test_the_take_heard_correctly_wins():
    assert best({"t1": GOOD | {"wrong": [["peace", "piece of"]]}, "t2": GOOD | {"wpm": 125}}, 104) == "t2"


def test_of_two_clean_takes_the_one_in_the_usual_pitch_wins():
    assert best({"t1": GOOD | {"pitch": 140}, "t2": GOOD | {"pitch": 106}}, 104) == "t2"


def test_of_two_clean_takes_the_unhurried_one_wins():
    assert best({"t1": GOOD | {"wpm": 175}, "t2": GOOD}, 104) == "t2"


def test_a_true_whisper_loses():
    assert best({"t1": GOOD | {"voiced": 0.2}, "t2": GOOD | {"wpm": 125}}, 104) == "t2"


def test_equal_takes_keep_the_first():
    assert best({"t1": GOOD, "t2": GOOD}, 104) == "t1"


def test_a_respelled_name_is_never_counted_as_misheard():
    assert misheard([["kree yah", "korea"]], "those who practice Kree-yah.", {"Kriya": "Kree-yah"}) == []


def test_a_piece_of_a_respelled_name_is_not_counted_either():
    assert misheard([["yah", "a"]], "those who practice Kree-yah.", {"Kriya": "Kree-yah"}) == []


def test_a_common_word_that_is_also_a_syllable_still_counts():
    assert misheard([["day", "die"]], "this day", {"Gurudeva": "Goo-roo-day-va"}) == [["day", "die"]]


def test_a_spelling_variant_is_not_a_mistake():
    assert misheard([["labour", "labor"], ["thy", "thigh"]], "", {}) == []


def test_a_wrong_word_is_a_mistake():
    assert misheard([["strength", "death"]], "strength", {}) == [["strength", "death"]]
