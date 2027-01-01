# The icon

A flame that stands still, as the altar's lamps do when someone sits still, with the spiritual eye in it: "the opal-blue spiritual eye, ringed in gold and centered with a white pentagonal star" (*Autobiography of a Yogi*, chapter 31). The star has five points, one for each master. The flame has the pointed arch's own tip.

`tools/icon/icon.html` draws it, and `tools/icon/make.mjs` makes all of these from that:

| File | For |
| --- | --- |
| `icon.png` | The whole icon, 1024 square, without transparency or rounded corners: the App Store, and the site's own `/icon/180.png`, `192` and `512` |
| `layer-flame.png`, `layer-room.png` | The flame and the dark behind it, for Apple's Icon Composer |
| `icon-tinted.png` | In grays, for an iPhone that tints its icons |
| `android-foreground.png`, `android-background.png` | The two layers of an adaptive icon, 108 dp at four times the density, with the flame inside the middle 66 |
| `icon-one-color.svg` | One color, for Android's themed icons and for print |

A browser's tab has a simpler one with a larger eye: `apps/web/public/favicon.svg`. The build makes `/favicon.ico` from it, because Google takes no SVG, and Umami asks for that file by way of DuckDuckGo.

The blue is only ever inside the eye.
