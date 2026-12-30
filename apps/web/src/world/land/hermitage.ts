import { BoxGeometry, Group, Mesh, PlaneGeometry } from "three";
import { stuff } from "../stuff.ts";

/** The hermitage at Encinitas: long and low, with white walls, a flat roof, and a row of tall windows toward the sea. About a unit wide. */
export function hermitage(): Group {
  const house = new Group();
  const white = stuff({ surface: "albedo = vec3(0.66, 0.62, 0.55) * (0.82 + 0.25 * noise3(vAt * 9.0));" });
  const roof = stuff({ surface: "albedo = vec3(0.26, 0.17, 0.12) * (0.7 + 0.5 * noise(vec2(vOwn.x * 90.0, vOwn.z * 14.0)));" });
  const glass = stuff({
    surface: `
  vec2 pane = vUv * vec2(9.0, 3.0);
  vec2 w = abs(fract(pane) - 0.5);
  float bars = smoothstep(0.41, 0.45, max(w.x, w.y * 0.94));
  float room = 0.55 + 0.45 * noise(vec2(floor(pane.x) * 3.1, 2.0));
  albedo = mix(vec3(0.03), vec3(0.6), bars);
  gloss = 0.7 * (1.0 - bars);
  glows = mix(FIRE, CORE, 0.55) * (1.0 - bars) * room * (0.6 + 0.5 * vUv.y) * uLamps * (1.0 - smoothstep(0.35, 0.75, uDay)) * 1.5;`,
  });
  const block = (wide: number, tall: number, deep: number, x: number, z: number, y = 0) => {
    const walls = new Mesh(new BoxGeometry(wide, tall, deep), white);
    walls.position.set(x, y + tall / 2, z);
    const cap = new Mesh(new BoxGeometry(wide + 0.05, 0.022, deep + 0.05), roof);
    cap.position.set(x, y + tall + 0.011, z);
    house.add(walls, cap);
  };
  const windows = (wide: number, tall: number, x: number, y: number, z: number, turn = 0) => {
    const row = new Mesh(new PlaneGeometry(wide, tall), glass);
    row.position.set(x, y + tall / 2, z);
    row.rotation.y = turn;
    house.add(row);
  };
  block(0.72, 0.2, 0.3, 0, 0);
  block(0.3, 0.29, 0.3, 0.38, -0.04);
  block(0.22, 0.15, 0.24, -0.42, 0.02);
  windows(0.64, 0.14, -0.01, 0.03, 0.1525);
  windows(0.22, 0.11, 0.38, 0.13, 0.1125);
  windows(0.26, 0.14, -0.3625, 0.03, 0, -Math.PI / 2);
  const chimney = new Mesh(new BoxGeometry(0.05, 0.13, 0.06), white);
  chimney.position.set(0.14, 0.26, -0.05);
  house.add(chimney);
  return house;
}
