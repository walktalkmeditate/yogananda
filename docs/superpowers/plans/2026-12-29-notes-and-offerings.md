# Notes and offerings: plan

**Status:** asked for by the author on 2026-12-29. The first eight signs are drawn and wait for the author's eye. Nothing is built yet.
**Main plan:** [`2026-12-28-altar-website.md`](2026-12-28-altar-website.md). This is to be ready for the launch.

A reader writes what a sentence means to them. The note is theirs, on their device. If they choose, they offer it, the author reads it, and it stands beside the sentence for others. It's an offering left at an altar, not a comment: no likes, no replies, no counts.

## What a reader sees

- **Writing.** Saving a sentence, or a daily line, now asks “Write what it means to you”. A note can take in the next sentences too, up to six in a row. It covers whole sentences because each has a permanent address, so a note never loses its place.
- **A sign.** The first time, they pick one of the signs drawn from the book's own stories: the two kites, the silver amulet, the tiger, the stolen cauliflower. Touching a sign opens its story.
- **In the book.** Their sign stands at the end of the sentence, and touching it opens the note. A small flame there means others have left something. A sentence never has more than these two marks, however many offerings it has.
- **Offering.** “Offer it to others” asks for a name, any name, and a place if they like. It says plainly what will happen: the words, name, place and sign leave the device, the author reads them, and they may then be shown on the site and in the apps.
- **After.** The note says “Waiting to be read”, then “Others can see this”. “Take it back” removes it everywhere.
- **On a daily line,** an offering returns with the line each year.

## How it works

- **A note is part of a save.** `Saved` gets an optional note, so the Saved page and the backup file carry it. When two devices are joined, the newer note stays. Removing a save that has a note asks first.
- **The Worker checks an offering before anyone sees it:** its size (600 characters, 40 for a name or place), a real sentence address, a known sign, no links, a bot check (Turnstile, verified by the Worker), and how many have come from one address lately. The address is used for that and not kept.
- **It waits in the site's database** (D1), in a table of its own.
- **Telegram is the doorbell.** A bot sends the author the sentence, the words, the name and the sign, with two buttons: “Welcome it” and “Not this one”. The answer goes back to the Worker, which trusts it only with the bot's secret and from the author's own account. An answer can be undone. If a message can't be sent, a daily check sends it again.
- **A welcomed offering is on the site within a minute,** with no new release. The apps read the same address.
- **No accounts.** The device keeps a private key for each offering, and only that key can take it back.
- **Anyone can report an offering.** The report reaches the author with a “Take it down” button.
- **The author reads everything.** No program decides what is welcome.

## Steps

| # | Step | Done when |
|---|---|---|
| 1 | **The signs.** Eight, then about 24, each tied to the sentence where its story begins. | The author likes them, and each reads clearly at 20 pixels on both page colors. |
| 2 | **Notes.** Writing, changing, removing, on the book and the daily lines, on the Saved page and in the backup. | A note survives a reload and comes back from a backup in another browser. |
| 3 | **The Worker.** Taking in, checking, storing, the bot, welcoming, taking back, reporting. | On this Mac, a made-up offering goes the whole way, and every bad one in the tests is refused. |
| 4 | **Offerings on the page.** The form, the flame, reading, the state of one's own. | The same, in a browser, on a phone-sized window, by keyboard and with a screen reader. |
| 5 | **With the real bot,** before the launch. | The author has welcomed one and turned one down from their own phone. |

## Needed from the author

- A Telegram bot, made with Telegram's BotFather. Its secret goes straight into Cloudflare and never into this repo. (Step 5)
- A Turnstile widget for yogananda.app, in the author's Cloudflare account. (Step 5)
- A yes before anything is put online. (Step 5)
- For the lawyer's list: the sentence that asks a reader's permission to show their words on the site and in the apps, and the youngest age to accept. (Before launch)

## Risks

- **Reading takes the author's time.** If too many come, the site can say “Offerings are resting” and take no new ones, and notes go on working.
- **People may write about pain.** The page shouldn't pretend that someone will answer. A line under the form says that the author reads these but can't reply.
- **Turnstile is made for web pages.** The apps will need their own check, decided when they are built.
