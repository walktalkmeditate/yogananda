# The signs

Draws the 108 signs that readers choose from, like the beads of a mala: 96 from stories in the *Autobiography* and 12 from the Gospels.

- `drawings/` holds the drawings, in one color, like Indian block prints: solid shapes, with the details carved out. `kit.mjs` is what they are drawn with.
- `node tools/signs/make.mjs` writes them to `content/signs/`.
- `content/signs.yaml` gives each its name, its story in our own words, and the sentence or the day it opens. `npm run content` checks that every sign has all of these, and that any words in quotation marks are really in the book.

A note keeps only a sign's id, so an id never changes once the site is open.
