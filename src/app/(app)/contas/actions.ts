"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionState } from "@/lib/action";
import { parseNumber } from "@/lib/format";
import { requireOwner } from "@/lib/session";

const invalidAmount: ActionState = { ok: false, message: "Escreva o valor em números, como 250,00." };

export async function saveBill(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const amount = parseNumber(data.get("amount"));
  if (amount === null) return invalidAmount;
  const id = String(data.get("bill") ?? "");
  const { error } = await supabase.rpc("save_bill", {
    p_id: id || undefined,
    p_store: Number(data.get("store")),
    p_supplier_name: String(data.get("supplier") ?? ""),
    p_description: String(data.get("description") ?? ""),
    p_due_on: String(data.get("due")),
    p_amount: amount,
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Conta salva." };
}

export async function payBill(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const amount = parseNumber(data.get("amount"));
  if (amount === null) return invalidAmount;
  const { error } = await supabase.rpc("pay_bill", {
    p_bill: String(data.get("bill")),
    p_amount: amount,
    p_paid_on: String(data.get("day")),
    p_from_drawer: data.get("from") === "drawer",
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Conta paga." };
}

export async function undoPayment(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("undo_bill_payment", { p_bill: String(data.get("bill")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Pagamento desfeito." };
}

export async function cancelBill(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("cancel_bill", { p_bill: String(data.get("bill")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect("/contas");
}
