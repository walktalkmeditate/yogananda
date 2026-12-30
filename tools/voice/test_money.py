from script import quiet


def test_money_is_said_after_its_number():
    assert quiet("He has rupees 125,000 (about $41,250.) owing to him.") == "He has rupees 125,000, about 41,250 dollars, owing to him."
