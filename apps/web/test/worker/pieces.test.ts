import { describe, expect, it } from "vitest";
import { pieced } from "../../worker/pieces";

const FILES: Record<string, string> = {
  "/voice/chapter-7/whole.json": JSON.stringify({ size: 10, piece: 4, tag: "abc" }),
  "/voice/chapter-7/0.mp3": "0123",
  "/voice/chapter-7/1.mp3": "4567",
  "/voice/chapter-7/2.mp3": "89",
};

function asking(headers: Record<string, string> = {}, path = "/voice/chapter-7.mp3", method = "GET"): { sent: Promise<Response | undefined>; fetched: string[] } {
  const fetched: string[] = [];
  const file = async (name: string): Promise<Response> => {
    fetched.push(name);
    return FILES[name] === undefined ? new Response("no", { status: 404 }) : new Response(FILES[name]);
  };
  return { sent: pieced(new Request(`https://yogananda.app${path}`, { headers, method }), file), fetched };
}

describe("pieced", () => {
  it("sends the whole chapter from its pieces", async () => {
    const all = (await asking().sent)!;
    expect([all.status, all.headers.get("Accept-Ranges"), all.headers.get("Content-Type"), await all.text()]).toEqual([200, "bytes", "audio/mpeg", "0123456789"]);
  });
  it("sends a part that lies across two pieces", async () => {
    const part = (await asking({ Range: "bytes=2-5" }).sent)!;
    expect([part.status, part.headers.get("Content-Range"), await part.text()]).toEqual([206, "bytes 2-5/10", "2345"]);
  });
  it("fetches only the pieces a part lies in", async () => {
    const { sent, fetched } = asking({ Range: "bytes=5-6" });
    await (await sent)!.text();
    expect(fetched).toEqual(["/voice/chapter-7/whole.json", "/voice/chapter-7/1.mp3"]);
  });
  it("sends the rest from an open range", async () => {
    expect(await (await asking({ Range: "bytes=7-" }).sent)!.text()).toBe("789");
  });
  it("refuses a range past the end", async () => {
    const none = (await asking({ Range: "bytes=10-" }).sent)!;
    expect([none.status, none.headers.get("Content-Range")]).toEqual([416, "bytes */10"]);
  });
  it("sends the whole of a chapter that was recorded again since the player's first part", async () => {
    expect((await asking({ Range: "bytes=2-5", "If-Range": '"old"' }).sent)!.status).toBe(200);
  });
  it("sends nothing to a browser that has it already", async () => {
    expect((await asking({ "If-None-Match": '"abc"' }).sent)!.status).toBe(304);
  });
  it("says how long a chapter is when only that is asked", async () => {
    const { sent, fetched } = asking({}, "/voice/chapter-7.mp3", "HEAD");
    const answer = (await sent)!;
    expect([answer.headers.get("Content-Length"), fetched.length]).toEqual(["10", 1]);
  });
  it("passes on a chapter that isn't recorded", async () => {
    expect((await asking({}, "/voice/chapter-8.mp3").sent)!.status).toBe(404);
  });
  it("leaves every other recording alone", async () => {
    expect(await asking({}, "/voice/01-01.mp3").sent).toBeUndefined();
  });
});

describe("a chant", () => {
  it("is sent from its pieces as a chapter is", async () => {
    const { sent, fetched } = asking({}, "/voice/chant-door-of-my-heart-behind.mp3");
    await sent;
    expect(fetched).toEqual(["/voice/chant-door-of-my-heart-behind/whole.json"]);
  });
});
