"""tools/book/.venv/bin/python -m pytest tools/voice"""
import pytest

from sentences import kbps, quietest, shares, turns

BOOK = [("u1", "“I came. ’Tis late,” he said—softly."), ("u2", "She smiled."), ("u3", "We ate well-cooked rice.")]


def test_a_phrase_can_hold_more_than_one_sentence():
    assert shares(['"I came. \'Tis late," he said—softly. She smiled.', "We ate well-cooked rice."], BOOK) == [[("u1", 7), ("u2", 2)], [("u3", 5)]]


def test_a_sentence_can_run_over_two_phrases():
    assert shares(["I came. 'Tis late,", "he said softly. She smiled. We ate well cooked rice."], BOOK) == [[("u1", 4)], [("u1", 3), ("u2", 2), ("u3", 5)]]


def test_a_recording_of_other_words_is_refused():
    with pytest.raises(SystemExit, match="u2"):
        shares(["I came. 'Tis late, he said softly. She laughed. We ate well-cooked rice."], BOOK)


def test_the_turn_is_between_the_last_word_and_the_next():
    heard = [("she", 0.2, 0.5), ("smiled", 0.5, 1.0), ("we", 1.8, 2.0), ("ate", 2.0, 2.3)]
    assert turns(["she", "smiled", "we", "ate"], [2, 2], heard, 2.5) == [(1.0, 1.8)]


def test_a_word_heard_wrongly_does_not_move_the_turn():
    heard = [("she", 0.2, 0.5), ("smiles", 0.5, 1.0), ("we", 1.8, 2.0), ("ate", 2.0, 2.3)]
    assert turns(["she", "smiled", "we", "ate"], [2, 2], heard, 2.5) == [(0.5, 1.8)]


def test_with_nothing_heard_the_turn_is_shared_out_by_length():
    assert turns(["she", "smiled", "we", "ate"], [2, 2], [], 4.0) == [(0.0, 4.0)]


def test_the_silence_may_lie_a_little_outside_what_was_heard():
    heard = [("she", 0.2, 0.5), ("smiled", 0.5, 1.0), ("we", 1.8, 2.0), ("ate", 2.0, 2.3)]
    assert turns(["she", "smiled", "we", "ate"], [2, 2], heard, 2.0, slack=0.25) == [(0.75, 2.0)]


def test_two_turns_around_a_sentence_nobody_heard_are_looked_for_apart():
    heard = [("he", 0.2, 0.4), ("bowed", 0.4, 0.8), ("i", 2.8, 2.9), ("left", 2.9, 3.2)]
    assert turns(["he", "bowed", "never", "i", "left"], [2, 1, 2], heard, 3.5) == [pytest.approx((0.8, 1.8)), pytest.approx((1.8, 2.8))]


def test_a_long_chapter_is_made_small_enough_to_publish():
    assert [kbps(minutes * 60) for minutes in (22, 65, 75)] == [64, 48, 40]


def test_a_chapter_too_long_for_one_file_is_refused():
    with pytest.raises(SystemExit, match="two files"):
        kbps(3 * 3600)


def test_the_quietest_stretch_is_where_the_next_sentence_can_begin():
    assert quietest([9, 9, 9, 1, 1, 1, 9, 9], 0, 8) == 6


def test_the_search_stays_inside_its_bounds():
    assert quietest([0, 0, 9, 9, 2, 9, 0, 0], 2, 6) == 5
