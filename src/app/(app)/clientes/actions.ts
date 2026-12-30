"use server";

import { revalidatePath } from "next/cache";
import { failure, type ActionState } from "@/lib/action";
import { parsePhone } from "@/lib/repairs";
import { parseDocument } from "@/lib/sales";
import { getSession, requireOwner } from "@/lib/session";

type Saved = ActionState & { customer?: { id: string; name: string; document: string | null } };

export async function saveCustomer(_: ActionState, data: FormData): Promise<Saved> {
  const { supabase } = await getSession();
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const phone = text("phone") ? parsePhone(text("phone")) : "";
  if (phone === null) return { ok: false, message: "Confira o telefone. Ele precisa do DDD, como (65) 90000-0000." };
  const document = text("document") ? parseDocument(text("document")) : "";
  if (document === null) return { ok: false, message: "O CPF ou CNPJ não confere. Corrija ou deixe em branco." };
  const { data: id, error } = await supabase.rpc("save_customer", {
    p_id: text("customer") || undefined, p_name: text("name"), p_phone: phone, p_document: document,
  });
  if (error) return failure(error)!;
  revalidatePath("/clientes");
  return { ok: true, message: "Cliente salvo.", customer: { id, name: text("name"), document: document || null } };
}

export async function deleteCustomer(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("delete_customer", { p_customer: String(data.get("customer")) });
  if (error) return failure(error);
  revalidatePath("/clientes");
  return { ok: true, message: "Cliente apagado." };
}
