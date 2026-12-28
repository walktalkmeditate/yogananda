import { describe, it, expect } from "vitest";
import { levenshtein } from "../../worker/fuzzy";

describe("levenshtein", () => {
  it("returns 0 for identical strings", () => {
    expect(levenshtein("kriya", "kriya")).toBe(0);
  });

  it("returns length for empty-vs-nonempty", () => {
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("abc", "")).toBe(3);
  });

  it("counts single substitution", () => {
    expect(levenshtein("kriya", "kryya")).toBe(1);
  });

  it("counts single insertion", () => {
    expect(levenshtein("kriya", "kriyas")).toBe(1);
  });

  it("counts single deletion", () => {
    expect(levenshtein("kriyas", "kriya")).toBe(1);
  });

  it("counts combined edits", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });
});

import { suggest } from "../../worker/fuzzy";

describe("suggest", () => {
  const pool = ["kriya", "kriyas", "autobiography", "sri-yukteswar", "aum", "om"];

  it("returns close matches sorted by distance", () => {
    expect(suggest("kryya", pool)).toEqual(["kriya", "kriyas"]);
  });

  it("respects maxDistance default of 2", () => {
    expect(suggest("xyz", pool)).toEqual([]);
  });

  it("respects explicit maxDistance", () => {
    expect(suggest("um", pool, { maxDistance: 1 })).toEqual(["aum", "om"]);
  });

  it("caps at maxResults (default 3)", () => {
    const many = ["aa", "ab", "ac", "ad", "ae"];
    expect(suggest("a", many)).toHaveLength(3);
  });

  it("tie-breaks alphabetically", () => {
    expect(suggest("um", pool, { maxDistance: 1 })).toEqual(["aum", "om"]);
  });

  it("returns empty for empty candidate list", () => {
    expect(suggest("anything", [])).toEqual([]);
  });
});

import { notFoundHtml } from "../../worker/fuzzy";

describe("notFoundHtml", () => {
  it("includes the requested slug", () => {
    const html = notFoundHtml("missing", []);
    expect(html).toContain("/missing");
  });

  it("shows 'did you mean' list when suggestions present", () => {
    const html = notFoundHtml("kryya", ["kriya", "kriyas"]);
    expect(html).toContain("Did you mean");
    expect(html).toContain('href="/kriya"');
    expect(html).toContain('href="/kriyas"');
  });

  it("omits 'did you mean' list when no suggestions", () => {
    const html = notFoundHtml("xyz", []);
    expect(html).not.toContain("Did you mean");
    expect(html).toContain('href="/"');
  });

  it("escapes the slug to avoid HTML injection", () => {
    const html = notFoundHtml("<script>", []);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("points the way back to the altar", () => {
    expect(notFoundHtml("xyz", [])).toContain('<a href="/">');
  });

  it("quotes nobody", () => {
    expect(notFoundHtml("xyz", [])).not.toContain("<blockquote>");
  });
});
