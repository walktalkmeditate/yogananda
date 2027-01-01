# Notes and offerings: plan

**Status:** approved by the author on 2026-12-29. Step 1 is done: the author approved all 108 signs on 2026-12-31. Steps 2 to 4, the notes, the Worker and offerings on the page, are built, and tried on this Mac with a stand-in for Telegram and Cloudflare's test keys. Step 5 is half done: the bot, the five values and the table have been in Cloudflare since 2026-12-31. The rest waits for the site to be published.
**Main plan:** [`2026-12-28-altar-website.md`](2026-12-28-altar-website.md). This is to be ready for the launch.

A reader writes what a sentence means to them. The note is theirs, on their device. If they choose, they offer it, the author reads it, and it stands beside the sentence for others. It's an offering left at an altar, not a comment: no likes, no replies, no counts.

## What a reader sees

- **Writing.** Once a sentence or a daily line is saved, a pen appears beside the ribbon: “Write what it means to you”. What is written is kept while it is written. A note can take in the next sentences too, up to six in a row. It covers whole sentences because each has a permanent address, so a note never loses its place.
- **A sign.** The first time, they pick one of 108 signs, the beads of a mala that they turn with a finger: 96 from the book's own stories, in its order, and 12 from the Gospels. The guru bead is a plain flame, for anyone who would rather not choose. Touching a sign opens its story.
- **A note opens on a sheet,** the same one on the altars, in the book and on the Saved page. The last sign chosen is there for the next note.
- **In the book.** Their sign stands at the end of the sentence, and touching it opens the note. A small pair of flames there means others have left something. A sentence never has more than these two marks, however many offerings it has. On an altar the flames stand after the day's line.
- **Offering.** “Offer it to others” shows the note as others will read it, and asks only what to call them. Any name will do. It doesn't ask for a real name, a place, an age or an email. One line over the button says that the keeper of the site reads it first and can't write back, and that others will then be able to read it, here and in the apps. The site says “keeper”, because on a page of the *Autobiography* “the author” would be Yogananda.
- **After.** The note says “Waiting to be read”, then “Others can see this”, or that it was read and isn't shown. “Take it back” removes it everywhere. A note that was offered has to be taken back before it can be removed, because only its device has the key. If the words change, the note says so and can be offered again.
- **On a daily line,** an offering returns with the line each year.

## How it works

- **A note is part of a save.** `Saved` gets an optional note, so the Saved page and the backup file carry it. When two devices are joined, the newer note stays. Removing a save that has a note asks first.
- **The Worker checks an offering before anyone sees it:** its size (600 characters, 40 for a name), a real sentence address, a known sign, no links, a bot check (Turnstile, verified by the Worker), and how many have come from one address in the last minute. Cloudflare counts that, and the site never keeps the address. Cloudflare's own request logs are off for the same reason.
- **It waits in the site's database** (D1), in a table of its own.
- **Telegram is the doorbell.** A bot sends the author the sentence, the words, the name and the sign, with two buttons: “Welcome it” and “Not this one”. The answer goes back to the Worker, which trusts it only with the bot's secret and from the author's own account. An answer can be undone. If a message can't be sent, a daily check sends it again.
- **An answer is only for the words that were read.** An offering sent again with other words takes the place of the first and waits again, and the buttons on the older message stop working.
- **A welcomed offering is on the site within a minute,** with no new release. The apps read the same address.
- **No accounts.** The device keeps a private key for each offering, and only that key can take it back.
- **Anyone can report an offering.** The report reaches the author with a “Take it down” button.
- **The author reads everything.** No program decides what is welcome.

## Steps

| # | Step | Done when |
|---|---|---|
| 1 | **The signs.** 108 of them, each tied to the sentence where its story is. | The author likes them, and each reads clearly at 20 pixels on both page colors. |
| 2 | **Notes.** Writing, changing, removing, on the book and the daily lines, on the Saved page and in the backup. | A note survives a reload and comes back from a backup in another browser. |
| 3 | **The Worker.** Taking in, checking, storing, the bot, welcoming, taking back, reporting. | On this Mac, a made-up offering goes the whole way, and every bad one in the tests is refused. |
| 4 | **Offerings on the page.** The form, the flame, reading, the state of one's own. | The same, in a browser, on a phone-sized window, by keyboard and with a screen reader. |
| 5 | **With the real bot,** before the launch. | The author has welcomed one and turned one down from their own phone. |

## Needed from the author

- A yes before anything is put online. (Step 5)

## Turning it on (step 5)

The site takes no offerings until these five are set, and says “Offerings are resting”. The pages ask for offerings either way, so the table is made before the first deploy.

In Telegram, open @BotFather and send `/newbot`, or use a bot you have. A bot can tell only one program which button was pressed, so if anything else listens to it, the setup says so, changes nothing and stops. Then, in a terminal, `npm run offerings:open` does the rest: it asks for the bot's token without showing it, finds your number when you press Start, makes the Turnstile widget, sets the five values in Cloudflare, makes the table and tells Telegram where to send your answers. It publishes nothing. If Cloudflare needs a new sign-in for Turnstile, a browser window opens.

The five are `TURNSTILE_SITEKEY`, `TURNSTILE_SECRET`, `TELEGRAM_TOKEN`, `TELEGRAM_SECRET` (made up on the spot, and given to Telegram as the webhook's `secret_token`) and `TELEGRAM_AUTHOR`.

Then look at one error line in Cloudflare's logs. If it has a visitor's address in it, turn the logs off altogether, because Cloudflare's documentation doesn't say.

An offering that is taken back is gone from the site and its database, but the message in the author's Telegram stays. The page says so.

## Risks

- **Reading takes the author's time.** If too many come, the site can say “Offerings are resting” and take no new ones, and notes go on working. If somebody floods it, this turns down everything that waits: `npx wrangler d1 execute yogananda-db --remote --command "UPDATE offerings SET state = 'declined' WHERE state = 'waiting'"`.
- **People may write about pain.** The page shouldn't pretend that someone will answer. A line under the form says that the author reads these but can't reply.
- **Turnstile is made for web pages.** The apps will need their own check, decided when they are built.
