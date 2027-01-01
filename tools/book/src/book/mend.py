"""Repairs what Project Gutenberg's typing lost from the 1946 page: dashes, the way quotation marks face, a few capitals."""
import re
from pathlib import Path
from typing import NamedTuple

import yaml

from book import BookError
from book.parse import Work

_SMALL_WORDS = {"a", "and", "at", "from", "in", "of", "the", "to", "with"}


class Mending(NamedTuple):
    dashes: tuple[str, ...] = ()
    """Pairs whose hyphen was a dash, written with it: one—passing."""
    capitals: tuple[str, ...] = ()
    """Titles that were typed in small letters, written as they should be."""


def load_mending(path: Path) -> Mending:
    found = yaml.safe_load(path.read_text(encoding="utf-8"))
    return Mending(tuple(found["dashes"]), tuple(found["capitals"]))


def mend_work(work: Work, mending: Mending) -> Work:
    unused = set(mending.dashes) | set(mending.capitals)
    for chapter in work.chapters:
        chapter.title = _titled(chapter.title)
        for block in chapter.blocks:
            block.text = _mend(block.text, mending, unused)
            if block.note:
                block.note = _mend(block.note, mending, unused)
    if unused:
        raise BookError(f"mended.yaml lists words that are not in the book: {', '.join(sorted(unused))}")
    return work


def _mend(text: str, mending: Mending, unused: set[str]) -> str:
    text = re.sub(r"(?<=[\w*”’)])[ ]+([,;:!?]|\.(?! *\.))(?=\s|$|[”’])", r"\1", text)
    text = re.sub(r"[ ]+([”’])(?=\s|$)", r"\1", text)
    text = re.sub(r"“’”(?=\w)", "“‘“", text)
    text = re.sub(r"(?:^|(?<=[\s(*—-]))”(?=[‘\w*])", "“", text)
    text = re.sub(r"(?<=[\w.,!?;*’)])“(?=\s|$|[’)*.,;—-])", "”", text)
    text = re.sub(r"(?<=[\w*”])- (?=[\w*“])| -(?=[\w*])", "-", text)
    text = re.sub(r"(?<=[”’!?.,)])(\*?)-(?=[\w*“’])|(?<=\w)()-(?=“)", r"\1—", text)
    text = re.sub(r"(?<=\w)-$", "—", text, flags=re.M)
    for pair in mending.dashes:
        text = _swap(text, pair.replace("—", "-"), pair, pair, unused)
    for title in mending.capitals:
        text = _swap(text, title.lower(), title, title, unused)
    return re.sub(r"\b[A-Z]{4,}’S\b(?! [A-Z]{2})", lambda shouted: f"*{shouted.group().lower()}*", text)


def _swap(text: str, typed: str, meant: str, entry: str, unused: set[str]) -> str:
    mended, count = re.subn(rf"(?<![\w-]){re.escape(typed)}(?![\w-])", meant, text)
    if count:
        unused.discard(entry)
    return mended


def _titled(title: str) -> str:
    words = title.split(" ")
    starts = [i == 0 or words[i - 1].endswith(("—", ":")) for i in range(len(words))]
    return " ".join(word.lower() if word.lower() in _SMALL_WORDS and not start else word for word, start in zip(words, starts))
