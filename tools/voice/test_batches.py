from script import batches


def test_a_chapter_is_recorded_in_batches_of_about_the_same_size():
    reading = [{"id": f"{n:03}"} for n in range(1, 101)]
    parts = batches(reading, 45)
    assert [len(part) for part in parts] == [34, 33, 33] and sum(parts, []) == reading


def test_a_short_chapter_is_one_batch():
    assert len(batches([{"id": "001"}], 45)) == 1
