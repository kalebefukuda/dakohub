"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionState } from "@/lib/action";
import { parseDocument } from "@/lib/sales";
import { requireOwner } from "@/lib/session";

export type MatchedPart = { id: string; code: string; name: string; unit: string; price: number | null; cost: number | null };
export type Match = { part: MatchedPart; pack: number };

const columns = "id, code, name, unit, price, barcode, part_costs(cost)";
type Found = { id: string; code: string; name: string; unit: string; price: number | null; part_costs: { cost: number } | null };
const toPart = ({ id, code, name, unit, price, part_costs }: Found): MatchedPart => ({ id, code, name, unit, price, cost: part_costs?.cost ?? null });

/** Our part for each item: what was chosen last time for this supplier, or the same barcode. Never by similar code. */
export async function matchItems(document: string, items: { supplierCode: string; unit: string; barcode: string }[]): Promise<(Match | null)[]> {
  const { supabase } = await requireOwner();
  const codes = items.map((i) => i.supplierCode).filter(Boolean);
  const barcodes = items.map((i) => i.barcode).filter(Boolean);
  const [known, same] = await Promise.all([
    supabase.from("supplier_parts").select(`supplier_code, unit, pack, suppliers!inner(document), parts(${columns})`)
      .eq("suppliers.document", document).in("supplier_code", codes),
    supabase.from("parts").select(columns).in("barcode", barcodes),
  ]);
  if (known.error || same.error) throw known.error ?? same.error;
  return items.map((item) => {
    const learned = known.data.find((k) => k.supplier_code === item.supplierCode && k.unit === item.unit);
    if (learned) return { part: toPart(learned.parts), pack: learned.pack };
    const byBarcode = item.barcode ? same.data.filter((p) => p.barcode === item.barcode) : [];
    return byBarcode.length === 1 ? { part: toPart(byBarcode[0]), pack: 1 } : null;
  });
}

export async function partCost(part: string): Promise<number | null> {
  const { supabase } = await requireOwner();
  const { data } = await supabase.from("part_costs").select("cost").eq("part_id", part).maybeSingle();
  return data?.cost ?? null;
}

export type PurchaseInput = {
  id: string | null; store: number; supplier: string; document: string;
  key: string; number: string; issuedOn: string; total: number;
  items: {
    supplier_code: string; description: string; unit: string; quantity: number; total: number;
    part_id: string | null; pack: number; stocked: boolean;
  }[];
  installments: { due_on: string; amount: number }[];
};

/** Saves the draft and, when asked, receives it. The id comes back even when receiving fails, because the draft is safe. */
export async function savePurchase(input: PurchaseInput, receive: boolean): Promise<{ id: string | null; message: string }> {
  const { supabase } = await requireOwner();
  const document = input.document.trim() ? parseDocument(input.document) : "";
  if (document === null) return { id: input.id, message: "Confira o CNPJ do fornecedor." };
  const { data: id, error } = await supabase.rpc("save_purchase", {
    p_id: input.id ?? undefined,
    p_store: input.store,
    p_supplier_name: input.supplier,
    p_supplier_document: document,
    p_invoice_key: input.key,
    p_invoice_number: input.number,
    p_issued_on: input.issuedOn || undefined,
    p_total: input.total,
    p_items: input.items,
    p_installments: input.installments,
  });
  if (error) return { id: input.id, message: failure(error)!.message };
  const received = receive ? await supabase.rpc("receive_purchase", { p_purchase: id }) : null;
  revalidatePath("/", "layout");
  return { id, message: received?.error ? failure(received.error)!.message : "" };
}

export async function undoPurchase(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("undo_purchase", { p_purchase: String(data.get("purchase")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Entrada desfeita. A compra voltou para conferir." };
}

export async function cancelPurchase(_: ActionState, data: FormData): Promise<ActionState> {
  const { supabase } = await requireOwner();
  const { error } = await supabase.rpc("cancel_purchase", { p_purchase: String(data.get("purchase")) });
  if (error) return failure(error);
  revalidatePath("/", "layout");
  redirect("/compras");
}
