<p align="center">
  <a href="https://yogananda.app/book/">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="brand/readme/pillar-still.webp">
      <img src="brand/readme/pillar.webp" width="100%" alt="A stone pillar of 48 lamps stands in still water at night. A light climbs it, lamp after lamp is lit, and sparks gather into an amulet, prayer beads, a bangle, a flute, a conch, a spinning wheel and a lotus. At the top a blue star opens.">
    </picture>
  </a>
</p>

<h1 align="center">yogananda.app</h1>

<p align="center">
  An altar of five masters, a line for every day of the year,<br>
  and the whole <em>Autobiography of a Yogi</em> to read and to hear.
</p>

<p align="center">
  <a href="https://yogananda.app"><b>Open the altar</b></a> &nbsp;&nbsp;
  <a href="https://yogananda.app/book/">Read the book</a> &nbsp;&nbsp;
  <a href="https://yogananda.app/book/map/">See where it happens</a> &nbsp;&nbsp;
  <a href="https://yogananda.app/about/">About it</a>
</p>

Jesus, Babaji, Lahiri Mahasaya, Sri Yukteswar and Yogananda stand on one altar, each before a real photograph of his own country. You light the lamps, and the day's line is waiting in a sealed letter. It's free. There are no accounts, no ads and no streaks, and what you save stays on your device.

<table>
  <tr>
    <td width="50%"><a href="https://yogananda.app/book/map/"><img src="brand/readme/map.webp" alt="India at night from above, with a lamp in each place of the book and threads of light between them"></a><br><b>The map.</b> India at night, with a lamp in each of the book's 31 places. Finish a chapter, and the lamp of its place is lit.</td>
    <td width="50%"><a href="https://yogananda.app/within/"><img src="brand/readme/within.webp" alt="An altar under the stars with a golden ring around a blue field and a white star"></a><br><b>The altar within.</b> No picture, only dark glass. Be still for one minute, and a light forms.</td>
  </tr>
  <tr>
    <td><a href="https://yogananda.app/mala/"><img src="brand/readme/mala.webp" alt="Dark wooden beads on a string in the light of one clay lamp"></a><br><b>The mala.</b> 108 beads to tell with one thumb. Each is carved with a sign out of a story, and nothing counts them but you.</td>
    <td><a href="https://yogananda.app/year/"><img src="brand/readme/year.webp" alt="Stone steps down to a river, with a row of small lamps for each month"></a><br><b>The year.</b> Steps down to the river, with a lamp for every day and a line behind each one.</td>
  </tr>
</table>

Touch the incense, and it times your meditation, with bells if you like. Each time you sit leaves an arc in a sky of your own, as long as the real stars turned while you sat, and a year of them is a galaxy.

Then there is the listening room, where each chapter is heard in the place it happens, under the sky of its own hour. There are 65 chants, played note for note from their songbook. And there are a few things on the altars that we'd rather not tell you about.

## What it holds itself to

- **Nothing is made up.** Every line is checked against the book it comes from, word by word, and the build stops if one is off. Places are real photographs, mostly from the 1890s. Whatever is only legend says so.
- **Nothing asks for attention.** No reminders, badges, counts or sounds that nobody asked for. Around someone who sits still, only the breath is left.
- **What's yours stays on your device** unless you send it. Visits are counted without cookies: which page was opened, but never which sentence, or what someone saves, writes or finishes.
- **It opens with no signal.** One visit is enough to take the altar along on a flight or a pilgrimage.

[`PRODUCT.md`](PRODUCT.md) says who it is for, and [`DESIGN.md`](DESIGN.md) how it looks and why.

## How it is built

[Astro](https://astro.build) makes the pages, [Three.js](https://threejs.org) draws the altars, and one small [Cloudflare Worker](https://developers.cloudflare.com/workers/) sends the recordings and takes the notes that readers offer. The website comes first, then the iOS and Android apps, so whatever both will need is kept apart from the pages.

| Where | What |
| --- | --- |
| [`packages/core`](packages/core) | What the site and the apps share: the flame, the moon, the days that are kept, a reader's place, backups. No page, no browser. |
| [`packages/content`](packages/content) | Loads everything in [`content/`](content) and checks it against its sources. |
| [`content/`](content) | The lines, the stories, the 108 signs, the scenes of each chapter and the way of the book across India, all as plain files. |
| [`apps/web`](apps/web) | The website, its Worker and its offline keeper. |
| [`tools/`](tools) | What makes the rest: [the lands](tools/lands/README.md) out of old photographs, [the map](tools/india/README.md) out of the heights of the earth, [the chants](tools/chants/README.md) out of printed notes, [the signs](tools/signs/README.md) and [the cards](tools/cards). |
| [`docs/`](docs/superpowers) | The designs and plans, with the decisions and the mistakes left in. |

A few places to start reading, if you like this kind of thing:

- [`apps/web/src/pillar`](apps/web/src/pillar): the pillar at the top of this page, and the 5,000 sparks that know how to become a conch.
- [`apps/web/src/world`](apps/web/src/world): photographs taken apart into sheets, with live water, mist, lamps and silk among them.
- [`packages/core/src/scenes.ts`](packages/core/src/scenes.ts): how a chapter's places, hours and faces follow a voice.
- [`packages/content/src/check.ts`](packages/content/src/check.ts): the 366 lines and everything else, held to their sources.

## Run it

```sh
npm install
npm test               # about 900 tests, and none of them needs the network
npm run typecheck

# These need the private folder
npm run content        # check every line against its source
npm run dev            # the site, at localhost:4321
npm run preview -w @yogananda/web   # the site with its recordings and offerings, at localhost:8787
```

The tests run from a fresh copy. The pages need a few things that aren't ours to give away, and those live in a `private/` folder that isn't in this repository: the book's text, which `npm run book` makes (see [`tools/book`](tools/book/README.md)), the altar portraits, the recordings, and 204 of the 366 lines, which come from the book.

On an altar, `?hour=19` shows one hour of the day, `?day=12-25` a day that is kept, `?lit` finds the lamps burning, and `?look` lets you drag through a whole day.

Found a line that isn't quoted exactly, a name said wrong, or a page that doesn't work on your phone? Please [open an issue](https://github.com/walktalkmeditate/yogananda/issues).

## Who walks beside it

- **[Saints & Sages](https://walktalkmeditate.com)**: the masters of every tradition, in their own words. [Babaji](https://walktalkmeditate.com/saints-and-sages/babaji), [Lahiri Mahasaya](https://walktalkmeditate.com/saints-and-sages/lahiri-mahasaya), [Sri Yukteswar](https://walktalkmeditate.com/saints-and-sages/sri-yukteswar) and [Yogananda](https://walktalkmeditate.com/saints-and-sages/yogananda) are there too.
- **[walk · talk · meditate](https://walktalkmeditate.org)**: a pilgrimage that begins at your own door, alone or with a friend.
- **[Pilgrim](https://pilgrimapp.org)**: a quiet app to walk with, for iPhone and Android.

## License

The code is under the [MIT license](LICENSE). Take it, and build an altar of your own. Quoted lines belong to their sources, listed in [`content/sources.yaml`](content/sources.yaml). The photographs and cloths come from the Library of Congress and the Cleveland Museum of Art, with thanks.

This is its own work. It isn't affiliated with or endorsed by Self-Realization Fellowship.
