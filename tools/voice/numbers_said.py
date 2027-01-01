"""Says the book's figures as words, so that the voice never has to guess at one."""
import re

SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()
ORDINALS = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}
NUMERALS = {"II": "Two", "III": "Three", "IV": "Four"}
MONTHS = "January February March April May June July August September October November December".split()


def cardinal(n: int) -> str:
    for size, name in ((1_000_000, "million"), (1000, "thousand"), (100, "hundred")):
        if n >= size:
            rest = f" {cardinal(n % size)}" if n % size else ""
            return f"{cardinal(n // size)} {name}{rest}"
    if n < len(SMALL):
        return SMALL[n]
    return TENS[n // 10] + (f"-{SMALL[n % 10]}" if n % 10 else "")


def ordinal(n: int) -> str:
    start, last = re.fullmatch(r"(.*?)([a-z]+)", cardinal(n)).groups()
    return start + (ORDINALS.get(last) or (last[:-1] + "ieth" if last.endswith("y") else last + "th"))


def halves(digits: str) -> str:
    """Four figures without a comma, which are nearly always a year."""
    first, second = int(digits[:2]), int(digits[2:])
    if first % 10 == 0 and second < 10:
        return cardinal(int(digits))
    return f"{cardinal(first)} " + ("hundred" if not second else f"oh {cardinal(second)}" if second < 10 else cardinal(second))


def in_words(text: str) -> str:
    text = re.sub(r"\b(\d{1,2}):00\b", r"\1", text)
    text = re.sub(r"\b(\d+):(\d+)-(\d+)", r"\1, \2 to \3", text)
    text = re.sub(r"\b(\d+):(\d+)", r"\1, \2", text)
    text = re.sub(r"(?<=\d)-(?=\d)", " to ", text)
    text = re.sub(r"(?<=\d)-(?=[A-Z])", "... ", text)
    text = re.sub(rf"\b((?:{'|'.join(MONTHS)}) )(\d{{1,2}})\b(?!,\d)", lambda m: m[1] + ordinal(int(m[2])), text)
    text = re.sub(r"\b(\d+)(?:st|nd|rd|th)\b", lambda m: ordinal(int(m[1])), text)
    text = re.sub(r"\b\d{4}(?=-)", lambda m: halves(m[0]).replace(" ", "-"), text)
    text = re.sub(r"\b\d{4}\b(?!,\d)", lambda m: halves(m[0]), text)
    text = re.sub(r"\b\d{1,3}(?:,\d{3})+\b|\b\d+\b", lambda m: cardinal(int(m[0].replace(",", ""))), text)
    text = re.sub(r"(?<=\bWar )(?:I\b|\(I\))|(?<=\bGroup )I\b", "One", text)
    return re.sub(rf"\b(?:{'|'.join(NUMERALS)})\b", lambda m: NUMERALS[m[0]], text)
