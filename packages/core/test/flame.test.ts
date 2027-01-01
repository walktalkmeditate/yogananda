import { describe, expect, it } from "vitest";
import { Air, type Point } from "../src/air.ts";
import { company, type Living, living, natureOf } from "../src/flame.ts";
import { Embers, Flame } from "../src/in-the-air.ts";
import { Wafts } from "../src/wafts.ts";

const STEP = 1 / 60;
const SEEDS = [1, 4, 7, 10, 13, 16];
const over = (seconds: number, every = STEP) => Array.from({ length: Math.round(seconds / every) }, (_, i) => i * every);
const spread = (values: number[]) => {
  const middle = values.reduce((a, b) => a + b) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
};
const lives = (seed: number, calm: number, seconds = 120): Living[] => over(seconds).map((time) => living(natureOf(seed), time, calm));
/** A flame that burns in air that doesn't move, and how it leaned and how tall it stood. */
const burn = (seed: number, calm: number, seconds = 120) => {
  const flame = new Flame(natureOf(seed));
  return over(seconds).map(() => {
    flame.step([0, 0], STEP, { calm });
    return { lean: flame.lean, height: flame.height, glow: flame.glow };
  });
};

describe("a flame's own life", () => {
  it("moves even where the air doesn't", () => {
    const burned = burn(3, 0);
    expect(spread(burned.map(({ lean }) => lean))).toBeGreaterThan(0.02);
    expect(spread(burned.map(({ height }) => height))).toBeGreaterThan(0.02);
  });
  it("is less around someone who sits still, and nearly none once all has gathered", () => {
    const [moving, quiet, gathered] = [0, 0.68, 1].map((calm) => spread(burn(3, calm).map(({ lean }) => lean)));
    expect(quiet).toBeLessThan(moving! * 0.6);
    expect(quiet).toBeGreaterThan(moving! * 0.2);
    expect(gathered).toBeLessThan(moving! * 0.12);
  });
  it("is different for each", () => {
    const talls = SEEDS.map((seed) => natureOf(seed).tall);
    expect(Math.max(...talls) - Math.min(...talls)).toBeGreaterThan(0.06);
    const [one, other] = [lives(1, 0), lives(4, 0)].map((all) => all.map(({ sway }) => sway));
    const alike = one!.reduce((sum, sway, i) => sum + sway * other![i]!, 0) / (one!.length * spread(one!) * spread(other!));
    expect(Math.abs(alike)).toBeLessThan(0.4);
  });
  it("is the same for the same flame at the same moment", () => {
    expect(living(natureOf(5), 12.5, 0.3)).toEqual(living(natureOf(5), 12.5, 0.3));
  });
  it("has already burned a while, so that it isn't the same on every visit", () => {
    const [early, late] = [0, 1000].map((burned) => {
      const flame = new Flame(natureOf(5), burned);
      return over(20).map(() => {
        flame.step([0, 0], STEP);
        return flame.lean;
      });
    });
    expect(early).not.toEqual(late);
  });
  it("drifts, and never jumps, unless it lets go of a wisp", () => {
    for (const seed of SEEDS) {
      const all = lives(seed, 0);
      const jumps = all.slice(1).map(({ sway }, i) => Math.abs(sway - all[i]!.sway));
      expect(Math.max(...jumps)).toBeLessThan(0.02);
    }
  });
  it("stretches now and then, lets go of a wisp, and is short for a moment", () => {
    const all = SEEDS.flatMap((seed) => lives(seed, 0, 300));
    const begins = all.flatMap(({ wisp }, i) => (wisp > 0 && !all[i - 1]?.wisp ? [i] : []));
    /* Six flames in five minutes. */
    expect(begins.length).toBeGreaterThan(15);
    expect(begins.length).toBeLessThan(80);
    for (const i of begins.slice(1, 8)) {
      expect(all[i - 2]!.stretch).toBeGreaterThan(0.1);
      expect(Math.min(...all.slice(i, i + 40).map(({ stretch }) => stretch))).toBeLessThan(0);
    }
  });
  it("does so less often among many flames", () => {
    const many = (wisps?: number) => SEEDS.flatMap((seed) => over(300).map((time) => living(natureOf(seed, wisps), time, 0).wisp)).filter((wisp) => wisp > 0).length;
    expect(many(0.05)).toBeLessThan(many() * 0.5);
  });
  it("lets go of nothing once all has gathered", () => {
    expect(Math.max(...SEEDS.flatMap((seed) => lives(seed, 1, 300)).map(({ wisp }) => wisp))).toBe(0);
  });
  it("gives more light when it stands tall than when it is low", () => {
    const burned = burn(7, 0, 300);
    const byHeight = [...burned].sort((a, b) => a.height - b.height);
    const light = (part: typeof burned) => part.reduce((sum, { glow }) => sum + glow, 0) / part.length;
    expect(light(byHeight.slice(-500))).toBeGreaterThan(light(byHeight.slice(0, 500)) * 1.08);
  });
  it("spits a spark once in a long while", () => {
    const flame = new Flame(natureOf(2));
    const spits = over(3600, 1 / 30).filter(() => {
      flame.step([0, 0], 1 / 30);
      return flame.spits;
    }).length;
    expect(spits).toBeGreaterThan(4);
    expect(spits).toBeLessThan(25);
  });
});

