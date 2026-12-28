import { describe, it, expect } from "vitest";
import { status, useFakeNet } from "./fake-net";
import { trackEvent } from "../../worker/analytics";

const net = useFakeNet();

describe("trackEvent", () => {
  it("POSTs to {umamiHost}/api/send with an event payload", async () => {
    let capturedBody: unknown = null;
    net.on("https://umami.example.org/api/send", async (request) => {
        capturedBody = await request.json();
        return new Response("ok");
      });

    await trackEvent({
      request: new Request("https://yogananda.app/kriya", {
        headers: { "User-Agent": "ua", "Accept-Language": "en-US" },
      }),
      umamiHost: "https://umami.example.org",
      websiteId: "abc-123",
      name: "redirect",
      data: { slug: "kriya", destination: "https://example.org/kriya" },
    });

    expect(capturedBody).toMatchObject({
      type: "event",
      payload: {
        website: "abc-123",
        hostname: "yogananda.app",
        url: "/kriya",
        name: "redirect",
        data: { slug: "kriya", destination: "https://example.org/kriya" },
      },
    });
  });

  it("does not throw when the request fails", async () => {
    net.on("https://umami.example.org/api/send", status(500, "boom"));

    await expect(
      trackEvent({
        request: new Request("https://yogananda.app/x"),
        umamiHost: "https://umami.example.org",
        websiteId: "abc-123",
        name: "miss",
      }),
    ).resolves.toBeUndefined();
  });
});
