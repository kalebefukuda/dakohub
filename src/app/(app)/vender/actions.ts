"use server";

import { revalidatePath } from "next/cache";
import { failure } from "@/lib/action";
import { parseDocument } from "@/lib/sales";
import { getSession } from "@/lib/session";

export type OrderInput = {
  id: string;
  store: number;
  items: { part_id: string; quantity: number; source_store_id: number; unit_price: number | null }[];
  discount: number;
  /** Someone from the register. The database then uses the name and the document from there. */
  customer: string | null;
  customerName: string;
  customerDocument: string;
  technician: boolean;
};

export async function saveOrder(input: OrderInput): Promise<{ ok: boolean; message: string; number?: number }> {
  const { supabase } = await getSession();
  const document = input.customerDocument.trim() ? parseDocument(input.customerDocument) : "";
  if (document === null) return { ok: false, message: "O CPF ou CNPJ não confere. Corrija ou deixe em branco." };
  const { data, error } = await supabase.rpc("save_order", {
    p_id: input.id,
    p_store: input.store,
    p_items: input.items,
    p_discount: input.discount,
    p_customer_name: input.customerName,
    p_customer_document: document,
    p_technician: input.technician,
    p_customer: input.customer ?? undefined,
  });
  if (error) return failure(error)!;
  revalidatePath("/", "layout");
  return { ok: true, message: "", number: data };
}
