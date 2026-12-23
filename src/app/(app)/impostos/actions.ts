"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { getSession } from "@/lib/session";
import type { SheetRow } from "@/lib/taxes";

/** An empty NCM confirms the one each part already has. */
export async function setNcm(parts: string[], ncm: string, reviewed: boolean): Promise<ActionState> {
  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("set_ncm", { p_parts: parts, p_ncm: ncm, p_reviewed: reviewed });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: data === 1 ? "1 peça salva." : `${data} peças salvas.` };
}

export async function importNcm(rows: SheetRow[]): Promise<{ saved: number; refused: string[] } | { problem: string }> {
  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("import_ncm", { p_rows: rows });
  if (error) return { problem: failure(error)!.message };
  revalidatePath("/", "layout");
  return data as { saved: number; refused: string[] };
}
