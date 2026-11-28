import type { Day } from "./fetchContributions.js";

const DAY_MS = 86_400_000;

function toUtcMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function shiftDate(date: string, days: number): string {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

export function diffDays(a: string, b: string): number {
  return Math.round((toUtcMs(a) - toUtcMs(b)) / DAY_MS);
}

export function currentStreak(days: Day[], today: string): number {
  const green = new Set(days.filter((d) => d.count > 0).map((d) => d.date));
  let anchor: string | null = null;
  if (green.has(today)) anchor = today;
  else if (green.has(shiftDate(today, -1))) anchor = shiftDate(today, -1);
  if (!anchor) return 0;
  let n = 0;
  let cur = anchor;
  while (green.has(cur)) {
    n++;
    cur = shiftDate(cur, -1);
  }
  return n;
}

export function peakStreak(days: Day[]): number {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of sorted) {
    if (day.count <= 0) {
      run = 0;
      prev = null;
      continue;
    }
    run = prev !== null && diffDays(day.date, prev) === 1 ? run + 1 : 1;
    prev = day.date;
    best = Math.max(best, run);
  }
  return best;
}

export function totalContributions(days: Day[]): number {
  return days.reduce((sum, d) => sum + Math.max(d.count, 0), 0);
}

export function daysSinceLastContribution(days: Day[], today: string): number | undefined {
  const last = days
    .filter((d) => d.count > 0 && d.date <= today)
    .map((d) => d.date)
    .sort()
    .at(-1);
  if (last === undefined) return undefined;
  return diffDays(today, last);
}
