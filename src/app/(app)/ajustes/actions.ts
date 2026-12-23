"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { parseNumber } from "@/lib/format";
import { requireOwner } from "@/lib/session";

export async function setDiscounts(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const limit = parseNumber(data.get("limit"));
  const technician = parseNumber(data.get("technician"));
  if (limit === null || technician === null) return { ok: false, message: "Escreva só o número, como 10." };
  const { error } = await supabase.rpc("set_discounts", { p_employee_limit: limit, p_technician: technician });
  if (error) return failure(error);
  revalidatePath("/ajustes");
  return { ok: true, message: "Descontos salvos." };
}
