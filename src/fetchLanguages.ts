import type { QuestState } from "./state.js";
import { diffDays } from "./metrics.js";

const ENDPOINT = "https://api.github.com/graphql";
const MAX_REPOS = 100;
const REFRESH_DAYS = 7;

export function needsRefresh(state: QuestState, today: string): boolean {
  if (state.languagesUpdatedAt === null) return true;
  return diffDays(today, state.languagesUpdatedAt) > REFRESH_DAYS;
}

interface ReposResponse {
  data?: {
    user?: {
      repositories?: {
        nodes?: {
          primaryLanguage?: { name?: string } | null;
          languages?: {
            edges?: { size: number; node: { name?: string } }[] | null;
          } | null;
        }[];
      } | null;
    } | null;
  } | null;
  errors?: { message: string }[];
}

function buildQuery(login: string): { query: string; variables: Record<string, string | number> } {
  return {
    query: `query($login: String!, $max: Int!) {
  user(login: $login) {
    repositories(first: $max, ownerAffiliations: OWNER, orderBy: {field: PUSHED_AT, direction: DESC}) {
      nodes {
        primaryLanguage { name }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name } }
        }
      }
    }
  }
}`,
    variables: { login, max: MAX_REPOS },
  };
}

export async function fetchLanguages(
  token: string,
  login: string,
  state: QuestState,
  today: string,
  get: typeof fetch = fetch,
): Promise<string[]> {
  if (!needsRefresh(state, today)) return state.languages;
  const { query, variables } = buildQuery(login);
  try {
    const res = await get(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "pushquest-action",
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
    const body = (await res.json()) as ReposResponse;
    if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join("; "));
    const nodes = body.data?.user?.repositories?.nodes ?? [];
    const names = new Set<string>();
    for (const node of nodes) {
      if (node.primaryLanguage?.name) names.add(node.primaryLanguage.name);
      for (const edge of node.languages?.edges ?? []) {
        if (edge.node?.name) names.add(edge.node.name);
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  } catch (err) {
    console.error(`pushquest: languages refresh failed, using cache: ${err instanceof Error ? err.message : err}`);
    return state.languages;
  }
}
