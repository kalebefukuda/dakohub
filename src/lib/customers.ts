import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/types";

export type CustomerRow = { id: string; name: string; phone: string | null; document: string | null; last_purchase_at: string | null; total: number };

/** By any part of the name, the phone or the document. Without a text, who came last is first. */
export async function findCustomers(supabase: SupabaseClient<Database>, query: string, limit = 30, offset = 0) {
  const { data, error } = await supabase.rpc("search_customers", { p_query: query, p_limit: limit, p_offset: offset });
  // The generated types do not know which columns may be null.
  return error ? null : (data as unknown as CustomerRow[]);
}
