export type Milestone =
  | { kind: "totalContributions"; threshold: number }
  | { kind: "peakStreak"; threshold: number }
  | { kind: "languages"; threshold: number };

export interface RoomDef {
  id: string;
  title: string;
  sprite: string;
  milestone: Milestone;
}

export const CATALOG: RoomDef[] = [
  { id: "ingresso", title: "Ingresso", sprite: "door", milestone: { kind: "totalContributions", threshold: 1 } },
  { id: "tesoro", title: "Stanza del tesoro", sprite: "chest", milestone: { kind: "totalContributions", threshold: 100 } },
  { id: "fiamma", title: "Stanza della fiamma", sprite: "flame", milestone: { kind: "peakStreak", threshold: 30 } },
  { id: "cinque-elementi", title: "Stanza dei cinque elementi", sprite: "gem", milestone: { kind: "languages", threshold: 5 } },
  { id: "passaggio-segreto", title: "Passaggio segreto", sprite: "key", milestone: { kind: "peakStreak", threshold: 100 } },
  { id: "cripta", title: "Cripta", sprite: "chest", milestone: { kind: "totalContributions", threshold: 500 } },
  { id: "libreria", title: "Libreria", sprite: "book", milestone: { kind: "languages", threshold: 10 } },
  { id: "sala-del-trono", title: "Sala del trono", sprite: "crown", milestone: { kind: "totalContributions", threshold: 1000 } },
];

export interface RoomMetrics {
  totalContributions: number;
  peakStreak: number;
  languageCount: number;
}

export function firstUnlocked(def: RoomDef, metrics: RoomMetrics): boolean {
  switch (def.milestone.kind) {
    case "totalContributions":
      return metrics.totalContributions >= def.milestone.threshold;
    case "peakStreak":
      return metrics.peakStreak >= def.milestone.threshold;
    case "languages":
      return metrics.languageCount >= def.milestone.threshold;
  }
}

export function nextLocked(defs: RoomDef[], unlocked: string[]): RoomDef | undefined {
  return defs.find((def) => !unlocked.includes(def.id));
}
