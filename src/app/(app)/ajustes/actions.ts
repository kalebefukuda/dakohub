"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { parseNumber } from "@/lib/format";
import { requireOwner } from "@/lib/session";

export async function setDiscountLimit(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const limit = parseNumber(data.get("limit"));
  if (limit === null) return { ok: false, message: "Escreva só o número, como 10." };
  const { error } = await supabase.rpc("set_discount_limit", { p_limit: limit });
  if (error) return failure(error);
  revalidatePath("/ajustes");
  return { ok: true, message: "Limite salvo." };
}
