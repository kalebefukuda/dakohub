import "server-only";
import type { createClient } from "./supabase/server";

/** Groups already in use, to suggest while typing. */
export async function loadGroups(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.rpc("part_groups");
  return data ?? [];
}
