import hashlib
import re
from pathlib import Path
from typing import Callable
from urllib.request import urlopen

from book import BookError

BOOK_URL = "https://www.gutenberg.org/cache/epub/7452/pg7452-images.html"
BIBLE_URL = "https://www.gutenberg.org/cache/epub/10/pg10.txt"

START_MARKER_RE = re.compile(r"\*\*\* START OF THE PROJECT GUTENBERG EBOOK [^*]+\*\*\*")
END_MARKER_RE = re.compile(r"\*\*\* END OF THE PROJECT GUTENBERG EBOOK [^*]+\*\*\*")


def downloader(url: str) -> Callable[[], bytes]:
    def download() -> bytes:
        with urlopen(url, timeout=60) as response:
            return response.read()

    return download


def fetch_if_missing(html_path: Path, pin_path: Path, download: Callable[[], bytes]) -> None:
    if html_path.exists():
        return
    raw = download()
    if hashlib.sha256(raw).hexdigest() != _pinned_hash(pin_path):
        raise BookError(
            "Project Gutenberg has changed its copy of the book since it was pinned. "
            f"Restore {html_path.name} from a backup, or review the new text and pin it."
        )
    html_path.parent.mkdir(parents=True, exist_ok=True)
    html_path.write_bytes(raw)


def read_pinned(html_path: Path, pin_path: Path) -> str:
    raw = html_path.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    pinned = _pinned_hash(pin_path)
    if actual != pinned:
        raise BookError(f"sha256 mismatch for {html_path.name}: pinned {pinned}, found {actual}")
    return raw.decode("utf-8-sig").replace("\r\n", "\n")


def cut_boilerplate(raw: str) -> str:
    start = _sole_match(START_MARKER_RE, raw, "START")
    end = _sole_match(END_MARKER_RE, raw, "END")
    if end.start() <= start.end():
        raise BookError("END marker precedes START marker")
    return raw[start.end() : end.start()]


def _pinned_hash(pin_path: Path) -> str:
    for line in pin_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        token = stripped.split()[0]
        if re.fullmatch(r"[0-9a-f]{64}", token):
            return token
        raise BookError(f"malformed pin line in {pin_path.name}: {stripped!r}")
    raise BookError(f"no sha256 hash found in {pin_path.name}")


def _sole_match(pattern: re.Pattern, raw: str, name: str) -> re.Match:
    matches = list(pattern.finditer(raw))
    if len(matches) != 1:
        raise BookError(f"expected exactly one {name} marker, found {len(matches)}")
    return matches[0]
