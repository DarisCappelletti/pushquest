import { describe, expect, it } from "vitest";
import { CATALOG, firstUnlocked, nextLocked } from "../src/catalog.js";

const metrics = (total: number, peak: number, langs: number) => ({
  totalContributions: total,
  peakStreak: peak,
  languageCount: langs,
});

describe("catalog", () => {
  it("unlocks the entrance with the first contribution only", () => {
    const ingresso = CATALOG.find((r) => r.id === "ingresso")!;
    expect(firstUnlocked(ingresso, metrics(1, 0, 0))).toBe(true);
    expect(firstUnlocked(ingresso, metrics(0, 0, 0))).toBe(false);
  });

  it("unlocks threshold rooms at their milestone values", () => {
    const tesoro = CATALOG.find((r) => r.id === "tesoro")!;
    expect(firstUnlocked(tesoro, metrics(100, 0, 0))).toBe(true);
    expect(firstUnlocked(tesoro, metrics(99, 0, 0))).toBe(false);

    const trono = CATALOG.find((r) => r.id === "sala-del-trono")!;
    expect(firstUnlocked(trono, metrics(1000, 0, 0))).toBe(true);
    expect(firstUnlocked(trono, metrics(999, 0, 0))).toBe(false);

    const fiamma = CATALOG.find((r) => r.id === "fiamma")!;
    expect(firstUnlocked(fiamma, metrics(0, 30, 0))).toBe(true);
    expect(firstUnlocked(fiamma, metrics(0, 29, 0))).toBe(false);
  });

  it("nextLocked returns the first room not yet unlocked", () => {
    const next = nextLocked(CATALOG, ["ingresso", "tesoro"]);
    expect(next?.id).toBe("fiamma");
    expect(nextLocked(CATALOG, CATALOG.map((r) => r.id))).toBeUndefined();
  });
});
