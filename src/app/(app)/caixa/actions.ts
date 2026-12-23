"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionState } from "@/lib/action";
import { formatMoney, parseNumber } from "@/lib/format";
import { categoryLabels, methodLabels, type CashCategory, type PaymentMethod } from "@/lib/sales";
import { getSession, requireOwner } from "@/lib/session";

const invalidAmount: ActionState = { ok: false, message: "Escreva o valor em números, como 25,90." };

export async function openCash(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const amount = parseNumber(data.get("amount"));
  if (amount === null) return invalidAmount;
  const { error } = await supabase.rpc("open_cash", { p_store: Number(data.get("store")), p_amount: amount });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Caixa aberto." };
}

export async function closeCash(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const counted = parseNumber(data.get("counted"));
  if (counted === null) return invalidAmount;
  const { error } = await supabase.rpc("close_cash", {
    p_store: Number(data.get("store")),
    p_counted: counted,
    p_note: String(data.get("note") ?? ""),
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect("/livro-caixa");
}

export async function addEntry(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const amount = parseNumber(data.get("amount"));
  const category = String(data.get("category")) as CashCategory;
  const method = String(data.get("method") ?? "cash") as PaymentMethod;
  if (amount === null) return invalidAmount;
  if (!(category in categoryLabels) || !(method in methodLabels)) return { ok: false, message: "Escolha o tipo do lançamento." };
  const { error } = await supabase.rpc("add_cash_entry", {
    p_store: Number(data.get("store")),
    p_category: category,
    p_method: method,
    p_amount: amount,
    p_description: String(data.get("description") ?? ""),
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: `${categoryLabels[category]}: ${formatMoney(amount)} lançado.` };
}

export async function reverseEntry(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("reverse_cash_entry", { p_entry: Number(data.get("entry")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Lançamento desfeito." };
}

export async function payOrder(order: string, total: number, payments: { method: PaymentMethod; amount: number }[]): Promise<ActionState> {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("pay_order", { p_order: order, p_total: total, p_payments: payments });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect(`/vendas/${order}?nova=1`);
}

export async function cancelOrder(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase, canReceive } = await getSession();
  const order = String(data.get("order"));
  const { error } = await supabase.rpc("cancel_order", { p_order: order, p_reason: String(data.get("reason") ?? "") });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect(data.get("paid") ? `/vendas/${order}` : canReceive ? "/caixa" : "/vender");
}
