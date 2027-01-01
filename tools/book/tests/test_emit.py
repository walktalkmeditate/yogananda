from book.emit import to_json, work_as_dict
from book.hashing import parse_version


def test_the_book_carries_its_id_and_title(fixture_work):
    data = work_as_dict(fixture_work)
    assert (data["id"], data["title"]) == ("aoay.1946", "Autobiography of a Yogi")


def test_parse_version_covers_every_sentence(fixture_work):
    hashes = [u.content_hash for c in fixture_work.chapters for b in c.blocks for u in b.units]
    assert work_as_dict(fixture_work)["parseVersion"] == parse_version(hashes)


def test_chapters_keep_their_order_and_titles(fixture_work):
    chapters = work_as_dict(fixture_work)["chapters"]
    assert [(c["id"], c["number"], c["title"]) for c in chapters] == [
        ("aoay.1946.ch01", 1, "The Test Chapter"),
        ("aoay.1946.ch02", 2, "The Verse Chapter"),
    ]


def test_sentences_carry_their_permanent_ids(fixture_work):
    block = work_as_dict(fixture_work)["chapters"][0]["blocks"][0]
    assert [u["id"] for u in block["units"]] == [
        "aoay.1946.ch01.b1.u1",
        "aoay.1946.ch01.b1.u2",
        "aoay.1946.ch01.b1.u3",
    ]


def test_a_footnote_stays_with_its_block(fixture_work):
    block = work_as_dict(fixture_work)["chapters"][0]["blocks"][0]
    assert block["note"].startswith("1-1: A state of *samadhi* union.")


def test_a_block_without_a_footnote_has_no_note(fixture_work):
    assert "note" not in work_as_dict(fixture_work)["chapters"][0]["blocks"][1]


def test_verse_is_marked_as_a_stanza(fixture_work):
    assert work_as_dict(fixture_work)["chapters"][1]["blocks"][1]["type"] == "stanza"


def test_the_same_book_always_gives_the_same_bytes(fixture_work):
    assert to_json(fixture_work) == to_json(fixture_work)
