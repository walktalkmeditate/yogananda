from refresh import still_wanted


def reading(*texts):
    return [{"id": f"{n:03}", "text": text} for n, text in enumerate(texts, 1)]


def test_a_phrase_that_only_moved_is_recorded_as_it_was():
    old, now = reading("one", "two", "three"), reading("a new one", "one", "two", "three")
    assert [line["text"] for line in still_wanted(old, now)] == ["one", "two", "three"]


def test_a_phrase_with_new_words_is_replaced():
    assert still_wanted(reading("one", "Lal"), reading("one", "Laal")) == reading("one", "Laal")


def test_a_phrase_that_is_gone_is_not_recorded():
    assert still_wanted(reading("one", "two", "three"), reading("one", "two")) == reading("one", "two")
