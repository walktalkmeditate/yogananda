# The voice

Prepares the book's chapters and the year's lines for the author's cloned voice. The voice itself lives in the author's `thepilgrimage` repo on the Mac mini.

## A chapter

1. `python3 tools/voice/script.py 10 --lines` lists the chapter's lines with their numbers.
2. Write `directions/ch10.yaml`: how each passage is read and where the silence goes. Few notes, and at most five held lines.
3. `python3 tools/voice/script.py 10` writes the script and the score to `private/voice/`.
4. On the mini: `clone_tts.py --file ch10.md --direction ch10.direction.json --slug aoay-ch10`
5. Copy the manifest and clips back to `private/voice/render-ch10/`, listen to every phrase against its text, and record the wrong ones again. Name each better take in `private/voice/ch10.choices.json`.
6. `finish.py 10` joins the chosen takes and makes `private/voice/ch10.html`, where the author can hear each name and any passage.

7. `sentences.py 10` finds when each sentence begins and writes `private/voice/chapters/ch10.mp3` and `ch10.json`, which the site plays. A chapter without them has no "Hear it".

What to listen for, from chapter 10: a phrase of two or three words is the least steady. "Hushed" and "whisper" make the voice truly whisper, and "bright" or "eager" lift it until it sounds like someone else. "Quiet", "slow" and "earnest" are safe.

## The daily lines

The lines are read very slowly and very softly, one person to one listener. The mood comes from the recording the clone copies: for the lines it's the author reading the breathing instructions in their Buddha episode (`~/altar-voice/refs/breath.wav` on the mini), not the storyteller's read the book uses.

1. `directions/lines.yaml` gives each day its mood.
2. `tools/book/.venv/bin/python tools/voice/lines.py` writes the script and the score to `private/voice/`. Name some days to write only those, such as `lines.py again 01-02 03-09`.
3. On the mini: `clone_tts.py --ref ~/altar-voice/refs/breath.wav --cfg 2.6 --takes 3 --file … --direction … --slug …`, about 45 lines at a time. That Mac stops a program that takes too much memory, and a stopped batch starts again from its first line.
4. Copy the rendered folder back and run `collect.py private/voice/lines.reading.json FOLDER`. It files each take under its day in `private/voice/render-lines/`, and a day recorded again gets new numbers.
5. `hear.py` compares each take with its words. `finish_lines.py` makes `private/voice/lines/MM-DD.mp3` from the best ones, and `private/voice/lines.html`, where the author can hear the year. It names the days still to record, which includes any whose line, or whose spelling of a name, has changed since. A take named in `private/voice/lines.choices.json` wins over the one it would choose.

The site offers a recording only while the day still has the line it was made from.

What to know: a semicolon, a colon or a dash is given to the voice as "...", or it hurries past. An exclamation mark makes it shout, so it never gets one.

`tools/book/.venv/bin/python -m pytest tools/voice` runs the tests.

## What it needs

It needs PyYAML (`tools/book/.venv` has it) and a copy of `thepilgrimage` beside this repo, or its path in `PILGRIMAGE`. `names.yaml` spells the names the way the voice needs them.
