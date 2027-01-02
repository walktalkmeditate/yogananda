import { describe, expect, it } from "vitest";
import { Leaving } from "../../src/world/leaving.ts";

const EYE = { x: 0, y: 0, far: 1.5 };
const up = (along: number) => ({ x: 0.3, y: -0.4 + 0.8 * along });
const shining = (leaving: Leaving) => leaving.group.children.filter(({ visible }) => visible);

describe("what was given to a flower", () => {
  it("goes up once its petal has fallen", () => {
    const leaving = new Leaving();
    leaving.go(up);
    leaving.step(EYE, 2);
    const early = shining(leaving)[0]!.position.y;
    leaving.step(EYE, 6);
    expect(shining(leaving)[0]!.position.y).toBeGreaterThan(early);
  });
  it("is gone in the end", () => {
    const leaving = new Leaving();
    leaving.go(up);
    leaving.step(EYE, 60);
    expect(shining(leaving)).toHaveLength(0);
  });
});
