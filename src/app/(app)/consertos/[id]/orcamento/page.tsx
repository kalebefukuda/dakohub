import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RepairQuote } from "@/components/repair-quote";
import { BackLink, PageHeader } from "@/components/ui";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Orçamento" };

const toText = (value: number) => String(value).replace(".", ",");

export default async function QuotePage({ params }: PageProps<"/consertos/[id]/orcamento">) {
  const { id } = await params;
  const { supabase, stores } = await getSession();
  const [{ data: repair }, { data: technicians, error }] = await Promise.all([
    supabase.from("repairs").select("*, repair_items(*, parts(price))").eq("id", id).maybeSingle(),
    supabase.from("technicians").select("*").order("name"),
  ]);
  if (error) throw error;
  if (!repair) notFound();
  if (!["received", "quoted", "approved"].includes(repair.status)) redirect(`/consertos/${id}`);
  const store = stores.find((s) => s.id === repair.store_id)!;

  return (
    <>
      <BackLink href={`/consertos/${id}`}>Conserto {repair.number}</BackLink>
      <PageHeader title={`Orçamento do conserto ${repair.number}`}>
        {repair.appliance}{repair.brand_model && ` ${repair.brand_model}`} de {repair.customer_name}. Defeito: {repair.defect}
      </PageHeader>
      <RepairQuote
        repair={repair.id}
        store={store}
        stores={stores}
        approvedTotal={repair.status === "approved" ? repair.approved_total : null}
        technicians={technicians.filter((t) => t.active || t.id === repair.technician_id)}
        initial={{
          technician: repair.technician_id ? String(repair.technician_id) : "",
          diagnosis: repair.diagnosis ?? "",
          labor: repair.labor ? toText(repair.labor) : "",
          lines: [...repair.repair_items].sort((a, b) => a.line - b.line).map((item) => ({
            part: item.part_id, code: item.code, name: item.name, unit: item.unit, used: item.used,
            quantity: toText(item.quantity), price: toText(item.unit_price), fixedPrice: (item.parts.price ?? 0) > 0.1,
          })),
        }}
      />
    </>
  );
}
