import type { SupabaseClient } from "@supabase/supabase-js";
import type { PartRow } from "./parts";
import type { Database } from "./supabase/types";

/** How many parts come at a time while the seller scrolls. */
export const CATALOG_PAGE = 60;
export const VIEW_COOKIE = "venda-visao";
export type CatalogView = "list" | "photos";
export const keepView = (view: CatalogView) => {
  document.cookie = `${VIEW_COOKIE}=${view}; path=/; max-age=31536000; samesite=lax`;
};

export const sorts = { sold: "Mais vendidas", name: "Nome, de A a Z", cheap: "Menor preço", expensive: "Maior preço" };
export type CatalogSearch = { query: string; group: string; inStock: boolean; sort: keyof typeof sorts };
export const startSearch: CatalogSearch = { query: "", group: "", inStock: false, sort: "sold" };
export type CatalogRows = { rows: PartRow[]; total: number };

/** Null when it fails. Runs on the server for the first parts and on the device for the rest. */
export async function findParts(supabase: SupabaseClient<Database>, store: number, search: CatalogSearch, offset = 0): Promise<CatalogRows | null> {
  const { data, error } = await supabase.rpc("search_parts", {
    p_query: search.query, p_filter: search.inStock ? "in_stock" : "active", p_store: store,
    p_group: search.group || undefined, p_sort: search.sort, p_limit: CATALOG_PAGE, p_offset: offset,
  });
  if (error) return null;
  // The generated types do not know which columns may be null.
  const rows = data as unknown as PartRow[];
  return { rows, total: rows[0]?.total ?? 0 };
}
