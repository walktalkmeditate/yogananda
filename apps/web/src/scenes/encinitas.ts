import { boulder, fade, gray, line, palm, seeded, shape, sheet } from "./drawing.ts";
import view from "./encinitas.glsl?raw";
import { pacificLife } from "./life.ts";
import type { Scene } from "./stage.ts";
import { type Area, bobbing, openPlaces, standing } from "./standing.ts";

const BLUFF = { x: 0.6, y: -0.34, width: 1.3, height: 0.8 };
const SAILING_S = 420;

/**
 * The hermitage on its point, after the 1946 book's aerial photograph: low white wings with pitched roofs,
 * stepped along the bluff, tall windows to the sea, and a dark grove behind.
 */
export function drawBluff(): { bluff: HTMLCanvasElement; lights: HTMLCanvasElement } {
  const { canvas, ink } = sheet(BLUFF.x, BLUFF.y, BLUFF.width, BLUFF.height, 1050);
  const glow = sheet(BLUFF.x, BLUFF.y, BLUFF.width, BLUFF.height, 1050, "black");
  glow.ink.shadowColor = "rgba(255,255,255,0.85)";
  glow.ink.shadowBlur = 18;
  const random = seeded(1936);
  const between = (a: number, b: number) => a + (b - a) * random();
  const rim = (x: number) => 0.022 - 0.045 * Math.max(0, (1.62 - x) / 0.9) + (x > 1.6 ? (x - 1.6) * 0.28 : 0);

  /** The eucalyptus grove: tall pale stems under loose, ragged crowns. */
  const tree = (x: number, ground: number, size: number, tone: number) => {
    line(ink, [[x, ground + 0.02], [x + size * 0.04, ground - size * 0.5], [x - size * 0.02, ground - size]], gray(tone * 1.5), size * 0.035);
    for (let clump = 0; clump < 9; clump += 1) {
      const cx = x + between(-0.36, 0.36) * size;
      const cy = ground - size * between(0.55, 1.12);
      const wide = size * between(0.12, 0.24);
      for (let leaf = 0; leaf < 130; leaf += 1) {
        const angle = random() * Math.PI * 2;
        const out = Math.pow(random(), 0.6) * wide;
        const y = cy + Math.sin(angle) * out * 0.62;
        const light = y < cy - wide * 0.15 ? 1.75 : 0.85;
        ink.fillStyle = gray(tone * light * between(0.6, 1.25), 0.85);
        ink.beginPath();
        ink.ellipse(cx + Math.cos(angle) * out, y, size * 0.014, size * 0.007, between(0, 3), 0, Math.PI * 2);
        ink.fill();
      }
    }
  };
  for (let i = 0; i < 17; i += 1) tree(0.7 + i * 0.045, rim(0.7 + i * 0.045), between(0.13, 0.22), between(0.15, 0.24));
  palm(ink, 1.36, rim(1.36), 0.2, 0.06, 0.26, random);
  palm(ink, 1.3, rim(1.3), 0.25, -0.05, 0.22, random);

  const edge: [number, number][] = [[BLUFF.x, rim(BLUFF.x)]];
  for (let x = BLUFF.x; x <= 1.72; x += 0.02) edge.push([x, rim(x) + between(-0.002, 0.002)]);
  const foot: [number, number][] = [[1.735, 0.062], [1.728, 0.09], [1.708, 0.12], [1.712, 0.15], [1.684, 0.19], [1.676, 0.23], [1.64, 0.27], [1.628, 0.31], [1.59, 0.36], [1.56, 0.41], [1.5, 0.46], [BLUFF.x, 0.46]];
  shape(ink, [...edge, ...foot], fade(ink, [0, 0], [0, 0.42], [0.6, 0.5, 0.36]));
  /* Sandstone, fluted by rain: soft dark gullies between pale ribs, shelving to rock at the foot. */
  for (let i = 0; i < 520; i += 1) {
    const x = between(BLUFF.x, 1.71);
    const top = rim(x) + between(0.008, 0.05);
    const fall = between(0.05, 0.3) * (0.35 + 0.5 * (x - BLUFF.x));
    const dark = random() < 0.55;
    const wander = between(-0.012, 0.016);
    line(ink, [[x, top], [x + wander * 0.4, top + fall * 0.4], [x + wander, top + fall]], gray(dark ? between(0.16, 0.3) : between(0.68, 0.86), between(0.05, 0.2)), between(0.002, 0.014));
  }
  ink.globalCompositeOperation = "destination-out";
  shape(ink, [...foot.slice(0, -1), [1.5, 0.47], [1.95, 0.47], [1.95, 0.05]], "black");
  ink.globalCompositeOperation = "source-over";
  for (let i = 0; i < 520; i += 1) {
    const x = between(BLUFF.x, 1.71);
    ink.fillStyle = gray(between(0.14, 0.44), 0.8);
    ink.beginPath();
    ink.ellipse(x, rim(x) + between(-0.004, 0.012), between(0.003, 0.011), between(0.002, 0.006), 0, 0, Math.PI * 2);
    ink.fill();
  }

  const wing = (x: number, wide: number, tall: number, windows: number, lit: number) => {
    const ground = rim(x + wide / 2) + 0.004;
    const top = ground - tall;
    shape(ink, [[x, ground], [x, top], [x + wide, top], [x + wide, ground]], fade(ink, [x, 0], [x + wide, 0], [0.82, 0.98]));
    shape(ink, [[x - 0.006, top + 0.002], [x + wide * 0.16, top - tall * 0.42], [x + wide * 0.9, top - tall * 0.42], [x + wide + 0.008, top + 0.002]], fade(ink, [0, top - tall * 0.4], [0, top], [0.72, 0.56]));
    for (let i = 0; i < windows; i += 1) {
      const w = (wide / windows) * 0.66;
      const at = x + ((i + 0.5) / windows) * wide - w / 2;
      shape(ink, [[at, ground - tall * 0.12], [at, top + tall * 0.14], [at + w, top + tall * 0.14], [at + w, ground - tall * 0.12]], gray(0.2));
      line(ink, [[at + w / 2, ground - tall * 0.12], [at + w / 2, top + tall * 0.14]], gray(0.85), 0.0016);
      if (i < lit) shape(glow.ink, [[at, ground - tall * 0.12], [at, top + tall * 0.14], [at + w, top + tall * 0.14], [at + w, ground - tall * 0.12]], gray(0.9));
    }
  };
  wing(1.37, 0.09, 0.05, 3, 1);
  wing(1.44, 0.09, 0.058, 3, 0);
  wing(1.505, 0.125, 0.082, 4, 4);
  shape(ink, [[1.522, -0.06], [1.522, -0.115], [1.54, -0.115], [1.54, -0.06]], gray(0.94));
  line(ink, [[1.64, rim(1.64)], [1.66, 0.06], [1.68, 0.09]], gray(0.8, 0.8), 0.004);
  /* Fallen rock along the foot, larger as it comes nearer. */
  for (let i = 0; i < 130; i += 1) {
    const near = i / 130;
    const y = 0.17 + 0.25 * near;
    const x = 1.725 - 0.62 * (y - 0.1) - between(-0.05, 0.03) * (0.5 + near);
    boulder(ink, x, y, between(0.006, 0.016) * (0.5 + 1.1 * near), between(0.2, 0.42), random);
  }
  return { bluff: canvas, lights: glow.canvas };
}

