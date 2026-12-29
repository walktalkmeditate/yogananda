"""Finds when each sentence of a finished chapter begins, so that the page can follow the voice.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/sentences.py 10

A chapter is recorded in phrases, and finish.py knows when each one begins. Where a phrase holds several sentences, a
speech recognizer says roughly where one ends and the next begins, and the silence between them says exactly.

Reads ch10.mp3 and ch10.times.json. Writes private/voice/chapters/ch10.mp3, small enough for a phone, with ch10.json
beside it: when each sentence begins, in seconds, with the hash of its words, so the site never plays it for others; and
how loud the voice is, 20 times a second, 0 to 99.
"""
import difflib
import json
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

from takes import words

LEAD_S = 0.12
"""How long before its first sound a sentence begins."""
SEARCH_S = 0.35
"""How far either side of the recognizer's guess the silence may be."""
FRAME_S = 0.02
LARGEST_FILE = 25 * 1024 * 1024
"""The site's host takes no file over 25 MiB."""


def plain(text: str) -> list[str]:
    return [word for word in (one.strip("'") for one in words(text.replace("‘", " "))) if word]


def shares(phrases: list[str], sentences: list[tuple[str, str]]) -> list[list[tuple[str, int]]]:
    """Which sentences each phrase says, and how many words of each."""
    left = [(id, word) for id, text in sentences for word in plain(text)]
    found = []
    for phrase in phrases:
        counts: dict[str, int] = {}
        for word in plain(phrase):
            id, meant = left.pop(0) if left else ("the end", "")
            if word != meant:
                raise SystemExit(f"the recording says “{word}” where {id} has “{meant}”")
            counts[id] = counts.get(id, 0) + 1
        found.append(list(counts.items()))
    if left:
        raise SystemExit(f"the recording ends before {left[0][0]}")
    return found


def turns(said: list[str], counts: list[int], heard: list[tuple[str, float, float]], seconds: float, slack: float = 0) -> list[tuple[float, float]]:
    """For each sentence but the first, between which two moments it begins, give or take some slack."""
    times: dict[int, tuple[float, float]] = {}
    for a, b, size in difflib.SequenceMatcher(None, said, [word for word, _, _ in heard], autojunk=False).get_matching_blocks():
        times |= {a + i: heard[b + i][1:] for i in range(size)}
    found, at = [], 0
    for count in counts[:-1]:
        at += count
        before = max((times[i][1] for i in times if i < at), default=0.0)
        after = min((times[i][0] for i in times if i >= at), default=seconds)
        found.append((max(0.0, before - slack), min(seconds, max(before, after) + slack)))
    # Sentences that weren't heard leave one stretch for several turns. Each looks in its own share of it.
    apart = []
    for window in dict.fromkeys(found):
        many = found.count(window)
        width = (window[1] - window[0]) / many
        apart += [(window[0] + width * i, window[0] + width * (i + 1)) for i in range(many)]
    return apart


def kbps(seconds: float) -> int:
    for rate in (64, 56, 48, 40):
        if rate * 1000 / 8 * seconds < LARGEST_FILE * 0.98:
            return rate
    raise SystemExit("this chapter needs two files, or a home outside the site's own")


def quietest(levels: list[float], start: int, end: int) -> int:
    """The end of the quietest stretch between two frames, where the next sentence is about to sound."""
    floor = min(levels[start:end])
    top = max(levels[start:end])
    quiet = floor + (top - floor) * 0.15
    best, run = (0, start), 0
    for i in range(start, end):
        run = run + 1 if levels[i] <= quiet else 0
        if run and run >= best[0]:
            best = (run, i + 1)
    return best[1]


model = None


def ready() -> None:
    global model
    from faster_whisper import WhisperModel

    model = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)


def hear(audio) -> list[tuple[str, float, float]]:
    segments, _ = model.transcribe(audio, language="en", beam_size=1, word_timestamps=True)
    return [(plain(word.word)[0], word.start, word.end) for segment in segments for word in segment.words if plain(word.word)]


def main() -> None:
    import numpy as np
    import soundfile as sf

    from finish import ROOT, VOICE
    from finish_lines import levels

    number = int(sys.argv[1])
    name, out = f"ch{number:02}", VOICE / "chapters"
    book = json.loads((ROOT / "private/book/aoay-1946.json").read_text("utf-8"))
    units = [unit for block in book["chapters"][number - 1]["blocks"] for unit in block["units"]]
    sentences = [(unit["id"], unit["text"]) for unit in units]
    title, *phrases = json.loads((VOICE / f"{name}.times.json").read_text("utf-8"))

    out.mkdir(exist_ok=True)
    wav = out / f"{name}.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", VOICE / f"{name}.mp3", "-ac", "1", "-ar", "16000", wav], check=True)
    audio, rate = sf.read(wav, dtype="float32")
    wav.unlink()

    held = shares([phrase["text"] for phrase in phrases], sentences)
    several = [i for i, sentences_here in enumerate(held) if len(sentences_here) > 1]
    clips = {i: audio[int(phrases[i]["start"] * rate) : int(phrases[i]["end"] * rate)] for i in several}
    with Pool(5, ready) as pool:
        heard = dict(zip(several, pool.map(hear, clips.values(), chunksize=2)))

    frame = int(rate * FRAME_S)
    starts: dict[str, float] = {}
    for i, (phrase, sentences_here) in enumerate(zip(phrases, held)):
        starts.setdefault(sentences_here[0][0], round(phrase["start"], 2))
        if i not in heard:
            continue
        clip = clips[i]
        loud = np.sqrt((clip[: len(clip) // frame * frame].reshape(-1, frame) ** 2).mean(1)).tolist()
        between = turns(plain(phrase["text"]), [count for _, count in sentences_here], heard[i], len(clip) / rate, SEARCH_S)
        for (id, _), (before, after) in zip(sentences_here[1:], between):
            turn = quietest(loud, int(before / FRAME_S), min(len(loud), int(after / FRAME_S)))
            starts[id] = round(phrase["start"] + max(0, turn * FRAME_S - LEAD_S), 2)

    order = list(starts.values())
    if len(order) != len(sentences) or any(after <= before for before, after in zip(order, order[1:])):
        raise SystemExit(f"these don't come after the one before: {[id for id, before, after in zip(list(starts)[1:], order, order[1:]) if after <= before]}")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", VOICE / f"{name}.mp3", "-ac", "1", "-b:a", f"{kbps(len(audio) / rate)}k", out / f"{name}.mp3"], check=True)
    said = {"title": title["start"], "sentences": [[unit["id"], starts[unit["id"]], unit["hash"]] for unit in units], "seconds": round(len(audio) / rate, 2), "levels": levels(audio, rate)}
    (out / f"{name}.json").write_text(json.dumps(said, separators=(",", ":")), "utf-8")
    print(f"{len(starts)} sentences, {len(audio) / rate / 60:.1f} minutes")


if __name__ == "__main__":
    main()
