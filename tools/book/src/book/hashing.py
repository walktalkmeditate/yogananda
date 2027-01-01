import hashlib
import unicodedata
from typing import Iterable

HASH_HEX_LEN = 16


def content_hash(text: str) -> str:
    """Identity of a unit's text: NFC + collapsed whitespace, case and punctuation preserved."""
    normalized = unicodedata.normalize("NFC", text)
    collapsed = " ".join(normalized.split())
    return hashlib.sha256(collapsed.encode("utf-8")).hexdigest()[:HASH_HEX_LEN]


def parse_version(unit_hashes: Iterable[str]) -> str:
    """Whole-corpus fingerprint over the ordered concatenation of all unit hashes."""
    joined = "".join(unit_hashes)
    return hashlib.sha256(joined.encode("utf-8")).hexdigest()[:HASH_HEX_LEN]
