import { CATALOG, firstUnlocked, type RoomDef } from "./catalog.js";
import { proceduralRooms, seedFrom, roomSeed } from "./generate.js";
import type { QuestState } from "./state.js";

const CELL = 40;
const PROC_BUFFER = 3;
const DIRECTIONS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

export interface MapMetrics {
  totalContributions: number;
  peakStreak: number;
  languageCount: number;
  languages?: string[];
  languagesUpdatedAt?: string;
}

export interface MapUpdate {
  state: QuestState;
  newlyUnlocked: RoomDef[];
}

function fnv1a(material: string): number {
  let h = 2166136261;
  for (let i = 0; i < material.length; i++) {
    h ^= material.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeNext(state: QuestState): { x: number; y: number } {
  if (state.map.length === 0) return { x: 0, y: 0 };
  const taken = new Set(state.map.map((r) => `${r.x},${r.y}`));
  const rand = mulberry32(seedFrom(state));
  const dirs = [...DIRECTIONS];
  for (let i = dirs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
  }
  const startIdx = Math.floor(rand() * state.map.length);
  const origins = [state.map[startIdx], ...state.map.filter((_, i) => i !== startIdx)];
  for (const room of origins) {
    for (const dir of dirs) {
      const x = room.x + dir.dx * CELL;
      const y = room.y + dir.dy * CELL;
      if (!taken.has(`${x},${y}`)) return { x, y };
    }
  }
  return { x: origins[0].x + CELL, y: origins[0].y };
}

function emptyState(today: string): QuestState {
  return {
    version: 1,
    startedAt: today,
    totalContributions: 0,
    peakStreak: 0,
    languages: [],
    languagesUpdatedAt: null,
    unlockedRooms: [],
    map: [],
  };
}

export function advanceMap(
  state: QuestState | undefined,
  metrics: MapMetrics,
  today: string,
): MapUpdate {
  let working: QuestState = state ? { ...state, map: [...state.map], unlockedRooms: [...state.unlockedRooms] } : emptyState(today);

  const procCount = Math.max(working.unlockedRooms.length - CATALOG.length, 0) + PROC_BUFFER;
  const stableSeed = roomSeed(working);
  const candidates: RoomDef[] = [...CATALOG, ...proceduralRooms(procCount, stableSeed)];

  const newlyUnlocked: RoomDef[] = [];
  for (const def of candidates) {
    if (working.unlockedRooms.includes(def.id)) continue;
    if (!firstUnlocked(def, metrics)) continue;
    const pos = placeNext(working);
    working = {
      ...working,
      unlockedRooms: [...working.unlockedRooms, def.id],
      unlockedAt: { ...working.unlockedAt, [def.id]: today },
      map: [...working.map, { id: def.id, x: pos.x, y: pos.y }],
    };
    newlyUnlocked.push(def);
  }

  working = {
    ...working,
    totalContributions: Math.max(working.totalContributions, metrics.totalContributions),
    peakStreak: Math.max(working.peakStreak, metrics.peakStreak),
    languages: metrics.languages ?? working.languages,
    languagesUpdatedAt: metrics.languagesUpdatedAt ?? working.languagesUpdatedAt,
  };
  return { state: working, newlyUnlocked };
}

export { fnv1a as hashSeed };
