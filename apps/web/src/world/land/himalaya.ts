import { type Afloat, Answers, FOUND, type Point } from "@yogananda/core";
import { Group } from "three";
import { air } from "../air.ts";
import type { Burning } from "../fire.ts";
import { chance, flock, SHY_AFTER_S } from "./animals.ts";
import { goldenPalace } from "./gold.ts";
import type { Land, Now, Spot3 } from "./land.ts";
import { mist } from "./mist.ts";
import { NightLights } from "./night-lights.ts";
import { along, Placed, Sheet, together } from "./photograph.ts";
import { remembered } from "./remembered.ts";
import { SetLamps } from "./set-lamps.ts";

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const [HORIZON, MIDDLE] = [430, 756];
/** The top of the snows, and of each ridge before them, as they run across the photograph, and how far off the foot of each is. */
const SKYLINE = along([[36, 268], [200, 232], [380, 210], [470, 225], [620, 186], [760, 232], [830, 210], [920, 228], [1050, 250], [1150, 222], [1230, 258], [1275, 240], [1350, 250], [1476, 285]]);
const RIDGES = [
  { top: along([[36, 430], [350, 405], [600, 435], [700, 465], [860, 440], [930, 432], [1020, 460], [1476, 480]]), away: 74 },
  { top: along([[36, 455], [270, 465], [360, 442], [420, 445], [560, 500], [620, 505], [700, 468], [800, 466], [950, 505], [1060, 510], [1150, 520], [1350, 575], [1476, 565]]), away: 44 },
  { top: along([[36, 545], [150, 548], [270, 575], [380, 585], [780, 575], [880, 600], [1030, 608], [1180, 650], [1476, 690]]), away: 24 },
];
/** The green hill in front, which stands by itself, and the edge of it against the valley. */
const HILL_AWAY = 6;
const CREST = along([[36, 942], [250, 945], [420, 955], [600, 952], [700, 970], [860, 985], [1010, 1022], [1200, 1002], [1476, 1002]]);
/** The last row of the hill that is seen over the ledge. */
const LAST_IN_SIGHT = 1040;
const FIRE = { column: 1075, row: 1030 };
const BLANKET = { column: 1290, row: 1024 };

/** How long ago a still picture was called into, so its lights have come. */
const STILL_SINCE_S = 3;
const ON_HIS_NIGHT = 42;
/** In seconds after a lamp is set in the mountain: when the palace begins to gather, how long that takes, and how long it stands. */
const [GATHERS_AFTER, GATHERS, STANDS] = [1.2, 5.5, 8];
const palaceAt = (since: number) => smooth(GATHERS_AFTER, GATHERS_AFTER + GATHERS, since) * (1 - smooth(GATHERS_AFTER + GATHERS + STANDS, GATHERS_AFTER + 2 * GATHERS + STANDS, since));

