"""make.py SCORES SAMPLES MADE [ID...]: plays the chants and writes, for each, ID.mp3, ID.behind.mp3 and ID.json."""
import json
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

from perform import Performance, perform
from play import Instruments, play, put, room
from score import Score, load
from tanpura import RATE

CHANT_LUFS, BEHIND_LUFS, PEAK = -19.0, -39.0, 0.84
LEVELS_A_SECOND = 20


def loudness(file: Path) -> float:
    said = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(file), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, check=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", said)[-1])


def write(sound: np.ndarray, to: Path, lufs: float, rate: str) -> None:
    raw = to.with_suffix(".wav")
    sf.write(raw, sound, RATE, subtype="FLOAT")
    gain = min(10 ** ((lufs - loudness(raw)) / 20), PEAK / float(np.abs(sound).max()))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", f"volume={gain}", "-b:a", rate, str(to)], check=True)
    raw.unlink()


def levels(sound: np.ndarray) -> list[int]:
    """How loud it is, 0 to 99, for a flame to follow."""
    step = RATE // LEVELS_A_SECOND
    loud = np.sqrt((sound[: len(sound) // step * step].mean(1).reshape(-1, step) ** 2).mean(1))
    return [int(v) for v in np.clip(99 * loud / np.percentile(loud, 98), 0, 99)]


def told(score: Score, performance: Performance, seconds: float) -> dict:
    lines = [{"at": round(line.at[0], 2), "words": [[word, round(line.at[i], 2)] for word, i in line.line.words]} for line in performance.lines]
    stages = {stage: round(performance.stage(stage)[0], 2) for stage in ("softer", "within")} | {"silence": round(performance.end, 2)}
    return {"id": score.id, "title": score.title, "by": score.by, "seconds": round(seconds, 2), "stages": stages, "lines": lines}


def make(score: Score, samples: Path, made: Path) -> str:
    performance = perform(score)
    whole, behind, tune = play(score, performance, samples)
    write(whole, made / f"{score.id}.mp3", CHANT_LUFS, "128k")
    write(behind, made / f"{score.id}.behind.mp3", BEHIND_LUFS, "64k")
    (made / f"{score.id}.json").write_text(json.dumps(told(score, performance, len(whole) / RATE) | {"behind": round(len(behind) / RATE, 2), "levels": levels(whole)}, ensure_ascii=False))
    (made / f"{score.id}.tune.json").write_text(json.dumps(tune))
    return f"{score.title}: {len(whole) / RATE / 60:.1f} minutes, {len(tune)} notes"


def bell(samples: Path, made: Path) -> None:
    """What ends the silence after a chant."""
    sound = np.zeros((int(12 * RATE), 2), np.float32)
    put(sound, Instruments(samples).tone("bell", 60, 8, 0.002, 4), 0.2, 0.3)
    write(room(sound, 6, 0.8, 6000), made / "bell.mp3", -27.0, "96k")


if __name__ == "__main__":
    scores, samples, made = (Path(p) for p in sys.argv[1:4])
    made.mkdir(parents=True, exist_ok=True)
    wanted = [s for s in load(scores) if not sys.argv[4:] or s.id in sys.argv[4:]]
    (made / "order.json").write_text(json.dumps([s.id for s in load(scores)]))
    bell(samples, made)
    with ProcessPoolExecutor(3) as together:
        for said in together.map(make, wanted, [samples] * len(wanted), [made] * len(wanted)):
            print(said, flush=True)
