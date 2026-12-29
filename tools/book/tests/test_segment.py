import pytest

from book import BookError
from book.segment import SEGMENTATION_TRAPS, segment_text, segment_work


class TestSegmentText:
    def test_splits_plain_sentences(self):
        assert segment_text("The guru spoke. The disciple listened.") == [
            "The guru spoke.",
            "The disciple listened.",
        ]

    @pytest.mark.parametrize(
        "text",
        [
            '"What a nuisance!" she said.',
            "“What a nuisance!” she said.",
            "“Where is my atlas?” he whispered softly.",
        ],
        ids=["straight-quotes", "curly-quotes", "question-mark"],
    )
    def test_quote_embedded_terminal_does_not_split(self, text):
        assert segment_text(text) == [text]

    def test_merges_mid_sentence_exclamation_before_lowercase(self):
        # #given the book's own "infant's mind! adultly considered" shape
        text = "The beguiling scope of an infant’s mind! adultly considered limited to toys."
        assert segment_text(text) == [text]

    @pytest.mark.parametrize(
        "text",
        [
            "He saw St. Lynn at the door.",
            "Sri Yukteswar smiled at the gate.",
            "I met Mr. Wright and Mrs. Wright today.",
            "Dr. Lewis and Prof. Novicki arrived.",
            "It was found by Drs. Davisson and Germer.",
            "Rev. Becker read the text aloud.",
            "It was faith vs. reason all along.",
            "We reached Mt. Washington at dusk.",
        ],
        ids=["st", "sri", "mr-mrs", "dr-prof", "drs", "rev", "vs", "mt"],
    )
    def test_honorific_abbreviations_do_not_split(self, text):
        assert segment_text(text) == [text]

    def test_nested_quote_attribution_merges_back(self):
        # #given the book's ch1 shape: inner quote closes, attribution follows lowercase
        text = (
            "“‘Are you going to become a religious fanatic?’ he inquired. "
            "‘Concentrate on your office work if you want to forge ahead.’"
        )
        assert segment_text(text) == [
            "“‘Are you going to become a religious fanatic?’ he inquired.",
            "‘Concentrate on your office work if you want to forge ahead.’",
        ]

    def test_orphaned_closing_quote_reattaches_to_its_sentence(self):
        # #given a legitimate boundary where pySBD strands the close-quote on the next segment
        text = "“‘Bhagabati, you are too hard on your employee!’ His voice was resonant."
        assert segment_text(text) == [
            "“‘Bhagabati, you are too hard on your employee!’",
            "His voice was resonant.",
        ]

    def test_wordless_quote_segment_merges_into_previous(self):
        # #given PG's reversed-quote typography stranding a punctuation-only segment
        text = "He insists that he ”see the mother of Mukunda.“’"
        assert segment_text(text) == [text]

    def test_dash_continuation_after_exclamation_does_not_split(self):
        # #given the book's parenthetical-dash aside ending in an exclamation
        text = "A vitality which no other healer-and I had tried many!-had been able to summon."
        assert segment_text(text) == [text]

    def test_reversed_opening_quote_before_space_reattaches(self):
        # #given a close-quote typed as an opener (PG quirk), followed by a real boundary
        text = "Manu wrote that ”character and conduct only can decide.“ Manu instructed society."
        assert segment_text(text) == [
            "Manu wrote that ”character and conduct only can decide.“",
            "Manu instructed society.",
        ]

    def test_dash_glued_continuation_merges_even_before_uppercase(self):
        # #given a dash-parenthetical closing straight into an uppercase word (ch32 shape)
        text = "Through the ages-can dusty scholars tell us how many?-India has given the answer."
        assert segment_text(text) == [text]

    def test_orphaned_quote_and_italic_marker_reattach(self):
        # #given an italic quoted phrase whose close-quote and asterisk strand (ch33 shape)
        text = "He says: *‘Dera danda uthao.’* (‘Let us lift our camp.’) He carries a staff."
        assert segment_text(text) == [
            "He says: *‘Dera danda uthao.’*",
            "(‘Let us lift our camp.’)",
            "He carries a staff.",
        ]

    def test_initials_do_not_split(self):
        assert segment_text("W. Y. Evans-Wentz sent a preface.") == [
            "W. Y. Evans-Wentz sent a preface."
        ]

    def test_still_splits_after_honorific_sentence(self):
        # #given a real sentence boundary right after a protected honorific phrase
        assert segment_text("He greeted Mr. Wright. The car waited.") == [
            "He greeted Mr. Wright.",
            "The car waited.",
        ]

    def test_never_loses_text(self):
        # #given a pathological mix of quotes and abbreviations
        text = "“Go!” he cried. Mr. Wright drove. “Why?” she asked me."
        # #then every character survives, modulo collapsed whitespace
        assert " ".join(segment_text(text)) == text


class TestSegmentationTraps:
    def test_trap_list_contains_the_known_honorifics(self):
        for entry in ("Mr.", "Mrs.", "Dr.", "St.", "Sri", "Swami", "Rev.", "Prof.", "vs."):
            assert entry in SEGMENTATION_TRAPS

    def test_trap_list_is_a_module_level_tuple(self):
        assert isinstance(SEGMENTATION_TRAPS, tuple)


