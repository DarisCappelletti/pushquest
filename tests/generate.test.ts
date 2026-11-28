import { describe, expect, it } from "vitest";
import { EPITHETS, PLACES, proceduralRooms, seedFrom } from "../src/generate.js";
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

describe("procedural room titles", () => {
  it("always agrees the epithet with the place's gender", () => {
    const GENDER: Record<string, "m" | "f"> = Object.fromEntries(
      PLACES.map((p) => [p.name, p.gender]),
    );
    const forms = new Set(EPITHETS.flatMap((e) => [e.m, e.f]));
    for (let seed = 0; seed < 200; seed++) {
      for (const room of proceduralRooms(9, seed)) {
        const [place, epithet] = room.title.split(" ");
        const gender = GENDER[place];
        expect(gender).toBeDefined();
        expect(forms).toContain(epithet);
        const pair = EPITHETS.find((e) => e.m === epithet || e.f === epithet)!;
        expect(pair[gender]).toBe(epithet);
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
