import type { Metadata } from "next";
import { ImportParts } from "@/components/import-parts";
import { PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Importar peças" };

export default async function ImportPage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Importar peças da matriz" back="/ajustes">
        Pode importar de novo quando quiser. O que já foi contado, movimentado ou editado aqui não é trocado.
      </PageHeader>
      <ImportParts />
    </>
  );
}
