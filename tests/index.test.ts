import { mkdtempSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { run } from "../src/index.js";
import { proceduralRooms, roomSeed } from "../src/generate.js";
import { CATALOG } from "../src/catalog.js";

const DAY = (date: string, count: number) => ({ date, contributionCount: count });

function fakeFetchFactory(history: { date: string; contributionCount: number }[], langs: string[]) {
  let langsCalled = 0;
  const get = (async (url: unknown, init?: RequestInit) => {
    const body = init?.body ? String(init.body) : "";
    if (String(url).includes("graphql")) {
      if (body.includes("contributionsCollection")) {
        return {
          ok: true,
          json: async () => ({
            data: {
              user: {
                contributionsCollection: {
                  contributionCalendar: { weeks: [{ contributionDays: history }] },
                },
              },
            },
          }),
        } as Response;
      }
      if (body.includes("repositories")) {
        langsCalled++;
        return {
          ok: true,
          json: async () => ({
            data: {
              user: {
                repositories: {
                  nodes: langs.map((name) => ({
                    primaryLanguage: { name },
                    languages: { edges: [{ size: 100, node: { name } }] },
                  })),
                },
              },
            },
          }),
        } as Response;
      }
    }
    throw new Error(`unexpected fetch: ${url}`);
  }) as typeof fetch;
  const calls = () => langsCalled;
  return { get, calls };
}

function workspace(): string {
  const dir = mkdtempSync(join(tmpdir(), "pushquest-run-"));
  writeFileSync(join(dir, "README.md"), "# Profilo\n");
  execSync("git init -q", { cwd: dir });
  execSync("git config user.email test@example.com && git config user.name test", { cwd: dir });
  execSync("git add -A && git commit -qm init", { cwd: dir });
  return dir;
}

const envFor = (dir: string): NodeJS.ProcessEnv => ({
  GITHUB_WORKSPACE: dir,
  INPUT_TOKEN: "t",
  GITHUB_REPOSITORY: "octo/octo",
  GITHUB_ACTION_REPOSITORY: "octo/pushquest",
  GITHUB_ACTOR: "octo",
});

describe("run", () => {
  it("plays the whole sequence: state, svg, readme", async () => {
    const dir = workspace();
    const { get } = fakeFetchFactory([{ date: "2026-11-28", contributionCount: 5 }], ["TypeScript", "Rust"]);
    await run(envFor(dir), get);

    expect(existsSync(join(dir, "pushquest-state.json"))).toBe(true);
    const state = JSON.parse(readFileSync(join(dir, "pushquest-state.json"), "utf8"));
    expect(state.unlockedRooms.length).toBeGreaterThanOrEqual(1);

    const svg = readFileSync(join(dir, "pushquest.svg"), "utf8");
    expect(svg).toContain("<svg");

    const readme = readFileSync(join(dir, "README.md"), "utf8");
    expect(readme).toContain("pushquest:start");
    expect(readme).toContain("pushquest.svg");
    expect(readme).toContain("github.com/octo/pushquest");
  });

  it("knows the title of procedural rooms unlocked past skipped ones", async () => {
    const dir = workspace();
    const seed = roomSeed({ version: 1, startedAt: "2026-11-27", totalContributions: 0, peakStreak: 0, languages: [], languagesUpdatedAt: null, unlockedRooms: [], map: [] });
    const rooms = proceduralRooms(5, seed);
    const met = rooms.filter((r) => r.milestone.kind !== "languages");
    const lastProc = met.at(-1)!;
    const unlocked = [...CATALOG.map((r) => r.id), ...met.map((r) => r.id)];
    writeFileSync(
      join(dir, "pushquest-state.json"),
      JSON.stringify({
        version: 1,
        startedAt: "2026-11-27",
        totalContributions: 100000,
        peakStreak: 1000,
        languages: ["TypeScript", "Rust", "Go", "Python", "C", "Shell", "Java", "Kotlin"],
        languagesUpdatedAt: "2026-11-27",
        unlockedRooms: unlocked,
        map: unlocked.map((id, i) => ({ id, x: i * 40, y: 0 })),
      }),
    );
    const { get } = fakeFetchFactory([{ date: "2026-11-28", contributionCount: 50 }], ["TypeScript", "Rust"]);
    await run(envFor(dir), get);
    const readme = readFileSync(join(dir, "README.md"), "utf8");
    const svg = readFileSync(join(dir, "pushquest.svg"), "utf8");
    const knownTitles = new Set(proceduralRooms(10, seed).map((r) => r.title));
    const caption = /ultima camera: ([^"<]+)["<]/.exec(readme)?.[1] ?? "";
        expect(knownTitles.has(caption) || CATALOG.some((r) => r.title === caption)).toBe(true);
    expect(readme).not.toContain("ultima camera: Pushquest");
    expect(svg).toContain(`ultima camera: ${caption}`);
  });

  it("honors config-path with hyphen and a palette override", async () => {
    const dir = workspace();
    writeFileSync(
      join(dir, "custom.yml"),
      "palette:\n  background: \"#123456\"\n",
    );
    const { get } = fakeFetchFactory([{ date: "2026-11-28", contributionCount: 5 }], ["TypeScript"]);
    await run({ ...envFor(dir), "INPUT_CONFIG-PATH": join(dir, "custom.yml") }, get);
    const svg = readFileSync(join(dir, "pushquest.svg"), "utf8");
    expect(svg).toContain("#123456");
  });

  it("is idempotent: a second run with the same data writes nothing", async () => {
    const dir = workspace();
    const { get } = fakeFetchFactory([{ date: "2026-11-28", contributionCount: 5 }], ["TypeScript"]);
    await run(envFor(dir), get);
    const readmeBefore = readFileSync(join(dir, "README.md"), "utf8");
    const svgBefore = readFileSync(join(dir, "pushquest.svg"), "utf8");
    const stateBefore = readFileSync(join(dir, "pushquest-state.json"), "utf8");

    await run(envFor(dir), get);
    expect(readFileSync(join(dir, "README.md"), "utf8")).toBe(readmeBefore);
    expect(readFileSync(join(dir, "pushquest.svg"), "utf8")).toBe(svgBefore);
    expect(readFileSync(join(dir, "pushquest-state.json"), "utf8")).toBe(stateBefore);
  });
});
