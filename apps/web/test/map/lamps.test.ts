import type { Stop } from "@yogananda/core";
import { parse } from "yaml";
import { describe, expect, it, vi } from "vitest";
import written from "../../../../content/journey.yaml?raw";

vi.mock("../../src/map/ground.ts", () => ({}));
const { drawnTogether, whereAll } = await import("../../src/map/lamps.ts");
const { cameraOf, limbToward, seenAt, viewOver } = await import("../../src/map/view.ts");

const { places: journey } = parse(written) as { places: Stop[] };
const where = whereAll(journey);
const of = (id: string) => where[journey.findIndex((stop) => stop.id === id)]!;

describe("the places of the book", () => {
  it("are in India, but for the West beyond the snows, and one that is nowhere", () => {
    const beyond = journey.filter((_, i) => where[i]!.kind === "beyond").map(({ id }) => id);
    expect(beyond).toEqual(["boston", "santa-rosa", "konnersreuth", "london", "encinitas"]);
    expect(of("within").kind).toBe("within");
  });
  it("know how near the next lamp is", () => {
    const [serampore, mysore] = [of("serampore"), of("mysore")] as { nearest: number }[];
    expect(serampore!.nearest * 6371).toBeLessThan(15);
    expect(mysore!.nearest * 6371).toBeGreaterThan(500);
  });
});

describe("the lamps beyond the snows", () => {
  const ways = where.flatMap((one) => (one.kind === "beyond" ? [one.direction] : []));
  it.each([[1512, 860], [393, 852], [852, 393]])("are all in a window of %d by %d, apart, and in their order from west to east", (wide, high) => {
    const window = { wide, high };
    const camera = cameraOf(viewOver(window), window);
    const across = drawnTogether(ways, window).map((one) => (seenAt(limbToward(camera, one), camera).x + 1) / 2);
    const sorted = [...across].sort((a, b) => a - b);
    expect(sorted[0]).toBeGreaterThan(0.05);
    expect(sorted.at(-1)).toBeLessThan(0.95);
    sorted.slice(1).forEach((one, i) => expect(one - sorted[i]!).toBeGreaterThan(0.1));
    const order = (all: number[]) => all.map((_, i) => i).sort((a, b) => all[a]! - all[b]!);
    expect(order(across)).toEqual(order(ways));
  });
});
