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

Each download must match its `.sha256` file. Gutenberg edits its files in place, so keep a backup of `private/`.

To fix a badly split sentence, add a YAML file to `overrides/`, naming the sentence by the hash shown in the review files:

```yaml
- action: split
  unit: 4ba51c1e7ed12c98
  at: 42
- action: merge
  units: [aaaaaaaaaaaaaaaa, bbbbbbbbbbbbbbbb]
```

An override that no longer matches a sentence stops the build. It also renumbers the later sentences in its block, so finish these before launch. After launch, saved sentences point at the ids, and a change needs a map from old ids to new ones.
