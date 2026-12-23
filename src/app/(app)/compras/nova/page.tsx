import type { Metadata } from "next";
import { PurchaseEditor } from "@/components/purchase-editor";
import { BackLink, PageHeader } from "@/components/ui";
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
      <BackLink href="/compras">Compras</BackLink>
      <PageHeader title="Nova compra">Use o arquivo da nota ou coloque os itens você mesmo.</PageHeader>
      <PurchaseEditor
        stores={stores} suppliers={suppliers.map((s) => s.name)}
        initial={{ id: null, store: store.id, supplier: "", document: "", key: "", number: "", issuedOn: "", total: "", lines: [], installments: [] }}
      />
    </>
  );
}
