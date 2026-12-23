import type { Metadata } from "next";
import { PartForm } from "@/components/part-form";
import { BackLink, PageHeader } from "@/components/ui";
import { loadGroups } from "@/lib/groups";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Nova peça" };

export default async function NewPartPage() {
  const { supabase } = await requireOwner();
  return (
    <>
      <BackLink href="/pecas">Peças</BackLink>
      <PageHeader title="Nova peça">Depois de cadastrar, informe a quantidade de cada loja na tela da peça.</PageHeader>
      <PartForm groups={await loadGroups(supabase)} />
    </>
  );
}
