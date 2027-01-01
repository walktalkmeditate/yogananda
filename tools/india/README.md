# India at night

`make.py` makes what the map of the book (`/book/map/`) is drawn with, and puts it in `apps/web/src/map/`:

| File | What it is |
| --- | --- |
| `relief.webp` | the land by moonlight, from latitude 4 to 40 and longitude 62 to 100, with the snows on it |
| `shape.webp` | how high the ground is (red), and where there is land (green) |
| `waters.json` | the rivers and the shores, as lines |

The page bends these over a ball, raises the mountains eleven times, and draws the sky, the glitter on the sea, the light that runs down the rivers and the lamps itself (`apps/web/src/map/ground.ts`).

## Where it comes from

- **Heights:** ETOPO1, by NOAA's National Centers for Environmental Information, at one minute of an arc. Works of the US government aren't under copyright there, and NOAA asks to be named. doi:10.7289/V5C8276M
- **Coast, lakes and rivers:** [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), 1:10 million, in the public domain.
- **Where each place is:** `content/journey.yaml`.

## Making them again

1. Put these in one folder, anywhere outside the repo:
   - `heights.nc`, from `https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude[(4):1:(40)][(62):1:(100)]`
   - `ne_10m_land.zip`, `ne_10m_lakes.zip` and `ne_10m_rivers_lake_centerlines.zip`, from `https://naciscdn.org/naturalearth/10m/physical/`
2. `HEAR tools/india/make.py FOLDER`, with the Python that `tools/voice/README.md` calls `HEAR`.
