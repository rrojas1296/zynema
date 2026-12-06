const weights = {
  genre: 0.35,
  similarity: 0.25,
  people: 0.15,
  rating: 0.1,
  popularity: 0.1,
  recent: 0.05,
} as const;
interface Candidate {
  id: string;
  genres: string[];
  people: number[];
  rating: number | null;
  views: number;
  createdAt: Date;
}
interface Signal {
  title: Candidate;
  strength: number;
  completed: boolean;
}

function overlap<T>(left: T[], right: T[]) {
  const all = new Set([...left, ...right]);
  return all.size ? left.filter((value) => right.includes(value)).length / all.size : 0;
}

export function recommend<T extends Candidate>(candidates: T[], history: Signal[], limit: number) {
  const now = Date.now();
  const maxViews = Math.max(1, ...candidates.map(({ views }) => views));
  const affinity = new Map<string, number>();
  const completed = new Set(history.filter((item) => item.completed).map((item) => item.title.id));
  for (const { title, strength } of history) {
    for (const genre of title.genres) affinity.set(genre, (affinity.get(genre) ?? 0) + strength);
  }
  const maximum = Math.max(1, ...affinity.values());
  const recent = (createdAt: Date) =>
    Math.exp(-Math.max(0, now - createdAt.getTime()) / 5_184_000_000);
  const scored = candidates.map((title) => {
    const genre =
      title.genres.reduce((total, id) => total + (affinity.get(id) ?? 0), 0) /
      (maximum * Math.max(1, title.genres.length));
    const similarity = Math.max(
      0,
      ...history
        .filter((entry) => entry.title.id !== title.id)
        .map((entry) => overlap(entry.title.genres, title.genres) * entry.strength),
    );
    const people = Math.max(
      0,
      ...history
        .filter((entry) => entry.title.id !== title.id)
        .map((entry) => overlap(entry.title.people, title.people) * entry.strength),
    );
    const popularity = Math.log1p(title.views) / Math.log1p(maxViews);
    const rating = Math.min(1, Math.max(0, (title.rating ?? 0) / 10));
    const score = history.length
      ? weights.genre * genre +
        weights.similarity * similarity +
        weights.people * people +
        weights.rating * rating +
        weights.popularity * popularity +
        weights.recent * recent(title.createdAt)
      : 0.45 * popularity + 0.35 * rating + 0.2 * recent(title.createdAt);
    return { title, score };
  });
  if (!history.length) {
    const selected: T[] = [];
    const remaining = [...scored];
    while (remaining.length && selected.length < limit) {
      const diversityScore = (entry: (typeof scored)[number]) =>
        entry.score -
        0.2 * Math.max(0, ...selected.map((item) => overlap(item.genres, entry.title.genres)));
      remaining.sort(
        (a, b) => diversityScore(b) - diversityScore(a) || a.title.id.localeCompare(b.title.id),
      );
      selected.push(remaining.shift()!.title);
    }
    return selected;
  }
  return scored
    .sort(
      (a, b) =>
        Number(completed.has(a.title.id)) - Number(completed.has(b.title.id)) || b.score - a.score,
    )
    .slice(0, limit)
    .map(({ title }) => title);
}
