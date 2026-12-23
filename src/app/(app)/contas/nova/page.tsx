import type { Metadata } from "next";
import { BillForm } from "@/components/bill-form";
import { BackLink, PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Nova conta" };

export default async function NewBillPage() {
  const { supabase, store, stores } = await requireOwner();
  const { data: suppliers, error } = await supabase.from("suppliers").select("name").order("name");
  if (error) throw error;
  return (
    <>
      <BackLink href="/contas">Contas a pagar</BackLink>
      <PageHeader title="Nova conta">Para contas que não vieram de uma compra, como aluguel e energia.</PageHeader>
      <div className="card max-w-2xl p-5 md:p-6">
        <BillForm stores={stores} store={store.id} suppliers={suppliers.map((s) => s.name)} />
      </div>
    </>
  );
}
