import { beforeEach, expect, test } from "vitest";
import { altarIn, sidewaysOf, turnScreen, uprightBox } from "../../src/altar/sideways.ts";

/** A phone's browser, and what it did, in order. */
class Phone {
  did: string[] = [];
  turns = true;
  fullscreenElement: Element | null = null;
  constructor(readonly fullscreenEnabled = true) {}
  readonly documentElement = {
    requestFullscreen: async () => {
      this.did.push("fills");
      this.fullscreenElement = {} as Element;
    },
  };
  exitFullscreen = async () => {
    this.did.push("gives back");
    this.fullscreenElement = null;
  };
  readonly orientation = {
    lock: async (way: string) => {
      if (!this.turns) throw new DOMException("no", "NotSupportedError");
      this.did.push(`turns to ${way}`);
    },
  };
  turn = (): Promise<boolean> => turnScreen(this as unknown as Document, this.orientation);
}

let phone: Phone;
beforeEach(() => (phone = new Phone()));

test("a phone that can turn its screen does so once the page fills it", async () => {
  expect(await phone.turn()).toBe(true);
  expect(phone.did).toEqual(["fills", "turns to landscape"]);
});

test("a page that fills the screen already isn't asked to again", async () => {
  phone.fullscreenElement = {} as Element;
  await phone.turn();
  expect(phone.did).toEqual(["turns to landscape"]);
});

test("a phone that won't turn gets its screen back", async () => {
  phone.turns = false;
  expect(await phone.turn()).toBe(false);
  expect(phone.did).toEqual(["fills", "gives back"]);
});

test("a page that filled the screen before goes on filling it, if the phone won't turn", async () => {
  phone.turns = false;
  phone.fullscreenElement = {} as Element;
  await phone.turn();
  expect(phone.did).toEqual([]);
});

test("a second tap while the phone is still turning asks for nothing more", async () => {
  expect(await Promise.all([phone.turn(), phone.turn()])).toEqual([true, true]);
  expect(phone.did).toEqual(["fills", "turns to landscape"]);
});

test("a phone that has stood up again can be turned again", async () => {
  await phone.turn();
  await phone.exitFullscreen();
  await phone.turn();
  expect(phone.did).toEqual(["fills", "turns to landscape", "gives back", "fills", "turns to landscape"]);
});

test("an iPhone, which lets no page fill the screen, is asked for nothing", async () => {
  const iphone = new Phone(false);
  expect(await iphone.turn()).toBe(false);
  expect(iphone.did).toEqual([]);
});

test("a browser that has no way to turn is asked for nothing", async () => {
  expect(await turnScreen(phone as unknown as Document, {})).toBe(false);
  expect(phone.did).toEqual([]);
});

test("the altar that was turned is the one in the frame", () => {
  for (const path of ["/", "/lahiri-mahasaya/", "/within/", "/day/12-25/"]) expect(altarIn(new URL(sidewaysOf(path), "https://altar.test").hash)).toBe(path);
});

test("nothing but an altar stands in the frame, least of all the frame itself", () => {
  for (const hash of ["", "#", "#/sideways/", "#//elsewhere.test/", "#https://elsewhere.test/", "#javascript:alert(1)", "#/book/"]) expect(altarIn(hash)).toBe("/");
});

test("where something stands on a page is found again once the page lies on its side", () => {
  /* In a room 800 wide and 400 high, 100 from the left, 250 from the top, 50 wide and 30 high. */
  expect(uprightBox({ left: 120, right: 150, top: 100, bottom: 150 }, 400)).toEqual({ left: 100, right: 150, top: 250, bottom: 280 });
});
