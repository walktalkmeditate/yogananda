import { describe, expect, it } from "vitest";
import { ranged } from "../../worker/ranged";

const whole = () => new Response("0123456789", { headers: { "Content-Type": "audio/mpeg", ETag: '"a"' } });
const asking = (range?: string) => ranged(new Request("https://yogananda.app/voice/01-01.mp3", range ? { headers: { Range: range } } : {}), whole());

describe("ranged", () => {
  it("sends the whole file when no range is asked for, and says ranges are welcome", async () => {
    const all = await asking();
    expect([all.status, all.headers.get("Accept-Ranges"), await all.text()]).toEqual([200, "bytes", "0123456789"]);
  });
  it("sends the first two bytes Safari asks for to test the server", async () => {
    const part = await asking("bytes=0-1");
    expect([part.status, part.headers.get("Content-Range"), await part.text()]).toEqual([206, "bytes 0-1/10", "01"]);
  });
  it("sends the rest from an open range", async () => {
    expect(await (await asking("bytes=7-")).text()).toBe("789");
  });
  it("sends the end of the file for a range counted from the end", async () => {
    expect(await (await asking("bytes=-3")).text()).toBe("789");
  });
  it("stops at the end of the file", async () => {
    expect((await asking("bytes=8-99")).headers.get("Content-Range")).toBe("bytes 8-9/10");
  });
  it("refuses a range past the end", async () => {
    const none = await asking("bytes=10-");
    expect([none.status, none.headers.get("Content-Range")]).toEqual([416, "bytes */10"]);
  });
  it("sends the whole file for a range it doesn't understand", async () => {
    expect((await asking("bytes=0-1,4-5")).status).toBe(200);
  });
  it("keeps the kind of file and its tag", async () => {
    const part = await asking("bytes=0-1");
    expect([part.headers.get("Content-Type"), part.headers.get("ETag")]).toEqual(["audio/mpeg", '"a"']);
  });
  it("says how long a file is when only that is asked", async () => {
    const head = await ranged(new Request("https://yogananda.app/voice/01-01.mp3", { method: "HEAD", headers: { Range: "bytes=0-1" } }), new Response(null, { headers: { "Content-Length": "10" } }));
    expect([head.status, head.headers.get("Content-Length")]).toEqual([200, "10"]);
  });
  it("passes on a missing file", async () => {
    const missing = await ranged(new Request("https://yogananda.app/voice/x.mp3", { headers: { Range: "bytes=0-1" } }), new Response("no", { status: 404 }));
    expect(missing.status).toBe(404);
  });
});
