from script import as_read, in_breaths, phrases, quiet, said, unbroken

SLOW = {"every": "very slow"}


def line(text, note="very slow", after=None):
    return {"printed": text, "text": text, "note": note, "after": after}


def texts(paragraphs, breaks=()):
    return [phrase["text"] for phrase in phrases(paragraphs, breaks)]


def test_nothing_in_the_book_is_shouted():
    assert quiet('"Hello, Nantu! Lord, hasten the train!"') == "Hello, Nantu. Lord, hasten the train."


def test_a_title_keeps_its_period():
    assert quiet("Dr. Roy left; I stayed.") == "Dr. Roy left... I stayed."


def test_two_doctors_are_read_as_doctors():
    assert quiet("by Drs. K. S. Cole and H. J. Curtis") == "by Doctors K. S. Cole and H. J. Curtis"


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


def test_the_numbers_of_a_list_are_not_read_out():
    assert quiet("Thus, (1) the first is heard at dawn; (2) the second at dusk.") == "Thus, the first is heard at dawn... the second at dusk."


def test_an_aside_in_square_brackets_is_read_like_any_other():
    assert quiet("its own nature [i.e., arising from roots], he wrote") == "its own nature, that is, arising from roots, he wrote"


def test_an_aside_inside_an_aside_keeps_both_its_rests():
    assert quiet("(It clings to life [i.e., from old roots]; he wrote.") == "It clings to life, that is, from old roots... he wrote."


def test_an_aside_that_ends_in_another_line_leaves_no_mark():
    assert quiet("The door is opened.)") == "The door is opened."


def test_a_line_that_is_all_an_aside_begins_at_once():
    assert quiet("(He was away.)") == "He was away."


def test_two_marks_never_meet():
    assert quiet("Alas (shades of Ganesh!), bliss (ananda ) at P.M., I left") == "Alas, shades of Ganesh, bliss, ananda, at P.M., I left"


def test_the_books_spaced_dots_are_one_rest():
    assert quiet("a noble mind. . . . It is . . . of no use") == "a noble mind... It is... of no use"


def test_a_title_or_an_initial_does_not_end_a_line():
    assert unbroken(["It was Dr.", "J.", "C.", "Roy.", "He bowed."]) == ["It was Dr. J. C. Roy.", "He bowed."]
    assert unbroken(["about A.D.", "500.", "Then"]) == ["about A.D. 500.", "Then"]
    assert unbroken(["at my Mt.", "Washington home."]) == ["at my Mt. Washington home."]


def test_an_answer_or_an_hour_ends_its_line():
    apart = ["No.", "It is I.", "I rose at 5:00 A.M.", "Answer C or D.", "In Washington, D.C.", "Good."]
    assert unbroken(apart) == apart


def test_a_name_inside_the_sound_of_another_is_left_alone():
    assert said("the Rana Mahal, and Ma", {"Rana Mahal": "Rah-na Ma-hahl", "Ma": "Mah"}) == "the Rah-na Ma-hahl, and Mah"


def test_a_shouted_name_keeps_its_ending_quiet():
    assert quiet("MAHATMA GANDHI’S HANDWRITING") == "Mahatma Gandhi's Handwriting"


def test_a_long_list_that_ends_at_a_dash_is_cut_at_its_commas_too():
    goods = ", ".join(["sandalwood trays", "old coins", "prayer rugs"] * 14)
    cut = in_breaths(f"{goods}—booty of three continents.")
    assert all(len(piece) < 300 for piece in cut)
    assert " ".join(cut) == f"{goods}— booty of three continents."
