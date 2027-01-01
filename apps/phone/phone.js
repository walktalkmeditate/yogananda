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
  /** @param {object} where @param {string} name @param {() => unknown} get */
  const answers = (where, name, get) => Object.defineProperty(where, name, { configurable: true, get });

  /* Whatever the last page wanted of the phone is over. */
  void ask("begin");

  const wakeLock = {
    async request() {
      await ask("awake", { on: true });
      const lock = new EventTarget();
      return Object.assign(lock, {
        async release() {
          await ask("awake", { on: false });
          lock.dispatchEvent(new Event("release"));
        },
      });
    },
  };
  answers(navigator, "wakeLock", () => wakeLock);
  if (!navigator.vibrate) navigator.vibrate = (pattern) => void ask("tick", { pattern: [pattern].flat() }) ?? true;

  let isFilled = false;
  /** @param {boolean} on */
  const fill = async (on) => {
    if (isFilled === on) return;
    await ask("fill", { on });
    isFilled = on;
    document.dispatchEvent(new Event("fullscreenchange"));
  };
  answers(document, "fullscreenEnabled", () => true);
  answers(document, "fullscreenElement", () => (isFilled ? document.documentElement : null));
  Element.prototype.requestFullscreen = () => fill(true);
  document.exitFullscreen = async () => {
    await ask("turn", { on: false });
    await fill(false);
  };
  screen.orientation.lock = () => ask("turn", { on: true });
  screen.orientation.unlock = () => void ask("turn", { on: false });

  /* An app needs no helper to open with no signal: it has the site along. */
  delete Navigator.prototype.serviceWorker;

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
    addEventListener("devicemotion", ({ rotationRate, acceleration, timeStamp }) => {
      const radians = (degrees) => ((degrees ?? 0) * Math.PI) / 180;
      moved([radians(rotationRate?.beta), radians(rotationRate?.gamma)], [acceleration?.x ?? 0, acceleration?.y ?? 0], timeStamp);
    });
  };

  window.phone = {
    from: SITE,
    onMove(hear) {
      if (!hears.length) void begin();
      hears.push(hear);
    },
  };
})();
