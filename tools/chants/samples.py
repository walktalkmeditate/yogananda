"""samples.py FOLDER: fetches the recorded instruments, all given to everyone (CC0), and measures what each one really plays.

The flute, cellos and violas are from VSCO 2 Community Edition, the harp and bell from the Versilian Community Sample Library.
"""
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

FROM = {
    "sgossner/VSCO-2-CE": {"flute": r"Woodwinds/Flute/susvib/", "cello": r"Strings/Cello Section/susvib/", "viola": r"Strings/Viola Section/susvib/"},
    "sgossner/VCSL": {"harp": r".*/Folk Harp/.*_v2_", "bell": r".*/Hand Bells, Nepalese/HB_3"},
}
AGENT = {"User-Agent": "sample-fetch/1.0"}


def ask(address: str) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(address, headers=AGENT), timeout=90).read()


def fetch(folder: Path) -> None:
    wanted = []
    for repo, instruments in FROM.items():
        tree = json.loads(ask(f"https://api.github.com/repos/{repo}/git/trees/master?recursive=1"))["tree"]
        for name, path in instruments.items():
            wanted += [(repo, x["path"], folder / name / x["path"].split("/")[-1]) for x in tree if x["path"].endswith(".wav") and re.match(path, x["path"])]

    def get(one: tuple[str, str, Path]) -> None:
        repo, path, to = one
        if not to.exists():
            to.parent.mkdir(parents=True, exist_ok=True)
            to.write_bytes(ask(f"https://raw.githubusercontent.com/{repo}/master/{urllib.parse.quote(path)}"))

    with ThreadPoolExecutor(8) as together:
        list(together.map(get, wanted))


def heard(file: Path) -> dict[str, float]:
    """The pitch it sounds, in half steps, and the moment it begins."""
    sound, rate = sf.read(file, always_2d=True)
    sound = sound.mean(1)
    loud = np.abs(sound)
    start = int(np.argmax(loud > 0.06 * loud.max()))
    part = sound[start + int(0.25 * rate) : start + int(1.45 * rate)]
    size = 2**17
    lines = np.abs(np.fft.rfft(part * np.hanning(len(part)), size))
    pitches = np.fft.rfftfreq(size, 1 / rate)
    at = np.arange(np.searchsorted(pitches, 50), np.searchsorted(pitches, 2200))
    strength = sum(np.log(1e-6 + lines[np.minimum(at * k, len(lines) - 1)] / lines.max()) for k in (1, 2, 3, 4))
    return {"midi": round(float(69 + 12 * np.log2(pitches[at[np.argmax(strength)]] / 440)), 2), "start": round(start / rate, 3)}


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    fetch(folder)
    found = {str(f.relative_to(folder)): heard(f) for f in sorted(folder.glob("*/*.wav"))}
    (folder / "heard.json").write_text(json.dumps(found, indent=1))
    print(len(found), "recordings")
