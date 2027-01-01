# The voice

Prepares the book's chapters and the year's lines for the author's cloned voice. The voice itself lives in the author's `thepilgrimage` repo on the Mac mini.

Everything is read very slowly and very softly, one person to one listener. The mood comes from the recording the clone copies: the author reading the breathing instructions in their Buddha episode (`~/altar-voice/refs/breath.wav` on the mini).

`PY` below is `tools/book/.venv/bin/python`, and `HEAR` is `~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python`.

## Writing the script

**A chapter.** `PY tools/voice/script.py 10 --lines` lists its lines with their numbers. Write `directions/ch10.yaml`: the shade of each passage and where the silence goes. Few notes, and at most five held lines. Then `PY tools/voice/script.py 10` writes the phrases to `private/voice/ch10.*`.

**The daily lines.** `directions/lines.yaml` gives each day its mood. `PY tools/voice/lines.py` writes them to `private/voice/lines.*`.

To write only some, give a name and the ones you want: `script.py 10 again 007 123` or `lines.py again 01-02 03-09` writes `private/voice/again.*`.

## Recording

1. `PY tools/voice/script.py 10 --batches` writes whatever isn't recorded, or already waiting, to `private/voice/queue/`, about 45 phrases at a time.
2. On the mini, `sh ~/altar-voice/record.sh` (a copy of `record.sh`) records whatever is in its queue, batch after batch. It can be stopped and started again, and loses at most the batch it was on.
3. `VOICE_MAC=user@address sh tools/voice/take-in.sh` sends it the new batches, brings back the finished ones, and listens to them. Each take is filed in `private/voice/render-ch10/`, and one recorded again gets new numbers.

`PY tools/voice/standing.py` says where every chapter stands. If a name is spelled another way, it also says which phrases need recording again, and `VOICE_MAC=user@address PY tools/voice/refresh.py` mends the batches the mini has not begun.

The daily lines still go by hand: `clone_tts.py --ref ~/altar-voice/refs/breath.wav --cfg 2.6 --takes 3 --file … --direction … --slug …` on the mini, then `collect.py private/voice/lines.reading.json FOLDER lines`, `HEAR tools/voice/hear.py lines` and `HEAR tools/voice/hear_names.py lines`.

## Finishing

**A chapter.** `take-in.sh` does all of this once a chapter is whole. `HEAR tools/voice/hear_names.py ch10` writes down the sounds of every take with a name in it, so that the take that says its names right is chosen: `name-sounds.yaml` has how each one should sound. `HEAR tools/voice/finish.py 10` joins the best takes and makes `private/voice/ch10.html`, where the author can hear each name and any passage. `HEAR tools/voice/sentences.py 10` then finds when each sentence begins and writes `private/voice/chapters/ch10.mp3` and `ch10.json`, which the site plays. A chapter without them has no "Hear it".

**The daily lines.** `HEAR tools/voice/finish_lines.py` makes `private/voice/lines/MM-DD.mp3`, and `private/voice/lines.html`, where the author can hear the year. The site offers a recording only while the day still has the line it was made from.

Both list what is still to record, which includes anything whose words, or whose spelling of a name, has changed since. A take named in `private/voice/ch10.choices.json` or `lines.choices.json` wins over the one they would choose.

## What to know

- A semicolon, a colon or a dash is given to the voice as "...", or it hurries past. An exclamation mark makes it shout, so it never gets one.
- A phrase of two or three words is the least steady.
- Figures are written out as words (`numbers_said.py`), so that a year is always read as a year.
- "Hushed" and "whisper" make the voice truly whisper, and "bright" or "eager" lift it until it sounds like someone else.
- A name cut into many syllables with hyphens is read as a list, and its last syllable goes up. Spell it with as few hyphens as it takes. `names.yaml` follows how the author says each name in their own episodes, where they have said it.
- A name that is right in a list can still go wrong in a sentence. When one is spelled another way for the voice, or is new, give it a line in `name-sounds.yaml` too; a test asks for one. Write how it should sound, not what the recognizer made of one take, with "or" between two ways that are both right. The check counts the wrong sounds in each saying of a name. It hears sounds, not tone: how a name ends is for the author's ear.

`tools/book/.venv/bin/python -m pytest tools/voice` runs the tests.

## What it needs

It needs PyYAML (`tools/book/.venv` has it) and a copy of `thepilgrimage` beside this repo, or its path in `PILGRIMAGE`. `names.yaml` spells the names the way the voice needs them.
