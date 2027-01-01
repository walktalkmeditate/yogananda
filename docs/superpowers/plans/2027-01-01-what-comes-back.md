# What comes back from sitting, and the cosmos within: plan

**Status:** part 1 is live since 2027-01-01, not yet tried on a real phone. Part 2 is live since the same day, after the author played with a sketch of it and heard four songs ("i love both. great work!"). Asked for by the author on 2027-01-01, on the way to yoga: small things on the altar for whoever has sat long or often, "very subtle so you really have to look", as an offering of devotion to the masters. They approved all of the gifts and all five ideas for the sky the same day ("i love those ideas. let's do them all"), and asked for more of "the grand cosmic scale of it all" and "the divineness within".

## Part 1: what comes back

What is offered at an altar comes back blessed, and is called prasad. Here sittings are offered. Lahiri Mahasaya gives the rule, in chapter 35: "Let the fragrance of the Kriya flower be wafted naturally, without any display."

- **Nothing announces it.** It lies there the next morning, when the altar's day begins at four. No list, no count, no sound, and the button that names everything doesn't name it.
- **Touched, it stirs and says one line** out of the book or the gospels, word for word. It doesn't say what brought it.
- **Not only long or many sittings bring something.** Coming back after a long time does too, so that nobody is behind.
- All of it is worked out from the sittings that are kept already (`packages/core/src/prasad.ts`). So sittings from before count, a copy holds everything, and what a sitting brought goes when it is taken out of the sky.

| What was sat | What is there | Where |
|---|---|---|
| The first time | A mustard seed in a dish of earth, which grows with the hours. After some 97 there is a bird in it. | By the incense |
| 33 minutes or more | A grain of the golden palace, which glints when his flame leans | By Babaji's lamp |
| An hour with Jesus, at his own altar | A sprig of olive | At the foot of his picture |
| Seven dawns, in any year | A small bottle of lamp oil | By Lahiri Mahasaya's lamp |
| A morning and an evening of one day | A paper kite, and for the next such day the other | In Yogananda's garland |
| The day of the first sitting, each time it comes round | A strawberry, and never more than five | By Sri Yukteswar's lamp |
| After forty days away | A ring | At the foot of Jesus's picture |
| Each time | One bead of the mala on the altar is warmed, until all 108 are | The mala |
| Each hour | One of a thousand petals of stone opens around the carved eye, in twenty rows of fifty | Over the altar |

The book doesn't give 33 minutes a meaning. It is the author's number, and the chapter in which Babaji first appears.

## Part 2: the sky

Agreed: a year can be heard, the star can be entered, a comet comes for whoever comes back, light gathers where somebody sits often, and the sitting that brought a gift shines. How it is done:

- **One way, out and in.** Chapter 14: "The entire cosmos, gently luminous, like a city seen afar at night, glimmered within the infinitude of my being", and "I cognized the center of the empyrean as a point of intuitive perception in my heart." Two fingers, a wheel or the arrow keys go from an arc to the year, to all the years, to the real galaxies at their measured places, to the "mellow radiance" at the edge, which turns out to be the outline of somebody who sits. In the heart is a point of light. The way has no end and no seam: the star in the eye at the middle of a year is, from near, that same person. A touch on the middle goes in to the next of them, and the spiral goes all the way round by itself in a minute.
- **A year as a raga.** Chapter 15 gives each of the six basic ragas its hour and its season. So the hour and the season of a sitting choose its melody, its length how far that climbs, and the altar where it was sat the instrument. Days without one are silence. The same sky always sounds the same. It is played live in the browser on 27 recorded notes and a drone (CC0), and only when somebody touches the sign for it.
- **The galaxies are real.** 45,000 of them from NASA/IPAC's NED Local Volume Sample, with its citation on the about page. The sketch used the 2MASS Redshift Survey, whose terms ask that its files aren't passed on.
- **Where its light is now.** A sitting says how far light has come since.
- **A gift leads to its sitting.** What lies on the altar says its line when it is touched. Touched again while it stirs, it opens the sky at the sitting that brought it.

| Where | What is in it |
|---|---|
| `apps/web/src/sky/worlds.ts`, `way.ts`, `view.ts`, `under.ts` | How large each world is in the next, where the eye is, and what a touch means |
| `apps/web/src/sky/heavens.ts`, `programs.ts`, `ribbons.ts`, `person.ts` | The drawing, in WebGL 2 without a library |
| `apps/web/src/sky/plain.ts` | The year on paper, where there is no graphics card |
| `packages/core/src/raga.ts` | The melody of a sitting and of a year |
| `apps/web/src/sound/played.ts`, `song.ts` | Which recordings play it, and the playing |
| `tools/galaxies/`, `tools/chants/notes.py` | Where the galaxies and the notes come from |

Still to do: try both on a real iPhone, with its ring switch set to silent as well.
