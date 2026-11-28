import type { QuestState } from "./state.js";
import type { RoomDef } from "./catalog.js";
import { CATALOG } from "./catalog.js";
import { DEFAULT_PALETTE, spriteRects, type Palette } from "./sprites.js";

const VIEW_W = 640;
const VIEW_H = 320;
const CELL = 40;
const ROOM = 28;
const DIM_AFTER_DAYS = 5;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderMapSvg(
  state: QuestState,
  defs: Map<string, RoomDef>,
  daysSince: number | undefined,
  today: string,
  palette: Palette = DEFAULT_PALETTE,
): string {
  const last = state.map.find((r) => r.id === state.unlockedRooms.at(-1)) ?? state.map[0] ?? { x: 0, y: 0 };
  const camX = last.x;
  const camY = last.y;

  const rooms: string[] = [];
  const locked: string[] = [];
  const fog: string[] = [];

  const unlockedIds = new Set(state.unlockedRooms);
  const inView = state.map.filter(
    (r) => Math.abs(r.x - camX) <= VIEW_W / 2 && Math.abs(r.y - camY) <= VIEW_H / 2,
  );
  for (const room of inView) {
    if (!unlockedIds.has(room.id)) continue;
    const def = defs.get(room.id);
    const sx = VIEW_W / 2 + (room.x - camX) - ROOM / 2;
    const sy = VIEW_H / 2 + (room.y - camY) - ROOM / 2;
    rooms.push(
      `<g id="room-${esc(room.id)}" transform="translate(${sx},${sy})">` +
        `<rect width="${ROOM}" height="${ROOM}" fill="${palette.floor}" stroke="${palette.accent}" stroke-width="2"/>` +
        `<circle cx="${ROOM / 2}" cy="${ROOM / 2}" r="10" fill="${palette.accent}" opacity="0.15"/>` +
        spriteRects(def?.sprite ?? "chest", 6, 6) +
        `</g>`,
    );
  }

  const taken = new Set(state.map.map((r) => `${r.x},${r.y}`));
  const frontier = new Set<string>();
  for (const room of inView) {
    if (!unlockedIds.has(room.id)) continue;
    for (const [dx, dy] of [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]]) {
      const key = `${room.x + dx},${room.y + dy}`;
      if (!taken.has(key)) frontier.add(key);
    }
  }
  for (const key of frontier) {
    const [gx, gy] = key.split(",").map(Number);
    if (Math.abs(gx - camX) > VIEW_W / 2 || Math.abs(gy - camY) > VIEW_H / 2) continue;
    const sx = VIEW_W / 2 + (gx - camX) - ROOM / 2;
    const sy = VIEW_H / 2 + (gy - camY) - ROOM / 2;
    locked.push(
      `<g id="locked-room" transform="translate(${sx},${sy})">` +
        `<rect width="${ROOM}" height="${ROOM}" fill="${palette.floor}" stroke="${palette.lock}" stroke-width="1.5" stroke-dasharray="4 3"/>` +
        spriteRects("key", 8, 8, palette.lock) +
        `</g>`,
    );
  }

  const step = CELL;
  for (let gx = camX - VIEW_W / 2 - step; gx <= camX + VIEW_W / 2 + step; gx += step) {
    for (let gy = camY - VIEW_H / 2 - step; gy <= camY + VIEW_H / 2 + step; gy += step) {
      const key = `${gx},${gy}`;
      if (taken.has(key)) continue;
      const cx = VIEW_W / 2 + (gx - camX);
      const cy = VIEW_H / 2 + (gy - camY);
      fog.push(
        `<g id="fog" transform="translate(${cx - ROOM / 2},${cy - ROOM / 2})">` +
          `<rect width="${ROOM}" height="${ROOM}" fill="${palette.fog}"/>` +
          `<rect x="4" y="8" width="8" height="8" fill="${palette.fog}"/>` +
          `<rect x="16" y="16" width="6" height="6" fill="${palette.fog}"/>` +
          `<text x="${ROOM / 2}" y="${ROOM / 2 + 4}" text-anchor="middle" font-size="11" fill="${palette.wall}">?</text>` +
          `</g>`,
      );
    }
  }

  const inCatalog = state.unlockedRooms.length < CATALOG.length;
  const pct = Math.round((state.unlockedRooms.length / CATALOG.length) * 100);
  const status = inCatalog
    ? `${pct}% del dungeon esplorato`
    : `camere aperte: ${state.unlockedRooms.length}`;
  const dim = daysSince === undefined || daysSince >= DIM_AFTER_DAYS;
  const dimLabel = daysSince === undefined ? "il dungeon attende il primo passo" : `il tempo passa... ${daysSince} giorni dall'ultimo contributo`;

  const body = fog.join("") + locked.join("") + rooms.join("");
  const scene = dim
    ? `<g data-dim="true">${body}<rect x="0" y="0" width="${VIEW_W}" height="${VIEW_H}" fill="${palette.dim}" opacity="0.55"/></g>`
    : body;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="${VIEW_W}" height="${VIEW_H}" shape-rendering="crispEdges">` +
    `<rect width="${VIEW_W}" height="${VIEW_H}" fill="${palette.background}"/>` +
    scene +
    `<text x="${VIEW_W - 12}" y="${VIEW_H - 12}" text-anchor="end" font-family="monospace" font-size="13" fill="${palette.accent}">${esc(status)}</text>` +
    (dim ? `<text x="12" y="${VIEW_H - 12}" font-family="monospace" font-size="11" fill="${palette.lock}">${esc(dimLabel)}</text>` : "") +
    `</svg>`
  );
}

export function svgContentHash(svg: string): string {
  let h = 2166136261;
  for (let i = 0; i < svg.length; i++) {
    h ^= svg.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
