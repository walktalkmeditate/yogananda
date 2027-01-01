import re
import unicodedata
from dataclasses import dataclass, field
from typing import Iterator

from bs4 import BeautifulSoup
from bs4.element import Tag

from book import BookError

WORK_ID = "aoay"
EDITION = "1946"
TITLE = "Autobiography of a Yogi"

EXPECTED_CHAPTERS = 48

_FOOTNOTE_ID_RE = re.compile(r"^FN")
_CHAPTER_NUMBER_RE = re.compile(r"CHAPTER:\s*(\d+)")
_SKIPPED_DIV_CLASSES = {"chapnumber", "chaptitle", "blockgraphic"}


@dataclass
class Unit:
    ordinal: int
    type: str
    text: str
    content_hash: str = ""


@dataclass
class Block:
    ordinal: int
    type: str
    text: str
    note: str | None = None
    units: list[Unit] = field(default_factory=list)


@dataclass
class Chapter:
    ordinal: int
    title: str
    blocks: list[Block] = field(default_factory=list)


@dataclass
class Work:
    id: str
    edition: str
    title: str
    chapters: list[Chapter] = field(default_factory=list)


def chapter_address(work_id: str, edition: str, chapter: int) -> str:
    return f"{work_id}.{edition}.ch{chapter:02d}"


def block_address(work_id: str, edition: str, chapter: int, block: int) -> str:
    return f"{chapter_address(work_id, edition, chapter)}.b{block}"


def unit_address(work_id: str, edition: str, chapter: int, block: int, unit: int) -> str:
    return f"{block_address(work_id, edition, chapter, block)}.u{unit}"


def iter_units(work: Work) -> Iterator[tuple[Chapter, Block, Unit]]:
    for chapter in work.chapters:
        for block in chapter.blocks:
            for unit in block.units:
                yield chapter, block, unit


def parse_work(body_html: str, expected_chapters: int = EXPECTED_CHAPTERS) -> Work:
    soup = BeautifulSoup(body_html, "lxml")
    chapter_divs = soup.find_all("div", class_="chapter")
    if len(chapter_divs) != expected_chapters:
        raise BookError(
            f"expected {expected_chapters} chapters, found {len(chapter_divs)}"
        )

    chapters: list[Chapter] = []
    footnotes: dict[str, str] = {}
    footnote_home: dict[str, int] = {}
    block_refs: list[tuple[Block, list[str]]] = []

    for position, div in enumerate(chapter_divs, 1):
        chapter = Chapter(ordinal=position, title=_chapter_title(div, position))
        for child in div.find_all(recursive=False):
            _walk_chapter_child(child, position, chapter, footnotes, footnote_home, block_refs)
        for ordinal, block in enumerate(chapter.blocks, 1):
            block.ordinal = ordinal
        chapters.append(chapter)

    _attach_notes(chapters, footnotes, footnote_home, block_refs)
    return Work(id=WORK_ID, edition=EDITION, title=TITLE, chapters=chapters)


def _walk_chapter_child(child, chapter_ordinal, chapter, footnotes, footnote_home, block_refs):
    classes = set(child.get("class") or [])
    if child.name == "div" and classes & _SKIPPED_DIV_CLASSES:
        # The ch38 Burbank letter is a div.quote framed inside a blockgraphic table.
        for quote in child.find_all("div", class_="quote"):
            _append_quote_paragraphs(quote, chapter, block_refs)
        return
    if child.name == "div" and "bookfn" in classes:
        _harvest_footnotes(child, chapter_ordinal, footnotes, footnote_home)
        return
    if child.name == "div" and "poem" in classes:
        chapter.blocks.extend(_poem_stanzas(child, chapter_ordinal))
        return
    if child.name == "div" and "quote" in classes:
        _append_quote_paragraphs(child, chapter, block_refs)
        return
    if child.name == "p":
        _append_paragraph(child, chapter, block_refs)
        return
    if child.name == "a":
        return
    raise BookError(
        f"unhandled element <{child.name} class={sorted(classes)}> in chapter {chapter_ordinal}"
    )


def _append_quote_paragraphs(quote: Tag, chapter, block_refs) -> None:
    for paragraph in quote.find_all("p", recursive=False):
        _append_paragraph(paragraph, chapter, block_refs)


def _append_paragraph(paragraph: Tag, chapter, block_refs) -> None:
    text, refs = _flatten(paragraph)
    if not text:
        return
    block = Block(ordinal=0, type="paragraph", text=text)
    chapter.blocks.append(block)
    block_refs.append((block, refs))


def _poem_stanzas(poem: Tag, chapter_ordinal: int) -> list[Block]:
    pre = poem.find("pre")
    if pre is None:
        raise BookError(f"poem without <pre> in chapter {chapter_ordinal}")
    _transform_inline(pre)
    lines = [line.strip() for line in _normalize(pre.get_text()).split("\n")]
    stanzas: list[Block] = []
    current: list[str] = []
    for line in lines:
        if line:
            current.append(line)
        elif current:
            stanzas.append(Block(ordinal=0, type="stanza", text="\n".join(current)))
            current = []
    if current:
        stanzas.append(Block(ordinal=0, type="stanza", text="\n".join(current)))
    if not stanzas:
        raise BookError(f"empty poem in chapter {chapter_ordinal}")
    return stanzas


