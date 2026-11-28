import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadState, saveState, type QuestState } from "../src/state.js";

const valid: QuestState = {
  version: 1,
  startedAt: "2026-11-28",
  totalContributions: 0,
  peakStreak: 0,
  languages: [],
  languagesUpdatedAt: null,
  unlockedRooms: [],
  map: [],
};

describe("state", () => {
  const dir = mkdtempSync(join(tmpdir(), "pushquest-"));
  const path = join(dir, "pushquest-state.json");

  it("returns undefined for a missing file", () => {
    expect(loadState(join(dir, "nope.json"))).toBeUndefined();
  });

  it("returns undefined for a corrupt file", () => {
    writeFileSync(path, "not json");
    expect(loadState(path)).toBeUndefined();
  });

  it("round-trips a valid state", () => {
    saveState(path, valid);
    expect(loadState(path)).toEqual(valid);
  });

  it("rejects a state with the wrong version", () => {
    writeFileSync(path, JSON.stringify({ ...valid, version: 2 }));
    expect(loadState(path)).toBeUndefined();
  });
});
