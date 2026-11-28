import type { QuestState } from "./state.js";
import type { RoomDef, Milestone } from "./catalog.js";
import { CATALOG } from "./catalog.js";
import { forecastThreshold } from "./generate.js";
import { DEFAULT_PALETTE, spriteRects, playerRects, PLAYER_COLOR, itemName, type Palette } from "./sprites.js";
import { diffDays } from "./metrics.js";

const VIEW_W = 640;
const VIEW_H = 400;
const MAP_H = 320;
const STRIP_Y = 330;
const STRIP_W = 204;
const CELL = 40;
const ROOM = 28;
const DIM_AFTER_DAYS = 5;
const PANEL_W = 246;
const PANEL_H = 92;
const BAR_W = 120;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const KIND_LABEL: Record<Milestone["kind"], string> = {
  totalContributions: "contributi",
  peakStreak: "streak",
  languages: "linguaggi",
};

function nextTargets(defs: Map<string, RoomDef>, state: QuestState): { kind: Milestone["kind"]; current: number; next: number }[] {
  const current: Record<Milestone["kind"], number> = {
    totalContributions: state.totalContributions,
    peakStreak: state.peakStreak,
    languages: state.languages.length,
  };
  const next: Partial<Record<Milestone["kind"], number>> = {};
  const knownMax: Partial<Record<Milestone["kind"], number>> = {};
  for (const def of defs.values()) {
    const { kind, threshold } = def.milestone;
    knownMax[kind] = Math.max(knownMax[kind] ?? 0, threshold);
    if (threshold <= current[kind]) continue;
    if (next[kind] === undefined || threshold < next[kind]!) next[kind] = threshold;
  }
  return (Object.keys(KIND_LABEL) as Milestone["kind"][]).map((k) => ({
    kind: k,
    current: current[k],
    next: next[k] ?? forecastThreshold(k, Math.max(knownMax[k] ?? 0, current[k])),
  }));
}

function nextDoor(defs: Map<string, RoomDef>, state: QuestState): { def: RoomDef; current: number; next: number } | undefined {
  const current: Record<Milestone["kind"], number> = {
    totalContributions: state.totalContributions,
    peakStreak: state.peakStreak,
    languages: state.languages.length,
  };
  for (const def of defs.values()) {
    if (state.unlockedRooms.includes(def.id)) continue;
    return { def, current: current[def.milestone.kind], next: def.milestone.threshold };
  }
  return undefined;
}

