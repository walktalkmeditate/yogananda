# The apps

An iPhone app and an Android app from one project, with [Capacitor](https://capacitorjs.com). They hold the site as `apps/web` builds it, except for its recordings, which come from yogananda.app. [The plan](../../docs/superpowers/plans/2027-01-01-the-apps.md) says what only an app can do.

- `phone.js` is the first thing that runs in every page. It answers for the phone wherever a browser would: the screen that stays on, a tick in the hand, a screen that is turned and filled. So the site asks for these as it does anywhere, and hardly knows that it is in an app. What only an app has is described in `apps/web/src/phone/phone.ts`.
- `ios/App/App/PhonePlugin.swift` and `android/…/PhonePlugin.kt` are the other side of it.
- `Pages` in each finds the page that belongs to an address, because Capacitor expects an app to have only one.

To build them, with Xcode, the Android SDK and Java 21:

```sh
npm run build                                # the site, which needs private/
npm run sync -w @yogananda/phone             # puts it into both apps
npx cap open ios                             # in apps/phone, or: cd android && ./gradlew assembleDebug
```
