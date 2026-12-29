"""Listens to every take of the daily lines, or of a chapter: what a speech recognizer hears, and how the voice sounds.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/hear.py lines
    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/hear.py ch10

Reads private/voice/render-lines/ or render-ch10/, where collect.py puts the takes, and writes heard.json there: {"01-01.t1": {"wrong": [["said", "heard"]], "pitch", "voiced", "wpm", "seconds"}}.
A take is listened to once.
"""
import difflib
import json
import os
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soundfile as sf

from takes import words

FRAME_S, LOW_HZ, HIGH_HZ = 0.04, 65, 300
WORKERS = 5
model = None


def differences(said: str, heard: str) -> list[list[str]]:
    a, b = words(said), words(heard)
    codes = difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
    pairs = [[" ".join(a[i:j]), " ".join(b[k:n])] for op, i, j, k, n in codes if op != "equal"]
    return [pair for pair in pairs if pair[0].replace(" ", "") != pair[1].replace(" ", "")]


def sound(path: Path) -> dict:
    audio, rate = sf.read(path, dtype="float32")
    hop = int(rate * FRAME_S)
    frames = audio[: len(audio) // hop * hop].reshape(-1, hop)
    levels = 20 * np.log10(np.sqrt((frames**2).mean(1)) + 1e-9)
    top = np.percentile(levels, 95)
    spoken = np.flatnonzero(levels > top - 32)
    pitches, loud = [], frames[levels > top - 14]
    for frame in loud:
        frame = frame - frame.mean()
        echo = np.fft.irfft(np.abs(np.fft.rfft(frame, 4 * hop)) ** 2)[:hop]
        first, last = int(rate / HIGH_HZ), int(rate / LOW_HZ)
        lag = first + int(np.argmax(echo[first:last]))
        if echo[lag] > 0.45 * echo[0]:
            pitches.append(rate / lag)
    return {
        "seconds": round((spoken[-1] - spoken[0] + 1) * FRAME_S, 2),
        "pitch": round(float(np.median(pitches))) if pitches else 0,
        "voiced": round(len(pitches) / max(1, len(loud)), 2),
    }


def ready() -> None:
    global model
    from faster_whisper import WhisperModel

    model = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)


def hear(task: tuple[Path, str]) -> tuple[str, dict]:
    path, text = task
    segments, _ = model.transcribe(str(path), language="en", beam_size=5)
    seen = sound(path)
    wrong = differences(text, " ".join(segment.text for segment in segments))
    return path.stem, {"wrong": wrong, "wpm": round(len(text.split()) / seen["seconds"] * 60), **seen}


def main() -> None:
    takes = Path(__file__).resolve().parents[2] / f"private/voice/render-{sys.argv[1]}"
    given = json.loads((takes / "takes.json").read_text("utf-8"))
    out = takes / "heard.json"
    done = json.loads(out.read_text("utf-8")) if out.exists() else {}
    tasks = [(takes / f"{name}.wav", text) for name, text in given.items() if name not in done]
    if tasks:
        with Pool(min(WORKERS, os.cpu_count() or 1), ready) as pool:
            done |= dict(pool.imap_unordered(hear, tasks, chunksize=2))
    out.write_text(json.dumps(dict(sorted(done.items())), ensure_ascii=False, indent=0), "utf-8")
    print(f"heard {len(tasks)} takes, {len(done)} in all")


if __name__ == "__main__":
    main()
