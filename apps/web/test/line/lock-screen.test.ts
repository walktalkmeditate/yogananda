import { beforeEach, expect, test, vi } from "vitest";
import { LockScreen } from "../../src/line/lock-screen.ts";

class Session {
  metadata: unknown = null;
  playbackState = "none";
  position: MediaPositionState | undefined;
  deeds = new Map<string, MediaSessionActionHandler | null>();
  setActionHandler(deed: string, does: MediaSessionActionHandler | null): void {
    this.deeds.set(deed, does);
  }
  setPositionState(at: MediaPositionState): void {
    if (at.position! > at.duration!) throw new TypeError("further than its end");
    this.position = at;
  }
}
let session: Session;
const shown = (some = {}) => ({ title: "My Parents", from: "Autobiography of a Yogi, chapter 1", ...some });

beforeEach(() => {
  session = new Session();
  vi.stubGlobal("MediaMetadata", class { constructor(readonly of: object) {} });
});

test("it shows what is heard, and how far along that is", () => {
  const screen = new LockScreen(session as unknown as MediaSession);
  screen.show(shown(), {});
  screen.now({ isHeard: true, at: 12, long: 600, speed: 1.25 });
  expect([session.playbackState, session.position]).toEqual(["playing", { position: 12, duration: 600, playbackRate: 1.25 }]);
});
test("a voice that rests can be asked to go on", () => {
  const goOn = vi.fn();
  const screen = new LockScreen(session as unknown as MediaSession);
  screen.show(shown(), { play: goOn });
  screen.now({ isHeard: false, at: 12, long: 600, speed: 1 });
  session.deeds.get("play")!({ action: "play" });
  expect([session.playbackState, goOn.mock.calls.length]).toEqual(["paused", 1]);
});
test("it never says that somebody is further along than the end", () => {
  const screen = new LockScreen(session as unknown as MediaSession);
  screen.show(shown(), {});
  screen.now({ isHeard: true, at: 600.4, long: 600, speed: 1 });
  expect(session.position!.position).toBe(600);
});
test("nothing is there before something was heard", () => {
  const screen = new LockScreen(session as unknown as MediaSession);
  screen.now({ isHeard: false, at: 0, long: 600, speed: 1 });
  expect(session.playbackState).toBe("none");
});
test("when it is over there is nothing left to go on with, and nothing in the way of what is heard next", () => {
  const screen = new LockScreen(session as unknown as MediaSession);
  screen.show(shown(), { play: () => undefined });
  screen.end();
  screen.now({ isHeard: false, at: 600, long: 600, speed: 1 });
  expect([session.playbackState, session.metadata, session.deeds.get("play")]).toEqual(["none", null, null]);
});
test("a browser that can't show it is asked nothing", () => {
  const screen = new LockScreen(undefined);
  screen.show(shown(), {});
  expect(() => screen.now({ isHeard: true, at: 0, long: 1, speed: 1 })).not.toThrow();
});
