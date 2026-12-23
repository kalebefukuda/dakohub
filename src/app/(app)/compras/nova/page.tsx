import type { Metadata } from "next";
import { PurchaseEditor } from "@/components/purchase-editor";
import { PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Nova compra" };

export default async function NewPurchasePage() {
  const { supabase, store } = await requireOwner();
  const [{ data: stores, error }, { data: suppliers, error: suppliersError }] = await Promise.all([
    supabase.from("stores").select("id, name, cnpj").order("id"),
    supabase.from("suppliers").select("name").order("name"),
  ]);
  if (error || suppliersError) throw error ?? suppliersError;
  return (
    <>
      <PageHeader title="Nova compra" back="/compras" />
      <PurchaseEditor
        stores={stores} suppliers={suppliers.map((s) => s.name)}
        initial={{ id: null, store: store.id, supplier: "", document: "", key: "", number: "", issuedOn: "", total: "", lines: [], installments: [] }}
      />
    </>
  );
}
