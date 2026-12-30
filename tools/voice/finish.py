"""Joins a chapter's chosen takes into one recording, and makes a page for listening to it.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/finish.py 10

Reads what collect.py, hear.py and hear_names.py left in private/voice/render-ch10/. Only a take of the phrase as it is now counts: if
its words, or how a name in it is spelled for the voice, have changed since, it has to be recorded again. A take named
in private/voice/ch10.choices.json, such as {"086": "086.t2"}, wins over the one chosen here. Writes ch10.mp3,
ch10.times.json and ch10.html.
"""
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

from names_heard import name_sounds
from script import ROOT, directed
from takes import choose, takes_of, unchecked

VOICE = ROOT / "private/voice"
SPEECH_DB, PEAK = -16, 0.84
"""How loud the voice is while it speaks, the same for every line. A two-word line is too short for LUFS to measure."""
EDGE_S = 0.12
"""Silence kept at each end of a clip. The pauses are the direction's."""
FAR_ASTRAY = 0.5
"""A name with this many sounds wrong is worth a listen."""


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


def leveled(audio: np.ndarray, rate: int) -> np.ndarray:
    frame = int(rate * 0.04)
    levels = np.sqrt((audio[: len(audio) // frame * frame].reshape(-1, frame) ** 2).mean(1))
    speech = np.sqrt((levels[levels > np.percentile(levels, 95) * 0.1] ** 2).mean())
    return audio * min(10 ** (SPEECH_DB / 20) / speech, PEAK / np.abs(audio).max())


def picked(reading: list[dict], names: dict[str, str], name: str) -> tuple[dict[str, str], dict[str, list]]:
    """The take to use for each line of what is being read, and what was heard wrong in it."""
    folder, chosen = VOICE / f"render-{name}", VOICE / f"{name}.choices.json"
    given, heard = (json.loads((folder / file).read_text("utf-8")) for file in ("takes.json", "heard.json"))
    sounds, written = name_sounds(), folder / "phones.json"
    phones = json.loads(written.read_text("utf-8")) if written.exists() else {}
    found = takes_of(reading, given, heard, names, sounds, phones)
    if new := unchecked(reading, found, sounds, phones):
        raise SystemExit(f"{len(new)} takes have names that weren't checked: run hear_names.py {name} first")
    take = choose(found, json.loads(chosen.read_text("utf-8")) if chosen.exists() else {})
    wrong = {id: found[id][one]["wrong"] for id, one in take.items()}
    print(f"{len(take)} recorded; to record: {' '.join(line['id'] for line in reading if line['id'] not in take) or 'none'}")
    print(f"to hear again: { {id: one for id, one in wrong.items() if one} }")
    astray = {id: far for id, one in take.items() if (far := {name: how for name, how in found[id][one]["astray"].items() if how > FAR_ASTRAY})}
    print(f"names that may be wrong: {astray or 'none'}")
    return take, wrong


def main() -> None:
    number = int(sys.argv[1])
    name = f"ch{number:02}"
    reading, names = directed(number)
    takes, _ = picked(reading, names, name)
    if len(takes) < len(reading):
        raise SystemExit("the chapter isn't whole yet")

    pieces, times, at, rate = [], [], 0, 48000
    for phrase in reading:
        audio, found = sf.read(VOICE / f"render-{name}/{takes[phrase['id']]}.wav", dtype="float32")
        if found != rate:
            raise SystemExit(f"phrase {phrase['id']} is {found} Hz, not {rate}")
        clip = leveled(trimmed(audio, rate), rate)
        before, after = int(phrase["before"] * rate), int(max(0, phrase["after"] - EDGE_S) * rate)
        times.append({"index": phrase["id"], "start": round((at + before) / rate, 2), "end": round((at + before + len(clip)) / rate, 2), "text": phrase["printed"]})
        pieces += [np.zeros(before, np.float32), clip, np.zeros(after, np.float32)]
        at += before + len(clip) + after

    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, np.concatenate(pieces), rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-b:a", "160k", VOICE / f"{name}.mp3"], check=True)
    (VOICE / f"{name}.times.json").write_text(json.dumps(times, ensure_ascii=False, indent=1), "utf-8")
    (VOICE / f"{name}.html").write_text(page(name, times, names), "utf-8")
    print(f"{len(reading)} phrases, {at / rate / 60:.1f} minutes")


def page(name: str, times: list[dict], names: dict[str, str]) -> str:
    rows = []
    for word, sound in sorted(names.items()):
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
