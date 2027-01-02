import { FOUND, meltingAt, type Point } from "@yogananda/core";
import { Group } from "three";
import type { Burning } from "../fire.ts";
import { VESSELS } from "../vessels.ts";
import { chance, dolphin, flock, leap, SHY_AFTER_S, surfacing, whale } from "./animals.ts";
import { type Land, type Now, onLevel, type Spot3 } from "./land.ts";
import { NightLights } from "./night-lights.ts";
import { acrossWindow, besidePicture, grounded, Placed, Sheet, together } from "./photograph.ts";
import { remembered } from "./remembered.ts";
import { sailboat } from "./sailboat.ts";
import { inView, SetLamps } from "./set-lamps.ts";
import { onWater } from "../taken.ts";

const WATER = -0.69;
const HORIZON = 404;
/** The last row of the surf, with what goes on below the photograph. */
const SEA_ENDS = 1010;
/** The open sea right of the breaker, where whales are seen, and how far off. */
const OPEN_SEA = { from: 1110, to: 1400, away: 34 };
const SAIL = { column: 800, away: 100 };
const HOME = { column: 1346, row: 326 };
/** Gray whales pass here from December to April. */
const WHALES = [12, 1, 2, 3, 4];

/** The Pacific below San Diego around 1900, as it breaks under the bluff at Encinitas. For someone who sits still, all of it melts into light. */
export async function makeEncinitas(): Promise<Land> {
  const group = new Group();
  const away = (_: number, row: number, placed: Placed) => placed.onLevel(Math.max(row, HORIZON + 11), WATER);
  /* The surf goes on breaking: each part of it is carried a little way the way it ran, over and over, one time fading into the next. */
  const breaking = {
    away,
    steps: [30, 26] as [number, number],
    order: 1,
    moves: `
  float foam = smoothstep(552.0, 640.0, vPhoto.y);
  float spray = smoothstep(404.0, 420.0, vPhoto.y) * (1.0 - smoothstep(540.0, 580.0, vPhoto.y)) * smoothstep(1110.0, 1000.0, vPhoto.x);
  float open_ = smoothstep(408.0, 425.0, vPhoto.y);
  uv.y += open_ * (1.1 * sin(vPhoto.x * 0.011 - uTime * 0.55 + vPhoto.y * 0.03) + 0.7 * sin(vPhoto.x * 0.027 + uTime * 0.8)) * (0.4 + 2.2 * foam) / 390.0;
  vec2 runs = vec2(-3.0, 1.5) * open_ + spray * vec2(-15.0, 5.0 * sin(vPhoto.x * 0.02)) + foam * vec2(-7.0 + 9.0 * (noise(vPhoto * 0.013) - 0.5), 13.0);`,
    seen: `
  float early = fract(uTime * 0.17 + 0.35 * noise(vPhoto * 0.012));
  float late = fract(early + 0.5);
  vec2 pull = runs / vec2(1444.0, 390.0) * 0.8;
  seen = mix(texture2D(uSheet, uv - pull * (early - 0.5)), texture2D(uSheet, uv - pull * (late - 0.5)), abs(2.0 * early - 1.0));`,
    /* The print has yellowed, and its ink has no blue left. The sea is tinted again by how light and dark it is. */
    surface: `
  float bare = smoothstep(402.0, 408.0, vPhoto.y);
  float light_ = luma(albedo);
  vec3 sea = mix(vec3(0.004, 0.035, 0.052), vec3(0.045, 0.2, 0.225), smoothstep(0.0, 0.24, light_));
  sea = mix(sea, vec3(0.82, 0.87, 0.85), smoothstep(0.16, 0.68, light_));
  albedo = mix(albedo, mix(sea, albedo, 0.14), bare);
  vec3 way = normalize(vAt - cameraPosition);
  float path = exp(-sq((atan(way.x, -way.z) - atan(uSun.x, -uSun.z)) / 0.16)) * open_;
  float glints = pow(noise(vec2(vPhoto.x * 0.35, vPhoto.y * 1.1) + vec2(uTime * 0.7, -uTime * 0.4)) * noise(vec2(vPhoto.x * 0.8, vPhoto.y * 2.3) - uTime * 0.9), 3.0);
  glows += golden(uSunlight + uGlow) * path * (glints * 5.0 + 0.09) * uLow + silver(vec3(0.7, 0.8, 1.0)) * uMoonlight * glints * open_ * 0.5;`,
  };
  const parts = await Promise.all([Sheet.of("surf", breaking), Sheet.of("surf", { ...breaking, mirrored: 27 }), Sheet.of("surf", { ...breaking, mirrored: 1469 }), Sheet.of("surf", { ...breaking, part: [26, 420, 1470, 715], flipped: 715, mirrored: 748 })]);
  const photograph = together(parts);
  const house = new NightLights([{ from: [1338, 329], to: [1352, 333], many: 3 }], { away, size: 0.012 });
  const boat = sailboat();
  const [gray, leaper, second] = [whale(), dolphin(), dolphin()];
  const pelicans = flock(7, { y: 1.6, z: -24, wide: 20, size: 0.42, pace: 1.6 });
  const lamps = new SetLamps({
    vessel: VESSELS.rose,
    size: 0.2,
    reach: 1.6,
    power: 1,
    places: inView(WATER, [[0.5, -2.2], [0.75, -2.6], [0.3, -2.4], [0.9, -2.1], [0.6, -3.1], [0.4, -3.3], [0.82, -3.2], [0.2, -2.9]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    moves: ({ x, z }, slot, age, time) => ({ x: x + 0.05 * Math.sin(age * 0.2 + slot * 2.4), y: WATER + 0.02 + 0.02 * Math.sin(time * 0.7 + slot), z }),
  });
  group.add(photograph.group, house.points, boat, gray, leaper, second, pelicans.group, lamps.group);
  [boat, gray, leaper, second].forEach((one) => one.traverse((part) => (part.renderOrder = -1)));

  const onHisNight = remembered(34, (i, { wide, eye }: Now) => {
    const z = -1.2 - 4 * chance(i) ** 1.3;
    return { x: (chance(i + 70) - 0.5) * wide * (1 - z / eye.far) * 0.96, y: WATER + 0.03, z, size: 0.11 };
  });
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 1180, column: 0, at: 0 });
  let sails = { x: 0, y: 0, z: 0 };
  let askedAt = -Infinity;
  let time_ = 0;
  let told = false;
  let words: string | undefined;

  const onTheSea = onWater({ high: () => WATER, near: 1.4, far: 6, pace: 0.0011, size: 0.12 });
  const land: Land = {
    group,
    facing: { rises: 0.46, sets: 0.045 },
    weather: { cloud: 0.42, fog: [0.0006, 0.0014, 1.2], ground: WATER },
    moon: { wide: [0.55, 0.16], upright: [0.36, 0.1] },
    fit(wide, far, bare) {
      const upright = wide < 0.8;
      const scale = upright ? 900 : acrossWindow(1440, wide);
      const eye = bare ? grounded(upright ? 0.15 : 0.1, HORIZON, SEA_ENDS, scale) : upright ? 0.22 : 0;
      placed = new Placed(bare ? { eye, far, horizon: HORIZON, scale, column: upright ? 1010 : 748, at: 0 } : upright ? { eye, far, horizon: HORIZON, scale: Math.min(1230, 440 / (wide / 2 + 0.03)), column: 1010, at: 0 } : { eye, far, horizon: HORIZON, scale: besidePicture(1444, wide), column: 1470, at: wide / 2 + 0.03 });
      photograph.place(placed);
      house.place(placed);
      sails = { ...placed.at(upright ? 900 : SAIL.column, HORIZON, SAIL.away), y: WATER };
      boat.scale.setScalar(2.6);
      return eye;
    },
    step(now) {
      time_ = now.time;
      boat.position.set(sails.x + 4 * Math.sin(now.time * 0.011), WATER + 0.9 + 0.06 * Math.sin(now.time * 0.6), sails.z);
      boat.rotation.set(0.05 * Math.sin(now.time * 0.43), 0.3, 0.05 + 0.03 * Math.sin(now.time * 0.57));
      const since = now.still - SHY_AFTER_S;
      const seaAt = (nth: number) => ({ ...placed.at(OPEN_SEA.from + (OPEN_SEA.to - OPEN_SEA.from) * chance(nth), HORIZON, OPEN_SEA.away), y: WATER });
      if (WHALES.includes(now.month)) {
        const { t, nth } = surfacing(since, 24, 5.5);
        const at = seaAt(nth);
        leap(gray, t, { ...at, y: at.y - 0.16 }, { long: 5.2, reach: 3.2, high: 0.4, facing: -1, rolls: 0.16 });
        leaper.visible = second.visible = false;
      } else {
        gray.visible = false;
        const { t, nth } = surfacing(since, 13, 1.35);
        const at = seaAt(nth);
        leap(leaper, t, at, { long: 1.9, reach: 3.4, high: 1, facing: 1 });
        leap(second, t - 0.22, { ...at, x: at.x - 1.4, z: at.z - 0.7 }, { long: 1.7, reach: 3.2, high: 0.9, facing: 1 });
      }
      pelicans.step(now.time, now.day > 0.3);
      if (land.melted!(now) > 0.5 && !told) {
        told = true;
        words = FOUND.yogananda;
      }
    },
    burning: (now, offered): Burning[] => [...lamps.burning(offered, now), ...onHisNight(now)],
    spots(): Record<string, Spot3> {
      return { hermitage: placed.at(HOME.column, HOME.row - 16, 90), sail: { x: boat.position.x, y: WATER + 5, z: boat.position.z } };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -0.7 ? [on.x, Math.max(-12, on.z)] : undefined;
    },
    /* The surf carries them in and draws them out again. */
    takes(nth, now) {
      const at = onTheSea(nth, now);
      const surf = Math.sin(now.time * 0.42 + at.z * 0.9);
      return { ...at, y: at.y + 0.02 * surf, z: at.z + 0.34 * surf };
    },
    secret() {
      askedAt = time_;
    },
    melted({ still, time, passed }) {
      if (!passed) return 0;
      return Math.max(meltingAt(still), meltingAt(time - askedAt < 60 ? time - askedAt + 14 : 0));
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
  return land;
}
