"""Makes one sound file for each day's line from its best take, and a page for hearing the year.

    ~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python tools/voice/finish_lines.py

Reads what collect.py and hear.py left in private/voice/render-lines/. Only a take of the line as it is now counts: if
its words, or how a name in it is spelled for the voice, have changed since, the day has to be recorded again. A take
named in private/voice/lines.choices.json, such as {"01-01": "t2"}, wins over the one chosen here.

Writes private/voice/lines/MM-DD.mp3, with MM-DD.json beside it: the line it says, so the site never plays it for
another, and how loud the voice is, 20 times a second, 0 to 99, for the altar's flame to follow. Also writes
private/voice/lines.json and the listening page, private/voice/lines.html.
"""
import calendar
import html
import json
import statistics
import subprocess
import tempfile
from multiprocessing.pool import ThreadPool
from pathlib import Path

import numpy as np
import soundfile as sf

from finish import VOICE, trimmed
from lines import directed, year
from takes import best, misheard

SPEECH_DB, PEAK = -16, 0.84
"""How loud the voice is while it speaks, the same for every line. A two-word line is too short for LUFS to measure."""
BEFORE_S, AFTER_S = 0.15, 0.6
LEVELS_A_SECOND, QUIET_DB, FULL_DB = 20, -46, -10
TAKES, OUT = VOICE / "render-lines", VOICE / "lines"
MASTERS = {"jesus": "Jesus", "babaji": "Babaji", "lahiri-mahasaya": "Lahiri Mahasaya", "sri-yukteswar": "Sri Yukteswar", "yogananda": "Yogananda"}


