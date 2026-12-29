---
name: yogananda.app
description: An altar of five masters, and the book, found by the light of a lamp
colors:
  night: "#141413"
  page: "#161514"
  stone-ink: "#e4e1da"
  stone-ink-quiet: "#a9a69f"
  reading-ink: "#cfcac0"
  reading-ink-lit: "#fff0d2"
  rule: "#3a3733"
  underline-quiet: "#6f6c66"
  flame: "#f2a24a"
  day-ground: "#e9e7e2"
  day-ink: "#2c2a27"
  day-ink-quiet: "#5d5952"
  day-flame: "#a34e0c"
typography:
  display:
    fontFamily: "Eczar Variable, Georgia, serif"
    fontSize: "clamp(2rem, 1.4rem + 2.6vw, 3.25rem)"
    fontWeight: 500
    lineHeight: 1.15
  line:
    fontFamily: "Eczar Variable, Georgia, serif"
    fontSize: "clamp(1.35rem, 1rem + 1.45vw, 2.3rem)"
    fontWeight: 400
    lineHeight: 1.28
  reading:
    fontFamily: "Vollkorn Variable, Georgia, serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.62
  body:
    fontFamily: "Eczar Variable, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  arch: "50% 50% 0 0 / 39.286% 39.286% 0 0"
  name: "0.4rem"
  sentence: "0.35rem"
components:
  glyph:
    size: "2.75rem"
    textColor: "{colors.stone-ink}"
  glyph-lit:
    size: "2.75rem"
    textColor: "{colors.flame}"
  glyph-name:
    backgroundColor: "#1d1c1a"
    textColor: "{colors.stone-ink}"
    rounded: "{rounded.name}"
    padding: "0.3rem 0.7rem 0.2rem"
---

# Design System: yogananda.app

## Overview

**Creative North Star: "A lamp in a dark room"**

Everything is dark and still, and the only color is what the flame touches. A screen is right when it looks as if someone lit one lamp in it. Words and buttons are found by its light and fall back into the dark when they aren't needed.

The altar is the work, and everything else is furniture. The pictures of the masters are black and white and are never touched. Fire, sunlight and the light of the spiritual eye may color what is around them.

The flame answers the visitor. When they sit still it stands upright, and when they move it wavers. Anything new should ask first what it does when someone is still.

**Key characteristics:**

- Near-black and silver, with one gold that is always a source of light
- Carved stone, arches and landscapes drawn by the graphics card, never stock photographs
- One line of words at a time
- No sound, no counts, nothing that asks for attention

## Colors

Silver and near-black, and one gold that means fire.

### Primary

