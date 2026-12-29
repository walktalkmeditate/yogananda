import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "../../src/scenes/stage";

type Listener = (event: { data?: unknown }) => void;

/** Stands in for the browser's worker, and answers only when told to. */
class FakeWorker {
  static made: FakeWorker[] = [];
  asked: { number: number; id: string }[] = [];
  private readonly listeners = new Map<string, Listener>();
  constructor() {
    FakeWorker.made.push(this);
  }
  addEventListener(kind: string, listener: Listener) {
    this.listeners.set(kind, listener);
  }
  postMessage(asked: { number: number; id: string }) {
    this.asked.push(asked);
  }
  say(kind: string, data?: unknown) {
    this.listeners.get(kind)?.({ data });
  }
}

const onThePage = { uDrawing: "drawn on the page" };
const scene = { textures: () => onThePage } as unknown as Scene;
const load = async () => (await import("../../src/scenes/drawings")).drawingsFor;

beforeEach(() => {
  FakeWorker.made = [];
  vi.resetModules();
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("OffscreenCanvas", class {});
});
afterEach(() => vi.unstubAllGlobals());

describe("drawings made in a worker", () => {
  it("come back to whoever asked", async () => {
    const drawingsFor = await load();
    const drawings = drawingsFor("a", scene);
    const [worker] = FakeWorker.made;
    worker!.say("message", { number: worker!.asked[0]!.number, drawings: { uDrawing: "from the worker" } });
    expect(await drawings).toEqual({ uDrawing: "from the worker" });
  });
  it("answer both, when the same scene is asked for twice", async () => {
    const drawingsFor = await load();
    const both = Promise.all([drawingsFor("a", scene), drawingsFor("a", scene)]);
    const [worker] = FakeWorker.made;
    for (const { number } of worker!.asked) worker!.say("message", { number, drawings: { uDrawing: number } });
    expect(await both).toHaveLength(2);
  });
  it("are made on the page if the worker breaks, for those waiting and all who ask later", async () => {
    const drawingsFor = await load();
    const waiting = drawingsFor("a", scene);
    FakeWorker.made[0]!.say("error");
    expect(await waiting).toBe(onThePage);
    expect(await drawingsFor("b", scene)).toBe(onThePage);
  });
});
