# Book splitter

Turns the 1946 *Autobiography of a Yogi* (Project Gutenberg 7452) into sentences with permanent ids, such as `aoay.1946.ch35.b22.u1`: chapter 35, block 22, sentence 1.

```sh
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e '.[dev]'
.venv/bin/book                 # or "npm run book" from the repo root
.venv/bin/python -m pytest
```

It reads `private/book/pg7452.html`, downloading it the first time, and writes `private/book/aoay-1946.json` and one review file per chapter. Nothing in `private/` is published.

It does the same for the four Gospels of the King James Bible (Project Gutenberg 10), as `private/book/kjv.json`, with ids such as `kjv.john.21.12`.

It also reads three old printings from their page scans (*Songs of the Soul* 1923, *The Science of Religion* 1925, *Whispers from Eternity* 1929), listed in `scans.yaml`. A page is one passage, named by the number printed on it, such as `songs.1923.p51`. The scans are from the Internet Archive (`songsofsoul00swam`, `scienceofreligioyoga`, `whispersfrometernityyogananda`), and each page's text sits in `private/sources/<folder>/ocr/<page>.txt`, made once with:

```sh
pdftoppm -r 300 -gray -png -singlefile -f 14 -l 14 book.pdf ocr/014 && tesseract ocr/014.png ocr/014 --psm 4
```

Where the machine misread a word, look at the page and add the correction under `fixes`. A fix that no longer finds its words stops the build.

Each download must match its `.sha256` file. Gutenberg edits its files in place, so keep a backup of `private/`.

Gutenberg's typing lost some of the page: it writes a dash as a hyphen, breaks words, turns a few quotation marks around and drops some capitals. `src/book/mend.py` repairs that. Only a reader can tell a dash from a hyphen, so the dashes are listed in `mended.yaml`, and one that is no longer in the book stops the build.

To fix a badly split sentence, add a YAML file to `overrides/`, naming the sentence by the hash shown in the review files:

```yaml
- action: split
  unit: 4ba51c1e7ed12c98
  at: 42
- action: merge
  units: [aaaaaaaaaaaaaaaa, bbbbbbbbbbbbbbbb]
```

An override that no longer matches a sentence stops the build. It also renumbers the later sentences in its block.

The sentences are frozen: `aoay-1946.frozen` holds their fingerprint, and a build whose sentences differ stops. Saved sentences and the daily lines point at the ids. Before launch, a change needs a new fingerprint and the lines moved with it. After launch, it also needs a map from old ids to new ones.
