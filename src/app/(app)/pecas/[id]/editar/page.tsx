import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PartForm } from "@/components/part-form";
import { BackLink, PageHeader } from "@/components/ui";
import { loadGroups } from "@/lib/groups";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Editar peça" };

export default async function EditPartPage({ params }: PageProps<"/pecas/[id]/editar">) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const [{ data: part }, groups] = await Promise.all([
    supabase.from("parts").select("*, part_costs(cost)").eq("id", id).maybeSingle(),
    loadGroups(supabase),
  ]);
  if (!part) notFound();
  return (
    <>
      <BackLink href={`/pecas/${id}`}>Voltar para a peça</BackLink>
      <PageHeader title="Editar peça" />
      <PartForm part={{ ...part, cost: part.part_costs?.cost ?? null }} groups={groups} />
    </>
  );
}
