import { describe, expect, it } from "vitest";
import { proceduralRooms, seedFrom } from "../src/generate.js";
import type { QuestState } from "../src/state.js";

const state = (overrides: Partial<QuestState>): QuestState => ({
  version: 1,
  startedAt: "2026-01-01",
  totalContributions: 0,
  peakStreak: 0,
  languages: [],
  languagesUpdatedAt: null,
  unlockedRooms: [],
  map: [],
  ...overrides,
});

describe("proceduralRooms", () => {
  it("is deterministic for the same seed", () => {
    expect(proceduralRooms(5, 42)).toEqual(proceduralRooms(5, 42));
  });

  it("differs across seeds", () => {
    const a = proceduralRooms(5, 42);
    const b = proceduralRooms(5, 43);
    expect(a).not.toEqual(b);
  });

  it("has strictly increasing thresholds per kind", () => {
    const rooms = proceduralRooms(9, 42);
    const byKind = new Map<string, number[]>();
    for (const room of rooms) {
      const list = byKind.get(room.milestone.kind) ?? [];
      list.push(room.milestone.threshold);
      byKind.set(room.milestone.kind, list);
    }
    for (const thresholds of byKind.values()) {
      for (let i = 1; i < thresholds.length; i++) {
        expect(thresholds[i]).toBeGreaterThan(thresholds[i - 1]);
      }
    }
  });
});

describe("seedFrom", () => {
  it("is stable for the same state and changes as rooms are unlocked", () => {
    const a = state({ unlockedRooms: ["ingresso", "tesoro"] });
    const b = state({ unlockedRooms: ["ingresso", "tesoro"] });
    expect(seedFrom(a)).toBe(seedFrom(b));
    const more = state({ unlockedRooms: ["ingresso", "tesoro", "fiamma"] });
    expect(seedFrom(more)).not.toBe(seedFrom(a));
  });
});
