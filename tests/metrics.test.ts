import { describe, expect, it } from "vitest";
import {
  currentStreak,
  daysSinceLastContribution,
  peakStreak,
  totalContributions,
} from "../src/metrics.js";
import type { Day } from "../src/fetchContributions.js";

const d = (date: string, count: number): Day => ({ date, count });

describe("metrics", () => {
  it("currentStreak counts consecutive green days ending today or yesterday", () => {
    const days = [d("2026-11-26", 1), d("2026-11-27", 1), d("2026-11-25", 2)];
    expect(currentStreak(days, "2026-11-27")).toBe(3);
    expect(currentStreak(days, "2026-11-28")).toBe(3);
    expect(currentStreak(days, "2026-11-29")).toBe(0);
  });

  it("currentStreak is zero with no days", () => {
    expect(currentStreak([], "2026-11-28")).toBe(0);
  });

  it("peakStreak finds the longest historical run anywhere in the array", () => {
    const days = [
      d("2026-01-01", 1),
      d("2026-01-02", 1),
      d("2026-01-03", 1),
      d("2026-01-04", 0),
      d("2026-03-01", 1),
      d("2026-03-02", 1),
    ];
    expect(peakStreak(days)).toBe(3);
    expect(peakStreak([])).toBe(0);
  });

  it("totalContributions sums counts, not days", () => {
    const days = [d("2026-01-01", 3), d("2026-01-02", 0), d("2026-01-03", 5)];
    expect(totalContributions(days)).toBe(8);
    expect(totalContributions([])).toBe(0);
  });

  it("daysSinceLastContribution returns undefined on empty history", () => {
    expect(daysSinceLastContribution([], "2026-11-28")).toBeUndefined();
  });

  it("daysSinceLastContribution counts UTC days from the last green day", () => {
    const days = [d("2026-11-25", 1), d("2026-11-20", 2)];
    expect(daysSinceLastContribution(days, "2026-11-28")).toBe(3);
    expect(daysSinceLastContribution([d("2026-11-28", 1)], "2026-11-28")).toBe(0);
  });
});
