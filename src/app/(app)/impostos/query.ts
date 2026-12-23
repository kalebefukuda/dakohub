import "server-only";
import type { getSession } from "@/lib/session";
import { normalize } from "@/lib/taxes";

export const filters: [string, string][] = [
  ["falta-estoque", "Falta NCM, com estoque"],
  ["falta", "Falta NCM"],
  ["duvida", "Pode ser de outra peça"],
  ["contador", "Falta o contador conferir"],
  ["conferidas", "Conferidas"],
];

/** Active parts in one of the filters. The spreadsheet uses the same list as the screen. */
export function taxQuery({ supabase }: Awaited<ReturnType<typeof getSession>>, filter: string, text: string) {
  let query = supabase
    .from("parts").select("id, code, name, group_name, part_taxes!inner(ncm, status), stock(quantity)", { count: "exact" })
    .eq("active", true);
  if (filter === "duvida") query = query.eq("part_taxes.status", "doubtful").not("part_taxes.ncm", "is", null);
  else if (filter === "contador") query = query.eq("part_taxes.status", "unreviewed").not("part_taxes.ncm", "is", null);
  else if (filter === "conferidas") query = query.eq("part_taxes.status", "reviewed").not("part_taxes.ncm", "is", null);
  else query = query.is("part_taxes.ncm", null);
  if (filter === "falta-estoque") query = query.gt("stock.quantity", 0).not("stock", "is", null);
  for (const word of normalize(text).split(/\s+/).filter(Boolean)) query = query.like("search_text", `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  return query.order("name").order("id");
}
