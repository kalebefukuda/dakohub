import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PartForm } from "@/components/part-form";
import { PageHeader } from "@/components/ui";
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
      <PageHeader title="Editar peça" back={`/pecas/${id}`} />
      <PartForm part={{ ...part, cost: part.part_costs?.cost ?? null }} groups={groups} />
    </>
  );
}
