# The book comes alive

**Status:** agreed 2026-12-31. The author liked all of it: the pictures and the basics, the listening room, the map. "Let's do all of them." Steps 1 to 3 are built (2026-12-31). The author said of chapter 34 "listening room feels great", so all 48 chapters have their scenes, and each opens its room once it has a recording. Step 4, the map, is built too, and the author liked it enough to ask for the thread of light and for the links from each chapter. Step 5, the book's first page, is built, and the author has seen it.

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

Each has a list of its scenes: from which sentence, which place, which hour, who is seen. They are written by hand from the text, as the directions for the voice were, and `content/scenes/README.md` is the guide they follow. Places are the seven lands of the altars, open sea, and fifteen more photographs of 1863 to 1905 (`tools/lands/README.md`). New in a scene since chapter 34: clouds, rain, and a world that melts into light.

A place is made shortly before the voice comes to it, and taken down again, because a phone couldn't hold ten at once. A chapter that is kept for when there is no signal keeps its places too.

The scenes of chapters 36 to 48 were written before their recordings, so look at their quick moments again when each is finished.

## 4. The map

India at night, seen from above: the snows along the top, the rivers as thin silver, and a lamp in each place that lights when a chapter of it is finished. Agreed 2026-12-31, in place of the 1946 map, whose only file is 260 points wide.

- **Its own page, `/book/map/`,** reached from the book's first page, which goes through the book by chapter. The map goes through it by place.
- **The land is real.** Heights are NOAA's ETOPO1, coast and rivers Natural Earth's, both free to use. The look is a photograph by moonlight: black, white and silver, and the only color is the lamps'.
- **31 places,** in `content/journey.yaml`: where a chapter truly happens, by the book's own words, and by its spelling. A chapter can have two. Each lamp says one sentence of the book about its place.
- **Beyond the snows** lie Konnersreuth, London, Boston, Santa Rosa and Encinitas, low over the horizon, each in the direction a straight line over the earth would take. Chapter 26, on Kriya Yoga, happens in no place, so its light is the spiritual eye above them all, and it is called Within, as on the altar.
- **A lamp burns brighter** the more of its chapters are finished, and lights the land around it. A chapter is finished when the voice has read it to its end, or when a reader has come to its last words. This stays on the device and goes along in a backup. Nothing is counted.
- **A thread of light** draws the way the book goes, from lamp to lamp, as far as its chapters are finished, and a spark goes along it. The way is written in `content/journey.yaml`, chapter by chapter, and the lamps follow from it.
- **Each chapter ends with a way to the map,** among the rows that lead on from it, and names its places.
- **Touching a lamp** brings the view down to it, and its chapters open from there. Without a drawing (an old device, no scripts) the page is a list of the places.

## 5. The book's first page

It was a plain list. The author asked for it to be "alive and animated", with "a sense of divine magnetism". Magnetism here means that something answers: a light comes to whatever the reader looks at, and somebody looks back.

- **A pillar of lamps,** as temples in India have, stands in still water under the stars. It has 48 lamps, one for each chapter, and they wind up around it. The lamp of a finished chapter burns. The great flame on top always burns.
- **A light climbs to the chapter whose turn it is,** and the pillar turns so that its lamp is in front. The chapter is the one that the page has come to, or that a hand points at, or that the keyboard has reached.
- **Whoever the chapter is about comes out of the dark** beside it, in their own photograph, or the place does. `content/faces.yaml` says who. Yogananda is there first, before any chapter.
- **Its lamp holds out what the chapter tells of.** The author asked for "all sorts of spiritual objects of significance". The book chose them: 93 of the signs that were drawn for the offerings, each from a story in that chapter. Sparks leave the lamp and gather into the thing, and it leads to its sentence. `holds` in `content/faces.yaml` says which, the one that means the most first. The playful ones, like the Ford and the bicycle, stay: the author decided so on 2026-12-31.
- **The pillar can be pulled and touched** to go through the book.
- **Lamps earned since the last visit** are lit as the reader watches, one after another. Once all 48 burn, the spiritual eye opens above the flame.
- **The page ends with the book's last words.** They lead to where they stand.
- **With less motion** the light is simply where it belongs. Without a drawing the page is the list alone.
