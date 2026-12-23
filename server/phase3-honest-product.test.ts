import { describe, expect, it } from "vitest";
import {
  countWords,
  estimateReadMinutes,
  filledStars,
  initialsOf,
  normalizeStorySort,
  readingStats,
  splitParagraphs,
} from "../shared/product";

describe("Phase 3 honest product helpers", () => {
  it("normalizes sort params, defaulting to recent", () => {
    expect(normalizeStorySort("rating")).toBe("rating");
    expect(normalizeStorySort("title")).toBe("title");
    expect(normalizeStorySort("recent")).toBe("recent");
    expect(normalizeStorySort("bogus")).toBe("recent");
    expect(normalizeStorySort(undefined)).toBe("recent");
    expect(normalizeStorySort(null)).toBe("recent");
  });

  it("estimates read time from real word count", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  one two   three ")).toBe(3);
    expect(estimateReadMinutes("")).toBe(1);
    expect(estimateReadMinutes("word ".repeat(200))).toBe(1);
    expect(estimateReadMinutes("word ".repeat(201))).toBe(2);
    expect(estimateReadMinutes("word ".repeat(1600))).toBe(8);
  });

  it("preserves paragraph breaks on blank lines", () => {
    expect(splitParagraphs("One.\n\nTwo.\n\n\nThree.")).toEqual([
      "One.",
      "Two.",
      "Three.",
    ]);
    expect(splitParagraphs("Single line\nwrapped")).toEqual([
      "Single line\nwrapped",
    ]);
    expect(splitParagraphs("   \n\n  ")).toEqual([]);
  });

  it("derives initials from the real name", () => {
    expect(initialsOf("Adaeze Mba")).toBe("AM");
    expect(initialsOf("Cher")).toBe("C");
    expect(initialsOf("")).toBe("B");
    expect(initialsOf(null)).toBe("B");
  });

  it("counts reading vs finished from progress (finished = 100%)", () => {
    expect(readingStats([])).toEqual({ reading: 0, finished: 0 });
    expect(readingStats([0, 25, 99, 100, 100])).toEqual({
      reading: 2,
      finished: 2,
    });
  });

  it("shows stars from the real rating only", () => {
    expect(filledStars("0")).toBe(0);
    expect(filledStars(null)).toBe(0);
    expect(filledStars("4.6")).toBe(5);
    expect(filledStars(3.4)).toBe(3);
    expect(filledStars(9)).toBe(5);
  });
});
