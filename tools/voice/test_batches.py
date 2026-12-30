from script import batches, number_word


def test_chapters_past_ten_are_said_in_words():
    assert [number_word(n) for n in (1, 10, 11, 19, 20, 21, 40, 48)] == ["One", "Ten", "Eleven", "Nineteen", "Twenty", "Twenty-one", "Forty", "Forty-eight"]


def test_a_chapter_is_recorded_in_batches_of_about_the_same_size():
    reading = [{"id": f"{n:03}"} for n in range(1, 101)]
    parts = batches(reading, 45)
    assert [len(part) for part in parts] == [34, 33, 33] and sum(parts, []) == reading


def test_a_short_chapter_is_one_batch():
    assert len(batches([{"id": "001"}], 45)) == 1
