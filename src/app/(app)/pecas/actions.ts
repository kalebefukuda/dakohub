"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionState } from "@/lib/action";
import { formatQuantity, parseNumber } from "@/lib/format";
import { getSession, requireOwner } from "@/lib/session";

const invalidQuantity: ActionState = { ok: false, message: "Escreva a quantidade em números, como 12 ou 1,5." };

export async function countStock(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await getSession();
  const quantity = parseNumber(data.get("quantity"));
  if (quantity === null) return invalidQuantity;
  const { error } = await supabase.rpc("count_stock", {
    p_part: String(data.get("part")),
    p_store: Number(data.get("store")),
    p_quantity: quantity,
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: `Contagem salva: ${formatQuantity(quantity)}.` };
}

export async function transferStock(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase, stores } = await getSession();
  const quantity = parseNumber(data.get("quantity"));
  if (quantity === null) return invalidQuantity;
  const from = Number(data.get("from"));
  const { error } = await supabase.rpc("transfer_stock", {
    p_part: String(data.get("part")),
    p_from: from,
    p_to: Number(data.get("store")),
    p_quantity: quantity,
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  const name = stores.find((s) => s.id === from)?.name;
  return { ok: true, message: `Pronto: ${formatQuantity(quantity)} saiu de ${name}.` };
}

export async function adjustStock(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const quantity = parseNumber(data.get("quantity"));
  if (quantity === null || quantity <= 0) return invalidQuantity;
  const { error } = await supabase.rpc("adjust_stock", {
    p_part: String(data.get("part")),
    p_store: Number(data.get("store")),
    p_delta: data.get("direction") === "out" ? -quantity : quantity,
    p_note: String(data.get("note")),
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Estoque atualizado." };
}

export async function setMinimum(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const minimum = parseNumber(data.get("minimum"));
  if (minimum === null || minimum < 0) return invalidQuantity;
  const { error } = await supabase.rpc("set_minimum", {
    p_part: String(data.get("part")),
    p_store: Number(data.get("store")),
    p_minimum: minimum,
  });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Mínimo salvo." };
}

export async function savePart(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const text = (key: string) => String(data.get(key) ?? "").trim();
  if (!text("code") || !text("name")) return { ok: false, message: "Preencha o código e o nome." };

  const amounts: Record<string, number | null> = {};
  for (const [key, label] of [["price", "preço"], ["cost", "custo"]]) {
    amounts[key] = text(key) ? parseNumber(text(key)) : null;
    if (text(key) && (amounts[key] === null || amounts[key] < 0)) {
      return { ok: false, message: `Confira o ${label}. Exemplo: 25,90.` };
    }
  }

  const id = text("id");
  const { data: saved, error } = await supabase.rpc("save_part", {
    // The generated types do not accept null, but the function does.
    p_id: (id || null) as string,
    p_code: text("code"),
    p_name: text("name"),
    p_group: text("group"),
    p_manufacturer_code: text("manufacturer_code"),
    p_barcode: text("barcode"),
    p_unit: text("unit"),
    p_price: amounts.price as number,
    p_cost: amounts.cost as number,
    p_notes: text("notes"),
    p_active: id ? data.get("active") === "on" : true,
  });
  if (error) return failure(error);
  // The part is already saved. Without the photo it still works, and the photo can be sent again on its screen.
  if (!id && text("photo")) await setPartPhoto(saved, text("photo"));
  revalidatePath("/", "layout");
  redirect(`/pecas/${saved}`);
}

/** Null when it worked. */
export async function setPartPhoto(part: string, photo: string | null): Promise<ActionState> {
  const { supabase } = await getSession();
  // The generated types do not accept null, but the function does.
  const { error } = await supabase.rpc("set_part_photo", { p_part: part, p_photo: photo as string });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return null;
}
