import { readFileSync, writeFileSync } from "node:fs";

export interface RoomRecord {
  id: string;
  x: number;
  y: number;
}

export interface QuestState {
  version: 1;
  startedAt: string;
  totalContributions: number;
  peakStreak: number;
  languages: string[];
  languagesUpdatedAt: string | null;
  unlockedRooms: string[];
  unlockedAt?: Record<string, string>;
  map: RoomRecord[];
}

export function loadState(path: string): QuestState | undefined {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as QuestState;
    if (parsed?.version !== 1 || typeof parsed?.startedAt !== "string") return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

export function saveState(path: string, state: QuestState): void {
  writeFileSync(path, JSON.stringify(state, null, 2) + "\n");
}
