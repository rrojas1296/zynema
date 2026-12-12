import { z } from "zod";

const person = z.object({ id: z.number(), name: z.string() });
const schema = z.object({
  cast: z
    .array(person.extend({ character: z.string(), photo: z.string().nullable().optional() }))
    .catch([]),
  crew: z.array(person.extend({ job: z.string() })).catch([]),
  creators: z.array(person).catch([]),
  studios: z.array(z.string()).catch([]),
  countries: z.array(z.string()).catch([]),
});
export function parseMetadata(value: unknown) {
  const parsed = schema.safeParse(value);
  return parsed.success
    ? parsed.data
    : { cast: [], crew: [], creators: [], studios: [], countries: [] };
}
