import type { Prisma } from "../../../generated/prisma/client.js";

export function titleSearchFilter(query: string) {
  // Keep the same folding as catalog_fold_title in PostgreSQL.
  const folded = query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\\%_]/g, "\\$&");
  return folded ? ({ contains: folded, mode: "insensitive" } satisfies Prisma.StringFilter) : null;
}
