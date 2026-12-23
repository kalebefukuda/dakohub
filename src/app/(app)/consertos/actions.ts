"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionState } from "@/lib/action";
import { parseNumber } from "@/lib/format";
import { parsePhone, serviceCategories } from "@/lib/repairs";
import type { PaymentMethod } from "@/lib/sales";
import { getSession } from "@/lib/session";

const text = (data: FormData, key: string) => String(data.get(key) ?? "");

export async function saveRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const phone = text(data, "phone").trim() ? parsePhone(text(data, "phone")) : "";
  if (phone === null) return { ok: false, message: "Confira o telefone. Ele precisa ter o DDD." };
  const category = serviceCategories.find((c) => c === text(data, "category"));
  if (!category) return { ok: false, message: "Escolha o tipo de serviço." };
  const { data: id, error } = await supabase.rpc("save_repair", {
    p_id: text(data, "repair") || undefined,
    p_store: Number(data.get("store")),
    p_category: category,
    p_customer_name: text(data, "customer"),
    p_customer_phone: phone,
    p_appliance: text(data, "appliance"),
    p_brand_model: text(data, "brand"),
    p_defect: text(data, "defect"),
    p_accessories: text(data, "accessories"),
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect(`/consertos/${id}`);
}

export type QuoteInput = {
  repair: string;
  technician: number | null;
  diagnosis: string;
  labor: number;
  items: { part_id: string; quantity: number; unit_price: number | null }[];
};

export async function saveQuote(input: QuoteInput): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("save_repair_quote", {
    p_repair: input.repair,
    p_technician: input.technician ?? undefined,
    p_diagnosis: input.diagnosis,
    p_labor: input.labor,
    p_items: input.items,
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "" };
}

export async function approveRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("approve_repair", { p_repair: text(data, "repair"), p_total: Number(data.get("total")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Orçamento aprovado." };
}

export async function refuseRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const fee = text(data, "fee").trim() ? parseNumber(data.get("fee")) : 0;
  if (fee === null) return { ok: false, message: "Escreva a taxa em números, como 30,00, ou deixe em branco." };
  const { error } = await supabase.rpc("refuse_repair", { p_repair: text(data, "repair"), p_fee: fee });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Marcado como não aprovado." };
}

export async function markPart(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("use_repair_part", {
    p_repair: text(data, "repair"), p_part: text(data, "part"), p_used: data.get("used") === "1",
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Estoque atualizado." };
}

export async function finishRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("finish_repair", { p_repair: text(data, "repair") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Conserto pronto para retirar." };
}

export async function reopenRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("reopen_repair", { p_repair: text(data, "repair") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Voltou para o conserto." };
}

export async function payRepair(repair: string, total: number, payments: { method: PaymentMethod; amount: number }[]): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("deliver_repair", { p_repair: repair, p_total: total, p_payments: payments });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "" };
}

/** Nothing to pay, such as a refused quote without a fee. */
export async function handBack(_: ActionState, data: FormData): Promise<ActionState> {
  const result = await payRepair(text(data, "repair"), 0, []);
  return result?.ok ? { ok: true, message: "Aparelho entregue." } : result;
}

export async function undoDelivery(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("undo_repair_delivery", { p_repair: text(data, "repair"), p_reason: text(data, "reason") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Entrega desfeita." };
}

export async function cancelRepair(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("cancel_repair", { p_repair: text(data, "repair"), p_reason: text(data, "reason") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Conserto cancelado." };
}
