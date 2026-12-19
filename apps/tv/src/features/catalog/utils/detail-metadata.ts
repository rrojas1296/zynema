function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const strings = (value: unknown) => [...new Set(list(value).map(text).filter(Boolean))];
const positive = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

export function readDetailMetadata(value: unknown) {
  const data = record(value);
  const people = (value: unknown) =>
    list(value).flatMap((entry) => {
      const person = record(entry);
      const name = text(person.name);
      return name
        ? [
            {
              name,
              character: text(person.character),
              photo: text(person.photo),
              job: text(person.job),
            },
          ]
        : [];
    });

  return {
    cast: people(data.cast),
    crew: people(data.crew),
    creators: people(data.creators),
    studios: strings(data.studios),
    countries: strings(data.countries),
    networks: strings(data.networks),
    certification: text(data.certification),
    releaseDate: text(data.releaseDate),
    lastAirDate: text(data.lastAirDate),
    status: text(data.status),
    runtime: positive(data.runtime),
    voteCount: positive(data.voteCount),
  };
}
