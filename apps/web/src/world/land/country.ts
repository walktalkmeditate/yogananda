import { Group } from "three";
import sheets from "../../lands/sheets.json";
import { chance, flock, SHY_AFTER_S } from "./animals.ts";
import type { Land } from "./land.ts";
import { mist } from "./mist.ts";
import { NightLights } from "./night-lights.ts";
import { grounded, Placed, Sheet, together } from "./photograph.ts";
import { remembered } from "./remembered.ts";

const [HORIZON, MIDDLE] = [620, 750];
/** The first and last rows of the trees in front. */
const [, TREES_TOP, , TREES_END] = sheets["valley-trees"].box as [number, number, number, number];
/** The printer's caption is below this row, left of these columns. The leaves above go on over it. */
const CAPTION = { row: 1106, from: 500, to: 440 };
const [SNOWS_AWAY, TREES_AWAY] = [140, 5];
const GLIMMERS = 22;
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The valley comes toward the eye from the foot of the snows. */
const valleyAway = (_: number, row: number) => SNOWS_AWAY / (1 + 13 * smooth(600, 1100, row));

/** The snows over a valley, seen from between great trees around 1890, near where Yogananda's family went for the summer. All five stand before it. */
export async function makeCountry(): Promise<Land> {
  const group = new Group();
  /* The wind goes through the tops of the trees, and their feet stay where they are. */
  const wind = `
  uv.y -= 2.0 * max(0.0, vPhoto.y - ${CAPTION.row.toFixed(1)}) / ${(TREES_END - TREES_TOP).toFixed(1)} * smoothstep(${CAPTION.from.toFixed(1)}, ${CAPTION.to.toFixed(1)}, vPhoto.x);
  float high = smoothstep(1050.0, 150.0, vPhoto.y);
  float gust = 0.5 + 0.5 * sin(uTime * 0.31 + vPhoto.x * 0.002);
  uv.x += (1.0 - 0.8 * uCalm) * high * (0.0011 * sin(uTime * 0.7 + vPhoto.x * 0.006) + 0.0009 * gust * (noise(vPhoto * 0.05 + vec2(uTime * 1.3, 0.0)) - 0.5));
  uv.y += (1.0 - 0.8 * uCalm) * high * 0.0008 * gust * (noise(vPhoto.yx * 0.06 + vec2(uTime * 1.1, 9.0)) - 0.5);`;
  const far = { away: valleyAway, steps: [24, 24] as [number, number], order: 1, surface: "albedo = mix(albedo, pow(albedo, vec3(1.5)) * vec3(1.15, 1.3, 1.5), smoothstep(720.0, 600.0, vPhoto.y)); n = normalize(mix(vec3(0.0, 0.0, 1.0), vec3(0.0, 0.8, 0.6), smoothstep(560.0, 1000.0, vPhoto.y)));" };
  const [snows, trees, leftward, rightward] = await Promise.all([
    Sheet.of("valley-snows", far),
    Sheet.of("valley-trees", { away: () => TREES_AWAY, moves: wind, order: 4 }),
    Sheet.of("valley-snows", { ...far, mirrored: 27 }),
    Sheet.of("valley-snows", { ...far, mirrored: 1475 }),
  ]);
  const photograph = together([snows, leftward, rightward, trees]);
  const village = new NightLights([{ from: [840, 740], to: [980, 950], many: 26 }, { from: [570, 780], to: [820, 900], many: 12 }, { from: [1100, 680], to: [1470, 820], many: 16 }, { from: [230, 700], to: [560, 800], many: 6 }], { away: (column, row) => valleyAway(column, row) * 0.96, size: 0.009 });
  const [high, low] = [mist({ thick: 0.5, drifts: 0.005, order: 2 }), mist({ thick: 0.62, drifts: -0.01, order: 3 })];
  const birds = flock(7, { y: 5, z: -26, wide: 20, size: 0.32, pace: 0.9 });
  group.add(photograph.group, village.points, high, low, birds.group);
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 750, column: MIDDLE, at: 0 });

  /* Lamps all over the valley. */
  const onTheirNight = remembered(48, (i) => {
    const [column, row] = [40 + 1420 * chance(i + 70), 680 + 240 * chance(i)];
    const away = valleyAway(column, row) * 0.95;
    return { ...placed.at(column, row, away), size: 0.0085 * away };
  });

  return {
    group,
    facing: { rises: 0.012, sets: -0.012 },
    weather: { cloud: 0.34, fog: [0.0006, 0.002, 4], ground: -8 },
    moon: { wide: [0.27, 0.1], upright: [0.32, 0.075] },
    fit(wide, far, bare) {
      const upright = wide < 0.8;
      const scale = upright ? (bare ? 790 : 1050) : Math.min(780, 1450 / (wide + 0.2));
      /* The highest snow is seen just over the pictures. */
      const over = (upright ? 0.4 : 0.3) - (HORIZON - 488) / scale;
      const eye = bare ? grounded(over, HORIZON, TREES_END, scale) : over;
      placed = new Placed({ eye, far, horizon: HORIZON, scale, column: MIDDLE, at: 0 });
      photograph.place(placed);
      village.place(placed);
      ([[high, 628, 0.15], [low, 800, 0.26]] as const).forEach(([bank, row, tall]) => {
        /* It stands before all the ground that it covers, or the ground would cut it off along a straight line. */
        const off = 0.96 * valleyAway(MIDDLE, row + (tall / 2) * scale);
        const { x, y, z } = placed.at(MIDDLE, row, off);
        bank.position.set(x, y, z);
        bank.scale.set((Math.max(wide, 1) + 0.5) * (off / far), tall * (off / far), 1);
      });
      return eye;
    },
    step(now) {
      birds.step(now.time, now.day > 0.3);
    },
    burning: onTheirNight,
    /* Fireflies after dark, and gold dust in the light of day. */
    glimmers({ still, time, day, wide }) {
      const here = smooth(SHY_AFTER_S, SHY_AFTER_S + 8, still);
      if (here === 0 || still === Infinity) return [];
      return Array.from({ length: GLIMMERS }, (_, i) => {
        const [slow, own] = [0.05 + 0.05 * chance(i), i * 2.4];
        const blinks = day > 0.4 ? 0.5 + 0.5 * Math.sin(time * 1.3 + own) : Math.max(0, Math.sin(time * (0.7 + 0.5 * chance(i + 8)) + own * 3)) ** 2;
        return {
          x: wide * (0.5 + 0.47 * Math.sin(time * slow + own) + 0.03 * Math.sin(time * 0.9 + own)),
          y: 0.4 + 0.3 * Math.sin(time * slow * 1.3 + own * 1.7) + 0.02 * Math.sin(time * 1.1 + own),
          size: day > 0.4 ? 0.007 : 0.015,
          shown: here * blinks * (day > 0.4 ? 0.6 : 1),
        };
      });
    },
  };
}
