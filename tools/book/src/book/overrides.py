from dataclasses import dataclass
from pathlib import Path

import yaml

from book import BookError
from book.hashing import content_hash
from book.parse import Unit, Work


@dataclass(frozen=True)
class Directive:
    action: str
    hashes: tuple[str, ...]
    at: int | None
    source: str


def load_overrides(directory: Path) -> list[Directive]:
    directives: list[Directive] = []
    for path in sorted(directory.glob("*.yaml")):
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
        if data is None:
            continue
        if not isinstance(data, list):
            raise BookError(f"{path.name}: expected a list of directives")
        for index, item in enumerate(data):
            directives.append(_parse_directive(item, f"{path.name}[{index}]"))
    return directives


def apply_overrides(work: Work, directives: list[Directive]) -> Work:
    claimed = _claim_targets(directives)
    if not directives:
        return work
    applied = {directive: 0 for directive in directives}
    for chapter in work.chapters:
        for block in chapter.blocks:
            block.units = _apply_to_block(block.units, claimed, applied)
    stale = [d for d, count in applied.items() if count == 0]
    if stale:
        details = ", ".join(f"{d.source} (hash {d.hashes[0]})" for d in stale)
        raise BookError(f"stale override directive(s) target no current unit: {details}")
    return work


def _parse_directive(item, source: str) -> Directive:
    if not isinstance(item, dict):
        raise BookError(f"{source}: directive must be a mapping")
    action = item.get("action")
    if action == "split":
        unit, at = item.get("unit"), item.get("at")
        if not isinstance(unit, str) or not isinstance(at, int):
            raise BookError(f"{source}: split needs a 'unit' hash and an integer 'at'")
        return Directive(action="split", hashes=(unit,), at=at, source=source)
    if action == "merge":
        units = item.get("units")
        two_hashes = isinstance(units, list) and len(units) == 2
        if not two_hashes or not all(isinstance(u, str) for u in units):
            raise BookError(f"{source}: merge needs a 'units' list of exactly two hashes")
        return Directive(action="merge", hashes=tuple(units), at=None, source=source)
    raise BookError(f"{source}: unknown action {action!r}")


def _claim_targets(directives: list[Directive]) -> dict[str, Directive]:
    claimed: dict[str, Directive] = {}
    for directive in directives:
        for target in dict.fromkeys(directive.hashes):
            if target in claimed:
                raise BookError(
                    f"conflicting override directives {claimed[target].source} and "
                    f"{directive.source} both target unit hash {target}"
                )
            claimed[target] = directive
    return claimed


def _apply_to_block(units, claimed, applied) -> list[Unit]:
    result: list[Unit] = []
    i = 0
    while i < len(units):
        unit = units[i]
        directive = claimed.get(unit.content_hash)
        if directive is not None and directive.action == "merge":
            follower = units[i + 1] if i + 1 < len(units) else None
            if (
                directive.hashes[0] == unit.content_hash
                and follower is not None
                and follower.content_hash == directive.hashes[1]
            ):
                text = f"{unit.text} {follower.text}"
                merged = Unit(ordinal=0, type=unit.type, text=text, content_hash=content_hash(text))
                result.append(merged)
                applied[directive] += 1
                i += 2
                continue
        if directive is not None and directive.action == "split":
            result.extend(_split_unit(unit, directive))
            applied[directive] += 1
            i += 1
            continue
        result.append(unit)
        i += 1
    for ordinal, unit in enumerate(result, 1):
        unit.ordinal = ordinal
    return result


def _split_unit(unit: Unit, directive: Directive) -> list[Unit]:
    at = directive.at
    if at is None or not 0 < at < len(unit.text):
        raise BookError(
            f"{directive.source}: split offset {at} out of range for unit "
            f"{unit.content_hash} (length {len(unit.text)})"
        )
    left, right = unit.text[:at].rstrip(), unit.text[at:].lstrip()
    if not left or not right:
        raise BookError(f"{directive.source}: split at {at} produces an empty side")
    return [
        Unit(ordinal=0, type=unit.type, text=left, content_hash=content_hash(left)),
        Unit(ordinal=0, type=unit.type, text=right, content_hash=content_hash(right)),
    ]
