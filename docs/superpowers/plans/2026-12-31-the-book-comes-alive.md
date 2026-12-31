# The book comes alive

**Status:** agreed 2026-12-31. The author liked all of it: the pictures and the basics, the listening room, the map. "Let's do all of them." Step 1 is built (2026-12-31). Step 2, the listening room for chapter 34, is built and waits for the author to see it.

## What it is

Reading has a page. Listening has had none: "Hear the chapter" played a voice over a page of text. The book becomes an animated audiobook, and it works like memory, not like a film. The voice makes the pictures, and the page only brings the light.

**The rule: nothing is made up.** Places are real photographs of them, as old as can be found. People are seen only in photographs of themselves, and never altered or moved. What moves is light, air, water, cloth and fire. Someone who listens with closed eyes misses nothing.

## 1. The pictures, and what an audiobook needs

- **The book's own pictures** go back where the 1946 edition had them, with its captions. They come from Project Gutenberg's copy, which is small (about 250 pixels wide) but clearly in the public domain. They stay in `private/`, as the text does. The scan on archive.org that calls itself the 1946 printing is a later Indian one, with photographs from 1952 and 1958, so it isn't used. Better files from Ananda, who reprint the first edition, can take the place of these under the same names. Three paintings by B. K. Mitra are left out, because who may use them isn't known.
- **The voice goes on to the next chapter** by itself, after a short rest.
- **How much is left** of the chapter, and a line to move along it.
- **A sleep timer.** The voice stops at the end of the chapter, or after some minutes, and the lamp goes down with it.
- **A chapter can be kept on the phone,** for a flight or a pilgrimage.

## 2. The listening room, first for chapter 34

"Hear" opens it. The page falls away and the place comes up behind the voice.

- **One sentence at a time** glows by the lamp as it is said, and fades.
- **The light follows the story:** its hour, its season, its weather. The altar's sky can already do any hour.
- **People come out of the dark** when he speaks of them, in the book's own photographs.
- **Whoever speaks, their lamp burns:** each master has the lamp of their own altar.
- **When he closes his eyes, so does the page.** In a meditation the world goes dark, and the inner light comes.
- **One small wonder in a chapter,** at the moment it is told. In chapter 34 the golden palace gathers out of the cloud.
- **A chapter ends as a chant does:** a silence, a bell, and then the next one.

The author sees chapter 34 before any other is made.

How it is made: `content/scenes/ch34.yaml` says, from which sentence on, what is seen. `packages/core/src/scenes.ts` turns that and the seconds of the voice into what is shown at that moment, and nothing else is remembered, so a listener can go anywhere in the chapter. The apps can use both. The lands are the altar's own, without an altar (`apps/web/src/world/rooms.ts`), and the page over them is `apps/web/src/listen`.

## 3. The other chapters

Each needs a list of its scenes: from which sentence, which place, which hour, who speaks, who is seen. It is written by hand from the text, as the directions for the voice were. Places come from the seven lands there are, and from new photographs.

## 4. The map

The 1946 edition's map of India as another way into the book: a lamp in each place he goes, lit when its chapter is finished.
