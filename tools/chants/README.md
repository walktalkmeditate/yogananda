# The chants

Plays chants from the printed notes of *Ananda Chants*, on recorded instruments. The book, the scores made from it and the sound are private: they live in `private/chants/`.

`PY` is `tools/chants/.venv/bin/python` (`uv venv .venv && uv pip install --python .venv/bin/python numpy scipy soundfile pymupdf pyyaml pytest`). It also needs `ffmpeg`.

1. `sheet.py` reads a page of the book: every note's pitch and length, the bars, ties and chords.
2. A chant's score is `private/chants/scores/ID.yaml`: its lines, each with words, notes and chords (`score.py` says how they are written), the length of a beat, and which lines are sung in each stage. `order.yaml` says which chants there are, and `content/chants.yaml` how the site groups them. Another list beside it, such as `rest.yaml`, can be given to `check_scores.py` and `make.py` in place of the folder. `draft.py BOOK.pdf PAGE...` drafts a chant's lines from its pages, for a person to check. A chant that the book gives no chords has open ones, such as `[C5]`: only the root and the fifth.
3. `PY check_scores.py BOOK.pdf SCORES` lays every line against its page. What it still lists should be only ties and rests written as one long note, triplets, and small notes the page leaves open.
4. `PY samples.py private/chants/samples` fetches the instruments (all CC0).
5. `PY make.py SCORES SAMPLES private/chants/made [ID...]` plays them. `ID.mp3` is the chant, `ID.behind.mp3` the same for playing quietly behind the book, and `ID.json` has when each word is sung.

`PY notes.py private/chants/samples apps/web/src/sound/notes` cuts the few notes of the same instruments with which the site plays the songs of somebody's sittings (`apps/web/src/sound/played.ts`), and their drone. Those are in the repo.

A chant goes inward in three stages (`perform.py`): together, softer, and within, where the tune is silent and only the words go by. `timed` in a score keeps a player's own timing.

The length of a beat was measured from devotees' recordings, not guessed: they sing faster than the notes look.

`PY -m pytest tools/chants`
