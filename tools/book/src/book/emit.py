import json

from book.hashing import parse_version
from book.parse import Work, block_address, chapter_address, iter_units, unit_address


def work_as_dict(work: Work) -> dict:
    return {
        "id": f"{work.id}.{work.edition}",
        "title": work.title,
        "parseVersion": parse_version(unit.content_hash for _, _, unit in iter_units(work)),
        "chapters": [_chapter(work, chapter) for chapter in work.chapters],
    }


def to_json(work: Work) -> str:
    return json.dumps(work_as_dict(work), ensure_ascii=False, indent=1) + "\n"


def _chapter(work: Work, chapter) -> dict:
    return {
        "id": chapter_address(work.id, work.edition, chapter.ordinal),
        "number": chapter.ordinal,
        "title": chapter.title,
        "blocks": [_block(work, chapter, block) for block in chapter.blocks],
    }


def _block(work: Work, chapter, block) -> dict:
    data = {
        "id": block_address(work.id, work.edition, chapter.ordinal, block.ordinal),
        "type": block.type,
        "units": [
            {
                "id": unit_address(
                    work.id, work.edition, chapter.ordinal, block.ordinal, unit.ordinal
                ),
                "hash": unit.content_hash,
                "text": unit.text,
            }
            for unit in block.units
        ],
    }
    if block.note:
        data["note"] = block.note
    return data