def _harvest_footnotes(bookfn: Tag, chapter_ordinal, footnotes, footnote_home) -> None:
    current_id: str | None = None
    parts: list[str] = []

    def flush():
        if current_id is None:
            return
        if current_id in footnotes:
            raise BookError(f"duplicate footnote id {current_id}")
        footnotes[current_id] = "\n".join(parts)
        footnote_home[current_id] = chapter_ordinal

    for child in bookfn.find_all(recursive=False):
        if child.name == "p":
            anchor = child.find("a", id=_FOOTNOTE_ID_RE)
            text, _ = _flatten(child)
            if not text:
                continue
            if anchor is not None:
                flush()
                current_id = anchor["id"]
                parts = [text]
            elif current_id is None:
                raise BookError(
                    f"footnote continuation before any footnote anchor in chapter {chapter_ordinal}"
                )
            else:
                parts.append(text)
        elif child.name == "div" and "poem" in set(child.get("class") or []):
            if current_id is None:
                raise BookError(f"poem before any footnote anchor in chapter {chapter_ordinal}")
            parts.extend(stanza.text for stanza in _poem_stanzas(child, chapter_ordinal))
        elif child.name == "a":
            continue
        else:
            raise BookError(
                f"unhandled element <{child.name}> in footnotes of chapter {chapter_ordinal}"
            )
    flush()


def _attach_notes(chapters, footnotes, footnote_home, block_refs) -> None:
    home_of_block = {id(block): chapter.ordinal for chapter in chapters for block in chapter.blocks}
    linked = {footnote_id for _, refs in block_refs for footnote_id in refs}

    def meant(footnote_id: str, chapter: int) -> str:
        """The book links 27-6 to 26-6 by mistake, which leaves its own 27-6 without a marker."""
        own = f"FN{chapter}-{footnote_id.rpartition('-')[2]}"
        return own if own in footnotes and own not in linked else footnote_id

    referenced: set[str] = set()
    for block, refs in block_refs:
        notes = []
        for footnote_id in (meant(ref, home_of_block[id(block)]) for ref in refs):
            if footnote_id not in footnotes:
                raise BookError(f"footnote {footnote_id} referenced but never defined")
            notes.append(footnotes[footnote_id])
            referenced.add(footnote_id)
        if notes:
            block.note = "\n\n".join(notes)
    # A footnote without a marker still belongs to its chapter: it goes on the last block rather than being dropped.
    for footnote_id, text in footnotes.items():
        if footnote_id in referenced:
            continue
        chapter = chapters[footnote_home[footnote_id] - 1]
        if not chapter.blocks:
            raise BookError(f"footnote {footnote_id} belongs to a chapter with no blocks")
        last = chapter.blocks[-1]
        last.note = f"{last.note}\n\n{text}" if last.note else text


def _chapter_title(div: Tag, position: int) -> str:
    number_div = div.find("div", class_="chapnumber")
    title_div = div.find("div", class_="chaptitle")
    if number_div is None or title_div is None:
        raise BookError(f"chapter {position} is missing chapnumber/chaptitle markup")
    heading = number_div.find("h2")
    title = title_div.find("h3")
    if heading is None or title is None:
        raise BookError(f"chapter {position} is missing its h2/h3 headings")
    match = _CHAPTER_NUMBER_RE.search(heading.get_text())
    if match and int(match.group(1)) != position:
        raise BookError(
            f"chapter heading says {match.group(1)} but document position is {position}"
        )
    return _normalize_collapse(title.get_text())


def _flatten(element: Tag) -> tuple[str, list[str]]:
    refs = _transform_inline(element)
    return _normalize_collapse(element.get_text()), refs


def _transform_inline(element: Tag) -> list[str]:
    refs: list[str] = []
    for anchor in element.find_all("a"):
        if anchor.parent is None:
            continue
        href = anchor.get("href", "")
        is_footnote_marker = (
            "pginternal" in (anchor.get("class") or [])
            and href.startswith("#FN")
            and anchor.find("sup") is not None
        )
        if is_footnote_marker:
            refs.append(href[1:])
            anchor.decompose()
        else:
            anchor.replace_with(anchor.get_text())
    for br in element.find_all("br"):
        br.replace_with(" ")
    for italic in element.find_all(["i", "em", "cite"]):
        if italic.parent is None:
            continue
        inner = italic.get_text()
        lead, core, trail = _edge_whitespace(inner)
        italic.replace_with(f"{lead}*{core}*{trail}" if core else inner)
    return refs


def _edge_whitespace(text: str) -> tuple[str, str, str]:
    match = re.fullmatch(r"(\s*)(.*?)(\s*)", text, re.S)
    return match.group(1), match.group(2), match.group(3)


def _normalize(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def _normalize_collapse(text: str) -> str:
    return " ".join(_normalize(text).split())
