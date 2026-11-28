import { describe, expect, it } from "vitest";
import { buildQuery, fetchDays } from "../src/fetchContributions.js";

const year = (dates: [string, number][]): unknown => ({
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: dates.map(([date, contributionCount]) => ({
            contributionDays: [{ date, contributionCount }],
          })),
        },
      },
    },
  },
});

function fakeFetch(responses: unknown[], calls: string[][]): typeof fetch {
  let i = 0;
  return (async (url: unknown, init?: RequestInit) => {
    calls.push([String(url), init?.body === undefined ? "" : String(init.body)]);
    const body = responses[i++] ?? {
      data: { user: { contributionsCollection: { contributionCalendar: { weeks: [] } } } },
    };
    return { ok: true, json: async () => body } as Response;
  }) as typeof fetch;
}

describe("fetchDays", () => {
  it("pages backwards through years and stops at the first empty year", async () => {
    const calls: string[][] = [];
    const get = fakeFetch(
      [
        year([["2026-06-01", 3]]),
        year([["2025-03-02", 2]]),
        year([]),
      ],
      calls,
    );
    const days = await fetchDays("t", "user", get);
    expect(days).toEqual([
      { date: "2025-03-02", count: 2 },
      { date: "2026-06-01", count: 3 },
    ]);
    expect(calls).toHaveLength(3);
    expect(calls[0][1]).toContain("from");
    expect(calls[0][1]).toContain("2026-01-01");
    expect(calls[1][1]).toContain("2025-01-01");
    expect(calls[2][1]).toContain("2024-01-01");
  });

  it("builds a windowed query for the given login", () => {
    const q = buildQuery("octo", "2026-01-01", "2026-12-31");
    expect(q.query).toContain("contributionsCollection(from: $from, to: $to)");
    expect(q.variables).toEqual({ login: "octo", from: "2026-01-01", to: "2026-12-31" });
  });

  it("retries on GraphQL errors before throwing", async () => {
    const calls: string[][] = [];
    const responses = [
      { errors: [{ message: "boom" }] },
      year([["2026-06-01", 1]]),
      year([]),
    ];
    const get = (async (_url: unknown, init?: RequestInit) => {
      calls.push([String(init?.body)]);
      const body = responses[Math.min(calls.length - 1, responses.length - 1)];
      return { ok: true, json: async () => body } as Response;
    }) as typeof fetch;
    const days = await fetchDays("t", "user", get);
    expect(days).toEqual([{ date: "2026-06-01", count: 1 }]);
    expect(calls).toHaveLength(3);
  });
});