def leveled(audio: np.ndarray, rate: int) -> np.ndarray:
    frame = int(rate * 0.04)
    levels = np.sqrt((audio[: len(audio) // frame * frame].reshape(-1, frame) ** 2).mean(1))
    speech = np.sqrt((levels[levels > np.percentile(levels, 95) * 0.1] ** 2).mean())
    return audio * min(10 ** (SPEECH_DB / 20) / speech, PEAK / np.abs(audio).max())


def levels(audio: np.ndarray, rate: int) -> list[int]:
    frame = rate // LEVELS_A_SECOND
    loud = 20 * np.log10(np.sqrt((audio[: len(audio) // frame * frame].reshape(-1, frame) ** 2).mean(1)) + 1e-9)
    return [int(level) for level in np.clip((loud - QUIET_DB) / (FULL_DB - QUIET_DB), 0, 1) * 99]


def finish(day: str, take: str, line: str) -> float:
    audio, rate = sf.read(TAKES / f"{day}.{take}.wav", dtype="float32")
    voice = leveled(trimmed(audio, rate), rate)
    whole = np.concatenate([np.zeros(int(BEFORE_S * rate), np.float32), voice, np.zeros(int(AFTER_S * rate), np.float32)])
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, whole, rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-ac", "1", "-b:a", "96k", OUT / f"{day}.mp3"], check=True)
    (OUT / f"{day}.json").write_text(json.dumps({"line": line, "levels": levels(whole, rate)}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    return round(len(whole) / rate, 2)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    lines, (reading, names) = year(), directed()
    given, heard = (json.loads((TAKES / file).read_text("utf-8")) for file in ("takes.json", "heard.json"))
    chosen = VOICE / "lines.choices.json"
    choices = json.loads(chosen.read_text("utf-8")) if chosen.exists() else {}
    takes: dict[str, dict[str, dict]] = {}
    for line in reading:
        for name in (name for name, text in given.items() if name.startswith(line["day"]) and text == line["text"]):
            take = heard[name]
            takes.setdefault(line["day"], {})[name.split(".")[1]] = {**take, "wrong": misheard(take["wrong"], line["text"], names)}
    usual = statistics.median(take["pitch"] for one in takes.values() for take in one.values())

    picked = {day: choices.get(day) or best(one, usual) for day, one in takes.items()}
    with ThreadPool(6) as pool:
        seconds = dict(zip(picked, pool.starmap(finish, [(day, take, lines[day]["text"]) for day, take in picked.items()])))
    done = {day: {"take": take, "seconds": seconds[day], "wrong": takes[day][take]["wrong"]} for day, take in picked.items()}
    (VOICE / "lines.json").write_text(json.dumps(done, ensure_ascii=False, indent=1), "utf-8")
    moods = {line["day"]: line["note"].removeprefix("very slow, very soft, ") for line in reading}
    (VOICE / "lines.html").write_text(page(lines, moods, done, names), "utf-8")
    missing = [line["day"] for line in reading if line["day"] not in done]
    doubtful = {day: one["wrong"] for day, one in done.items() if one["wrong"]}
    print(f"{len(done)} lines, {sum(seconds.values()) / 60:.1f} minutes; {len(missing)} to record: {' '.join(missing)}; {len(doubtful)} to hear again: {doubtful}")


def page(lines: dict[str, dict], moods: dict[str, str], done: dict[str, dict], names: dict[str, str]) -> str:
    months = []
    for month in range(1, 13):
        rows = []
        for day in sorted(day for day in done if day.startswith(f"{month:02}-")):
            line = lines[day]
            respelled = [f"{name}: {sound}" for name, sound in names.items() if name in line["text"].split() or f"{name}." in line["text"]]
            rows.append(
                f'<li><button data-day="{day}"><span class="day">{int(day[3:])}</span><span class="text">{html.escape(line["text"])}</span>'
                f'<span class="by">{MASTERS[line["master"]]}, {moods[day]}{"".join(f" ({html.escape(one)})" for one in respelled)}</span></button></li>'
            )
        if rows:
            months.append(f'<h2>{calendar.month_name[month]}</h2><ol>{"".join(rows)}</ol>')
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The year, read aloud</title>
<style>
  :root {{ color-scheme: dark; background: #141413; color: #e4e1da; font: 1.15rem/1.55 Georgia, serif; }}
  body {{ max-width: 44rem; margin: 0 auto; padding: 1rem 1.2rem 9rem; }}
  h2 {{ margin: 2.6rem 0 0.4rem; font-size: 1.35rem; font-weight: 500; color: #ffe6a6; }}
  ol {{ list-style: none; margin: 0; padding: 0; }}
  li button {{ display: grid; grid-template-columns: 2.2rem 1fr; width: 100%; padding: 0.55rem 0; font: inherit; color: #c9c5bc; text-align: left; background: none; border: 0; cursor: pointer; }}
  .day, .by {{ color: #a19d95; }} .text {{ white-space: pre-line; }} .by {{ grid-column: 2; font-size: 0.95rem; }}
  li button[aria-current] .text {{ color: #ffe6a6; }}
  footer {{ position: fixed; inset: auto 0 0; padding: 0.8rem 1.2rem; background: #1d1c1a; }}
  footer div {{ display: flex; gap: 1rem; align-items: center; max-width: 44rem; margin: 0 auto; }} audio {{ flex: 1; min-width: 0; }}
</style>
<p>Click a line to hear it. When it ends, the next one plays if “Keep going” is on. Tell me the date of any that sounds wrong.</p>
{"".join(months)}
<footer><div><audio controls></audio><label><input type="checkbox" checked> Keep going</label></div></footer>
<script>
  const audio = document.querySelector("audio"), on = document.querySelector("input"), all = [...document.querySelectorAll("[data-day]")];
  let now = -1;
  const say = (n) => {{ all[now]?.removeAttribute("aria-current"); now = n; all[n].setAttribute("aria-current", "true"); audio.src = `lines/${{all[n].dataset.day}}.mp3`; audio.play(); }};
  all.forEach((button, n) => button.addEventListener("click", () => say(n)));
  audio.addEventListener("ended", () => {{ if (on.checked && now + 1 < all.length) setTimeout(() => {{ say(now + 1); all[now].scrollIntoView({{ block: "center", behavior: "smooth" }}); }}, 1200); }});
</script></html>
"""


if __name__ == "__main__":
    main()
