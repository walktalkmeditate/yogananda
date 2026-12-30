"""tools/book/.venv/bin/python -m pytest tools/voice"""
from names_heard import astray, name_sounds, names_in, tokens
from script import names_as_said

BHAGABATI = "bɑːɡɐbɑːti"


def test_sounds_are_told_apart():
    assert tokens("tʃɑːɹən") == ["tʃ", "ɑːɹ", "ə", "n"]


def test_a_name_said_as_it_should_be_is_not_astray():
    assert astray(BHAGABATI, "fɑːðɚbɑːɡɐbɑːtitʃɑːɹən") == 0


def test_the_weight_on_the_wrong_syllable_is_astray():
    assert astray(BHAGABATI, "fɑːðɚbɐɡɑːbɐtitʃɑːɹən") > 0.25


def test_a_slightly_shorter_vowel_is_no_matter():
    assert astray(BHAGABATI, "fɑːðɚbɑːɡəbatiːtʃɑːɹən") < 0.1


def test_a_name_that_is_not_there_is_far_astray():
    assert astray(BHAGABATI, "wiːwɜːɹeɪttʃɪldɹən") > 0.5


def test_a_vowel_gone_wrong_is_astray():
    assert astray("meɪlɐ", "kuːmbɐmaɪlɐ") > astray("meɪlɐ", "kuːmbɐmeɪlə")


def test_only_the_whole_name_is_looked_for():
    assert names_in("Lahiri Mahasaya's picture", ["Lahiri", "Lahiri Mahasaya", "Ma"]) == ["Lahiri Mahasaya"]


def test_a_name_that_only_begins_like_another_is_not_it():
    assert names_in("the Mahabharata", ["Maha"]) == []


def test_a_name_may_be_right_in_two_ways():
    assert astray("kɛbəlɐnandɐ or kəbɑːlɐnɑːndɐ", "bɹɔːttəkəbɑːlɐnɑːndɐnoʊtɪd") == 0


def test_every_name_spelled_for_the_voice_has_its_sound():
    assert sorted(names_as_said().keys() - name_sounds().keys()) == []
