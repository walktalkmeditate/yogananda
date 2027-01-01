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
  paper: "#ead9b4"
  paper-ink: "#2d2013"
  paper-ink-quiet: "#6b5538"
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

Every place begins in black and white, like the photographs, and the only color is what the flame touches. Then, over a few seconds, color comes into the whole world, and stays. A screen is right when it looks as if someone lit one lamp in it.

The altar is a place, not a page. It has no menu and no words waiting on it. What it can do is there as things that belong on an altar, and a visitor finds out by touching them, as a child would.

The altar is the work, and everything else is furniture. The pictures of the masters are black and white and are never touched. Fire, sunlight and the light of the spiritual eye may color what is around them.

The flame answers the visitor. When they sit still it stands upright, and when they move it wavers. Anything new should ask first what it does when someone is still.

**Key characteristics:**

- Near-black and silver, with one gold that is always a source of light
- Real photographs of the masters' own countries, from the 1890s, standing in true depth, with a live sky, water, mist and lamps among them
- An altar laid as altars are: a real old silk from each master's own land over white marble set with gold, with brass and flowers on it. Every shape is made by our own code with Three.js, never a stock model.
- A place fills the screen, whatever its shape, and never scrolls. Only pages for reading scroll.
- Words come when they are asked for, on paper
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

