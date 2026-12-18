// One ordering for the leaderboard, used for the list AND for "Sıran", so they never disagree.
// More EcoPuan first; on a tie more approved contributions; then the older account; then the id.
// The database function get_my_rank() uses exactly the same rule.
export interface Rankable {
  id: string;
  total_points: number;
  reports_count: number;
  cleans_count: number;
  created_at?: string | null;
}

const time = (e: Rankable): number => {
  const t = e.created_at ? Date.parse(e.created_at) : 0;
  return Number.isNaN(t) ? 0 : t;
};

export function compareRank(a: Rankable, b: Rankable): number {
  if (b.total_points !== a.total_points) return b.total_points - a.total_points;
  const ca = a.reports_count + a.cleans_count;
  const cb = b.reports_count + b.cleans_count;
  if (cb !== ca) return cb - ca;
  if (time(a) !== time(b)) return time(a) - time(b);
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sortByRank<T extends Rankable>(entries: readonly T[]): T[] {
  return [...entries].sort(compareRank);
}

/** 1-based place of a user inside an already sorted list, or null when the user is not in it. */
export function placeOf<T extends Rankable>(sorted: readonly T[], userId: string | null | undefined): number | null {
  if (!userId) return null;
  const index = sorted.findIndex((e) => e.id === userId);
  return index < 0 ? null : index + 1;
}
