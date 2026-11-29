import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderMapSvg } from "../src/render.js";
import { CATALOG } from "../src/catalog.js";
import { proceduralRooms, roomSeed } from "../src/generate.js";
import { advanceMap } from "../src/map.js";
import type { QuestState } from "../src/state.js";
import type { RoomDef } from "../src/catalog.js";

const TODAY = "2026-11-28";

export function galleryFileNames(): string[] {
  return ["beginning.svg", "dark-days.svg", "deep-dungeon.svg"].sort();
}

function defsFor(state: QuestState): Map<string, RoomDef> {
  const defs = new Map(CATALOG.map((r) => [r.id, r]));
  const maxProcIndex = state.map
    .filter((r) => !defs.has(r.id))
    .reduce((max, r) => Math.max(max, Number(r.id.split("-").at(-1)) || 0), -1);
  for (const def of proceduralRooms(maxProcIndex + 1, roomSeed(state))) {
    if (!defs.has(def.id)) defs.set(def.id, def);
  }
  return defs;
}

function spreadDates(state: QuestState, gapDays: number): QuestState {
  const unlockedAt: Record<string, string> = {};
  const last = state.unlockedRooms.length - 1;
  state.unlockedRooms.forEach((id, i) => {
    const daysAgo = (last - i) * gapDays;
    const d = new Date(Date.UTC(2026, 10, 28) - daysAgo * 86400000);
    unlockedAt[id] = d.toISOString().slice(0, 10);
  });
  return { ...state, unlockedAt };
}

export function writeGallery(outDir: string): number {
  const files = new Map<string, string>();

  const early = advanceMap(undefined, { totalContributions: 120, peakStreak: 3, languageCount: 1 }, TODAY);
  files.set("beginning.svg", renderMapSvg(spreadDates(early.state, 3), defsFor(early.state), 0, TODAY));

  const veteranMetrics = {
    totalContributions: 5728,
    peakStreak: 125,
    languageCount: 8,
    languages: ["TypeScript", "JavaScript", "Python", "Go", "Rust", "C", "Shell", "Java"],
    languagesUpdatedAt: TODAY,
  };
  const veteran = advanceMap(undefined, veteranMetrics, TODAY);
  const veteranDated = spreadDates(veteran.state, 4);
  files.set("deep-dungeon.svg", renderMapSvg(veteranDated, defsFor(veteran.state), 0, TODAY));
  files.set("dark-days.svg", renderMapSvg(veteranDated, defsFor(veteran.state), 12, TODAY));

  mkdirSync(outDir, { recursive: true });
  for (const [name, svg] of files) {
    writeFileSync(join(outDir, name), svg);
  }
  return files.size;
}