describe("flames side by side", () => {
  const near = (x: number, sway = 0) => ({ x, y: 0.5, size: 0.1, sway });
  it("are drawn to each other, and more the closer they are", () => {
    const [close, further, far] = [0.12, 0.22, 0.5].map((x) => company(near(0), [near(x)]).drawn);
    expect(close).toBeGreaterThan(further!);
    expect(further).toBeGreaterThan(0);
    expect(far).toBe(0);
    expect(company(near(0), [near(-0.12)]).drawn).toBe(-close!);
  });
  it("don't bend each other further in a wind than it bends one alone", () => {
    const [alone, one, other] = [new Flame(natureOf(1)), new Flame(natureOf(1)), new Flame(natureOf(4))];
    let most = 0;
    for (const _ of over(6)) {
      const [a, b] = [near(0, one.sway), near(0.03, other.sway)];
      alone.step([0.26, 0], STEP);
      one.step([0.26, 0], STEP, { beside: { ...company(a, [b]), drawn: 0 } });
      other.step([0.26, 0], STEP, { beside: { ...company(b, [a]), drawn: 0 } });
      most = Math.max(most, Math.abs(one.lean - alone.lean));
    }
    expect(most).toBeLessThan(0.25);
  });
  it("begin to sway together", () => {
    const together = (apart: number) => {
      const [one, other] = [new Flame(natureOf(1)), new Flame(natureOf(4))];
      const leans = over(90).map(() => {
        const [a, b] = [near(0, one.sway), near(apart, other.sway)];
        one.step([0, 0], STEP, { beside: company(a, [b]) });
        other.step([0, 0], STEP, { beside: company(b, [a]) });
        return [one.lean, other.lean] as Point;
      });
      const [ones, others] = [leans.map(([a]) => a), leans.map(([, b]) => b)];
      const [x, y] = [ones, others].map((all) => all.reduce((a, b) => a + b) / all.length);
      return ones.reduce((sum, a, i) => sum + (a - x!) * (others[i]! - y!), 0) / (ones.length * spread(ones) * spread(others));
    };
    expect(together(0.1)).toBeGreaterThan(together(0.6) + 0.25);
  });
});

describe("a spark that is spat", () => {
  it("leaps up, falls and is gone", () => {
    const embers = new Embers(3);
    embers.spit([0.5, 0.6]);
    const many = embers.all.length;
    expect(many).toBeGreaterThan(0);
    const still = { at: (): Point => [0, 0] };
    for (let i = 0; i < 10; i += 1) embers.step(still, undefined, STEP);
    expect(embers.all[0]!.y).toBeLessThan(0.6);
    for (let i = 0; i < 240; i += 1) embers.step(still, undefined, STEP);
    expect(embers.all).toEqual([]);
  });
});

describe("a breath of air", () => {
  const rolls = (...given: number[]) => {
    let nth = 0;
    return () => given[nth++ % given.length]!;
  };
  /** When each of three places felt it most, and how hard. */
  const passing = (way: 1 | -1) => {
    const air = new Air(1.8, { breeze: 0, roll: () => 0.6 });
    air.waft(way);
    const felt = [0.3, 0.9, 1.5].map(() => ({ at: 0, most: 0 }));
    for (const now of over(16)) {
      air.step(STEP);
      [0.3, 0.9, 1.5].forEach((x, i) => {
        const across = air.at(x, 0.64)[0] * way;
        if (across > felt[i]!.most) felt[i] = { at: now, most: across };
      });
    }
    return felt;
  };
  it("crosses the window and reaches one place after another", () => {
    const [left, middle, right] = passing(1);
    expect(middle!.at - left!.at).toBeGreaterThan(0.6);
    expect(right!.at - middle!.at).toBeGreaterThan(0.6);
    expect(Math.min(left!.most, middle!.most, right!.most)).toBeGreaterThan(0.09);
  });
  it("can come from the other side", () => {
    const [left, , right] = passing(-1);
    expect(right!.at).toBeLessThan(left!.at);
  });
  it("is soft, and is over again", () => {
    const air = new Air(1.8, { breeze: 0 });
    air.waft(1);
    let most = 0;
    for (const _ of over(30)) {
      air.step(STEP);
      most = Math.max(most, Math.abs(air.at(0.9, 0.64)[0]));
    }
    expect(most).toBeLessThan(0.6);
    expect(Math.abs(air.at(0.9, 0.64)[0])).toBeLessThan(0.01);
  });
  it("comes by itself every minute or so", () => {
    const wafts = new Wafts(1.8, rolls(0.2, 0.7, 0.5));
    let [came, was] = [0, false];
    for (const _ of over(600, 1 / 30)) {
      wafts.step(1 / 30, 0.68);
      if (wafts.isPassing && !was) came += 1;
      was = wafts.isPassing;
    }
    expect(came).toBeGreaterThan(5);
    expect(came).toBeLessThan(14);
  });
  it("holds back while everything is gathered in stillness, and comes when that is over", () => {
    const wafts = new Wafts(1.8, rolls(0.5));
    let came = false;
    for (const _ of over(300, 1 / 30)) {
      wafts.step(1 / 30, 1);
      came ||= wafts.isPassing;
    }
    expect(came).toBe(false);
    wafts.step(STEP, 0.68);
    expect(wafts.isPassing).toBe(true);
  });
});
