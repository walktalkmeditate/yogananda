import { expect, it, vi } from "vitest";
import { seenAt, seenFrom } from "../../src/world/window-camera.ts";

/* The air is as large as the window. */
vi.stubGlobal("innerWidth", 1600);
vi.stubGlobal("innerHeight", 1000);
vi.stubGlobal("scrollY", 0);
const { Loose } = await import("../../src/world/loose.ts");

const WIDE = 1.6;
const EYE = { x: 0, y: 0.1, far: 1.5 };

/** The oldest and the newest of the smoke, where an eye sees it. */
function newestSmoke(tip: { at: [number, number]; z: number }, eye: typeof EYE) {
  const loose = new Loose({ petal: "vec3(1.0)" });
  loose.step({ tip, floor: 1, glimmers: [] }, WIDE, EYE, 0);
  const at = loose.threads[0]!.mesh.geometry.getAttribute("position");
  const last = loose.threads[0]!.mesh.geometry.drawRange.count / 6;
  const [left, right] = [last * 2, last * 2 + 1].map((i) => ({ x: at.getX(i), y: at.getY(i), z: at.getZ(i) }));
  return seenFrom({ x: (left!.x + right!.x) / 2, y: (left!.y + right!.y) / 2, z: left!.z }, eye);
}

it("the smoke begins at the burning tip, wherever the stick stands", () => {
  const { x, y } = newestSmoke({ at: [0.55, 0.62], z: 0.2 }, EYE);
  expect(x).toBeCloseTo(0.55 - WIDE / 2, 1.7);
  expect(y).toBeCloseTo(0.5 - 0.62, 1.7);
});

it("the smoke stays at the tip when the eye moves", () => {
  const tip = seenAt({ x: 0.55 - WIDE / 2, y: 0.5 - 0.62 }, 0.2, EYE);
  const moved = { ...EYE, x: 0.07 };
  const { x } = newestSmoke({ at: [0.55, 0.62], z: 0.2 }, moved);
  expect(x).toBeCloseTo(seenFrom({ ...tip, z: 0.2 }, moved).x, 1.7);
});
