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

/** What this store sold last, so the search does not start empty. */
export async function recentParts({ supabase, store }: Awaited<ReturnType<typeof getSession>>): Promise<PartRow[]> {
  const { data: orders, error } = await supabase
    .from("orders").select("order_items(part_id)").eq("store_id", store.id).neq("status", "cancelled")
    .order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  const ids = [...new Set(orders.flatMap((o) => o.order_items.map((i) => i.part_id)))].slice(0, 8);
  if (!ids.length) return [];
  const { data: parts, error: partsError } = await supabase
    .from("parts").select("id, code, name, manufacturer_code, group_name, unit, price, active, stock(store_id, quantity, minimum, counted_at)")
    .in("id", ids).eq("active", true);
  if (partsError) throw partsError;
  return parts
    .map((part) => ({ ...part, stock: Object.fromEntries(part.stock.map((line) => [line.store_id, line])), total: 0 }))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

export function readSearch(params: Record<string, string | string[] | undefined>, defaultFilter = "active") {
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  return {
    query: text("q").slice(0, 100),
    filter: text("filtro") || defaultFilter,
    page: Math.max(1, Math.trunc(Number(text("pagina"))) || 1),
  };
}
