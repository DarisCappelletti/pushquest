import { describe, expect, it } from "vitest";
import { renderMapSvg, svgContentHash } from "../src/render.js";
import { CATALOG } from "../src/catalog.js";
import type { QuestState } from "../src/state.js";

const defs = new Map(CATALOG.map((r) => [r.id, r]));

const state = (unlocked: string[], map: QuestState["map"]): QuestState => ({
  version: 1,
  startedAt: "2026-11-01",
  totalContributions: 120,
  peakStreak: 3,
  languages: ["TypeScript"],
  languagesUpdatedAt: "2026-11-27",
  unlockedRooms: unlocked,
  map,
});

const simpleMap = [
  { id: "ingresso", x: 0, y: 0 },
  { id: "tesoro", x: 40, y: 0 },
];

describe("renderMapSvg", () => {
  it("renders a fixed-size viewBox no matter how many rooms exist", () => {
    const svg = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    expect(svg).toContain('viewBox="0 0 640 400"');
    const big = renderMapSvg(state(CATALOG.map((r) => r.id), CATALOG.map((r, i) => ({ id: r.id, x: i * 40, y: 0 }))), defs, 0, "2026-11-28");
    expect(big).toContain('viewBox="0 0 640 400"');
  });

  it("draws unlocked rooms, locks the frontier, fogs the rest", () => {
    const svg = renderMapSvg(state(["ingresso", "tesoro"], simpleMap), defs, 0, "2026-11-28");
    expect(svg).toContain("room-tesoro");
    expect(svg).toContain("locked-room");
    expect(svg).toContain("fog");
  });

  it("dims the scene after 5 days without contributions", () => {
    const lit = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    const dim = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 5, "2026-11-28");
    expect(lit).not.toContain('data-dim="true"');
    expect(dim).toContain('data-dim="true"');
    const never = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, undefined, "2026-11-28");
    expect(never).toContain('data-dim="true"');
  });

  it("shows a percentage in catalog phase and a room count after", () => {
    const catalog = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    expect(catalog).toContain("esplorato");
    const beyond = renderMapSvg(
      state([...CATALOG.map((r) => r.id), "proc-1"], CATALOG.map((r, i) => ({ id: r.id, x: i * 40, y: 0 }))),
      defs,
      0,
      "2026-11-28",
    );
    expect(beyond).toContain("camere aperte: 9");
  });

  it("shows a progress panel with the last room and next milestones", () => {
    const svg = renderMapSvg(state(["ingresso", "tesoro"], simpleMap), defs, 0, "2026-11-28");
    expect(svg).toContain("ultima camera");
    expect(svg).toContain("Stanza del tesoro");
    expect(svg).toContain("contributi 120/500");
    expect(svg).toContain("streak 3/30");
    expect(svg).toContain("linguaggi 1/5");
  });

  it("forecasts the next milestone when an axis has no unmet threshold left", () => {
    const s = state(["ingresso", "tesoro"], simpleMap);
    const seasoned: QuestState = { ...s, totalContributions: 5000, peakStreak: 300, languages: ["TS"] };
    const svg = renderMapSvg(seasoned, defs, 0, "2026-11-28");
    expect(svg).toMatch(/contributi 5000\/[0-9]+/);
    expect(svg).toMatch(/streak 300\/[0-9]+/);
    expect(svg).toContain("linguaggi 1/5");

    const totalNext = Number(/contributi 5000\/(\d+)/.exec(svg)?.[1]);
    expect(totalNext).toBeGreaterThan(5000);
    const streakNext = Number(/streak 300\/(\d+)/.exec(svg)?.[1]);
    expect(streakNext).toBeGreaterThan(300);
  });

  it("marks the player standing on the newest room", () => {
    const svg = renderMapSvg(state(["ingresso", "tesoro"], simpleMap), defs, 0, "2026-11-28");
    expect((svg.match(/id="player"/g) ?? []).length).toBe(1);
    expect(svg).toContain(">tu</text>");
    const tesoroGroup = svg.split('<g id="room-').find((g) => g.startsWith("tesoro")) ?? "";
    const ingressoGroup = svg.split('<g id="room-').find((g) => g.startsWith("ingresso")) ?? "";
    expect(tesoroGroup).toContain('id="player"');
    expect(ingressoGroup).not.toContain('id="player"');
  });

  it("shows trophies for the records already achieved", () => {
    const svg = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    expect(svg).toContain("Trofei");
    expect(svg).toContain("🔥 3");
    expect(svg).toContain("👑 120");
    expect(svg).toContain("💎 1");
  });

  it("shows the next door waiting to be opened", () => {
    const svg = renderMapSvg(state(["ingresso", "tesoro"], simpleMap), defs, 0, "2026-11-28");
    expect(svg).toContain("Prossima porta");
    expect(svg).toContain("Stanza della fiamma");
    expect(svg).toContain("streak 3 → 30");
  });

  it("lists the recently opened rooms with relative dates", () => {
    const s = state(["ingresso", "tesoro"], simpleMap);
    const dated: QuestState = { ...s, unlockedAt: { ingresso: "2026-11-20", tesoro: "2026-11-28" } };
    const svg = renderMapSvg(dated, defs, 0, "2026-11-28");
    expect(svg).toContain("Ultime aperture");
    expect(svg).toContain("oggi · Stanza del tesoro");
    expect(svg).toContain("8 giorni fa · Ingresso");
    const plain = renderMapSvg(s, defs, 0, "2026-11-28");
    expect(plain).not.toContain("Ultime aperture");
  });

  it("renders the backpack with items grouped by kind", () => {
    const withProc = new Map(defs);
    withProc.set("proc-1", { id: "proc-1", title: "Grotta profonda", sprite: "chest", milestone: { kind: "totalContributions", threshold: 5000 } });
    const rich: QuestState = {
      ...state(["ingresso", "tesoro", "proc-1"], [
        ...simpleMap,
        { id: "proc-1", x: 80, y: 0 },
      ]),
    };
    const svg = renderMapSvg(rich, withProc, 0, "2026-11-28");
    expect(svg).toContain("Zaino");
    expect(svg).toContain("×2");
    expect(svg).toContain("forziere ×2");
    expect(svg).toContain("porta ×1");
    expect(svg).toContain("×1");
  });

  it("marks the newest room with a pulse animation", () => {
    const svg = renderMapSvg(state(["ingresso", "tesoro"], simpleMap), defs, 0, "2026-11-28");
    expect(svg).toContain('data-new="true"');
    expect(svg).toContain("pqPulse");
  });

  it("reports the torch state explicitly", () => {
    const lit = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    expect(lit).toContain("torce: accese");
    const dim = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 7, "2026-11-28");
    expect(dim).toContain("torce: basse");
  });

  it("hashes content stably", () => {
    const svg = renderMapSvg(state(["ingresso"], [{ id: "ingresso", x: 0, y: 0 }]), defs, 0, "2026-11-28");
    expect(svgContentHash(svg)).toBe(svgContentHash(svg));
    expect(svgContentHash(svg)).toMatch(/^[0-9a-f]{8}$/);
  });
});
