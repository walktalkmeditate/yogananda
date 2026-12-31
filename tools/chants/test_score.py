import pytest

from score import Score, line_of, load


def test_reads_a_note_and_its_length():
    line = line_of("Thee", "E4:h.")
    assert [(n.midi, n.beats) for n in line.notes] == [(64, 3.0)]


def test_a_note_without_a_length_is_one_beat():
    assert line_of("O", "G3").notes[0].beats == 1.0


def test_sharps_and_flats_move_the_pitch():
    assert [n.midi for n in line_of("my love", "F#4 Bb3").notes] == [66, 58]


def test_a_chord_begins_at_its_note():
    line = line_of("At Thy feet", "[C]G4 G4 [Am]F4")
    assert line.chords == [(0.0, "C"), (2.0, "Am")]


def test_bars_are_only_for_the_reader():
    assert len(line_of("O God", "E4 | E4").notes) == 2


def test_a_syllable_can_go_over_several_notes():
    line = line_of("Door of", "A3 ~B3 D4:h")
    assert [n.syllable for n in line.notes] == [0, 0, 1]


def test_a_held_note_is_marked():
    assert line_of("peace", "E4:h^").notes[0].held


def test_words_and_notes_must_agree():
    with pytest.raises(ValueError, match="3 syllables on 2 notes"):
        line_of("O God Beau", "E4 E4")


def test_shows_whole_words_with_when_each_is_sung():
    line = line_of("Beau-ti-ful Lord", "E4:e E4:e E4 D4")
    assert line.words == [("Beautiful", 0), ("Lord", 3)]


def test_every_line_of_the_form_is_in_the_score():
    with pytest.raises(ValueError, match="no line b"):
        Score.of({"title": "x", "by": "y", "beat": 1, "drone": "C G", "pages": [1], "lines": {"a": ["O", "E4"]}, "together": "a b", "softer": "a", "within": "a"}, "x")


def test_loads_the_chants_of_another_list(tmp_path):
    said = "{title: x, by: y, beat: 1, drone: C G, pages: [1], lines: {a: [O, E4]}, together: a, softer: a, within: a}"
    for id in ("one", "two"):
        (tmp_path / f"{id}.yaml").write_text(said)
    (tmp_path / "order.yaml").write_text("- one")
    (tmp_path / "rest.yaml").write_text("- two")
    assert [s.id for s in load(tmp_path)] == ["one"]
    assert [s.id for s in load(tmp_path / "rest.yaml")] == ["two"]
