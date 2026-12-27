// Upgrade only TMDB's own resized image URLs; custom providers keep their URLs intact.
export function heroImageSource(source: string | null): string | null {
  return (
    source?.replace(
      /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w\d+|h\d+)\//,
      "https://image.tmdb.org/t/p/original/",
    ) ?? null
  );
}
