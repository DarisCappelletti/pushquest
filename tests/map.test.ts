import { describe, expect, it } from "vitest";
import { advanceMap } from "../src/map.js";
import { CATALOG } from "../src/catalog.js";
import type { QuestState } from "../src/state.js";

const base = (overrides: Partial<QuestState>): QuestState => ({
  version: 1,
  startedAt: "2026-11-28",
  totalContributions: 0,
  peakStreak: 0,
  languages: [],
  languagesUpdatedAt: null,
  unlockedRooms: [],
  map: [],
  ...overrides,
});

const veteran = { totalContributions: 750, peakStreak: 40, languageCount: 6 };

describe("advanceMap", () => {
  it("unlocks every satisfied catalog room in catalog order on first run", () => {
    const { state, newlyUnlocked } = advanceMap(undefined, veteran, "2026-11-28");
    expect(newlyUnlocked.map((r) => r.id)).toEqual([
      "ingresso",
      "tesoro",
      "fiamma",
      "cinque-elementi",
      "cripta",
    ]);
    expect(state.unlockedRooms).toEqual(["ingresso", "tesoro", "fiamma", "cinque-elementi", "cripta"]);
    expect(state.totalContributions).toBe(750);
    expect(state.peakStreak).toBe(40);
    expect(state.startedAt).toBe("2026-11-28");
  });

  it("places each new room adjacent to an existing one with no overlaps", () => {
    const { state } = advanceMap(undefined, veteran, "2026-11-28");
    const cells = new Set(state.map.map((r) => `${r.x},${r.y}`));
    expect(cells.size).toBe(state.map.length);
    const first = state.map[0];
    expect(state.map.slice(1).some((r) => Math.abs(r.x - first.x) + Math.abs(r.y - first.y) === 40)).toBe(true);
  });

  it("unlocks a surpassed room even when an earlier milestone is still unmet", () => {
    const { state, newlyUnlocked } = advanceMap(undefined, { totalContributions: 750, peakStreak: 0, languageCount: 0 }, "2026-11-28");
    expect(newlyUnlocked.map((r) => r.id)).toEqual(["ingresso", "tesoro", "cripta"]);
    expect(state.unlockedRooms).toContain("cripta");
    expect(state.unlockedRooms).not.toContain("fiamma");
  });

  it("stamps the unlock date for each newly opened room and keeps old dates", () => {
    const first = advanceMap(undefined, veteran, "2026-11-28");
    expect(first.state.unlockedAt?.["ingresso"]).toBe("2026-11-28");
    expect(first.state.unlockedAt?.["cripta"]).toBe("2026-11-28");
    const second = advanceMap(first.state, veteran, "2026-11-29");
    expect(second.state.unlockedAt?.["ingresso"]).toBe("2026-11-28");
    expect(second.newlyUnlocked).toEqual([]);
  });

  it("is deterministic for the same state and metrics", () => {
    const a = advanceMap(undefined, veteran, "2026-11-28");
    const b = advanceMap(undefined, veteran, "2026-11-28");
    expect(a.state).toEqual(b.state);
  });

  it("unlocks nothing when metrics are unchanged", () => {
    const first = advanceMap(undefined, veteran, "2026-11-28");
    const second = advanceMap(first.state, veteran, "2026-11-29");
    expect(second.newlyUnlocked).toEqual([]);
    expect(second.state.map).toEqual(first.state.map);
  });

  it("keeps drawing from procedural rooms after the catalog is exhausted", () => {
    const allCatalog = advanceMap(
      undefined,
      { totalContributions: 5000, peakStreak: 400, languageCount: 50 },
      "2026-11-28",
    );
    expect(allCatalog.state.unlockedRooms.length).toBeGreaterThanOrEqual(CATALOG.length);
    expect(allCatalog.state.unlockedRooms.slice(0, CATALOG.length)).toEqual(CATALOG.map((r) => r.id));
    const next = advanceMap(allCatalog.state, { totalContributions: 9000, peakStreak: 500, languageCount: 60 }, "2026-11-29");
    expect(next.newlyUnlocked.length).toBeGreaterThan(0);
    for (const room of next.newlyUnlocked) {
      expect(room.id.startsWith("proc-")).toBe(true);
    }
  });
});
