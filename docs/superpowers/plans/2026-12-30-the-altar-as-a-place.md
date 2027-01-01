# The altar as a place

**Status:** the author had the idea on 2026-12-30 ("came to me maybe in meditation"), and approved it the same day, all the masters included. All seven steps are built, tried in a headless browser on phone, tablet and desktop shapes, and on this branch. The author saw it the same day and asked for better lands, no lag, and several repairs. All of that is built too: see [After the author's first look](#after-the-authors-first-look). The author then asked for a finer table, and has approved the altars as they are now: see [After the second look](#after-the-second-look). It waits for a real phone.

## What changes

The altar stops being a page with words and buttons under it. It becomes a place that fills the screen and never scrolls. What was a menu is now things that lie on the altar, and touching one is how a visitor finds out what it does. "Almost like a childlike essence."

- **Seven places, each one screen:** the altar of five, one for each master, and the altar within. Each has its own address (`/`, `/jesus/`, `/babaji/`, `/lahiri-mahasaya/`, `/sri-yukteswar/`, `/yogananda/`, `/within/`), so it can be shared and opened with no signal.
- **It arranges itself.** The altar fits any window: a row on a wide one, two rows on an upright phone.
- **The book still scrolls.** It is for reading.

## On the altar

The rule: everything on it is something that belongs on an altar.

| Object | Touch it |
|---|---|
| A folded letter, leaning on the master who speaks today | It unfolds, with the day's line |
| A bowl of letters | The year |
| The book, open on a folding stand, with a ribbon where the reader stopped | The book |
| The mala | The 108 beads |
| A small wooden box | What the visitor saved |
| A conch | Hear today's line |
| A dark mirror | The altar within |
| A tanpura (since 2026-12-31) | The chants, to sing at the altar |
| The lamps, the flower, the incense | As before |

- **Everything is a little alive**, in one shared breath and one air. When the visitor sits still, only the breath is left. (At first one thing stirred at a time, now and then. The author expected all of them to move.)
- **The letter is the brightest invitation.** It lies there from the first moment.
- **One small button names everything.** Each object is a real link or button with a name, for a keyboard and a screen reader. Without a graphics card, the objects are icons.
- **Eleven things and no more** on the altar of five (ten until the tanpura came), the letter, the lamp, the flower and the incense among them. On a master's altar: their lamp, their letter, and what belongs to their place.

## Touching a master

The view goes in through their arch to the land behind it, and the flame goes along and lights their lamp. A swipe, an arrow key or the edge of the screen leads to the next, in the order the flame is handed down.

Each place has one thing to find, from that master's own story, with its source:

| Place | What it does |
|---|---|
| Jesus, Galilee | The lake is rough. Rest a hand on it and it goes still, until it holds the whole sky. "Peace, be still." (Mark 4:39) |
| Babaji, the Himalaya | Touch anywhere in the dark mountains, and a light answers there. "Wherever you are, whenever you call me, I shall be with you instantly." (chapter 34) |
| Lahiri Mahasaya, Benares | Hold a hand to his photograph, and it goes blank, as the plates did. Go on holding, and it lets itself be taken. (chapter 1) |
| Sri Yukteswar, the river by Serampore | Clap for the cobra. It stops, lowers its hood and slides away. (chapter 12) |
| Yogananda, Encinitas | Hold still, and the house, the trees and the sea melt into "a luminescent sea", and come back. (chapter 14) |
| You | Look into the glass and be still, and the light forms. Touch the lamp, and sit for one minute. |

What each altar already had stays: the lamp that becomes something else, the shy visitor, the stories.

## Color

Each place is seen in black and white first, like the photographs, with gold only from fire and sun. After a second color comes into it, over seven more, and stays. The portraits never change. This replaces the rule that color comes only from fire. (At first color came only to someone who sat still, and left when they moved, so most visits stayed gray.) Someone who asks for less motion gets the still scene in full color.

## How it is built

- **Three.js, for true depth.** It adds about 140 KB compressed (measured with 0.188). Nothing is a stock model: every lamp, petal and bead is made by our own code, and every land is a real photograph.
- **The window camera.** The altar stands exactly where the page's layout puts it, and the land behind it moves as a real view through a window does when the head moves. So the layout is still CSS, and everything that measures the page (carrying a flame, arati, incense, the garlands) keeps working.
- **One canvas for all seven places**, and only the place in view is drawn. On the way from one to the next, the place that is left is one still picture.
- **The pictures and garlands are drawn there too.** The page's own images show until the first drawing is ready, and give way to it. Without a graphics card they stay.
- **What the apps can share stays in `packages/core`:** what stirs when, how color comes, the storm, the answers in the mountains, the cobra, the order of the places. Each with tests.
- **An altar stands for hours,** so it draws less often when nothing moves, and less finely on a slow phone, as before.

**Measured** on this Mac at the author's screen size, 1512 by 860 at twice the density, on the built site:

| | Before | Now |
|---|---|---|
| First picture of the altar, on a first visit, in Chrome | 2,200 ms | about 1,000 ms |
| The same in Safari's engine | 3,800 ms | about 1,200 ms |
| First picture on any later visit, in Chrome | 657 ms | about 250 ms |
| Longest pause while going from place to place, on a first visit | 333 ms in Chrome, 469 ms in Safari's engine | about 100 ms |
| The same on a later visit, in Chrome | 283 ms | 17 to 50 ms |

A first visit is slower because the graphics card finishes a shader when it is first drawn, about 30 ms for each, and remembers it afterwards. So shaders are few and shared (`shareShaders` in `world/stuff.ts`), and a new one has a price.

**After the cloths, the marble and the keepsakes**, measured while the Mac was busy with other work: a first visit shows its first picture after 0.9 to 1.3 seconds in Chrome and 1.7 to 2.0 in Safari's engine. Later visits are as fast as before.

With Chrome's limit on frames taken off, the slowest altar draws 218 frames a second at that size and the fastest 323, so 120 is well within reach. (The card's own times say less: it slows its clock when it has little to do.) A screen that shows 120 itself hasn't been tried.

