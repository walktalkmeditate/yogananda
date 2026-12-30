import { describe, expect, it } from "vitest";
import { Asking } from "../src/asking.ts";
import { Answers } from "../src/answers.ts";
import { Cobra } from "../src/cobra.ts";
import { meltingAt } from "../src/melting.ts";
import { Storm } from "../src/storm.ts";

const run = (seconds: number, step: (dt: number) => void) => {
  for (let t = 0; t < seconds; t += 0.05) step(0.05);
};

describe("the storm on the lake", () => {
  it("is there when someone comes", () => {
    expect(new Storm().rough).toBe(1);
  });

  it("goes down under a hand that rests on the water, and is gone in a few seconds", () => {
    const storm = new Storm();
    run(2, (dt) => storm.step(true, dt));
    expect(storm.rough).toBeLessThan(0.75);
    run(5, (dt) => storm.step(true, dt));
    expect(storm.rough).toBe(0);
  });

  it("comes back if the hand is taken away too soon", () => {
    const storm = new Storm();
    run(1, (dt) => storm.step(true, dt));
    run(4, (dt) => storm.step(false, dt));
    expect(storm.rough).toBe(1);
  });

  it("stays away for minutes once it is gone", () => {
    const storm = new Storm();
    run(8, (dt) => storm.step(true, dt));
    run(150, (dt) => storm.step(false, dt));
    expect(storm.rough).toBe(0);
  });

  it("says once that it has become still", () => {
    const storm = new Storm();
    const said: boolean[] = [];
    run(10, (dt) => said.push(storm.step(true, dt)));
    expect(said.filter(Boolean)).toHaveLength(1);
  });
});

describe("the answers in the mountains", () => {
  it("come at once, where someone called", () => {
    const answers = new Answers();
    answers.call([3, 4], 10);
    const [light] = answers.at(10.3);
    expect(light!.at).toEqual([3, 4]);
    expect(light!.bright).toBeGreaterThan(0.5);
  });

  it("burn for a while and go out one by one", () => {
    const answers = new Answers();
    answers.call([0, 0], 0);
    answers.call([1, 0], 30);
    expect(answers.at(31)).toHaveLength(2);
    expect(answers.at(65).map(({ at }) => at)).toEqual([[1, 0]]);
  });

  it("are never more than the mountain can hold, and the oldest goes first", () => {
    const answers = new Answers();
    for (let i = 0; i < 30; i += 1) answers.call([i, 0], i * 0.1);
    const lights = answers.at(3);
    expect(lights.length).toBeLessThanOrEqual(12);
    expect(lights.at(-1)!.at).toEqual([29, 0]);
  });
});

describe("asking for the photograph", () => {
  it("takes a moment of holding still", () => {
    const asking = new Asking();
    run(1, (dt) => asking.step(true, dt));
    expect(asking.asked).toBe(false);
    run(2, (dt) => asking.step(true, dt));
    expect(asking.asked).toBe(true);
  });

  it("begins again if the hand is taken away", () => {
    const asking = new Asking();
    run(1.5, (dt) => asking.step(true, dt));
    run(2, (dt) => asking.step(false, dt));
    expect(asking.far).toBe(0);
    run(1.5, (dt) => asking.step(true, dt));
    expect(asking.asked).toBe(false);
  });
});

describe("the cobra", () => {
  const risen = () => {
    const cobra = new Cobra();
    cobra.rise();
    run(3, (dt) => cobra.step(dt));
    return cobra;
  };

  it("comes up with its hood spread", () => {
    const cobra = risen();
    expect(cobra.up).toBe(1);
    expect(cobra.hood).toBe(1);
  });

  it("isn't charmed by a single clap", () => {
    const cobra = risen();
    cobra.clap();
    run(1, (dt) => cobra.step(dt));
    expect(cobra.isCharmed).toBe(false);
  });

  it("lowers its hood to clapping in rhythm, and then slides away", () => {
    const cobra = risen();
    for (let i = 0; i < 4; i += 1) {
      cobra.clap();
      run(0.5, (dt) => cobra.step(dt));
    }
    expect(cobra.isCharmed).toBe(true);
    run(2.5, (dt) => cobra.step(dt));
    expect(cobra.hood).toBe(0);
    run(9, (dt) => cobra.step(dt));
    expect(cobra.isHere).toBe(false);
  });

  it("doesn't count claps that are too far apart", () => {
    const cobra = risen();
    for (let i = 0; i < 5; i += 1) {
      cobra.clap();
      run(2, (dt) => cobra.step(dt));
    }
    expect(cobra.isCharmed).toBe(false);
  });

  it("goes by itself in the end if nobody claps", () => {
    const cobra = risen();
    run(60, (dt) => cobra.step(dt));
    expect(cobra.isHere).toBe(false);
  });
});

describe("the world melting into light", () => {
  it("waits for someone to be still", () => {
    expect(meltingAt(0)).toBe(0);
    expect(meltingAt(10)).toBe(0);
  });

  it("melts all the way, and comes back by itself", () => {
    expect(meltingAt(35)).toBe(1);
    expect(meltingAt(75)).toBe(0);
  });

  it("happens again for someone who goes on sitting", () => {
    expect(meltingAt(35 + 240)).toBe(1);
  });
});
