# The apps

An iPhone app and an Android app from one project, with [Capacitor](https://capacitorjs.com). They hold the site as `apps/web` builds it, except for its recordings, which come from yogananda.app. [The plan](../../docs/superpowers/plans/2027-01-01-the-apps.md) says what only an app can do.

- `phone.js` is the first thing that runs in every page. It answers for the phone wherever a browser would: the screen that stays on, a tick in the hand, a screen that is turned and filled. So the site asks for these as it does anywhere, and hardly knows that it is in an app. What only an app has is described in `apps/web/src/phone/phone.ts`.
- `ios/App/App/PhonePlugin.swift` and `android/…/PhonePlugin.kt` are the other side of it.
- **A line each day.** When it comes is decided in `packages/core/src/coming.ts`, planned by `apps/web/src/phone/plan-ahead.ts`, and kept by Capacitor's own notifications. Android's part of that plugin counts months from 0, so look at `phone.js` again before taking a newer version.
- **A sitting.** `Sitting.swift` and `SittingService.kt` ring its bells with the screen dark and the phone silenced. The incense on the lock screen is drawn by `ios/App/Incense`, and on Android by `IncensePicture.kt`. Between the bells both play silence, which keeps an iPhone from stopping the app. On Android some phones stop it all the same: a OnePlus does in the moment somebody swipes the app away, though it plays. So while the incense burns, an exact alarm is always set a minute and a half ahead, or for shortly before the next bell, and begins the sitting again. Android 17 silences an app without such a service, and one whose service wasn’t begun by hand unless it sounds as an alarm.
- **The lamp on the home screen** is the brass one of the altar of five. The page says until when it burns and in what light it stands (`apps/web/src/phone/lamp.ts`), the app writes that down, and `ios/App/Incense/LampWidget.swift` and `LampWidget.kt` show it without the app. `lamp/` holds its pictures, taken of the real altar by the light of nine hours, each dark and lit. Touched while it is dark, it opens the altar at `/#light`, which lights the lamps. Its words are set in `words.ttf`, which is Eczar with its lines closer together, under another name as its license asks.
- **The book on the way.** The page itself plays the book, and tells what it plays as any browser lets it, through `navigator.mediaSession` (`apps/web/src/line/lock-screen.ts`). An iPhone shows that on its lock screen and in a car. An Android app has to do so itself, so `phone.js` passes it to `ListeningService.kt`, which also keeps the page playing behind a dark screen. A chapter that somebody keeps is fetched by the phone, even while the app is closed (`Recordings.swift` and `Recordings.kt`), and isn’t part of any backup.
- **The flame, passed on.** `apps/web/src/passing` holds a flame out with a ring of 31 small lamps around it, and looks for one through the camera. `packages/core/src/passing.ts` knows it by their order and by how they turn, so a photograph lights nothing. It is the same on the site, and the apps only ask for the camera. Nothing it sees is kept or sent.
- **Sitting together** is for whoever lights the small lamp beside the incense (`apps/web/src/together`, `apps/web/worker/together.ts`), in the apps and on the site. The site is told a name made of chance, a new one for each sitting, and for how long the incense still burns. It forgets both when that is out or somebody rises.
- **What somebody would miss** is written down a second time (`apps/web/src/phone/keeps-spares.ts`) and is all that goes along with the phone’s own backup: on Android a file that Google keeps, on an iPhone the same file and a small one in its owner’s iCloud, because only that is still there after an app was deleted. A new installation takes it in before anybody has touched the altar. Nobody else can read it, and we never see it.
- `Pages` in each finds the page that belongs to an address, because Capacitor expects an app to have only one.

To build them, with Xcode, the Android SDK and Java 21:

```sh
npm run build                                # the site, which needs private/
npm run sync -w @yogananda/phone             # puts it into both apps
npx cap open ios                             # in apps/phone, or: cd android && ./gradlew assembleDebug
```