/** The snows of the Himalaya around 1890, over ridge behind ridge. Whoever calls is answered: a light comes on wherever they are touched. */
export async function makeHimalaya(): Promise<Land> {
  const group = new Group();
  const answers = new Answers();
  const away = (column: number, row: number): number => {
    const nth = RIDGES.findLastIndex(({ top }) => row >= top(column));
    if (nth < 0) return 130;
    const [here, next] = [RIDGES[nth]!, RIDGES[nth + 1]];
    return here.away * (1 - 0.25 * smooth(here.top(column), next?.top(column) ?? 936, row));
  };
  const [snows, hill] = await Promise.all([Sheet.of("snows", { away, steps: [96, 80], order: 1, surface: "albedo = mix(albedo * vec3(0.8, 0.9, 1.02), pow(albedo, vec3(1.25)) * vec3(1.12, 1.24, 1.42), smoothstep(400.0, 300.0, vPhoto.y));" }), Sheet.of("snows-hill", { away: () => HILL_AWAY, order: 4 })]);
  const range = together([snows]);
  const [farMist, midMist, nearMist] = [mist({ thick: 0.5, drifts: 0.006, order: 2 }), mist({ thick: 0.62, drifts: -0.009, order: 2 }), mist({ thick: 0.7, drifts: 0.014, order: 3 })];
  const huts = new NightLights([{ from: [325, 985], to: [350, 1020], many: 4 }, { from: [440, 958], to: [500, 975], many: 4 }], { away: () => HILL_AWAY, size: 0.012 });
  const eagles = flock(3, { y: 4.2, z: -22, wide: 16, size: 0.42, pace: 0.55 });
  const palace = goldenPalace();
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 742, column: MIDDLE, at: 0 });
  let nearby = placed;

  /** Where a point of the photograph stands. The hill in front begins at its own crest. */
  const place = (column: number, row: number): Spot3 => (row > CREST(column) ? nearby.at(column, row, HILL_AWAY * 0.99) : placed.at(column, row, away(column, row) * 0.985));
  const shares: Point[] = [[0.5, 1012], [0.62, 1030], [0.42, 1000], [0.74, 1022], [0.86, 1030], [0.56, 1040], [0.68, 1008], [0.93, 1018]];
  const lamps = new SetLamps({
    size: 0.1,
    reach: 0.9,
    power: 0.8,
    /* On a phone only the end of the hill is seen beside his picture. */
    places: ({ wide }) =>
      shares.map(([across, row]) => {
        const column = wide < 0.8 ? 1050 + 110 * across : 36 + 1440 * across;
        return place(column, Math.max(row, CREST(column) + 8));
      }),
    at: ([column, row]) => place(column, row),
  });
  group.add(range.group, farMist, midMist, nearMist, hill.mesh, huts.points, eagles.group, palace.points, lamps.group);

  let words: string | undefined;
  let called = 0;
  const call = (at: Point) => {
    answers.call(at, air.uTime.value);
    if (called === 0) words = FOUND.babaji;
    called += 1;
  };
  const onHisNight = remembered(ON_HIS_NIGHT, (i) => {
    const column = 90 + 1330 * chance(i + 60);
    const row = SKYLINE(column) + 90 + 520 * chance(i + 3);
    const spot = place(column, row);
    return { ...spot, size: 0.0095 * (1.5 - spot.z) };
  });
  /* Travelers with lanterns, who come along the near ridge when someone is still. */
  const walk = (now: Now): Burning[] => {
    const since = now.still - SHY_AFTER_S;
    if (since <= 0 || now.still === Infinity || now.day > 0.4) return [];
    return [0, 1, 2].flatMap((i): Burning[] => {
      const gone = (since * 0.5 - i * 2.2) / 60;
      if (gone < 0) return [];
      const column = 1470 - (gone % 1) * 900;
      const { x, y, z } = placed.at(column, RIDGES.at(-1)!.top(column) + 3, 23.4);
      return [{ x, y: y + 0.05 * Math.abs(Math.sin(now.time * 2.4 + i)), z, size: 0.2, lean: 0, height: 1, lit: 1, seed: i, reach: 1.5, power: 0.6 }];
    });
  };
  const fire = () => nearby.at(FIRE.column, FIRE.row, HILL_AWAY * 0.98);

  const land: Land = {
    group,
    facing: { rises: 0.2, sets: -0.2 },
    weather: { cloud: 0.3, fog: [0.0006, 0.0026, 5], ground: -14 },
    moon: { wide: [0.5, 0.068], upright: [0.36, 0.047] },
    snow: true,
    fit(wide, far) {
      const upright = wide < 0.8;
      const eye = upright ? 0.2 : 0.1;
      const scale = upright ? 1150 : 1440 / (wide + 0.2);
      placed = new Placed({ eye, far, horizon: HORIZON, scale, column: upright ? 640 : MIDDLE, at: 0 });
      /* The hill is brought up to where the ledge leaves it in sight. */
      const [under, large] = upright ? [0.145, 800] : [0.2, scale];
      nearby = new Placed({ eye, far, horizon: 1000 - (eye + under) * large, scale: large, column: upright ? 980 : MIDDLE, at: 0 });
      range.place(placed);
      hill.place(nearby);
      huts.place(nearby);
      ([[farMist, 58, 452, 0.2], [midMist, 34, 560, 0.24], [nearMist, 14, 735, 0.26]] as const).forEach(([bank, off, row, tall]) => {
        const { x, y, z } = placed.at(MIDDLE, row, off);
        bank.position.set(x, y, z);
        bank.scale.set((Math.max(wide, 1) + 0.5) * (off / far), tall * (off / far), 1);
      });
      const at = placed.at(upright ? 640 : 1010, 590, 22);
      palace.points.position.set(at.x, at.y, at.z);
      palace.points.scale.setScalar(upright ? 2 : 3.1);
      return eye;
    },
    step(now) {
      eagles.step(now.time, now.day > 0.3);
    },
    burning(now, offered): Burning[] {
      const newest: Afloat | undefined = offered.at(-1);
      palace.form(newest && now.passed ? palaceAt(newest.age) : 0);
      const { x, y, z } = fire();
      const answered = answers.at(air.uTime.value + (now.passed ? 0 : STILL_SINCE_S)).map(({ at, bright, since }, i): Burning => {
        const spot = place(...at);
        const off = 1.5 - spot.z;
        return { ...spot, size: 0.0115 * off * (1 + 0.6 * Math.exp(-since * 2)), lean: 0, height: 1, lit: bright * (1 + 0.8 * Math.exp(-since * 1.6)), seed: i * 11 + 5, reach: 0.085 * off, power: 1.5 };
      });
      return [
        { x, y, z, size: 0.13, lean: 0.14 * Math.sin(now.time * 1.1), height: 1, lit: 1, seed: 17, reach: 0.9, power: 1.1 },
        { x: x + 0.04, y, z: z + 0.01, size: 0.1, lean: -0.12, height: 1, lit: 0.95, seed: 31 },
        { x: x - 0.045, y, z: z + 0.01, size: 0.085, lean: 0.16, height: 1, lit: 0.9, seed: 47 },
        ...lamps.burning(offered, now),
        ...answered,
        ...walk(now),
        ...onHisNight(now),
      ];
    },
    blaze: fire,
    spots(): Record<string, Spot3> {
      const { x, y, z } = fire();
      return { fire: { x, y: y + 0.26, z }, blanket: nearby.at(BLANKET.column, BLANKET.row, HILL_AWAY) };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(touch): Point | undefined {
      const onHill = nearby.touched(touch, () => HILL_AWAY * 0.99);
      if (onHill.row > CREST(onHill.column)) return [onHill.column, Math.min(onHill.row, LAST_IN_SIGHT)];
      const { column, row } = placed.touched(touch, (...at) => away(...at) * 0.985);
      return row > SKYLINE(column) ? [column, Math.min(row, 930)] : undefined;
    },
    touch(at) {
      if (at.kind !== "tap" && at.kind !== "down") return false;
      const there = land.landing!(at);
      if (!there) return false;
      call(there);
      navigator.vibrate?.(6);
      return false;
    },
    secret() {
      call([[980, 540], [1180, 610], [900, 300], [1320, 470]][called % 4] as Point);
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
  return land;
}
