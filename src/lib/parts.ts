import "server-only";
import type { getSession } from "./session";

export type StockLine = { quantity: number; minimum: number; counted_at: string | null };
export type PartRow = {
  id: string;
  code: string;
  name: string;
  manufacturer_code: string | null;
  group_name: string | null;
  unit: string;
  price: number | null;
  active: boolean;
  photo: string | null;
  notes: string | null;
  /** By store id. A store without a line has never had this part. */
  stock: Record<string, StockLine>;
  total: number;
};

export const PAGE_SIZE = 40;

export async function searchParts(
  { supabase, store }: Awaited<ReturnType<typeof getSession>>,
  { query, filter, page }: { query: string; filter: string; page: number },
) {
  const { data, error } = await supabase.rpc("search_parts", {
    p_query: query,
    p_filter: filter,
    p_store: store.id,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) throw error;
  // The generated types do not know which columns may be null.
  const rows = data as unknown as PartRow[];
  return { rows, total: rows[0]?.total ?? 0 };
}

export function readSearch(params: Record<string, string | string[] | undefined>, defaultFilter = "active") {
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  return {
    query: text("q").slice(0, 100),
    filter: text("filtro") || defaultFilter,
    page: Math.max(1, Math.trunc(Number(text("pagina"))) || 1),
  };
}
