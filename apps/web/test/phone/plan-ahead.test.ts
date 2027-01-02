import type { Coming } from "@yogananda/core";
import { expect, test } from "vitest";
import { type Carried, told } from "../../src/phone/plan-ahead.ts";

const line = (day: string, master: string, text: string, kind: Carried["kind"] = "quote"): Carried => ({ day, master, kind, text, who: `Who ${master} is`, from: "A book, chapter 3" });
const LINES = [line("05-04", "babaji", "Of the fourth."), line("05-05", "jesus", "Of the fifth."), line("05-06", "babaji", "A thought.", "reflection")];
const coming = (day: string, some: Partial<Coming> = {}): Coming => ({ day, minute: 355, isQuiet: false, ...some });

test("a bell on the altar of five brings each day's own line, and leads there", () => {
  expect(told([coming("2026-05-04"), coming("2026-05-05", { isQuiet: true })], LINES, "altar")).toEqual([
    { day: "2026-05-04", minute: 355, isQuiet: false, who: "Who babaji is", says: "“Of the fourth.”", from: "A book, chapter 3", opens: "/" },
    { day: "2026-05-05", minute: 355, isQuiet: true, who: "Who jesus is", says: "“Of the fifth.”", from: "A book, chapter 3", opens: "/" },
  ]);
});
test("a bell on a master's own altar brings only his lines, and leads to him", () => {
  const all = told(["2026-05-04", "2026-05-05", "2026-05-06"].map((day) => coming(day)), LINES, "babaji");
  expect(all.map(({ who, opens }) => `${who} ${opens}`)).toEqual(Array(3).fill("Who babaji is /babaji/"));
});
test("a thought of ours comes without the marks of his own words", () => {
  expect(told([coming("2026-05-06")], LINES, "altar")[0]!.says).toBe("A thought.");
});
