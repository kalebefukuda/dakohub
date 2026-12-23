import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { RepairFields } from "@/components/repair-fields";
import { BackLink, PageHeader } from "@/components/ui";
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
      <BackLink href={`/consertos/${id}`}>Conserto {repair.number}</BackLink>
      <PageHeader title={`Corrigir conserto ${repair.number}`} />
      <div className="card max-w-3xl p-5 md:p-6">
        <ActionForm action={saveRepair} submit="Salvar" className="grid gap-5"><RepairFields store={repair.store_id} repair={repair} /></ActionForm>
      </div>
    </>
  );
}
