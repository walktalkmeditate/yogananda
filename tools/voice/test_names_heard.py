"""tools/book/.venv/bin/python -m pytest tools/voice"""
from names_heard import astray, name_sounds, names_in, straying, tokens
from script import names_as_said

BHAGABATI = "bɑːɡɐbɑːti"


def test_sounds_are_told_apart():
    assert tokens("tʃaɪniːz") == ["tʃ", "aɪ", "n", "iː", "z"]


def test_a_name_said_as_it_should_be_is_not_astray():
    assert astray(BHAGABATI, "fɑːðɚbɑːɡɐbɑːtitʃɑːɹən") == 0


def test_the_weight_on_the_wrong_syllable_is_astray():
    assert astray(BHAGABATI, "fɑːðɚbɐɡɑːbɐtitʃɑːɹən") > 1


def test_a_slightly_shorter_vowel_is_no_matter():
    assert astray(BHAGABATI, "fɑːðɚbɑːɡəbatiːtʃɑːɹən") == 0


def test_a_name_that_is_not_there_is_far_astray():
    assert astray(BHAGABATI, "wiːwɜːɹeɪttʃɪldɹən") > 3


def test_one_wrong_vowel_counts_as_much_in_a_long_name():
    assert astray("lɐhiːlimɐhɐʃaɪɐ", "lɐhaɪlimɐhɐʃaɪɐ") > 0.5


def test_a_syllable_too_many_is_astray():
    assert astray("ɐnɑːntɐ", "ɐnɑːhɑːntɑːtʊkmiː") > 1


def test_how_a_vowel_is_written_before_an_r_is_no_matter():
    assert [astray(right, heard) for right, heard in [("tʃɑːɹən", "tʃaɹən"), ("kɐbiːɹ", "kɐbɪɹ"), ("dɑːɹi", "dɑɹi")]] == [0, 0, 0]


def test_an_r_that_closes_a_syllable_may_go_unheard():
    assert astray("hɑːɹdwɑːɹ", "hɑːɹdwɑː") == 0


def test_an_r_that_opens_a_syllable_may_not():
    assert astray("tʃɑːɹən", "tʃɑːən") > 0.5


def test_a_name_may_be_right_in_two_ways():
    assert astray("kɛbəlɐnandɐ or kəbɑːlɐnɑːndɐ", "bɹɔːttəkəbɑːlɐnɑːndɐnoʊtɪd") == 0


def test_the_worse_of_two_sayings_counts():
    once, twice = "Bhagabati spoke. We heard him.", "Bhagabati spoke. We heard Bhagabati."
    heard = "bɑːɡɐbɑːtispoʊkwiːhɜːdbɐɡɑːbɐti"
    sounds = {"Bhagabati": BHAGABATI}
    assert straying(once, sounds, heard)["Bhagabati"] == 0
    assert straying(twice, sounds, heard)["Bhagabati"] > 1


def test_a_name_is_looked_for_where_it_is_printed():
    printed = "They were all in the garden then, and it was late in the day when at last my uncle spoke with Ma."
    heard = "ðeɪwɜːɹɔːlɪnmɑːɡɑːɹdənðɛnændɪtwʌzleɪtɪnðədeɪwɛnætlæstmaɪʌŋkəlspoʊkwɪðmeɪ"
    assert straying(printed, {"Ma": "mɑː"}, heard)["Ma"] > 0.5


def test_only_the_whole_name_is_looked_for():
    assert names_in("Lahiri Mahasaya's picture", ["Lahiri", "Lahiri Mahasaya", "Ma"]) == ["Lahiri Mahasaya"]


def test_a_name_that_only_begins_like_another_is_not_it():
    assert names_in("the Mahabharata", ["Maha"]) == []


def test_every_name_spelled_for_the_voice_has_its_sound():
    assert sorted(names_as_said().keys() - name_sounds().keys()) == []
