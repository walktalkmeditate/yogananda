"""tools/book/.venv/bin/python -m pytest tools/voice"""
import json

from collect import collect


def rendered(folder, texts, takes=2):
    (folder / "clips").mkdir(parents=True)
    units = [{"index": n, "text": text, "takes_wer": [0] * takes} for n, text in enumerate(["The lines.", *texts], 1)]
    (folder / "manifest.json").write_text(json.dumps({"units": units}))
    for unit in units:
        for take in range(1, takes + 1):
            (folder / f"clips/{unit['index']:04}.t{take}.wav").write_text(f"{unit['text']} {take}")
    return folder


READING = [{"id": "01-01", "text": "Be still."}, {"id": "01-02", "text": "Peace."}]


def test_each_take_is_named_for_its_day(tmp_path):
    collect(READING, rendered(tmp_path / "a", ["Be still.", "Peace."]), tmp_path / "takes")
    assert (tmp_path / "takes/01-02.t2.wav").read_text() == "Peace. 2"


def test_a_day_recorded_again_keeps_its_earlier_takes(tmp_path):
    for name in "ab":
        collect(READING[:1], rendered(tmp_path / name, ["Be still."]), tmp_path / "takes")
    assert sorted(path.name for path in (tmp_path / "takes").glob("*.wav")) == [f"01-01.t{n}.wav" for n in (1, 2, 3, 4)]


def test_each_take_remembers_the_words_it_was_given(tmp_path):
    collect(READING[:1], rendered(tmp_path / "a", ["Be still."], takes=1), tmp_path / "takes")
    assert json.loads((tmp_path / "takes/takes.json").read_text()) == {"01-01.t1": "Be still."}


def test_a_recording_of_words_that_have_changed_since_does_not_hold_up_the_others(tmp_path):
    collect(READING, rendered(tmp_path / "a", ["Be loud.", "Peace."], takes=1), tmp_path / "takes")
    assert json.loads((tmp_path / "takes/takes.json").read_text()) == {"01-02.t1": "Peace."}
