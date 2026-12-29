"""Joins a chapter's chosen takes into one recording, and makes a page for listening to it.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/finish.py 10

Reads private/voice/render-ch10/ (the manifest and clips from the mini) and private/voice/ch10.choices.json, which
names a better take for a phrase, such as {"11": "t2", "86": "r3"}. Writes ch10.mp3, ch10.times.json and ch10.html.
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import yaml

ROOT = Path(__file__).resolve().parents[2]
VOICE = ROOT / "private/voice"
LUFS = -16
EDGE_S = 0.12
"""Silence kept at each end of a clip. The pauses are the direction's."""


def trimmed(audio: np.ndarray, rate: int) -> np.ndarray:
    frame = int(rate * 0.02)
    levels = np.sqrt((audio[: len(audio) // frame * frame].reshape(-1, frame) ** 2).mean(1) + 1e-12)
    heard = np.flatnonzero(levels > np.percentile(levels, 95) * 10 ** (-34 / 20))
    keep = int(EDGE_S * rate)
    start, end = max(0, heard[0] * frame - keep), min(len(audio), (heard[-1] + 1) * frame + keep)
    fade = np.linspace(0, 1, int(rate * 0.012), dtype=np.float32)
    clip = audio[start:end].copy()
    clip[: len(fade)] *= fade
    clip[-len(fade) :] *= fade[::-1]
    return clip


def clip_of(folder: Path, unit: dict, choices: dict[str, str]) -> Path:
    take = choices.get(str(unit["index"]), f"t{unit['take']}")
    return folder / ("again" if take.startswith("r") else "clips") / f"{unit['index']:04}.{take}.wav"


def main() -> None:
    name = f"ch{int(sys.argv[1]):02}"
    folder = VOICE / f"render-{name}"
    units = json.loads((folder / "manifest.json").read_text("utf-8"))["units"]
    chosen = VOICE / f"{name}.choices.json"
    choices = json.loads(chosen.read_text("utf-8")) if chosen.exists() else {}

    pieces, times, at, rate = [], [], 0, 48000
    for unit in units:
        audio, found = sf.read(clip_of(folder, unit, choices), dtype="float32")
        if found != rate:
            raise SystemExit(f"phrase {unit['index']} is {found} Hz, not {rate}")
        clip = trimmed(audio, rate)
        before, after = int(unit.get("gap_before", 0) * rate), int(max(0, unit["gap"] - EDGE_S) * rate)
        times.append({"index": unit["index"], "start": round((at + before) / rate, 2), "end": round((at + before + len(clip)) / rate, 2), "text": unit["text"]})
        pieces += [np.zeros(before, np.float32), clip, np.zeros(after, np.float32)]
        at += before + len(clip) + after

    joined = folder / "joined.wav"
    sf.write(joined, np.concatenate(pieces), rate)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", joined, "-af", f"loudnorm=I={LUFS}:TP=-1.5:LRA=11", "-ar", "48000", "-b:a", "160k", VOICE / f"{name}.mp3"],
        check=True,
    )
    (VOICE / f"{name}.times.json").write_text(json.dumps(times, ensure_ascii=False, indent=1), "utf-8")
    (VOICE / f"{name}.html").write_text(page(name, times), "utf-8")
    print(f"{len(units)} phrases, {at / rate / 60:.1f} minutes")


def page(name: str, times: list[dict]) -> str:
    names = yaml.safe_load((ROOT / "tools/voice/names.yaml").read_text("utf-8"))
    rows = []
    for word, sound in names.items():
        if first := next((t for t in times if re.search(rf"\b{word}\b", t["text"])), None):
            rows.append(f'<li><button data-from="{first["start"]}" data-to="{first["end"]}">{html.escape(word)}</button> <span>{html.escape(sound)}</span></li>')
    lines = " ".join(f'<span class="line" data-from="{t["start"]}" data-to="{t["end"]}">{html.escape(t["text"])}</span>' for t in times)
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Listen to {name}</title>
<style>
  :root {{ color-scheme: dark; background: #141413; color: #e4e1da; font: 1.15rem/1.6 Georgia, serif; }}
  body {{ max-width: 42rem; margin: 0 auto; padding: 0 1.4rem 8rem; }}
  audio {{ position: sticky; top: 0; width: 100%; padding: 1rem 0; background: #141413; }}
  h2 {{ margin: 2rem 0 0.6rem; font-size: 1.15rem; }}
  ul {{ columns: 2 15rem; padding: 0; margin: 0; list-style: none; }}
  li span, p {{ color: #a9a69f; }}
  button {{ font: inherit; color: inherit; background: none; border: 0; padding: 0.15rem 0; text-decoration: underline; text-decoration-color: #6f6c66; text-underline-offset: 0.25em; cursor: pointer; }}
  .line {{ cursor: pointer; color: #a9a69f; }} .line.now {{ color: #ffe6a6; }}
</style>
<audio controls src="{name}.mp3"></audio>
<h2>How I said the names</h2><p>Click one to hear it where it first comes. Tell me any that sound wrong.</p><ul>{"".join(rows)}</ul>
<h2>The chapter</h2><p>Click any passage to hear it from there.</p><div>{lines}</div>
<script>
  const audio = document.querySelector("audio"); let stop = Infinity;
  addEventListener("click", ({{ target }}) => {{ const at = target.closest("[data-from]"); if (!at) return; stop = at.matches("button") ? +at.dataset.to : Infinity; audio.currentTime = +at.dataset.from; audio.play(); }});
  audio.addEventListener("timeupdate", () => {{ if (audio.currentTime > stop) {{ audio.pause(); stop = Infinity; }} document.querySelectorAll(".line").forEach((line) => line.classList.toggle("now", audio.currentTime >= +line.dataset.from && audio.currentTime < +line.dataset.to)); }});
</script></html>
"""


if __name__ == "__main__":
    main()
