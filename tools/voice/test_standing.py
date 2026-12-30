import json
import os

import pytest

import script
import standing


@pytest.fixture
def voice(tmp_path, monkeypatch):
    monkeypatch.setattr(script, "VOICE", tmp_path)
    monkeypatch.setattr(standing, "VOICE", tmp_path)
    for folder in ("queue", "render-ch03", "chapters"):
        (tmp_path / folder).mkdir()
    return tmp_path


def batch(voice, name, text, *marks):
    (voice / f"queue/{name}.reading.json").write_text(json.dumps([{"text": text}]))
    for mark in marks:
        (voice / f"queue/{name}.{mark}").touch()


def test_only_a_batch_that_can_still_come_back_counts_as_waiting(voice):
    batch(voice, "ch03-001", "new")
    batch(voice, "ch03-041", "with the mini", "sent")
    batch(voice, "ch03-081", "gone wrong", "sent", "failed")
    batch(voice, "ch03-121", "back", "sent", "taken")
    assert script.queued("ch03") == {"new", "with the mini"}


READING = [{"id": "001", "text": "Be still."}]


def record(voice, text="Be still."):
    (voice / "render-ch03/takes.json").write_text(json.dumps({"001.t1": text}))


def test_a_chapter_with_every_phrase_recorded_can_be_finished(voice):
    record(voice)
    assert standing.to_finish("ch03", READING)


def test_a_chapter_that_lacks_a_phrase_cannot(voice):
    record(voice, "Be loud.")
    assert not standing.to_finish("ch03", READING)


def test_a_chapter_is_finished_again_only_after_something_new_was_recorded(voice):
    record(voice)
    made = voice / "chapters/ch03.json"
    made.touch()
    os.utime(voice / "render-ch03/takes.json", (1, 1))
    assert not standing.to_finish("ch03", READING)
    os.utime(made, (0, 0))
    assert standing.to_finish("ch03", READING)
