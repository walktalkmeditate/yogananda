"""tools/book/.venv/bin/python -m pytest tools/voice"""
from takes import best, choose, misheard, takes_of, unchecked, words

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


def test_what_belongs_to_a_respelled_name_is_not_counted_either():
    assert misheard([["maha shaya's", "mahasaya's"]], "Lahili Maha-shaya's picture", {"Lahiri Mahasaya": "Lahili Maha-shaya"}) == []


def test_a_common_word_that_is_also_a_syllable_still_counts():
    assert misheard([["day", "die"]], "this day", {"Gurudeva": "Goo-roo-day-va"}) == [["day", "die"]]


def test_a_spelling_variant_is_not_a_mistake():
    assert misheard([["labour", "labor"], ["thy", "thigh"]], "", {}) == []


def test_an_apostrophe_can_t_be_heard():
    assert misheard([["mother's", "mothers"]], "my mother's hand", {}) == []


def test_dollars_heard_as_a_sign_are_not_a_mistake():
    assert words("about $41,250, owing") == words("about forty-one thousand two hundred fifty dollars, owing")


def test_a_wrong_word_is_a_mistake():
    assert misheard([["strength", "death"]], "strength", {}) == [["strength", "death"]]


def test_krishna_in_sanskrit_letters_is_krishna():
    assert misheard([["krishna", " ".join(words("Kṛṣṇa"))]], "Krishna also relates", {}) == []


def test_only_a_take_of_the_words_as_they_are_now_counts():
    given = {"001.t1": "in Beh-nah-riz.", "001.t2": "in Benares."}
    found = takes_of([{"id": "001", "text": "in Benares."}], given, {"001.t1": GOOD, "001.t2": GOOD}, {})
    assert list(found["001"]) == ["001.t2"]


def test_a_phrase_keeps_its_takes_when_its_number_changes():
    assert list(takes_of([{"id": "007", "text": "Be still."}], {"006.t1": "Be still."}, {"006.t1": GOOD}, {})["007"]) == ["006.t1"]


def test_a_phrase_that_was_never_recorded_has_none():
    assert takes_of([{"id": "001", "text": "Be still."}], {}, {}, {}) == {}


def test_the_author_s_choice_wins():
    found = {"001": {"001.t1": GOOD, "001.t2": GOOD | {"wrong": [["peace", "piece of"]]}}}
    assert choose(found, {"001": "001.t2"}) == {"001": "001.t2"}


def test_a_figure_heard_as_a_figure_is_not_a_mistake():
    assert misheard([["twenty four", "24"]], "for twenty-four days", {}) == []


def test_a_word_that_sounds_like_a_name_elsewhere_still_counts():
    heard = {"001.t1": GOOD | {"wrong": [["day", "bay"]]}}
    line = {"id": "001", "text": "It was a fine day.", "printed": "It was a fine day."}
    assert takes_of([line], {"001.t1": line["text"]}, heard, {"Dey": "Day"})["001"]["001.t1"]["wrong"] == [["day", "bay"]]


def test_a_take_that_says_the_name_right_is_better():
    line = {"id": "001", "text": "Father, Bahga-bahti, was kind.", "printed": "Father, Bhagabati, was kind."}
    given = {"001.t1": line["text"], "001.t2": line["text"]}
    phones = {"001.t1": "fɑːðɚbɐɡɑːbɐtiwʌzkaɪnd", "001.t2": "fɑːðɚbɑːɡɐbɑːtiwʌzkaɪnd"}
    found = takes_of([line], given, {"001.t1": GOOD, "001.t2": GOOD | {"wpm": 125}}, {}, {"Bhagabati": "bɑːɡɐbɑːti"}, phones)
    assert choose(found, {}) == {"001": "001.t2"}


def test_a_contraction_heard_as_another_word_is_misheard():
    assert misheard([["we'll", "well"], ["we're", "were"]], "Sit down and we'll see. Now we're here.", {}) == [["we'll", "well"], ["we're", "were"]]


def test_a_take_whose_name_was_never_checked_is_pointed_out():
    reading = [{"id": "001", "text": "Mah spoke.", "printed": "Ma spoke."}, {"id": "002", "text": "We heard.", "printed": "We heard."}]
    found = {"001": {"001.t1": GOOD, "001.t2": GOOD}, "002": {"002.t1": GOOD}}
    assert unchecked(reading, found, {"Ma": "mɑː"}, {"001.t1": "mɑːspoʊk"}) == ["001.t2"]
