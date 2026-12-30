"""tools/book/.venv/bin/python -m pytest tools/voice"""
import pytest

from lines import aloud, mood_by_day, to_read
from script import as_script


def test_a_row_of_verse_ends_in_a_breath():
    assert aloud("When I smile\nThou dost smile through me.") == "When I smile, Thou dost smile through me."


@pytest.mark.parametrize("turn", ["; ", ": ", "—"])
def test_the_voice_rests_where_a_sentence_turns(turn):
    assert aloud(f"Fear not{turn}only believe.") == "Fear not... only believe."


def test_a_sentence_rests_before_the_next():
    assert aloud("Be still. I am here.") == "Be still... I am here."


def test_a_question_stays_a_question():
    assert aloud("Is it so? It is.") == "Is it so? It is."


def test_a_row_that_already_rests_gets_no_second_mark():
    assert aloud("I see what’s right,—\nTo live for Thee.") == "I see what's right... To live for Thee."


def test_a_row_that_runs_on_has_no_breath():
    assert aloud("The splinters of Thy love\nLie strewn in many a heart.", run_on=True) == (
        "The splinters of Thy love Lie strewn in many a heart."
    )


def test_an_exclamation_is_not_shouted():
    assert aloud("Wake! All your earthly thirsts are about to be quenched!") == "Wake... All your earthly thirsts are about to be quenched."


def test_an_exclamation_in_mid_sentence_becomes_a_breath():
    assert aloud("Striving, one day behold! the Divine Goal!") == "Striving, one day behold, the Divine Goal."


def test_a_cry_of_o_runs_into_its_sentence():
    assert aloud("O! I will come again!") == "O, I will come again."


def test_an_exclamation_before_a_dash_leaves_the_dash():
    assert aloud("Brewed below by Sun God bright!—\nLet every cell drink.") == "Brewed below by Sun God bright... Let every cell drink."


def test_a_word_in_capitals_is_not_shouted():
    assert aloud("I demand THEE, and I am Thine.") == "I demand Thee, and I am Thine."


def test_quotation_marks_are_not_read():
    assert aloud("One should not dismiss the wisdom with the ‘wise.’") == "One should not dismiss the wisdom with the wise."


def test_an_apostrophe_stays():
    assert aloud("In my Father’s house, who is e’er here") == "In my Father's house, who is e'er here"


def test_a_gloss_in_brackets_is_read_as_an_aside():
    assert aloud("within range of your kutastha (spiritual sight)?") == "within range of your kutastha, spiritual sight?"


def test_a_gloss_in_mid_sentence_is_closed_with_a_breath():
    assert aloud("the whole channa (milk curd) for yourself") == "the whole channa, milk curd, for yourself"


def test_a_day_without_a_mood_takes_the_first():
    moods = {"moods": {"peaceful": "soft", "tender": "soft, tender"}, "days": {"tender": ["01-02"]}}
    assert mood_by_day(["01-01", "01-02"], moods) == {"01-01": "soft", "01-02": "soft, tender"}


def test_a_day_with_two_moods_is_refused():
    moods = {"moods": {"a": "x", "b": "y"}, "days": {"a": ["01-01"], "b": ["01-01"]}}
    with pytest.raises(SystemExit, match="01-01"):
        mood_by_day(["01-01"], moods)


def test_a_mood_for_a_day_without_a_line_is_refused():
    moods = {"moods": {"a": "x"}, "days": {"a": ["02-30"]}}
    with pytest.raises(SystemExit, match="02-30"):
        mood_by_day(["01-01"], moods)


def test_the_names_are_said_the_way_the_voice_needs():
    [line] = to_read({"01-01": "I am with those who practice Kriya."}, {"moods": {"a": "soft"}}, {"Kriya": "Kree-yah"})
    assert line["text"] == "I am with those who practice Kree-yah."


def test_each_line_is_a_paragraph_of_its_own_after_the_title():
    script, score = as_script([{"id": "01-01", "text": "Be still.", "note": "soft"}, {"id": "01-02", "text": "Peace.", "note": "sure"}])
    assert script == "# The lines.\n\nBe still.\n\nPeace.\n"
    assert score["paragraphs"] == {"1": {"note": "soft"}, "2": {"note": "sure"}}


def test_a_day_keeps_its_words_as_printed():
    [line] = to_read({"01-01": "I am with those who practice Kriya."}, {"moods": {"a": "soft"}}, {"Kriya": "Kree-yah"})
    assert line["printed"] == "I am with those who practice Kriya."