class TestSegmentWork:
    def test_paragraph_blocks_get_sentence_units(self, fixture_work):
        block = fixture_work.chapters[0].blocks[0]
        assert [u.type for u in block.units] == ["sentence"] * 3

    def test_sentence_units_carry_expected_texts(self, fixture_work):
        block = fixture_work.chapters[0].blocks[0]
        assert [u.text for u in block.units] == [
            "Sri Yukteswar greeted Mr. Wright at the hermitage door.",
            "My guru entered *samadhi* before dawn.",
            "His counsel steadied every disciple.",
        ]

    def test_dialogue_block_keeps_quote_embedded_terminal_whole(self, fixture_work):
        block = fixture_work.chapters[0].blocks[1]
        assert [u.text for u in block.units] == [
            "“What a nuisance!” she said.",
            "The atlas slipped from my hand.",
        ]

    def test_stanza_blocks_get_line_units(self, fixture_work):
        stanza = fixture_work.chapters[1].blocks[1]
        assert [u.type for u in stanza.units] == ["line"] * 3

    def test_line_units_are_stripped_lines(self, fixture_work):
        stanza = fixture_work.chapters[1].blocks[2]
        assert [u.text for u in stanza.units] == [
            "A second stanza opens after a blank line",
            "And closes the fixture poem.",
        ]

    def test_unit_ordinals_are_one_based_and_sequential(self, fixture_work):
        for chapter in fixture_work.chapters:
            for block in chapter.blocks:
                assert [u.ordinal for u in block.units] == list(range(1, len(block.units) + 1))

    def test_every_unit_carries_a_content_hash(self, fixture_work):
        units = [u for c in fixture_work.chapters for b in c.blocks for u in b.units]
        assert all(len(u.content_hash) == 16 for u in units)

    def test_notes_never_become_units(self, fixture_work):
        unit_texts = " ".join(
            u.text for c in fixture_work.chapters for b in c.blocks for u in b.units
        )
        assert "The note continues" not in unit_texts

    def test_fixture_unit_total(self, fixture_work):
        units = [u for c in fixture_work.chapters for b in c.blocks for u in b.units]
        assert len(units) == 15


class TestQuotations:
    def test_a_quotation_opens_at_each_full_stop(self):
        text = "“Conserve your powers. Be like the ocean, absorbing all rivers. Roam in the world as a lion.”"
        assert segment_text(text) == [
            "“Conserve your powers.",
            "Be like the ocean, absorbing all rivers.",
            "Roam in the world as a lion.”",
        ]

    def test_who_said_it_stays_with_the_words_before(self):
        text = "“Forget you were born a Hindu. Take the best of them both,” Master said in his calm way."
        assert segment_text(text) == [
            "“Forget you were born a Hindu.",
            "Take the best of them both,” Master said in his calm way.",
        ]

    def test_a_question_and_who_asked_it_stay_together(self):
        text = "“You are late. Are you ill?” Dijen asked me."
        assert segment_text(text) == ["“You are late.", "Are you ill?” Dijen asked me."]

    @pytest.mark.parametrize("who", ["I protested.", "Mother had said.", "Satish suddenly exclaimed, as though she were there.", "The saint replied."])
    def test_whoever_said_it_is_kept_with_an_exclamation(self, who):
        assert segment_text(f"“Not yet!” {who}") == [f"“Not yet!” {who}"]

    @pytest.mark.parametrize("next_one", ["My thought was impatient.", "The saint chuckled.", "His voice was resonant."])
    def test_what_happens_next_is_its_own_sentence(self, next_one):
        assert segment_text(f"“Not yet!” {next_one}") == ["“Not yet!”", next_one]

    def test_it_is_its_own_sentence_after_a_quotation_inside_another_too(self):
        text = "“‘Kill the tiger!’ Shrieks arose from the audience."
        assert segment_text(text) == ["“‘Kill the tiger!’", "Shrieks arose from the audience."]

    def test_whoever_said_it_inside_another_quotation_is_kept(self):
        text = "“He came near. ‘Are you ill?’ Dijen asked me. I was not.”"
        assert segment_text(text) == ["“He came near.", "‘Are you ill?’ Dijen asked me.", "I was not.”"]

    def test_a_quotation_inside_a_quotation_opens_too(self):
        text = "“The saint said: ‘I give you a message. He will pay you a visit.’ Then he left.”"
        assert segment_text(text) == [
            "“The saint said: ‘I give you a message.",
            "He will pay you a visit.’",
            "Then he left.”",
        ]

    def test_an_abbreviation_inside_a_quotation_does_not_split(self):
        text = "“I met Dr. Bose and J. C. Roy at St. Paul. They bowed.”"
        assert segment_text(text) == ["“I met Dr. Bose and J. C. Roy at St. Paul.", "They bowed.”"]

    def test_a_dotted_pause_stays_with_the_sentence_it_ends(self):
        text = "“Knowledge alone destroys ignorance. . . . Knowledge springs from inquiry.”"
        assert segment_text(text) == ["“Knowledge alone destroys ignorance. . . .", "Knowledge springs from inquiry.”"]

    def test_a_dotted_pause_is_not_a_sentence(self):
        text = "I believe in God and His oneness, in rebirth and salvation. . . . I can no more describe it."
        assert segment_text(text) == [
            "I believe in God and His oneness, in rebirth and salvation. . . .",
            "I can no more describe it.",
        ]

    def test_italics_that_run_over_a_split_are_closed_and_opened_again(self):
        assert segment_text("The two daily rites are *Nri. Pitri Yajna* is an offering.") == [
            "The two daily rites are *Nri.*",
            "*Pitri Yajna* is an offering.",
        ]
