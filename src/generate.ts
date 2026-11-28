import type { RoomDef, Milestone } from "./catalog.js";
import { CATALOG } from "./catalog.js";
import type { QuestState } from "./state.js";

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

export function seedFrom(state: QuestState): number {
  const material = `${state.startedAt}|${state.unlockedRooms.length}|${state.unlockedRooms.join(",")}`;
  let h = 2166136261;
  for (let i = 0; i < material.length; i++) {
    h ^= material.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function roomSeed(state: QuestState): number {
  let h = 2166136261;
  for (let i = 0; i < state.startedAt.length; i++) {
    h ^= state.startedAt.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const LAST_CATALOG: Record<string, number> = { totalContributions: 1000, peakStreak: 100, languages: 10 };
const ROUNDING: Record<string, number> = { totalContributions: 100, peakStreak: 10, languages: 2 };

export function forecastThreshold(kind: Milestone["kind"], knownMax: number): number {
  if (knownMax <= 0) return LAST_CATALOG[kind];
  return roundUpTo(Math.ceil(knownMax * 1.1), ROUNDING[kind]);
}

export const PLACES: { name: string; gender: "m" | "f" }[] = [
  { name: "Cripta", gender: "f" },
  { name: "Sotterraneo", gender: "m" },
  { name: "Santuario", gender: "m" },
  { name: "Sala", gender: "f" },
  { name: "Grotta", gender: "f" },
  { name: "Torre", gender: "f" },
  { name: "Cunicolo", gender: "m" },
  { name: "Sagrato", gender: "m" },
];
export const EPITHETS: { m: string; f: string }[] = [
  { m: "dimenticato", f: "dimenticata" },
  { m: "ardente", f: "ardente" },
  { m: "profondo", f: "profonda" },
  { m: "nascosto", f: "nascosta" },
  { m: "silente", f: "silente" },
  { m: "antico", f: "antica" },
  { m: "oscuro", f: "oscura" },
  { m: "luminoso", f: "luminosa" },
];
const SPRITES = ["chest", "flame", "gem", "key", "book", "crown"];

function roundUpTo(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

export function proceduralRooms(count: number, seed: number): RoomDef[] {
  const rand = mulberry32(seed);
  const rooms: RoomDef[] = [];
  const lastByKind: Record<string, number> = { ...LAST_CATALOG };
  for (let i = 0; i < count; i++) {
    const kinds: Milestone["kind"][] = ["totalContributions", "peakStreak", "languages"];
    const kind = kinds[Math.floor(rand() * kinds.length)];
    const growth = 1.05 + rand() * 0.45;
    const threshold = roundUpTo(Math.ceil(lastByKind[kind] * growth), ROUNDING[kind]);
    lastByKind[kind] = threshold;
    const place = PLACES[Math.floor(rand() * PLACES.length)];
    const epithet = EPITHETS[Math.floor(rand() * EPITHETS.length)];
    rooms.push({
      id: `proc-${seed}-${i}`,
      title: `${place.name} ${epithet[place.gender]}`,
      sprite: SPRITES[i % SPRITES.length],
      milestone: { kind, threshold },
    });
  }
  return rooms;
}
