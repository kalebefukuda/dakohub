import type { Metadata } from "next";
import { ImportParts } from "@/components/import-parts";
import { BackLink, PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Importar peças" };

export default async function ImportPage() {
  await requireOwner();
  return (
    <>
      <BackLink href="/ajustes">Ajustes</BackLink>
      <PageHeader title="Importar peças da matriz">
        Pode importar de novo quando quiser. O que já foi contado, movimentado ou editado aqui não é trocado.
      </PageHeader>
      <ImportParts />
    </>
  );
}
