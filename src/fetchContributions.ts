const ENDPOINT = "https://api.github.com/graphql";
const RETRY_DELAYS_MS = [1000, 3000];
const MAX_YEARS_BACK = 15;

export interface Day {
  date: string;
  count: number;
}

export function buildQuery(
  login: string,
  from: string,
  to: string,
): { query: string; variables: Record<string, string> } {
  return {
    query: `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`,
    variables: { login, from, to },
  };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function windowFor(year: number): { from: string; to: string } {
  return { from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` };
}

async function fetchWindow(
  token: string,
  login: string,
  year: number,
  get: typeof fetch,
  wait: (ms: number) => Promise<void>,
): Promise<Day[]> {
  const { from, to } = windowFor(year);
  const { query, variables } = buildQuery(login, from, to);
  for (let attempt = 0; ; attempt++) {
    const res = await get(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "pushquest-action",
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) {
      throw new Error(`GitHub API returned ${res.status}`);
    }
    const body = (await res.json()) as {
      data?: unknown;
      errors?: { message: string; type?: string }[];
    };
    if (body.errors?.length) {
      if (attempt >= RETRY_DELAYS_MS.length) {
        throw new Error(
          `GitHub API error: ${body.errors.map((e) => `${e.type ? e.type + ": " : ""}${e.message}`).join("; ")}`,
        );
      }
      await wait(RETRY_DELAYS_MS[attempt]);
      continue;
    }
    const calendar = (
      body.data as
        | { user?: { contributionsCollection?: { contributionCalendar?: { weeks?: { contributionDays?: { date: string; contributionCount: number }[] }[] } } } }
        | undefined
    )?.user?.contributionsCollection?.contributionCalendar;
    if (!calendar) {
      throw new Error(`GitHub API returned no contribution data for user "${login}"`);
    }
    const days: Day[] = [];
    for (const week of calendar?.weeks ?? []) {
      for (const d of week.contributionDays ?? []) {
        days.push({ date: d.date.slice(0, 10), count: d.contributionCount });
      }
    }
    return days;
  }
}

export async function fetchDays(
  token: string,
  login: string,
  get: typeof fetch = fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Day[]> {
  const currentYear = new Date().getUTCFullYear();
  const all: Day[] = [];
  for (let i = 0; i < MAX_YEARS_BACK; i++) {
    const year = currentYear - i;
    const days = await fetchWindow(token, login, year, get, wait);
    all.push(...days);
    const empty = days.every((d) => d.count === 0);
    if (empty && year < currentYear) break;
  }
  all.sort((a, b) => a.date.localeCompare(b.date));
  return all;
}