export function renderMapSvg(
  state: QuestState,
  defs: Map<string, RoomDef>,
  daysSince: number | undefined,
  today: string,
  palette: Palette = DEFAULT_PALETTE,
): string {
  const lastId = state.unlockedRooms.at(-1);
  const last = state.map.find((r) => r.id === lastId) ?? state.map[0] ?? { x: 0, y: 0 };
  const camX = last.x;
  const camY = last.y;

  const rooms: string[] = [];
  const locked: string[] = [];
  const fog: string[] = [];

  const unlockedIds = new Set(state.unlockedRooms);
  const inView = state.map.filter(
    (r) => Math.abs(r.x - camX) <= VIEW_W / 2 && Math.abs(r.y - camY) <= MAP_H / 2,
  );
  for (const room of inView) {
    if (!unlockedIds.has(room.id)) continue;
    const def = defs.get(room.id);
    const sx = VIEW_W / 2 + (room.x - camX) - ROOM / 2;
    const sy = MAP_H / 2 + (room.y - camY) - ROOM / 2;
    const isNew = room.id === lastId;
    rooms.push(
      `<g id="room-${esc(room.id)}"${isNew ? ' data-new="true"' : ""} transform="translate(${sx},${sy})">` +
        `<rect width="${ROOM}" height="${ROOM}" fill="${palette.floor}" stroke="${palette.accent}" stroke-width="2"/>` +
        `<circle cx="${ROOM / 2}" cy="${ROOM / 2}" r="10" fill="${palette.accent}" opacity="0.15"/>` +
        spriteRects(def?.sprite ?? "chest", 6, 6) +
        (isNew
          ? `<g id="player">${playerRects(10, 15)}<text x="14" y="37" text-anchor="middle" font-size="8" fill="${PLAYER_COLOR}">tu</text></g>` +
            `<rect width="${ROOM}" height="${ROOM}" fill="none" stroke="${palette.accent}" stroke-width="2.5" style="animation:pqPulse 2.2s ease-in-out infinite"/>`
          : "") +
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
    if (Math.abs(gx - camX) > VIEW_W / 2 || Math.abs(gy - camY) > MAP_H / 2) continue;
    const sx = VIEW_W / 2 + (gx - camX) - ROOM / 2;
    const sy = MAP_H / 2 + (gy - camY) - ROOM / 2;
    locked.push(
      `<g id="locked-room" transform="translate(${sx},${sy})">` +
        `<rect width="${ROOM}" height="${ROOM}" fill="${palette.floor}" stroke="${palette.lock}" stroke-width="1.5" stroke-dasharray="4 3"/>` +
        spriteRects("key", 8, 8, palette.lock) +
        `</g>`,
    );
  }

  const step = CELL;
  for (let gx = camX - VIEW_W / 2 - step; gx <= camX + VIEW_W / 2 + step; gx += step) {
    for (let gy = camY - MAP_H / 2 - step; gy <= camY + MAP_H / 2 + step; gy += step) {
      const key = `${gx},${gy}`;
      if (taken.has(key)) continue;
      const cx = VIEW_W / 2 + (gx - camX);
      const cy = MAP_H / 2 + (gy - camY);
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
  const torch = dim
    ? daysSince === undefined
      ? "torce: spente — il dungeon attende il primo passo"
      : `torce: basse — ${daysSince} giorni dall'ultimo contributo`
    : "torce: accese";

  const lastTitle = lastId ? defs.get(lastId)?.title : undefined;
  const targets = nextTargets(defs, state);
  const panelLines: string[] = [];
  let py = 22;
  if (lastTitle) {
    panelLines.push(
      `<text x="12" y="${py}" font-family="monospace" font-size="11" fill="${palette.accent}">📍 ultima camera: ${esc(lastTitle)}</text>`,
    );
    py += 18;
  }
  for (const t of targets.slice(0, 3)) {
    const ratio = Math.min(t.current / t.next, 1);
    const label = `${KIND_LABEL[t.kind]} ${t.current}/${t.next}`;
    panelLines.push(
      `<text x="12" y="${py}" font-family="monospace" font-size="10" fill="${palette.lock}">${esc(label)}</text>` +
        `<rect x="${12 + 132}" y="${py - 8}" width="${BAR_W}" height="7" fill="${palette.fog}"/>` +
        `<rect x="${12 + 132}" y="${py - 8}" width="${Math.round(BAR_W * ratio)}" height="7" fill="${palette.accent}"/>`,
    );
    py += 18;
  }
  const panelH = panelLines.length > 0 ? Math.max(PANEL_H, py + 4) : 0;
  const panel =
    panelLines.length > 0
      ? `<g data-panel="true"><rect x="8" y="8" width="${PANEL_W}" height="${panelH}" rx="6" fill="#141021" opacity="0.85"/>${panelLines.join("")}</g>`
      : "";

  const bagCounts = new Map<string, number>();
  for (const id of state.unlockedRooms) {
    const sprite = defs.get(id)?.sprite ?? "chest";
    bagCounts.set(sprite, (bagCounts.get(sprite) ?? 0) + 1);
  }
  const bag = [...bagCounts.entries()].map(([sprite, count]) => ({ sprite, count }));
  let by = 36;
  const bagW = 116;
  const bagRows: string[] = [];
  for (const entry of bag) {
    bagRows.push(
      spriteRects(entry.sprite, VIEW_W - bagW + 4, by - 13) +
        `<text x="${VIEW_W - 12}" y="${by}" text-anchor="end" font-family="monospace" font-size="10" fill="${palette.lock}">${esc(itemName(entry.sprite))} ×${entry.count}</text>`,
    );
    by += 18;
  }
  const bagH = bag.length > 0 ? 30 + bag.length * 18 : 0;
  const bagPanel =
    bag.length > 0
      ? `<g data-bag="true"><rect x="${VIEW_W - 8 - bagW}" y="8" width="${bagW}" height="${bagH}" rx="6" fill="#141021" opacity="0.85"/>` +
        `<text x="${VIEW_W - 8 - bagW / 2}" y="24" text-anchor="middle" font-family="monospace" font-size="11" fill="${palette.accent}">Zaino</text>` +
        bagRows.join("") +
        `</g>`
      : "";

  const stripPanel = (x: number, title: string, lines: string[]): string =>
    `<g data-strip="true"><rect x="${x}" y="${STRIP_Y}" width="${STRIP_W}" height="64" rx="6" fill="#141021" opacity="0.85"/>` +
      `<text x="${x + 8}" y="${STRIP_Y + 14}" font-family="monospace" font-size="10" fill="${palette.accent}">${esc(title)}</text>` +
      lines
        .map(
          (line, i) =>
            `<text x="${x + 8}" y="${STRIP_Y + 28 + i * 13}" font-family="monospace" font-size="9" fill="${palette.lock}">${esc(line)}</text>`,
        )
        .join("") +
      `</g>`;

  const trophyLines = [
    `🔥 ${state.peakStreak} giorni`,
    `👑 ${state.totalContributions} contributi`,
    `💎 ${state.languages.length} linguaggi`,
  ];
  const opened = state.unlockedRooms
    .filter((id) => state.unlockedAt?.[id] !== undefined)
    .slice(-3)
    .reverse()
    .map((id) => {
      const days = diffDays(today, state.unlockedAt![id]);
      const rel = days <= 0 ? "oggi" : days === 1 ? "ieri" : `${days} giorni fa`;
      return `${rel} · ${defs.get(id)?.title ?? id}`;
    });
  const door = nextDoor(defs, state);
  const doorLines = door
    ? [door.def.title, `${KIND_LABEL[door.def.milestone.kind]} ${door.current} → ${door.next}`]
    : [];
  const strip =
    stripPanel(8, "🏆 Trofei", trophyLines) +
    (opened.length > 0 ? stripPanel(220, "📜 Ultime aperture", opened) : "") +
    stripPanel(432, "⏳ Prossima porta", doorLines);

  const body = fog.join("") + locked.join("") + rooms.join("");
  const scene = dim
    ? `<g data-dim="true">${body}<rect x="0" y="0" width="${VIEW_W}" height="${VIEW_H}" fill="${palette.dim}" opacity="0.55"/></g>`
    : body;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="${VIEW_W}" height="${VIEW_H}" shape-rendering="crispEdges">` +
    `<style>@keyframes pqPulse{0%,100%{opacity:1}50%{opacity:0.35}}</style>` +
    `<rect width="${VIEW_W}" height="${VIEW_H}" fill="${palette.background}"/>` +
    scene +
    panel +
    bagPanel +
    strip +
    `<text x="${VIEW_W - 12}" y="318" text-anchor="end" font-family="monospace" font-size="13" fill="${palette.accent}">${esc(status)}</text>` +
    `<text x="12" y="318" font-family="monospace" font-size="11" fill="${palette.lock}">${esc(torch)}</text>` +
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
