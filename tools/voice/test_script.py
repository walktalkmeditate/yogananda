from script import as_read, phrases, quiet

SLOW = {"every": "very slow"}


def line(text, note="very slow", after=None):
    return {"printed": text, "text": text, "note": note, "after": after}


def texts(paragraphs, breaks=()):
    return [phrase["text"] for phrase in phrases(paragraphs, breaks)]


def test_nothing_in_the_book_is_shouted():
    assert quiet('"Hello, Nantu! Lord, hasten the train!"') == "Hello, Nantu. Lord, hasten the train."


def test_a_title_keeps_its_period():
    assert quiet("Dr. Roy left; I stayed.") == "Dr. Roy left... I stayed."


def test_every_line_is_read_the_same_way():
    [[one], [two]] = as_read([["One."], ["Two."]], SLOW, {})
    assert one["note"] == two["note"] == "very slow"


def test_a_shade_is_added_to_how_everything_is_read():
    [[one, two]] = as_read([["One.", "Two."]], SLOW | {0: {"note": "wry", 1: {"note": "tender"}}}, {})
    assert [one["note"], two["note"]] == ["very slow, wry", "very slow, tender"]


def test_names_are_spelled_as_they_sound():
    [[one]] = as_read([["He left Benares."]], SLOW, {"Benares": "Buh-nah-riz"})
    assert (one["printed"], one["text"]) == ("He left Benares.", "He left Buh-nah-riz.")


def test_short_lines_that_are_read_alike_are_read_together():
    assert texts([[line("One."), line("Two.")]]) == ["One. Two."]


def test_a_long_run_is_read_in_parts_so_that_it_stays_slow():
    long = line("word " * 30 + "end.")
    assert len(texts([[long, long, long]])) == 3


def test_a_line_with_another_note_is_read_apart():
    assert texts([[line("One."), line("Two.", "very slow, stern")]]) == ["One.", "Two."]


def test_a_line_after_a_rest_is_read_apart():
    assert texts([[line("One.", after="beat"), line("Two.")]]) == ["One.", "Two."]


def test_a_held_line_stands_alone_between_silences():
    before, held, _ = phrases([[line("One."), line("Two.", after="held"), line("Three.")]], ())
    assert held["text"] == "Two." and held["before"] > 0 and held["after"] > before["after"]


def test_the_rest_grows_from_sentence_to_paragraph_to_scene():
    long = line("word " * 40 + "end.")
    sentence, paragraph, scene, _ = [phrase["after"] for phrase in phrases([[long, long], [long], [long]], {2})]
    assert sentence < paragraph < scene
