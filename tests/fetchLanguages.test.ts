import { describe, expect, it } from "vitest";
import { fetchLanguages, needsRefresh } from "../src/fetchLanguages.js";
import type { QuestState } from "../src/state.js";

const state = (langs: string[], updated: string | null): QuestState => ({
  version: 1,
  startedAt: "2026-11-01",
  totalContributions: 0,
  peakStreak: 0,
  languages: langs,
  languagesUpdatedAt: updated,
  unlockedRooms: [],
  map: [],
});

const graphqlBody = (names: string[]) => ({
  data: {
    user: {
      repositories: {
        nodes: names.map((name) => ({
          primaryLanguage: { name },
          languages: { edges: [{ size: 1000, node: { name } }] },
        })),
      },
    },
  },
});

describe("needsRefresh", () => {
  it("is true when never fetched or older than 7 days, false within the week", () => {
    expect(needsRefresh(state([], null), "2026-11-28")).toBe(true);
    expect(needsRefresh(state(["TS"], "2026-11-25"), "2026-11-28")).toBe(false);
    expect(needsRefresh(state(["TS"], "2026-11-17"), "2026-11-28")).toBe(true);
  });
});

describe("fetchLanguages", () => {
  it("sends the repo cap as a GraphQL Int, not a string", async () => {
    const bodies: unknown[] = [];
    const get = (async (_url: unknown, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return { ok: true, json: async () => graphqlBody(["TypeScript"]) } as Response;
    }) as typeof fetch;
    await fetchLanguages("t", "user", state([], null), "2026-11-28", get);
    const variables = (bodies[0] as { variables: { login: unknown; max: unknown } }).variables;
    expect(typeof variables.max).toBe("number");
    expect(variables.max).toBe(100);
    expect(typeof variables.login).toBe("string");
  });

  it("queries GraphQL when there is no cache", async () => {
    let calls = 0;
    const get = (async () => {
      calls++;
      return { ok: true, json: async () => graphqlBody(["TypeScript", "Rust", "TypeScript"]) } as Response;
    }) as typeof fetch;
    const langs = await fetchLanguages("t", "user", state([], null), "2026-11-28", get);
    expect(langs).toEqual(["Rust", "TypeScript"]);
    expect(calls).toBe(1);
  });

  it("uses the cache when fresh, without any API call", async () => {
    let calls = 0;
    const get = (async () => {
      calls++;
      throw new Error("must not be called");
    }) as typeof fetch;
    const langs = await fetchLanguages("t", "user", state(["Go"], "2026-11-25"), "2026-11-28", get);
    expect(langs).toEqual(["Go"]);
    expect(calls).toBe(0);
  });

  it("refreshes when the cache is stale", async () => {
    let calls = 0;
    const get = (async () => {
      calls++;
      return { ok: true, json: async () => graphqlBody(["Python"]) } as Response;
    }) as typeof fetch;
    const langs = await fetchLanguages("t", "user", state(["Go"], "2026-11-17"), "2026-11-28", get);
    expect(langs).toEqual(["Python"]);
    expect(calls).toBe(1);
  });

  it("falls back to the cache when the API fails", async () => {
    const get = (async () => {
      return { ok: false, status: 502, json: async () => ({}) } as Response;
    }) as typeof fetch;
    const langs = await fetchLanguages("t", "user", state(["Go"], "2026-11-17"), "2026-11-28", get);
    expect(langs).toEqual(["Go"]);
  });
});
