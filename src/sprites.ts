export interface Palette {
  background: string;
  floor: string;
  wall: string;
  accent: string;
  fog: string;
  lock: string;
  dim: string;
}

export const DEFAULT_PALETTE: Palette = {
  background: "#1a1a2e",
  floor: "#22223c",
  wall: "#4a4a7a",
  accent: "#f7c948",
  fog: "#26264a",
  lock: "#8888b0",
  dim: "#05050c",
};

type SpriteKind = "door" | "chest" | "flame" | "gem" | "key" | "book" | "crown";

const DRAWINGS: Record<SpriteKind, { fill: string; rects: [number, number, number, number][] }> = {
  door: { fill: "#8b5a2b", rects: [[3, 0, 10, 16], [6, 8, 4, 3]] },
  chest: { fill: "#a0682f", rects: [[0, 4, 16, 10], [0, 2, 16, 4], [6, 6, 4, 5]] },
  flame: { fill: "#f77622", rects: [[4, 4, 8, 10], [6, 0, 4, 6]] },
  gem: { fill: "#4fc3f7", rects: [[2, 4, 12, 8], [5, 1, 6, 3]] },
  key: { fill: "#f7c948", rects: [[0, 0, 6, 6], [2, 5, 2, 9], [7, 8, 5, 2], [7, 11, 4, 2]] },
  book: { fill: "#7e57c2", rects: [[0, 2, 7, 12], [9, 2, 7, 12]] },
  crown: { fill: "#f7c948", rects: [[0, 6, 16, 6], [0, 0, 3, 6], [6, 0, 3, 6], [12, 0, 3, 6]] },
};

export function spriteRects(kind: string, ox: number, oy: number, fill?: string): string {
  const drawing = DRAWINGS[(kind as SpriteKind) in DRAWINGS ? (kind as SpriteKind) : "chest"];
  const color = fill ?? drawing.fill;
  return drawing.rects
    .map(([x, y, w, h]) => `<rect x="${ox + x}" y="${oy + y}" width="${w}" height="${h}" fill="${color}"/>`)
    .join("");
}

const ITEM_NAMES: Record<SpriteKind, string> = {
  door: "porta",
  chest: "forziere",
  flame: "fiamma",
  gem: "gemma",
  key: "chiave",
  book: "libro",
  crown: "corona",
};

export function itemName(kind: string): string {
  return ITEM_NAMES[(kind as SpriteKind) in ITEM_NAMES ? (kind as SpriteKind) : "chest"];
}

export const PLAYER_COLOR = "#7ee787";

export function playerRects(ox: number, oy: number): string {
  return (
    `<rect x="${ox + 2}" y="${oy}" width="4" height="3" fill="${PLAYER_COLOR}"/>` +
    `<rect x="${ox + 1}" y="${oy + 3}" width="6" height="4" fill="${PLAYER_COLOR}"/>` +
    `<rect x="${ox + 1}" y="${oy + 7}" width="2" height="3" fill="${PLAYER_COLOR}"/>` +
    `<rect x="${ox + 5}" y="${oy + 7}" width="2" height="3" fill="${PLAYER_COLOR}"/>`
  );
}