## Steps

1. The window camera, sky, water, stone, flame and the altar's own light.
2. The altar of five on one screen, with its country behind it, and its objects.
3. The letter.
4. Going from place to place.
5. The five places and the altar within, each with what there is to find.
6. Day pages, an altar on its side, less motion, no graphics card, no signal, a phone's battery.
7. The old scenes go. `DESIGN.md`, `PRODUCT.md` and the main spec say what is true now. A fresh review.

## After the author's first look

On 2026-12-30 the author said that the lands didn't look good at all and that the page lagged, and named several faults. What was done:

- **The lands are real photographs now.** The drawn hills and cities went. Each altar stands before a photograph of the 1890s, taken apart into what is near and far, with a live sky, water, mist, lamps and animals. `tools/lands/README.md` names them. There was no photograph of Puri or of Encinitas to use, so Sri Yukteswar has the river his ashram at Serampore stood by, and Yogananda has the same coast a little to the south.
- **Lahiri Mahasaya's picture always shows.** Blank, it looked broken. It goes blank only under a hand that is held to it.
- **The garlands are whole,** and hang in front of the pictures as flowers with depth. Their old canvas ended at the frame.
- **The picture, its frame and its garland arrive together.**
- **The smoke rises from the stick.**
- **Coming back to the five looks the same as leaving them,** and the flame comes home to light them.
- **Escape goes home** from every page.
- **It doesn't lag:** see the measurements above. Everything a place needs is made and drawn once, small and unseen, before anyone goes there.

A fresh review followed, and the ten things it found are fixed.

## After the second look

The same day the author liked the lands, and asked why the flames came out of the table, what the table was meant to be, and why not everything moved. "The table's decoration should be superb because it's an altar." What was done:

- **The flames stand on the table.** The table's height was measured from the lowest thing on it, and that included the flower laid before a master, which lies higher up. So the table rose over the lamps and the letter. A flower no longer counts.
- **Every altar is laid with a real cloth** over white marble set with gold, instead of carved stone whose petals couldn't be read. The seven cloths are photographs of real ones, each from its master's own land or near it. They hang in folds, have a fringe, and move in the air.
- **Everything moves a little.** Each thing has its own small life, and they share one breath.
- **Each master's altar has something of his own on it**, among flowers, with a clay lamp:

| Altar | What lies there | Touched | Told in |
|---|---|---|---|
| Jesus | Five loaves and two fishes in a basket | The loaves become many | Matthew 14:20 |
| Babaji | An empty earthen bowl | It heaps with food, and then fills with clear water | Chapter 34 |
| Lahiri Mahasaya | The Gita he taught from | Its leaves rise, and the verses glow | Chapter 35 |
| Sri Yukteswar | Mangoes, and a bangle of silver and lead | The bangle turns, and shines | Chapter 16 |
| Yogananda | The silver amulet | It vanishes in light, and comes back | Chapter 2 |

Another fresh review found six things, and all are fixed: a wonder touched twice jumped back to its start, one stayed forever where less motion is asked for, a cloth that didn't load took the whole place with it, and on a phone two names and a lamp lay over each other. Three more came out of looking: at noon the marble and the pale cloths burned out to white, on a wide window Benares showed where its photograph is mirrored, and on an upright phone the cobra came up behind Sri Yukteswar's picture, where nobody could see it. Now any tap on the sand brings it, beside his lamp.

## The altar dresses for the day

Offered and agreed on 2026-12-30, after the author said they love the altars. Built the same day.

| Day | Where | What it wears |
|---|---|---|
| January 5, May 10, September 30: the birthdays of Yogananda, Sri Yukteswar and Lahiri Mahasaya | His altar and the five | Yellow silk, a toran, a wreath around his picture, rows of small lamps, now and then a petal |
| July 25: Babaji's day, for his visit in 1920. Nobody knows his birthday, and the day of the visit is a tradition | The same | The same |
| Guru Purnima | Every master, and the five | The same, with a wreath for each |
| December 25 | Jesus, and the five | A Russian altar frontal of the 1700s, and holly |
| March 7, March 9, September 26: the days they passed | His altar and the five | White muslin, white jasmine, a toran and lamps |
| Every full moon | Every altar | White muslin and white jasmine |

An altar that stands open changes by itself. The slowest dressed altar draws 239 frames a second with the limit taken off. While looking at the full moon, it turned out that most lands had lost their moon above the window when they became photographs. Each has it back, whole on every shape.

## Dreamed up, not agreed yet

- **The land fills with lights as you read.** Each chapter finished lights a lamp somewhere in the country behind the altar, 48 in all. Touch one to open its chapter.
- **You never sit alone.** Each person sitting before the altar at this moment is a small lamp, far out on the water. No names, no places, no number. If nobody is there, the water is dark.
- **The first ray.** On a master's own day, the rising sun falls on their picture first, as some temples were built for.
- **Seasons that are true.** Rain on Benares in the monsoon, flowers on the Galilee hills in early spring, and every step of the ghats lit on the full moon of Kartik.
- **The phone is a window.** Tilt it and look around the altar.
- **Draw a flower.** Draw one with a finger, as a child would, and lay it before whoever you like.
