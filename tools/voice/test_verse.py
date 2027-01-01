from script import as_read, verses

SLOW = {"every": "very slow"}


def test_a_poem_is_read_line_by_line_with_a_small_rest_at_the_end_of_each():
    assert verses(["“If by bathing daily God could be realized", "Sooner would I be a whale in the deep;"]) == ['"If by bathing daily God could be realized,', "Sooner would I be a whale in the deep;"]


def test_a_line_of_a_poem_can_run_on_into_the_next():
    [[one, _]] = as_read([["Broken up into fragments by,", "Narrow domestic walls;"]], SLOW | {0: {0: {"runs_on": True}}}, {})
    assert one["text"] == "Broken up into fragments by"


def test_the_last_line_of_a_poem_comes_to_an_end():
    assert verses(["Let my country,", "awake!”", "RABINDRANATH TAGORE,"])[-1] == "RABINDRANATH TAGORE."
    assert verses(["The wind and", "The rain"])[-1] == "The rain."
