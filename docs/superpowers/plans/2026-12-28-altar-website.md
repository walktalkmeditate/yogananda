# The altar website: plan

**Status:** approved 2026-12-28. Steps 1 to 3 done; the author approved the look on 2026-12-28. Step 4 is built and waits for a real phone. Step 5 done: the author picked the 366 and each has its date. Step 6 is built: hear, save and share a line, a page and a card for every day, the year as lamps on the steps to the river, and the saved lines. It waits for the last recordings.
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
| 8 | **Launch.** | The lawyer has answered, the author has said go, and the live short links are tested. |

**Alongside, from step 3: the voice.** The author has picked: the untrained clone, directed line by line. Chapter 10 is directed and rendered, 22 minutes, and waits for the author's ear, the names above all. All 366 lines are being recorded too, softly, and the altar gets a way to hear them in step 6. The full book is rendered only after that and after the lawyer has answered.

**After launch:** the iOS and Android apps, with their own plan. The bedside altar goes there.

## Before step 2 picks page names

List the short links in the live database, so no page takes a name that's already in use. The current Cloudflare connection can't read that database (HTTP 403), so this needs the author's `wrangler` login.

## Needed from the author

- A recording of the names, read in sentences. The script comes from the pronunciation list. (Voice)
- *The Holy Science* as printed in 1920. Every scan found online is a later, edited edition. Crystal Clarity, Ananda's publisher, reissued the 1920 text in December 2026. Sri Yukteswar has enough lines without it. (Later)
- Premananda's *Sayings of Shyamacharan Lahiri*, $8–10, to read its copyright page. (Step 5)
- A lawyer to review the sources. Worth starting now: it's the one step we can't speed up. (Step 8)
- Ananda's written permission to use its altar portraits of Babaji, Lahiri Mahasaya, Sri Yukteswar and Yogananda. Jesus's is a detail of an 1889 painting and is clear. (Step 8)
- A backup of the `private/` folder. It exists only on this Mac.

## Risks

- **Babaji, Lahiri Mahasaya and Sri Yukteswar depend on the 1946 book.** There turned out to be enough lines, 26, 45 and 88 of them, but every one is from it, and so are 45 of Yogananda's. Those 204 lines wait in `private/lines/`, out of the public repo, until the lawyer has answered.
- **Heavy backgrounds on old phones.** So far measured only on the Mac, at phone and desktop sizes. The iPhone SE comes next.
- **The scenes may need redrawing for the apps.** The light and timing values are shared; the drawing code may not be.
