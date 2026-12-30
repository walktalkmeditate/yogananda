from script import quiet


def test_money_is_said_after_its_number():
    assert quiet("He has rupees 125,000 (about $41,250.) owing to him.") == "He has rupees one hundred twenty-five thousand, about forty-one thousand two hundred fifty dollars, owing to him."


def test_a_comma_after_money_is_a_rest_and_not_part_of_it():
    assert quiet("worth more than $20,000, he gave away") == "worth more than twenty thousand dollars, he gave away"
