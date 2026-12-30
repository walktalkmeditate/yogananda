"""Writes down the sounds of every take that has a name in it, so that takes.py can choose one that says the name right.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/hear_names.py ch10    or: lines

How each name should sound is in name-sounds.yaml. The phone recognizer is Meta's wav2vec2-lv-60-espeak-cv-ft, kept in
private/voice/phone-model/. Writes phones.json beside the takes: {"086.t2": "fɑːðɚ…"}. A take is listened to once.
"""
import json
import sys

import soundfile as sf
import torch
from scipy.signal import resample_poly
from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2ForCTC

import lines
from names_heard import names_in, name_sounds
from script import VOICE, directed

MODEL, RATE = VOICE / "phone-model", 16000


def main() -> None:
    name = sys.argv[1]
    folder, sounds = VOICE / f"render-{name}", name_sounds()
    given = json.loads((folder / "takes.json").read_text("utf-8"))
    out = folder / "phones.json"
    done = json.loads(out.read_text("utf-8")) if out.exists() else {}
    reading, _ = lines.directed() if name == "lines" else directed(int(name.removeprefix("ch")))
    named = {line["text"] for line in reading if names_in(line["printed"], sounds)}
    new = [take for take, text in given.items() if text in named and take not in done]
    if new:
        chip = "mps" if torch.backends.mps.is_available() else "cpu"
        letters = {number: phone for phone, number in json.loads((MODEL / "vocab.json").read_text("utf-8")).items()}
        prepare, model = Wav2Vec2FeatureExtractor.from_pretrained(MODEL), Wav2Vec2ForCTC.from_pretrained(MODEL).eval().to(chip)
        for take in new:
            audio, rate = sf.read(folder / f"{take}.wav", dtype="float32")
            clip = prepare(resample_poly(audio, RATE, rate), sampling_rate=RATE, return_tensors="pt").input_values
            with torch.no_grad():
                frames = model(clip.to(chip)).logits[0].argmax(-1).unique_consecutive().tolist()
            done[take] = "".join(letters[frame] for frame in frames if not letters[frame].startswith("<"))
        out.write_text(json.dumps(dict(sorted(done.items())), ensure_ascii=False, indent=0), "utf-8")
    print(f"heard the names in {len(new)} takes, {len(done)} in all")


if __name__ == "__main__":
    main()
