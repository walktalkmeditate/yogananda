# The galaxies

In the sky of sittings (`/sky/`) every galaxy is a real one, where astronomers measured it. `apps/web/src/sky/galaxies.bin` holds 45,000 of them: the brightest in the infrared over the whole sky, out to a billion light-years.

They come from the [NED Local Volume Sample](https://ned.ipac.caltech.edu/NED::LVS/) of the NASA/IPAC Extragalactic Database, release of 2026-12-16 ([doi:10.26132/NED8](https://doi.org/10.26132/NED8); Cook et al. 2023, ApJS 268, 14). Only where each is and how bright it is are kept.

To make it again (the catalog is a file of 1.2 GB):

```sh
curl -L -o lvs.fits "https://ned.ipac.caltech.edu/NED::LVS/fits/Current/"
tools/chants/.venv/bin/python tools/galaxies/make.py lvs.fits apps/web/src/sky/galaxies.bin
tools/chants/.venv/bin/python -m pytest tools/galaxies
```
