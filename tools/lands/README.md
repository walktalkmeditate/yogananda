# The lands behind the altars

Each master stands before a real photograph of a place in his life, or as near to it as the collection has. They are photochroms, black-and-white photographs of the 1890s that were printed in color by hand, from the Library of Congress, which knows of no restrictions on publishing them.

| Altar | Photograph | Library of Congress |
| --- | --- | --- |
| All five | Darjeeling, Kanchenjunga and the snow from Beechwood Park | [2017657605](https://www.loc.gov/item/2017657605/) |
| Jesus | Fisherman's boat on the lake, Tiberias | [2002725060](https://www.loc.gov/item/2002725060/) |
| Babaji | Darjeeling, Kanchenjunga and the snows from Kutcherry Hill | [2017657606](https://www.loc.gov/item/2017657606/) |
| Lahiri Mahasaya | Benares, Rajah Potia Temple | [2017658166](https://www.loc.gov/item/2017658166/) |
| Sri Yukteswar | Calcutta, Nirmahal Ghat, on the river his ashram at Serampore stood by | [2017658180](https://www.loc.gov/item/2017658180/) |
| Yogananda | Point Loma, San Diego, down the coast from Encinitas | [2008678112](https://www.loc.gov/item/2008678112/) |

`make.py` takes each one apart into sheets: the hills without their sky, a boat by itself, the trees in front. What was behind a boat is filled in. The page then stands the sheets up at their own distances, with a live sky, water, mist, lamps and birds among them (`apps/web/src/world/land/photograph.ts`).

## Making them again

1. Put the masters in `private/lands/` as `NUMBER.tif`, with the numbers above. The link for each is `https://tile.loc.gov/storage-services/master/pnp/…u.tif`, from "Download" on its page.
2. Put `lama_fp32.onnx` from [Carve/LaMa-ONNX](https://huggingface.co/Carve/LaMa-ONNX) there too. The other two models, SAM 2.1 and Depth Anything V2 Small, come by themselves the first time. All three are under the Apache 2.0 license.
3. `HF_HUB_CACHE=$PWD/private/lands/hub LANDS=$PWD/private/lands HEAR tools/lands/make.py benares galilee hooghly snows valley surf`, with the Python that `tools/voice/README.md` calls `HEAR`.

The sheets go to `apps/web/src/lands/`. When a new one is added, name it in `of.ts` there, so that the page asks for it early.

# The cloths on the altars

Each altar is laid with a real cloth from its master's own land, or as near to it as the collection has. They are the [Cleveland Museum of Art](https://www.clevelandart.org/open-access)'s own photographs, which it has given to everyone (CC0).

| Altar | Cloth | Cleveland Museum of Art |
| --- | --- | --- |
| All five | Fragment of gold cloth, India, 1800s | [1916.1213](https://www.clevelandart.org/art/1916.1213) |
| Jesus | Palmettes and birds from a tunic or curtain, Egypt or Syria, 500s to 600s | [1951.535](https://www.clevelandart.org/art/1951.535) |
| Babaji | Border of a shawl, Kashmir, early 1800s | [1934.199](https://www.clevelandart.org/art/1934.199) |
| Lahiri Mahasaya | Brocade, probably Benares, 1800s | [1925.708](https://www.clevelandart.org/art/1925.708) |
| Sri Yukteswar | Kantha, Bengal, 1800s | [1996.350](https://www.clevelandart.org/art/1996.350) |
| Yogananda | Sari, India, 1900 to 1950 | [1953.374](https://www.clevelandart.org/art/1953.374) |
| The altar within | Fragment, probably Benares, 1800s | [1962.126](https://www.clevelandart.org/art/1962.126) |
| Birthdays and Guru Purnima | Fragment, India, 1800s | [1925.704](https://www.clevelandart.org/art/1925.704) |
| Christmas | Altar frontal, Russia, 1700s | [1916.1447](https://www.clevelandart.org/art/1916.1447) |
| The full moon, and the days they passed | Fragment of a turban cloth, Rajasthan, about 1800 | [1929.76](https://www.clevelandart.org/art/1929.76) |

The flowering plant that is set in gold in the marble is from another brocade, probably from Benares, 1700s to 1800s: [1925.492](https://www.clevelandart.org/art/1925.492). The marble itself is [Marble012](https://ambientcg.com/view?id=Marble012) from ambientCG (CC0).

To make them again, put each museum photograph in `private/lands/cloths/` as `NUMBER.jpg`, in the size the museum calls "print", with `Marble012_Color.jpg` beside them, and run `LANDS=private/lands PY tools/lands/cloths.py`. They go to `apps/web/src/cloths/`, and `apps/web/src/world/cloth.ts` says how each is laid.

# The Sanskrit on two altars

The leaves of Lahiri Mahasaya's Gita carry the verses that chapter 26 of the *Autobiography* rests Kriya Yoga on: IV:29, V:27, V:28 and VI:46. Yogananda's amulet carries the Sanskrit alphabet around an ॐ, because the book says only that it was "covered with Sanskrit characters". `tools/lands/letters.mjs` sets both in Eczar, and says at its top how to run it.
