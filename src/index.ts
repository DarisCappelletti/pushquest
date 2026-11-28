import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadState, saveState } from "./state.js";
import { loadConfig } from "./config.js";
import { fetchDays } from "./fetchContributions.js";
import { fetchLanguages } from "./fetchLanguages.js";
import {
  currentStreak,
  daysSinceLastContribution,
  peakStreak,
  totalContributions,
} from "./metrics.js";
import { CATALOG } from "./catalog.js";
import { proceduralRooms, roomSeed } from "./generate.js";
import { advanceMap } from "./map.js";
import { renderMapSvg, svgContentHash } from "./render.js";
import { DEFAULT_PALETTE } from "./sprites.js";
import { renderBlock, updateReadme } from "./readme.js";
import { syncFromOrigin, commitIfChanged } from "./git.js";

function inputsFromEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (!key.startsWith("INPUT_") || value === undefined) continue;
    const camel = key
      .slice(6)
      .toLowerCase()
      .split("_")
      .map((part, i) => (i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join("");
    out[camel] = value;
  }
  return out;
}

export async function run(env: NodeJS.ProcessEnv, fetchFn?: typeof fetch): Promise<void> {
  const workspace = env.GITHUB_WORKSPACE ?? process.cwd();
  const token = env.INPUT_TOKEN ?? env.GITHUB_TOKEN;
  const actor = env.GITHUB_ACTOR ?? "pushquest";
  try {
    await syncFromOrigin(workspace);
  } catch (err) {
    console.error(`pushquest: cannot sync from origin, using local tree: ${err instanceof Error ? err.message : err}`);
  }
  const inputs = inputsFromEnv(env);
  const configPath = inputs["config-path"] ?? env.INPUT_CONFIG_PATH ?? join(workspace, "pushquest.yml");
  const cfg = loadConfig(configPath, inputs);

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const login = (env.GITHUB_REPOSITORY ?? "").split("/")[0];
  if (!login) {
    throw new Error("GITHUB_REPOSITORY is not set: cannot determine whose contributions to fetch");
  }
  const get = fetchFn ?? fetch;
  const days = await fetchDays(token ?? "", login, get);

  const statePath = join(workspace, "pushquest-state.json");
  const existing = loadState(statePath);

  const metrics = {
    totalContributions: totalContributions(days),
    peakStreak: Math.max(existing?.peakStreak ?? 0, peakStreak(days), currentStreak(days, today)),
    languageCount: 0,
    languages: undefined as string[] | undefined,
    languagesUpdatedAt: undefined as string | undefined,
  };

  const beforeLanguages = existing ?? {
    languages: [] as string[],
    languagesUpdatedAt: null as string | null,
  };
  const languages = await fetchLanguages(
    token ?? "",
    login,
    {
      version: 1,
      startedAt: today,
      totalContributions: 0,
      peakStreak: 0,
      languages: beforeLanguages.languages,
      languagesUpdatedAt: beforeLanguages.languagesUpdatedAt,
      unlockedRooms: [],
      map: [],
    },
    today,
    get,
  );
  if (languages !== beforeLanguages.languages) {
    metrics.languages = languages;
    metrics.languagesUpdatedAt = today;
    metrics.languageCount = languages.length;
  } else {
    metrics.languageCount = languages.length;
  }

  const update = advanceMap(existing, metrics, today);
  const state = update.state;

  const defs = new Map(CATALOG.map((r) => [r.id, r]));
  const maxProcIndex = state.map
    .filter((r) => !defs.has(r.id))
    .reduce((max, r) => Math.max(max, Number(r.id.split("-").at(-1)) || 0), -1);
  for (const def of proceduralRooms(maxProcIndex + 1, roomSeed(state))) {
    if (!defs.has(def.id)) defs.set(def.id, def);
  }

  const daysSince = daysSinceLastContribution(days, today);
  const palette = { ...DEFAULT_PALETTE, ...cfg.palette };
  const svg = renderMapSvg(state, defs, daysSince, today, palette);
  const hash = svgContentHash(svg);

  const readmePath = join(workspace, "README.md");
  const svgPath = join(workspace, "pushquest.svg");
  const oldReadme = readFileSync(readmePath, "utf8");
  const oldSvg = existsSync(svgPath) ? readFileSync(svgPath, "utf8") : "";
  const label = defs.get(state.unlockedRooms.at(-1) ?? "")?.title ?? "Pushquest";
  const repoUrl =
    inputs["repo-url"] ??
    (env.GITHUB_ACTION_REPOSITORY ? `https://github.com/${env.GITHUB_ACTION_REPOSITORY}` : undefined);
  const block = renderBlock(`pushquest.svg?v=${hash}`, `Pushquest — ultima camera: ${label}`, repoUrl);

  const newReadme = updateReadme(oldReadme, block, cfg.blockPosition);

  const changed: string[] = [];
  if (newReadme !== oldReadme) {
    writeFileSync(readmePath, newReadme);
    changed.push("README.md");
  }
  if (svg !== oldSvg) {
    writeFileSync(svgPath, svg);
    changed.push("pushquest.svg");
  }
  if (JSON.stringify(existing) !== JSON.stringify(state)) {
    saveState(statePath, state);
    changed.push("pushquest-state.json");
  }
  if (changed.length === 0) return;
  await commitIfChanged(
    changed,
    "chore(pushquest): update map [skip ci]",
    workspace,
    actor,
  );
}
