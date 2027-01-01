import { beforeEach, expect, test, vi } from "vitest";
import { StaysAwake } from "../../src/altar/awake.ts";

/** A phone's screen: whether it agrees to stay on, and how it is holding just now. */
class Phone extends EventTarget {
  agrees = true;
  held = 0;
  asked = 0;
  visibilityState = "visible";
  private locks: { let: () => void }[] = [];
  readonly wakeLock = {
    request: async () => {
      this.asked += 1;
      if (!this.agrees || this.visibilityState !== "visible") throw new DOMException("no", "NotAllowedError");
      const lock = Object.assign(new EventTarget(), { release: async () => lock.let(), let: () => this.held && ((this.held -= 1), lock.dispatchEvent(new Event("release"))) });
      this.held += 1;
      this.locks.push(lock);
      return lock;
    },
  };
  see(visible: boolean): void {
    this.visibilityState = visible ? "visible" : "hidden";
    if (!visible) this.locks.splice(0).forEach((lock) => lock.let());
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

let phone: Phone;
let told: boolean[];
let screen: StaysAwake;
const settle = () => new Promise((done) => setTimeout(done));
beforeEach(() => {
  vi.unstubAllGlobals();
  phone = new Phone();
  told = [];
  screen = new StaysAwake(phone as unknown as Document, phone.wakeLock as unknown as WakeLock, (on) => told.push(on));
});

test("the screen stays on from when it is asked to until it is let go", async () => {
  await screen.keep();
  expect(phone.held).toBe(1);
  await screen.letGo();
  expect(phone.held).toBe(0);
});

test("it asks again when the visitor comes back to the page", async () => {
  await screen.keep();
  phone.see(false);
  phone.see(true);
  await settle();
  expect(phone.held).toBe(1);
});

test("it doesn't ask again once it has been let go", async () => {
  await screen.keep();
  await screen.letGo();
  phone.see(false);
  phone.see(true);
  await settle();
  expect(phone.asked).toBe(1);
});

test("a phone that refuses is asked again at the next touch", async () => {
  phone.agrees = false;
  await screen.keep();
  phone.agrees = true;
  phone.dispatchEvent(new Event("pointerup"));
  await settle();
  expect(phone.held).toBe(1);
});

test("a touch while the screen is held asks for nothing more", async () => {
  await screen.keep();
  phone.dispatchEvent(new Event("pointerup"));
  await settle();
  expect(phone.asked).toBe(1);
});

test("it tells whether the phone agreed", async () => {
  phone.agrees = false;
  await screen.keep();
  expect(told).toEqual([false]);
});

test("a browser that can't do this says so, and nothing breaks", async () => {
  const old = new StaysAwake(phone as unknown as Document, undefined, (on) => told.push(on));
  await old.keep();
  expect(told).toEqual([false]);
});

test("letting go while the phone is still deciding leaves nothing held", async () => {
  const asking = screen.keep();
  await screen.letGo();
  await asking;
  expect(phone.held).toBe(0);
});
