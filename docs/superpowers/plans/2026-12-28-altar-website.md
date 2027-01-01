# The altar website: plan

**Status:** approved 2026-12-28. Steps 1 to 3 done; the author approved the look on 2026-12-28. Step 4 is built and waits for a real phone. Step 5 done: the author picked the 366 and each has its date. Step 6 done 2026-12-29: every day has a page, a card and a voice, and the author has approved the voice, very slow and very soft. Step 7 is built 2026-12-29: all 48 chapters to read, a voice for chapters 1 to 39, and more as they are recorded, saving, the saints' lamps and the backup file. It waits for a real phone too.
**Design:** [`../specs/2026-12-28-altar-and-book-design.md`](../specs/2026-12-28-altar-and-book-design.md)

| # | Step | Done when |
|---|---|---|
| 1 | **Clear the repo** | The repo holds only this design, the plan, a README and a `.gitignore`, on a new history. |
| 2 | **Foundation.** Workspace, `packages/core`, the content format and its checks, an Astro site, the short-link worker brought back. | The build rejects a misquoted line, a source without a basis and a missing date. A local run serves a page and still redirects a short link and a `/d/` link. |
| 3 | **Look test.** One master, Lahiri Mahasaya at Benares, at full quality on phone and desktop. | The author approves the look. Nothing else is drawn before that. |
| 4 | **Seven altars.** All five on one altar, each alone in a shrine, and the last one of dark glass. The other four worlds, the flame passed between them, the flame the visitor carries and what it becomes at each altar, offering the light, the hidden stories, the developing photograph, the special nights, the one minute, reduced motion. | All seven run smoothly on a real phone. |
| 5 | **The lines.** Gather about 450 candidates from the approved sources, each checked against its text. The author picks at `npm run pick`. | The author has picked 366. |
| 6 | **The altar site.** Today's line, read or heard, day pages with share cards, the year, saving. | Every date has a page and a voice, and saves survive a reload. |
| 7 | **The book.** Reader, sentence saving, lamps, the backup file. A last read through the sentence splits, then their ids are frozen. | A daily line opens the book at its sentence. A backup restores in another browser. |
| 8 | **Launch.** | The author has said go, and the old short links are gone. The book and the four altar portraits were cleared by the author on 2026-12-29. |

**Alongside, from step 3: the voice.** The author has picked: the untrained clone, directed line by line. All 366 lines are recorded, softly, 54 minutes in all, and approved on 2026-12-29. The same day the author heard chapter 10 in the storyteller's voice, corrected five names, and asked for the whole book in the quiet voice of the lines, with a choice of speeds. So chapter 10 is recorded again that way, 30.6 minutes, with the names matched to how the author says them in their own episodes, and waits for the author's ear. The author has heard it and cleared the book on 2026-12-29, so the other 47 chapters are being recorded the same way: about 21 hours, two and a half days of the Mac mini's time. All 48 are directed (2026-12-29), and the mini has every phrase. `tools/voice/standing.py` says how far it is. Chapters 1 to 12 were finished by the next afternoon, six hours of sound. The author corrected four names in chapter 1, and since then every take is also chosen by how its names sound: the wrong sounds in each name are counted, and a phrase whose takes all get one wrong is recorded again. The sound lives beside the site's files, about 640 MB at 64 kbps. Cloudflare takes no file over 25 MiB, and chapter 12 is longer than that, so the build cuts each chapter into pieces of 2 MiB and `worker/pieces.ts` sends them as one file, or only the part a player asks for. That is simpler than R2, which would need a bucket, an upload beside every deploy, and a second place for the sound to be out of date.

**Also before launch: notes and offerings,** with [their own plan](2026-12-29-notes-and-offerings.md). A reader writes what a sentence means to them, and may offer it to others.

**The altar as a place,** with [its own plan](2026-12-30-the-altar-as-a-place.md): since 2026-12-30 the altar is one screen with things to touch, and each master has a place of his own. It replaced the scrolling page and the drawn scenes of steps 3 and 4.

**And the altar you carry,** also with [its own plan](2026-12-29-the-altar-you-carry.md), once the author has said yes to it: the phone, turned sideways, is an altar.

**What others see of it** (2026-12-30, asked for by the author): every page has its own title, description and card, says what it is about in the words of schema.org, and is in `/sitemap.xml`. `/saved/` and `/no-signal/` are kept out of search engines. Tests hold the words to the length Google shows, and no two pages share any. The icon is new too, and the author approved it on 2026-12-31: `brand/icon/README.md`. After launch, the author gives Google the sitemap in Search Console. Google takes days to weeks to show a new icon.

**After launch:** the iOS and Android apps, with their own plan. The bedside altar goes there.

## The old short links

The address used to serve eleven short links, and `/d/` links to Temple of Joy. The author said on 2026-12-31 that all of them can go. Their code is gone from the Worker, and an old address now gets the page for one that isn't there. The live table goes after the new site is up, because the old Worker reads it until then.

## Launch day

The author says go first. Then, in this order:

1. `npm run content:release` says 0 problems, and every test passes.
2. Merge the pull request. Run `npx wrangler d1 migrations apply yogananda-db --remote` in `apps/web` for `0003`, which the old Worker doesn't notice.
3. `npm run deploy -w @yogananda/web`.
4. Drop the table of old links: add the migration `0004`, which is only `DROP TABLE short_links;`, and run `npx wrangler d1 migrations apply yogananda-db --remote` in `apps/web`. It isn't there yet on purpose. `npm run offerings:open` applies whatever waits, and the old Worker would break without the table.
5. Delete the secrets `UMAMI_HOST` and `UMAMI_WEBSITE_ID`. They belonged to the old links. The site's own count is in its pages.
6. Look at the live site: an altar, a day, a chapter heard from the middle, the map, an address that isn't there, and the altar with no signal.
7. The author tries it on a real phone. They decided on 2026-12-31 to do that once it is live.
8. The author welcomes one real offering and turns one down. The bot's secrets are set already, so offerings are open from the first minute.
9. Look at one error line in Cloudflare, and see that it holds no visitor's address.
10. The author gives Google `/sitemap.xml` in Search Console.

## Needed from the author

- A recording of the names that the author's own episodes don't have, once every chapter's names are listed. (Voice)
- *The Holy Science* as printed in 1920. Every scan found online is a later, edited edition. Crystal Clarity, Ananda's publisher, reissued the 1920 text in December 2026. Sri Yukteswar has enough lines without it. (Later)
- Premananda's *Sayings of Shyamacharan Lahiri*, $8–10, to read its copyright page. (Step 5)
- A backup of the `private/` folder. It exists only on this Mac.

## Risks

- **Babaji, Lahiri Mahasaya and Sri Yukteswar depend on the 1946 book.** There turned out to be enough lines, 26, 45 and 88 of them, but every one is from it, and so are 45 of Yogananda's. Those 204 lines stay in `private/lines/` with the book's text. The author cleared the book on 2026-12-29.
- **Heavy backgrounds on old phones.** So far measured only on the Mac, at phone and desktop sizes. The iPhone SE comes next.
- **The scenes may need redrawing for the apps.** The light and timing values are shared; the drawing code may not be.
