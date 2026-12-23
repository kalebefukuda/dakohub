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

export async function setWarranty(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const text = String(data.get("days") ?? "").trim();
  if (text && !/^\d{1,4}$/.test(text)) return { ok: false, message: "Escreva só o número de dias, como 90." };
  const { error } = await supabase.rpc("set_repair_warranty", { p_days: text ? Number(text) : undefined });
  if (error) return failure(error);
  revalidatePath("/ajustes");
  return { ok: true, message: text ? "Garantia salva." : "Garantia apagada. Nada sai no comprovante." };
}

export async function addTechnician(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("add_technician", { p_name: String(data.get("name") ?? "") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Técnico adicionado." };
}

export async function setTechnicianActive(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("set_technician_active", {
    p_technician: Number(data.get("technician")), p_active: data.get("active") === "1",
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return null;
}