function drawSail(): HTMLCanvasElement {
  const { canvas, ink } = sheet(0, 0, 1, 1, 256);
  shape(ink, [[0.2, 0.86], [0.3, 0.95], [0.72, 0.95], [0.84, 0.85]], gray(0.7));
  line(ink, [[0.5, 0.88], [0.5, 0.06]], gray(0.4), 0.014);
  shape(ink, [[0.48, 0.09], [0.48, 0.82], [0.14, 0.82]], gray(0.97));
  shape(ink, [[0.53, 0.18], [0.53, 0.82], [0.8, 0.82]], gray(0.88));
  return canvas;
}

const sailAt = (time: number): [number, number, number, number] => {
  const along = (time / SAILING_S + 0.45) % 1;
  return [2.55 - along * 1.0, 0.012 + 0.0008 * Math.sin(time * 0.6), 0.05, 0];
};

/** The sea, out from where the surf breaks under the bluff. */
const SEA: Area = { left: 1.8, top: 0.02, bottom: (x) => (x - 1.7) / 1.02 };

export const encinitas: Scene = {
  view,
  vessel: "lotus",
  width: 2.4,
  horizon: (portrait) => (portrait ? 0.26 : 0.34),
  moon: [1.98, -0.27],
  scale: (aspect) => (aspect > 1.8 ? aspect / 1.8 : Math.min(1, Math.max(0.52, aspect / 1.35))),
  textures() {
    const { bluff, lights } = drawBluff();
    return { uBluff: bluff, uLights: lights, uSail: drawSail() };
  },
  uniforms(time) {
    const along = (time * 0.017) % 1.6;
    return {
      uBluffAt: [BLUFF.x, BLUFF.y, BLUFF.width, BLUFF.height],
      uSailAt: sailAt(time),
      uGull: [2.6 - along, -0.09 - 0.07 * Math.sin(along * 3.1), 0.026, 0.3 + 0.32 * Math.max(0, Math.sin(time * 0.35)) * Math.sin(time * 5)],
    };
  },
  offered(lamp, view) {
    const at = standing(lamp.where ?? openPlaces(view, SEA)[lamp.slot]!, view, SEA);
    return [...bobbing(at, lamp), (view.portrait ? 0.021 : 0.015) + 0.085 * Math.min(0.25, at[1])];
  },
  life: pacificLife(SEA),
  spots(time) {
    const [x, y, size] = sailAt(time);
    return {
      hermitage: [1.52, -0.03],
      sail: [x, y - size * 0.45],
    };
  },
};
