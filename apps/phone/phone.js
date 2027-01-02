/**
 * The phone answers here as a browser does that can do everything: keep the screen on, tick in the hand, and turn and fill the
 * screen. So the site asks for these as it does anywhere. site.ts puts this file first into every page.
 * What only an app has is in `window.phone`, as apps/web/src/phone/phone.ts describes it.
 */
(() => {
  const SITE = "https://yogananda.app";
  const QUARTER = Math.PI / 2;
  /** Two movements further apart than this, in seconds, have nothing to do with each other. */
  const LONGEST_S = 0.1;
  const isAndroid = location.protocol === "https:";

  /** @param {string} what @param {object} [how] */
  const ask = (what, how = {}) => window.Capacitor.nativePromise("Phone", what, how);
  /**
   * Given to the kind of thing and not to the thing: a browser may forget `screen.orientation` and make it anew, without what
   * was added to it.
   * @param {{ prototype: object }} kind @param {string} name @param {() => unknown} get
   */
  const answers = (kind, name, get) => Object.defineProperty(kind.prototype, name, { configurable: true, get });

  /* Whatever the last page wanted of the phone is over. */
  void ask("begin");

  /** Everything that wants the screen on. It goes dark only once nothing does. */
  const awake = new Set();
  const wakeLock = {
    async request() {
      const lock = new EventTarget();
      awake.add(lock);
      await ask("awake", { on: true });
      return Object.assign(lock, {
        async release() {
          if (!awake.delete(lock)) return;
          if (!awake.size) await ask("awake", { on: false });
          lock.dispatchEvent(new Event("release"));
        },
      });
    },
  };
  answers(Navigator, "wakeLock", () => wakeLock);
  if (!navigator.vibrate) Navigator.prototype.vibrate = (pattern) => void ask("tick", { pattern: [pattern].flat() }) ?? true;

  let [isFilled, isTurned] = [false, false];
  /** @param {boolean} on */
  const turn = (on) => {
    isTurned = on;
    return ask("turn", { on });
  };
  /** @param {boolean} on */
  const fill = async (on) => {
    if (isFilled === on) return;
    await ask("fill", { on });
    isFilled = on;
    document.dispatchEvent(new Event("fullscreenchange"));
  };
  answers(Document, "fullscreenEnabled", () => true);
  answers(Document, "fullscreenElement", () => (isFilled ? document.documentElement : null));
  Element.prototype.requestFullscreen = () => fill(true);
  Document.prototype.exitFullscreen = async () => {
    await turn(false);
    await fill(false);
  };
  ScreenOrientation.prototype.lock = () => turn(true);
  ScreenOrientation.prototype.unlock = () => void turn(false);

  /** A file as the phone can take it. @param {File} file */
  const packed = async (file) => {
    const read = new FileReader();
    await new Promise((done, failed) => Object.assign(read, { onload: done, onerror: failed }).readAsDataURL(file));
    return { name: file.name, type: file.type, data: String(read.result).split(",")[1] ?? "" };
  };
  Navigator.prototype.canShare = () => true;
  Navigator.prototype.share = async ({ title = "", text = "", url = "", files = [] }) => {
    const { isDone } = await ask("share", { title, text, url, files: await Promise.all([...files].map(packed)) });
    if (!isDone) throw new DOMException("Nobody was chosen", "AbortError");
  };

  /*
   * A page in an Android app can play something, but nobody else there knows what. So the phone is told, which goes on playing
   * behind a dark screen only then.
   */
  if (isAndroid && !navigator.mediaSession) {
    window.MediaMetadata ??= class {
      constructor(about) {
        Object.assign(this, { title: "", artist: "", album: "", artwork: [] }, about);
      }
    };
    /** @type {Map<string, ((how: object) => void) | null>} */
    const deeds = new Map();
    let [metadata, playbackState, along] = [null, "none", {}];
    let isToBeTold = false;
    const tell = () => {
      if (isToBeTold) return;
      isToBeTold = true;
      queueMicrotask(() => {
        isToBeTold = false;
        if (playbackState === "none" || !metadata) return void ask("listen");
        const { position = 0, duration = 0, playbackRate = 1 } = along;
        void ask("listen", { title: metadata.title, from: metadata.artist, isHeard: playbackState === "playing", at: position, long: duration, speed: playbackRate });
      });
    };
    const session = {
      get metadata() {
        return metadata;
      },
      set metadata(about) {
        metadata = about;
        tell();
      },
      get playbackState() {
        return playbackState;
      },
      set playbackState(state) {
        playbackState = state;
        tell();
      },
      setPositionState(at = {}) {
        along = at;
        tell();
      },
      setActionHandler: (deed, does) => void deeds.set(deed, does),
    };
    answers(Navigator, "mediaSession", () => session);
    addEventListener("phonehears", ({ deed, to }) => deeds.get(deed)?.({ action: deed, seekTime: to }));
  }

  /* An app needs no helper to open with no signal: it has the site along. */
  delete Navigator.prototype.serviceWorker;

  /* The line of the day, which the phone tells by itself. The numbers say which notifications are the lines. */
  const LINES = { from: 1000, most: 60 };
  const [HEARD, QUIET] = ["line", "line-quiet"];
  /** On Android this plugin counts the months from 0, and on an iPhone from 1. So it was in 9.0.1, and it has to be looked at again with each newer one. */
  const FIRST_MONTH = isAndroid ? 0 : 1;
  /** @param {string} what @param {object} [how] */
  const notify = (what, how = {}) => window.Capacitor.nativePromise("LocalNotifications", what, how);
  /** Android lets its owner choose how each kind of them sounds. It keeps what they chose, however often a kind is named. */
  const nameTheKinds = async () => {
    await notify("createChannel", { id: HEARD, name: "A line each day", sound: "line.wav", importance: 3, visibility: 1 });
    await notify("createChannel", { id: QUIET, name: "A line each day, without a sound", importance: 2, visibility: 1 });
  };
  const plan = async (lines) => {
    /* Whoever is here doesn't need the ones that came meanwhile. */
    const ids = Array.from({ length: LINES.most }, (_, i) => LINES.from + i);
    await notify("removeDeliveredNotificationsById", { ids });
    await notify("cancel", { notifications: ids.map((id) => ({ id })) });
    if (!lines.length) return;
    if (isAndroid) await nameTheKinds();
    await notify("schedule", {
      notifications: lines.map(({ day, minute, isQuiet, who, says, from, opens }, i) => {
        const [year, month, date] = day.split("-").map(Number);
        const body = `${says}\n${from}`;
        return {
          id: LINES.from + i,
          title: who,
          body,
          largeBody: body,
          extra: { opens },
          /* By the clock on the wall, wherever that is by then. */
          schedule: { on: { year, month: month - 1 + FIRST_MONTH, day: date, hour: Math.floor(minute / 60), minute: minute % 60, second: 0 }, allowWhileIdle: true },
          channelId: isQuiet ? QUIET : HEARD,
          interruptionLevel: isQuiet ? "passive" : "active",
          ...(!isQuiet && { sound: "line.wav" }),
        };
      }),
    });
  };
  window.Capacitor.addListener("LocalNotifications", "localNotificationActionPerformed", ({ notification }) => {
    const opens = notification?.extra?.opens;
    if (opens && opens !== location.pathname) location.assign(opens);
  });

  /** @type {((moved: object) => void)[]} */
  const hears = [];
  let last = 0;
  /** The phone knows its own sides. Lying on its side, its right one may be the top of the screen. */
  const toScreen = ([x, y]) => {
    const quarters = Math.round((screen.orientation.angle * Math.PI) / 180 / QUARTER);
    return [[x, y], [-y, x], [-x, -y], [y, -x]][((quarters % 4) + 4) % 4];
  };
  /** In radians a second around its own sides, and in meters a second and second again. */
  const moved = (/** @type {number[]} */ turned, /** @type {number[]} */ pushed, /** @type {number} */ now) => {
    const seconds = (now - last) / 1000;
    last = now;
    if (seconds > LONGEST_S || seconds <= 0) return;
    const [up, across] = toScreen(turned);
    const [x, y] = toScreen(pushed);
    for (const hear of hears) hear({ up, across, seconds, pushed: { x, y } });
  };
  const begin = () => {
    if (!isAndroid) {
      addEventListener("phonemoved", ({ turned, pushed }) => moved(turned, pushed, performance.now()));
      return ask("move");
    }
    /* Alpha is around x here, and beta around y. Only for the angles that a phone is held at is that another way around. */
    addEventListener("devicemotion", ({ rotationRate, acceleration, timeStamp }) => {
      const radians = (degrees) => ((degrees ?? 0) * Math.PI) / 180;
      moved([radians(rotationRate?.alpha), radians(rotationRate?.beta)], [acceleration?.x ?? 0, acceleration?.y ?? 0], timeStamp);
    });
  };

  /* Whoever goes back may find the same page again, and not a new one. Another has had the phone in the meantime. */
  addEventListener("pageshow", async ({ persisted }) => {
    if (!persisted) return;
    await ask("begin");
    if (awake.size) await ask("awake", { on: true });
    if (isFilled) await ask("fill", { on: true });
    if (isTurned) await ask("turn", { on: true });
    if (hears.length && !isAndroid) await ask("move");
  });

  window.phone = {
    from: SITE,
    mayTell: async () => (await notify("requestPermissions")).display === "granted",
    plan,
    async sit(sitting) {
      await ask("sit", sitting);
      /* An iPhone asks by itself whether the incense may be on its lock screen. Android has to be asked, once. */
      if (isAndroid && (await notify("checkPermissions")).display === "prompt") await notify("requestPermissions");
    },
    rise: () => ask("rise"),
    lamp: (lamp) => ask("lamp", lamp),
    touched: () => void ask("touched"),
    feel: (what) => void ask("feel", { what }),
    /* An iPhone does this by itself. */
    layKeyboardOver: (isOver) => void (isAndroid && ask("keyboard", { on: isOver })),
    recordings: async () => (await ask("recordings")).all.map(({ file, ...one }) => ({ ...one, at: window.Capacitor.convertFileSrc(file) })),
    fetchRecording: (address, made) => ask("fetchRecording", { address, made, from: SITE }),
    letGoOf: (address) => ask("letGoOf", { address }),
    spares: async () => (await ask("spares")).spares,
    keepSpare: (spare) => ask("keepSpare", { spare }),
    onSpare: (hears) => addEventListener("phonespare", hears),
    save: async (file) => (await ask("save", await packed(file))).isDone,
    onMove(hear) {
      if (!hears.length) void begin();
      hears.push(hear);
    },
  };
})();
