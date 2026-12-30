import pytest

import refresh
from refresh import still_wanted, waiting


def reading(*texts):
    return [{"id": f"{n:03}", "text": text} for n, text in enumerate(texts, 1)]


def test_a_phrase_that_only_moved_is_recorded_as_it_was():
    old, now = reading("one", "two", "three"), reading("a new one", "one", "two", "three")
    assert [line["text"] for line in still_wanted(old, now)] == ["one", "two", "three"]


def test_a_phrase_with_new_words_is_replaced():
    assert still_wanted(reading("one", "Lal"), reading("one", "Laal")) == reading("one", "Laal")


def test_a_phrase_that_is_gone_is_not_recorded():
    assert still_wanted(reading("one", "two", "three"), reading("one", "two")) == reading("one", "two")


@pytest.fixture
def queue(tmp_path, monkeypatch):
    monkeypatch.setattr(refresh, "QUEUE", tmp_path)
    return tmp_path


def test_a_batch_is_mended_until_the_mini_begins_it_even_if_it_was_never_sent(queue):
    for file in ("ch03-001.reading.json", "ch03-041.reading.json", "ch03-041.sent", "ch03-081.reading.json", "ch03-121.reading.json", "ch03-121.taken", "aanames-1.reading.json"):
        (queue / file).touch()
    assert waiting(begun={"ch03-081"}) == ["ch03-001", "ch03-041"]
