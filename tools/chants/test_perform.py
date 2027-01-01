import pytest

from perform import perform, tonic_strings, triad
from score import Score

LINES = {"a": ["O God Beau-ti-ful", "[C]E4 E4 E4:e E4:e E4"], "b": ["At Thy feet", "[G]D4 D4 G3:h^"]}


def score(**own) -> Score:
    return Score.of({"title": "x", "by": "y", "beat": 0.5, "drone": "C G", "pages": [1], "lines": LINES, "together": "a a b", "softer": "a b", "within": "a b", **own}, "x")


def lines(stage: str, **own):
    return [line for line in perform(score(**own)).lines if line.stage == stage]


def test_the_lines_are_sung_in_the_order_of_the_form():
    assert [(l.stage, l.name) for l in perform(score()).lines] == [("together", "a"), ("together", "a"), ("together", "b"), ("softer", "a"), ("softer", "b"), ("within", "a"), ("within", "b")]


def test_a_steady_chant_keeps_its_beat_from_line_to_line():
    first, second = lines("together")[:2]
    assert second.at[0] - first.at[0] == pytest.approx(4 * 0.5, abs=0.06)


def test_no_note_begins_before_the_one_before_it():
    at = [t for line in perform(score(free=True)).lines for t in line.at]
    assert at == sorted(at)


def test_each_stage_is_slower_than_the_one_before():
    long = [lines(stage)[0].end - lines(stage)[0].at[0] for stage in ("together", "softer", "within")]
    assert long == sorted(long) and long[0] < long[2]


def test_a_held_note_is_held_longer_in_a_free_chant():
    steady, free = lines("together")[2], lines("together", free=True)[2]
    assert free.end - free.at[2] > 1.3 * (steady.end - steady.at[2])


def test_the_tune_is_silent_within():
    assert all(line.gain == 0 for line in lines("within")) and all(line.gain > 0 for line in lines("together"))


def test_a_players_own_timing_is_kept():
    own = {"a": [[0, 0.4, 1.1, 1.3, 1.5, 3.0]]}
    line = lines("together", timed=own)[0]
    assert [round(t - line.at[0], 2) for t in line.at] == [0, 0.4, 1.1, 1.3, 1.5]


def test_a_chord_becomes_its_notes():
    assert [triad(c) for c in ("C", "Am", "F#m", "C4", "E7", "Bb")] == [(0, 4, 7), (9, 0, 4), (6, 9, 1), (0, 5, 7), (4, 8, 11), (10, 2, 5)]


def test_the_drone_is_tuned_low_to_the_chants_own_note():
    assert tonic_strings(("C", "G"), 0) == (43, 48, 48, 36)
    assert tonic_strings(("E", "B"), 2) == (49, 54, 54, 42)


def test_an_open_chord_has_only_its_root_and_fifth():
    assert set(triad("C5")) == {0, 7}
