from pathlib import Path

from book.parse import Work, unit_address


def review_files(work: Work) -> dict[str, list[str]]:
    files: dict[str, list[str]] = {}
    for chapter in work.chapters:
        lines = [
            f"{unit_address(work.id, work.edition, chapter.ordinal, block.ordinal, unit.ordinal)}"
            f" [{unit.content_hash}] {unit.text}"
            for block in chapter.blocks
            for unit in block.units
        ]
        files[f"ch{chapter.ordinal:02d}.txt"] = lines
    return files


def write_review(work: Work, directory: Path) -> int:
    directory.mkdir(parents=True, exist_ok=True)
    files = review_files(work)
    for name, lines in files.items():
        (directory / name).write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(files)
