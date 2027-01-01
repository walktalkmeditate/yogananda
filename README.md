# yogananda.app

An altar of five masters with a line for every day of the year, and *Autobiography of a Yogi* to read and hear.

The website comes first, then the iOS and Android apps. No accounts: whatever you save stays on your device.

- Design: [`docs/superpowers/specs/2026-12-28-altar-and-book-design.md`](docs/superpowers/specs/2026-12-28-altar-and-book-design.md)
- Plan: [`docs/superpowers/plans/2026-12-28-altar-website.md`](docs/superpowers/plans/2026-12-28-altar-website.md)

## Run it

```sh
npm install
npm run dev            # the site alone, at localhost:4321
npm run preview -w @yogananda/web   # the site with its recordings and offerings, at localhost:8787
npm test && npm run typecheck
npm run content        # check every line against its source
npm run pick           # choose the year's lines, at localhost:8790
```

Add `?look` to the address to drag through the day, `?hour=19` to see one hour, `?day=09-26` to see a special night, `?color=1` to see it in color at once, or `?still` to see what comes to a place when its visitor is still, without waiting. The lamps on the altar of five wait each morning for a touch; `?lit` finds them burning.

The build needs a few things that aren't in this repo, all in a local `private/` folder: the book's text, which `npm run book` makes (see [`tools/book`](tools/book/README.md)), the photographs in `private/photos/`, and the altars as they are photographed for sharing in `private/cards/`, which [`tools/cards`](tools/cards/take.mjs) makes. The lines' recordings are there too, in `private/voice/lines/` (see [`tools/voice`](tools/voice/README.md)); a line without one can't be heard, only read. A chapter's recording is in `private/voice/chapters/`. Lines from a source still under review also wait there, in `private/lines/`, so a copy of this repo alone has 162 of the 366.

Not affiliated with or endorsed by Self-Realization Fellowship.

## License

The code is under the [MIT license](LICENSE). Quoted lines belong to their sources, listed in `content/sources.yaml`.
