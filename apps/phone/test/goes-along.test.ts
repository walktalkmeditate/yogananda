import { expect, test } from "vitest";
import { goesAlong, withPhone } from "../goes-along.ts";

test("the apps hold the altars, the book and the bells", () => {
  for (const path of ["", "index.html", "babaji/index.html", "book/1/index.html", "_astro/run.1.js", "voice", "voice/bell-temple.mp3", "voice/bell.mp3", "signs.json"]) expect(goesAlong(path), path).toBe(true);
});
test("recordings of the book and what only a browser needs stay on the site", () => {
  for (const path of ["voice/chapter-1.mp3", "voice/01-01.mp3", "voice/chant-1.json", "card/altar.jpg", "sw.js", "umami.js", "sideways/index.html"]) expect(goesAlong(path), path).toBe(false);
});
test("the phone answers before anything else in a page runs", () => {
  expect(withPhone("<html><head><script>first()</script>")).toBe('<html><head><script src="/phone.js"></script><script>first()</script>');
  expect(() => withPhone("<p>No page</p>")).toThrow();
});