- **Paper** (#ead9b4), **Paper ink** (#2d2013), **Quiet paper ink** (#6b5538): the letter and the stories, seen by a lamp held over them.

### Named rules

**The Arrival Rule.** A place is seen in black and white for a second, as it was photographed. Then color comes into it over seven, and stays. The portraits never change. Someone who asks for less motion gets the still world in full color.

**The Whole-at-Once Rule.** An altar is seen whole or not yet. Its pictures, its frame, its land, its flower and the icons over it come together, in a third of a second. Until then the page is dark, with a lamp's light on its way. Someone who comes back sees the altar as it last stood, in the very first frame, and the living one takes its place without a seam. Only where an altar can't come soon (after 1.3 seconds) do the pictures come without it, and where it can't come at all, they stay.

**The Fire Rule.** Gold is a light source or something lit by one. On a page of words it is never a background, a border or a decoration. On the altar it is a real thing, thread, brass or inlay, and as bright only as the lamps before it.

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

There are seven places, each one screen: the altar of five, one for each master, and the altar within. Touching a picture goes in through its arch, and a swipe, an arrow key or the edge of the screen goes to the next. On the altar of five the pictures stand in one row, or on an upright phone in two, with the things on the ledge below them. A single altar has the picture on the left and its country to the right, or on an upright phone above it.

CSS decides where everything stands, and the drawn altar and its land follow it, so one layout serves the page, the hand and the drawing. The pictures, their frames and their garlands are drawn together, so none of them arrives before the others and nothing is cut off at an edge.

The map of the book is a place too: India at night from above, in black, white and silver, and the lamps are its only color. Its words lie on the sea, on the right in a wide window and at the foot of an upright one. A name stands by its lamp only where it covers no other.

The book's first page is a pillar of 48 lamps in still water, one for each chapter, with the chapters in one column beside it. In a wide window whoever a chapter is about stands on the far side of the words. On an upright phone they stand over the words, and the words go into the dark beneath them. One light shows where the reader is: on the pillar, on the chapter's words and on the face, all at once.

Escape goes home from everywhere, after closing or putting down whatever is open.

Filling the screen, or a phone on its side, leaves the altar alone: the buttons in the corners go until it is touched.

The book is one column of at most 37rem, with the lamp in its margin. Pages of words hold to 46rem. Everything keeps clear of a phone's notch and of the bar at its foot.

## Elevation & Depth

**The land is a photograph, taken apart.** Each country is one photograph of the 1890s, cut into what is near and what is far, and stood up at its own distances. Whatever moves in life is live: the sky, the water, the mist, the lamps, the animals. A new land starts from a real photograph that anyone may use, and `tools/lands` says how.

**The altar is laid.** A white marble table with a row of flowering plants set in it in gold, and over it a cloth with folds, a gold ribbon and a fringe of tassels. Each cloth is a photograph of a real one from a museum that gives its pictures to everyone, from the master's own land or as near to it as there is, and `tools/lands` names them. The cloth moves in the same air as the flames. Whatever stands on the altar stands on it: the table's height comes from what lies there, and nothing sinks into it or floats.

Depth comes from light, not from shadows. What is near the lamp is brighter, and what is far is lost in haze or dark. Words over a scene have a tight dark shadow so that they can be read, `0 1px 2px rgb(0 0 0 / 0.9), 0 0 10px rgb(0 0 0 / 0.65)`. There are no raised cards.

## Shapes

The pointed arch is the site's shape: the shrines, the great arch, the shrine icon, and the ribbon that saves a line. The circle is for light and touch: the ring, the glow under a finger. Corners are otherwise square or barely rounded.

## Components

### Things on the altar

A letter, a bowl of folded days, the open book, a conch, beads, a chest, a dark mirror, a tanpura, a lamp to offer, incense and a flower. Each is something found on a real altar, is a real link or button with a name, and lights up a little under a hand. The button with a question mark shows all their names at once.

**Everything is alive, and nothing asks for attention.** Each thing has its own small life: the letter's corners lift, a page of the book turns by itself, a thumb nobody sees tells a bead, light breathes under the chest's lid, and a gleam goes along the tanpura's strings. All of them share one slow breath of 11 seconds and one air, so the altar moves as one. Around someone who sits still only the breath is left.

### A chant

The tanpura opens the chants, on a sheet of the letter's paper. The chant is sung at the altar itself: its words come where the altar speaks, each lit as it is sung, and a line that is too long is broken where a singer breathes. As the chant goes inward the sky, the stone and the cloth grow dark, and the masters stay, each by a lamp. **They never go dark.** The silence has nothing on the page but them, and a faint way to stop.

### What lies on a master's altar

One thing out of his own story, among flowers, with a clay lamp beside it: five loaves and two fishes, an empty bowl, a Gita, mangoes and a bangle, a silver amulet. Touched, it does once what the story tells, and says the words it is told in. The words are quoted exactly, with where they are from.

### What a lamp of the book holds out

On the book's first page each chapter's lamp holds out the things that chapter tells of: an amulet, a bangle, a conch, a spinning wheel. Sparks leave the lamp, gather into the thing, and are let go again when the light moves on, or after seven seconds where there is another. They are the same drawings as the signs of the mala. Each is a link to the sentence where its story is told, and only what the book itself tells of is ever shown there.

### The letter

The day's line. It leans by the master who speaks today, sealed, and is the brightest thing there. Touched, it comes up, unfolds twice, and holds the words, where they are from, and what can be done with them. A story opens on a sheet of the same paper.

### An altar dressed for the day

On a day that is kept, the altar is dressed, and says once what day it is. A birthday and Guru Purnima have yellow silk, a toran of marigolds and mango leaves, a wreath around his picture and rows of small lamps. Christmas has an old altar frontal in red and gold, with holly. The full moon has white muslin and white jasmine, and nothing else. The dates are in `packages/core/src/occasions.ts`, with what is sure about each. Flowers and petals never cover a face, and the moon is always whole in the window.

### What an altar says

One short sentence on a small dark label before the cloth, since no cloth is quiet enough to read on. It goes after a few seconds, and is never the only way to know something.

### The site's own icon

A still flame with the spiritual eye in it. It is in `brand/icon`, with every form that a phone, a tab or a store asks for. It is the same for the site and the apps, and nothing is ever added to it.

### About this altar

One quiet page, as the last one of an old book says who made it and how: where everything comes from, how little the site knows about whoever visits, that its code is open, and who walks beside it. One lamp stands over the words, and three smaller ones, for the sister sites, are lit from it. Nothing on an altar points to it until someone asks: it is behind the button with a question mark, and at the foot of the book's first page and of the year. A master's story ends with a way to his page in Saints & Sages.

### Cards

The picture a page is shared with is a photograph of its own altar, taken from the site by `tools/cards`, with words in Eczar on the right where the land grows darker, and the site's name on the dark label the altars speak on. When the altars change, they are photographed again.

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

### Whatever can be touched

One family for the whole site, in `apps/web/src/controls`, and one rule for it, **the Lit Rule**: light reaches what is touched, and nothing else happens to it. Nothing gets a box, a fill or a border, and nothing comes from the browser's own set of buttons and menus.

- **Words** (`.wick`) have a quiet line 0.32em under them, just clear of a g. Pointed at or focused, the line burns from left to right like a wick, with a spark at its end. In a list, or beside an icon, the line is only there while it burns (`.bare`).
- **What can be done** (`Deed.astro`) is its own icon with words beside it. The one thing a page is for (`first`) stands in a pool of lamplight, and there is one of those on a page.
- **A choice among a few** (`Choices.astro`, `choice.ts`) rises out of the dark over the button that opened it, with no edge. A small flame stands by the one that holds, and moves to the one that is chosen before the dark closes. What lies behind steps back. Arrow keys try one after another, Enter ends it, and Escape closes only this.
- **Where in a recording** is a stick of incense (`book/incense.ts`), as sittings were timed in temples. What is left to hear is unburnt, what was heard is ash, an ember is where the voice is, and a thread of smoke carries it: louder words make it thicker. It is the only thing in the bar that moves by itself.
- **Where several stand together**, their icons are on one axis and their words begin at one edge, whichever of them is `first`.
- **Somewhere to write** (`.field`) is a line to write on. It lights up from the left, and gives a little light to the words.

On paper the same things burn in **Day flame**, and paper makes the room that dark makes elsewhere.

### The flame

The centerpiece, the same everywhere: clear at its foot, a dim hollow around the wick, an ember at the wick's end, a bright body and an edge of deeper orange. It leans from a hand and from the air, and stands taller in stillness. Every lamp has its own vessel.

### The mala

Beads of dark, close wood, lit from below by one lamp, with their shadows on the wall behind. A sign is carved, never printed. When its bead comes under the thumb the carving fills with light, like a coal in a groove, and empties over a few seconds as it goes. Words appear only beside a bead that someone stays with, and the menu falls back into the dark while beads are told.

## Do's and Don'ts

### Do:

- **Do** ask what each new thing does when the visitor is still.
- **Do** make a new feature a thing that belongs on an altar, or in the land behind it. If it can't be one, ask whether it belongs.
- **Do** look at it at every hour, and in every shape of window.
- **Do** give every icon a name, and every gesture a button.
- **Do** keep words at 4.5:1 or better over the brightest scene behind them.
- **Do** show a still altar, equally finished, to someone who asks for less motion.
- **Do** try it on a phone on its side, in a dark room.

### Don't:

- **Don't** alter, recolor or animate a master's picture. Light may fall around it.
- **Don't** let anything scroll that isn't for reading.
- **Don't** use gold for anything that isn't lit.
- **Don't** put words where an icon and its name will do, or an icon where only words are clear.
- **Don't** add sound, counts, streaks, badges or anything that asks to be looked at.
- **Don't** put things in cards, or use small capitals above a heading.
- **Don't** use the browser's own menus, or underline a link by hand. Use `apps/web/src/controls`.
