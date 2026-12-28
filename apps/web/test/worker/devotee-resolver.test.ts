import { describe, it, expect } from "vitest";
import { jsonPage, status, useFakeNet } from "./fake-net";
import { listDevoteeSlugs, resolveDevotee } from "../../worker/devotee-resolver";

const net = useFakeNet();

const DEVOTEES_FIXTURE = JSON.stringify([
  { slug: "rama", url: "https://templeofjoy.org/community/rama" },
  { slug: "steven-ross", url: "https://templeofjoy.org/community/steven-ross" },
]);

describe("resolveDevotee", () => {
  it("returns the canonical URL for a known slug", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(DEVOTEES_FIXTURE));

    const url = await resolveDevotee("rama");
    expect(url).toBe("https://templeofjoy.org/community/rama");
  });

  it("returns null for an unknown slug", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(DEVOTEES_FIXTURE));

    const url = await resolveDevotee("nobody");
    expect(url).toBeNull();
  });

  it("matches case-insensitively", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(DEVOTEES_FIXTURE));

    const url = await resolveDevotee("STEVEN-ROSS");
    expect(url).toBe("https://templeofjoy.org/community/steven-ross");
  });

  it("returns null when the upstream JSON is unreachable", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", status(500, "boom"));

    const url = await resolveDevotee("rama");
    expect(url).toBeNull();
  });

  it("returns null when the upstream returns malformed data", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage('"not-an-array"'));

    const url = await resolveDevotee("rama");
    expect(url).toBeNull();
  });

  it("filters out malformed entries (missing slug or url)", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(JSON.stringify([
        { slug: "good", url: "https://templeofjoy.org/community/good" },
        { slug: 42, url: "https://example.com" },
        { url: "https://example.com" },
        null,
        { slug: "another", url: "https://templeofjoy.org/community/another" },
      ])));

    const slugs = await listDevoteeSlugs();
    expect(slugs).toEqual(["good", "another"]);
  });
});
