# The altar as a place

**Status:** the author had the idea on 2026-12-30 ("came to me maybe in meditation"), and approved it the same day, all the masters included. All seven steps are built, tried in a headless browser on phone, tablet and desktop shapes, and on this branch. It waits for a real phone, and for the author's eye.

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
| The lamps, the flower, the incense | As before |

- **One thing stirs at a time**, now and then, and things not yet touched stir more often. When the visitor sits still, nothing stirs.
- **The letter is the brightest invitation.** It lies there from the first moment.
- **One small button names everything.** Each object is a real link or button with a name, for a keyboard and a screen reader. Without a graphics card, the objects are icons.
- **Ten things and no more** on the altar of five, the letter, the lamp, the flower and the incense among them. On a master's altar: their lamp, their letter, and what belongs to their place.

## Touching a master

The view goes in through their arch to the land behind it, and the flame goes along and lights their lamp. A swipe, an arrow key or the edge of the screen leads to the next, in the order the flame is handed down.

Each place has one thing to find, from that master's own story, with its source:

| Place | What it does |
|---|---|
| Jesus, Galilee | The lake is rough. Rest a hand on it and it goes still, until it holds the whole sky. "Peace, be still." (Mark 4:39) |
| Babaji, the Himalaya | Touch anywhere in the dark mountains, and a light answers there. "Wherever you are, whenever you call me, I shall be with you instantly." (chapter 34) |
| Lahiri Mahasaya, Benares | The photograph stays blank until the visitor asks, with hands held to it. (chapter 1) |
| Sri Yukteswar, Puri | Clap for the cobra. It stops, lowers its hood and slides away. (chapter 12) |
| Yogananda, Encinitas | Hold still, and the house, the trees and the sea melt into "a luminescent sea", and come back. (chapter 14) |
| You | Look into the glass and be still, and the light forms. Touch the lamp, and sit for one minute. |

What each altar already had stays: the lamp that becomes something else, the shy visitor, the stories.

## Color

The world starts in black and white, like the photographs, with gold only from fire and sun. As the visitor sits still, color comes into it slowly. When they move, it leaves slowly. The portraits never change. This replaces the rule that color comes only from fire. Someone who asks for less motion gets the still scene in full color.

## How it is built

- **Three.js, for true depth.** It adds about 140 KB compressed (measured with 0.188). Nothing is a stock model: every hill, boat and bead is made by our own code.
- **The window camera.** The altar stands exactly where the page's layout puts it, and the land behind it moves as a real view through a window does when the head moves. So the layout is still CSS, and everything that measures the page (carrying a flame, arati, incense, the garlands) keeps working.
- **One canvas for all seven places**, and only the place in view is drawn.
- **What the apps can share stays in `packages/core`:** what stirs when, how color comes, the storm, the answers in the mountains, the cobra, the order of the places. Each with tests.
- **An altar stands for hours,** so it draws less often when nothing moves, and less finely on a slow phone, as before.

**Measured** on this Mac at a phone's size, 786 by 1704: 58 pictures a second, about 2 ms of the graphics card's time for each, and at most half a million triangles. The site's code is about 200 KB compressed, and all seven places open with no signal from 3.9 MB kept on the device.

## Steps

1. The window camera, sky, water, stone, flame and the altar's own light.
2. The altar of five on one screen, with its country behind it, and its objects.
3. The letter.
4. Going from place to place.
5. The five places and the altar within, each with what there is to find.
6. Day pages, an altar on its side, less motion, no graphics card, no signal, a phone's battery.
7. The old scenes go. `DESIGN.md`, `PRODUCT.md` and the main spec say what is true now. A fresh review.

## Dreamed up, not agreed yet

- **The land fills with lights as you read.** Each chapter finished lights a lamp somewhere in the country behind the altar, 48 in all. Touch one to open its chapter.
- **You never sit alone.** Each person sitting before the altar at this moment is a small lamp, far out on the water. No names, no places, no number. If nobody is there, the water is dark.
- **The first ray.** On a master's own day, the rising sun falls on their picture first, as some temples were built for.
- **Seasons that are true.** Rain on Benares in the monsoon, flowers on the Galilee hills in early spring, and every step of the ghats lit on the full moon of Kartik.
- **The phone is a window.** Tilt it and look around the altar.
- **Draw a flower.** Draw one with a finger, as a child would, and lay it before whoever you like.
