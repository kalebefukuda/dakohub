import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { RepairFields } from "@/components/repair-fields";
import { PageHeader } from "@/components/ui";
import { getSession } from "@/lib/session";
import { saveRepair } from "../../actions";

export const metadata: Metadata = { title: "Corrigir conserto" };

export default async function EditRepairPage({ params }: PageProps<"/consertos/[id]/editar">) {
  const { id } = await params;
  const { supabase } = await getSession();
  const { data: repair } = await supabase.from("repairs").select("*").eq("id", id).maybeSingle();
  if (!repair) notFound();
  if (repair.status === "delivered" || repair.status === "cancelled") redirect(`/consertos/${id}`);
  return (
    <>
      <Link href={`/consertos/${id}`} className="mb-4 inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">← Conserto {repair.number}</Link>
      <PageHeader title={`Corrigir conserto ${repair.number}`} />
      <div className="card max-w-3xl p-5 md:p-8">
        <ActionForm action={saveRepair} submit="Salvar" className="grid gap-5"><RepairFields store={repair.store_id} repair={repair} /></ActionForm>
      </div>
    </>
  );
}
