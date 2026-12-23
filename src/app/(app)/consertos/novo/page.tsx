import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { RepairFields } from "@/components/repair-fields";
import { BackLink, PageHeader } from "@/components/ui";
import { getSession } from "@/lib/session";
import { saveRepair } from "../actions";

export const metadata: Metadata = { title: "Novo conserto" };

export default async function NewRepairPage() {
  const { profile, store } = await getSession();
  if (profile.role === "accountant") redirect("/pecas");
  return (
    <>
      <BackLink href="/consertos">Consertos</BackLink>
      <PageHeader title="Novo conserto">O aparelho entra na loja {store.name}.</PageHeader>
      <div className="card max-w-3xl p-5 md:p-6">
        <ActionForm action={saveRepair} submit="Abrir conserto" className="grid gap-5"><RepairFields store={store.id} /></ActionForm>
      </div>
    </>
  );
}
