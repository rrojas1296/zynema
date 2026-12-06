export function inferMediaName(name: string) {
  const stem = name.replace(/\.[^.]+$/, "");
  const match =
    /(?:^|[.\s_-])s(\d{1,3})e(\d{1,4})(?=\D|$)|(?:^|[.\s_-])(\d{1,3})x(\d{1,4})(?=\D|$)/i.exec(
      stem,
    );
  const year = /(?:^|[.\s_(])((?:19|20)\d{2})(?=$|[).\s_-])/.exec(stem);
  const end = Math.min(match?.index ?? Infinity, year?.index ?? Infinity, stem.length);
  const title = stem
    .slice(0, end)
    .replace(/[._]+/g, " ")
    .replace(/[ -]+$/, "")
    .trim();
  return {
    title,
    year: year?.[1] ? Number(year[1]) : undefined,
    season: match ? Number(match[1] ?? match[3]) : undefined,
    episode: match ? Number(match[2] ?? match[4]) : undefined,
  };
}
