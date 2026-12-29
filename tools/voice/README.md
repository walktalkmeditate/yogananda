# The voice

Prepares a chapter for the author's cloned voice. The voice itself lives in the author's `thepilgrimage` repo on the Mac mini.

1. `python3 tools/voice/script.py 10 --lines` lists the chapter's lines with their numbers.
2. Write `directions/ch10.yaml`: how each passage is read and where the silence goes. Few notes, and at most five held lines.
3. `python3 tools/voice/script.py 10` writes the script and the score to `private/voice/`.
4. On the mini: `clone_tts.py --file ch10.md --direction ch10.direction.json --slug aoay-ch10`
5. Copy the manifest and clips back to `private/voice/render-ch10/`, listen to every phrase against its text, and record the wrong ones again. Name each better take in `private/voice/ch10.choices.json`.
6. `finish.py 10` joins the chosen takes and makes `private/voice/ch10.html`, where the author can hear each name and any passage.

What to listen for, from chapter 10: a phrase of two or three words is the least steady. "Hushed" and "whisper" make the voice truly whisper, and "bright" or "eager" lift it until it sounds like someone else. "Quiet", "slow" and "earnest" are safe.

It needs PyYAML (`tools/book/.venv` has it) and a copy of `thepilgrimage` beside this repo, or its path in `PILGRIMAGE`. `names.yaml` spells the names the way the voice needs them.