- **Flame** (#f2a24a): fire, and what fire has reached: a lit lamp, a saved ribbon, the master whose day it is, a focus ring, an underline that is pointed at. On the light page it is **Day flame** (#a34e0c), dark enough to read.

### Neutral

- **Night** (#141413) and **Page** (#161514): the dark behind the altars, and behind words.
- **Stone ink** (#e4e1da) and **Quiet stone ink** (#a9a69f): words by lamplight, and words that stand back: sources, what was just done.
- **Reading ink** (#cfcac0) and **Lit reading ink** (#fff0d2): the book, and the sentence beside the lamp.
- **Rule** (#3a3733) and **Quiet underline** (#6f6c66).
- **Day ground** (#e9e7e2), **Day ink** (#2c2a27), **Quiet day ink** (#5d5952): the book's light page, which a reader may choose.

### Named rules

**The Fire Rule.** Gold is a light source or something lit by one. It is never a background, a border or a decoration.

**The One Blue Rule.** Blue is only inside the spiritual eye: in the minute, in the last altar's glass, and when the star opens.

## Typography

**Display and body:** Eczar, a serif made to stand beside Devanagari, sturdy enough for small words over a moving scene. **The book:** Vollkorn, quiet for hours of reading. Both are served from the site.

### Hierarchy

- **Display** (500, 2rem to 3.25rem, 1.15): a page's or chapter's name. One on a page.
- **Line** (400, 1.35rem to 2.3rem, 1.28): the words of a master. The largest words on an altar.
- **Reading** (400, 1.1875rem, 1.62): the book. A reader can choose from 1.0625rem to 2rem.
- **Body** (400, 1rem to 1.125rem, 1.5): everything else. Nothing is smaller than 0.9375rem.

**The Plain Label Rule.** No small capitals, no spaced-out letters, and no label above a heading.

## Layout

Each altar is one screen, and the page moves from one to the next. The picture stands on a ledge, and the words lie on the front of it. The altar of five is centered. A single altar puts the picture to the left and its place to the right.

A phone on its side is the altar alone: pictures and lamps, no words, and the way out in the upper corners.

The book is one column of at most 37rem, with the lamp in its margin. Pages of words hold to 46rem. Everything keeps clear of a phone's notch and of the bar at its foot.

## Elevation & Depth

Depth comes from light, not from shadows. What is near the lamp is brighter, and what is far is lost in haze or dark. Words over a scene have a tight dark shadow so that they can be read, `0 1px 2px rgb(0 0 0 / 0.9), 0 0 10px rgb(0 0 0 / 0.65)`. There are no raised cards.

## Shapes

The pointed arch is the site's shape: the shrines, the great arch, the shrine icon, and the ribbon that saves a line. The circle is for light and touch: the ring, the glow under a finger. Corners are otherwise square or barely rounded.

## Components

### Icons

One family, drawn for the site on a 24 by 24 square: one line 1.6 wide, with round ends. A flame is the only thing ever filled, and only where fire is what the button is about. They are in `apps/web/src/icons/drawings.ts`.

- **Shape:** no box around it, in a space 2.75rem square, drawn at 1.625rem.
- **Pointed at or focused:** a soft glow falls on it and its name appears beside it.
- **Long press:** the same, and nothing else happens.
- **Lit:** a saved ribbon fills with flame. A button that is speaking turns to flame and becomes "Stop".
- **Its name** is always there for a screen reader, and says what it does now.

### The sentence

The book is chosen by the sentence. The one beside the lamp is brighter, on a faint wash of gold with 0.35rem corners. A saved one keeps a mark.

### Marks after words

A reader's own sign, and a small pair of flames where others have left something. Both are flame gold, about the height of a letter, with room around them for a finger. There are never more than these two, and never a number.

### The sheet

Where a note is written, offered, and read. It rises from the foot of a phone and stands in the middle of a wider window, on the page's own color with one thin rule around it. The words it is about come first. What someone left is their sign, their words, and what to call them.

### Links in words

Underlined quietly, 0.3em below the words, and the underline turns to flame when pointed at.

### The flame

The centerpiece, the same everywhere: clear at its foot, a dim hollow around the wick, an ember at the wick's end, a bright body and an edge of deeper orange. It leans from a hand and from the air, and stands taller in stillness. Every lamp has its own vessel.

### The mala

Beads of dark, close wood, lit from below by one lamp, with their shadows on the wall behind. A sign is carved, never printed. When its bead comes under the thumb the carving fills with light, like a coal in a groove, and empties over a few seconds as it goes. Words appear only beside a bead that someone stays with, and the menu falls back into the dark while beads are told.

## Do's and Don'ts

### Do:

- **Do** ask what each new thing does when the visitor is still.
- **Do** give every icon a name, and every gesture a button.
- **Do** keep words at 4.5:1 or better over the brightest scene behind them.
- **Do** show a still altar, equally finished, to someone who asks for less motion.
- **Do** try it on a phone on its side, in a dark room.

### Don't:

- **Don't** alter, recolor or animate a master's picture. Light may fall around it.
- **Don't** use gold for anything that isn't lit.
- **Don't** put words where an icon and its name will do, or an icon where only words are clear.
- **Don't** add sound, counts, streaks, badges or anything that asks to be looked at.
- **Don't** put things in cards, or use small capitals above a heading.
