import re
import warnings

from book import BookError
from book.hashing import content_hash
from book.parse import Unit, Work

# pysbd 0.3.4 ships regex strings with invalid escapes; harmless, but noisy on 3.12+.
warnings.filterwarnings("ignore", category=SyntaxWarning, module=r"pysbd.*")
import pysbd  # noqa: E402

# Known 1946-prose segmentation traps. Dotted entries are placeholder-protected before
# pySBD runs; dotless entries (Sri, Swami) cannot trigger splits but stay listed so U3 QA
# extends one tuple, not scattered rules.
SEGMENTATION_TRAPS: tuple[str, ...] = (
    "Mr.",
    "Mrs.",
    "Dr.",
    "Drs.",
    "St.",
    "Sri",
    "Swami",
    "Rev.",
    "Prof.",
    "vs.",
    "Mt.",
)

_PLACEHOLDER = "\ue000"  # private-use char: survives pySBD untouched, restored to "." after
_INITIAL_RE = re.compile(r"\b([A-Z])\.(?=\s+[A-Z])")
_OPENING_PUNCTUATION = "“”‘’\"'()[]"
# A quote/italic-marker run at segment start followed by whitespace/end is stranded trivia,
# never an opener (openers hug their word; PG also types reversed quotes, so all quote chars
# qualify, and * is this pipeline's italics marker).
_ORPHAN_CLOSER_RE = re.compile(r"^([’”\"'“‘*]+)(?=\s|$)")
# A dash glued to a word (-India, -had) is a mid-sentence aside, never a sentence start.
_DASH_GLUE_RE = re.compile(r"^\s*[-–—]+\w")
_WORD_CHAR_RE = re.compile(r"\w")
_ASKED_OR_CRIED_RE = re.compile(r"[!?][’”][*’”)]*\s*$")
_WHO_SAID_IT_RE = re.compile(
    r"^\s*(?:(?:The|My) \w+|(?!The\b|My\b)[A-Z]\w*(?: [A-Z]\w+)*)(?: \w+ly)?(?: had| was| would)? "
    r"(?:said|say|saying|replied|asked|inquired|exclaimed|ejaculated|interjected|thought|protested|retorted|whispered"
    r"|murmured|answered|cried|repeated|observed|pointed out)\b"
)
# pySBD keeps a whole quotation as one sentence. A stop inside it ends one, unless the quotation closes there and the one
# who said it follows: “Are you ill?” Dijen asked me.
_SENTENCE_END_RE = re.compile(r"[.!?][*’”)]*\s+(?=[“‘(*]*[A-Z])")

_segmenter: pysbd.Segmenter | None = None


def segment_text(text: str) -> list[str]:
    if _PLACEHOLDER in text:
        raise BookError("segmentation placeholder character present in source text")
    segments = _get_segmenter().segment(_protect(text))
    segments = _reattach_orphan_closers(segments)
    segments = _merge_wordless_segments(segments)
    segments = _merge_lowercase_continuations(segments)
    segments = _merge_who_said_it(segments)
    segments = _merge_wordless_segments([part for segment in segments for part in _open_quotations(segment)])
    units = [_restore(s).strip() for s in segments if s.strip()]
    if " ".join(units) != " ".join(text.split()):
        raise BookError(f"segmentation lost text in: {text[:80]!r}")
    return _close_italics(units)


def split_stanza_lines(text: str) -> list[str]:
    return [line for line in text.split("\n") if line]


def segment_work(work: Work) -> Work:
    for chapter in work.chapters:
        for block in chapter.blocks:
            if block.type == "stanza":
                texts, unit_type = split_stanza_lines(block.text), "line"
            else:
                texts, unit_type = segment_text(block.text), "sentence"
            block.units = [
                Unit(ordinal=i, type=unit_type, text=t, content_hash=content_hash(t))
                for i, t in enumerate(texts, 1)
            ]
    return work


def _get_segmenter() -> pysbd.Segmenter:
    global _segmenter
    if _segmenter is None:
        _segmenter = pysbd.Segmenter(language="en", clean=False)
    return _segmenter


def _protect(text: str) -> str:
    for trap in SEGMENTATION_TRAPS:
        if not trap.endswith("."):
            continue
        stem = re.escape(trap[:-1])
        text = re.sub(rf"\b{stem}\.", trap[:-1] + _PLACEHOLDER, text)
    return _INITIAL_RE.sub(rf"\1{_PLACEHOLDER}", text)


def _restore(text: str) -> str:
    return text.replace(_PLACEHOLDER, ".")


def _merge_who_said_it(segments: list[str]) -> list[str]:
    merged: list[str] = []
    for segment in segments:
        if merged and _ASKED_OR_CRIED_RE.search(merged[-1]) and _WHO_SAID_IT_RE.match(segment):
            merged[-1] += segment
        else:
            merged.append(segment)
    return merged


def _open_quotations(segment: str) -> list[str]:
    ends = [
        match.end()
        for match in _SENTENCE_END_RE.finditer(segment)
        if not (_ASKED_OR_CRIED_RE.search(match.group()) and _WHO_SAID_IT_RE.match(segment[match.end() :]))
    ]
    return [segment[start:end] for start, end in zip([0, *ends], [*ends, len(segment)])]


def _close_italics(units: list[str]) -> list[str]:
    """Italics that run over the end of a sentence are closed there, and opened again in the next."""
    closed: list[str] = []
    running = False
    for unit in units:
        unit = f"*{unit}" if running else unit
        running = unit.count("*") % 2 == 1
        closed.append(f"{unit}*" if running else unit)
    return closed


def _reattach_orphan_closers(segments: list[str]) -> list[str]:
    result: list[str] = []
    for segment in segments:
        match = _ORPHAN_CLOSER_RE.match(segment)
        if result and match:
            result[-1] += match.group(1)
            segment = segment[match.end() :]
        result.append(segment)
    return result


def _merge_wordless_segments(segments: list[str]) -> list[str]:
    """A segment without a single word character is punctuation shrapnel, not a sentence."""
    merged: list[str] = []
    for segment in segments:
        if merged and not _WORD_CHAR_RE.search(segment):
            merged[-1] += segment
        else:
            merged.append(segment)
    return merged


def _merge_lowercase_continuations(segments: list[str]) -> list[str]:
    """A segment can never begin lowercase; such splits are quote/exclamation artifacts."""
    merged: list[str] = []
    for segment in segments:
        core = segment.lstrip(" \t\n" + _OPENING_PUNCTUATION)
        is_continuation = (core and core[0].islower()) or _DASH_GLUE_RE.match(segment)
        if merged and is_continuation:
            merged[-1] += segment
        else:
            merged.append(segment)
    return merged
