import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noticeTheEnd } from "../../src/book/finish.ts";
import { finish, finished } from "../../src/book/kept.ts";

const last = { id: "b9.u3" } as HTMLElement;
let see: (isSeen: boolean) => void;
let watched: Element[];

beforeEach(() => {
  const shelf = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => void shelf.set(key, value) });
  watched = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
        see = (isIntersecting) => tell([{ isIntersecting }]);
      }
      observe = (one: Element) => void watched.push(one);
      disconnect = () => void (watched = []);
    },
  );
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a chapter", () => {
  it("is finished once its last words have been in view for a moment", () => {
    noticeTheEnd(7, [{} as HTMLElement, last]);
    expect(watched).toEqual([last]);
    see(true);
    vi.advanceTimersByTime(1000);
    expect(finished()).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(finished()).toEqual([7]);
    expect(watched).toEqual([]);
  });
  it("isn't when they only flew by", () => {
    noticeTheEnd(7, [last]);
    see(true);
    vi.advanceTimersByTime(300);
    see(false);
    vi.advanceTimersByTime(5000);
    expect(finished()).toEqual([]);
  });
  it("is finished only once, however often it is read", () => {
    finish(7);
    finish(9);
    finish(7);
    expect(finished()).toEqual([7, 9]);
  });
  it("is finished if its saint's lamp was lit, before this was kept", () => {
    localStorage.setItem("altar.saints", "[3,7]");
    finish(7);
    expect(finished().sort()).toEqual([3, 7]);
  });
});
