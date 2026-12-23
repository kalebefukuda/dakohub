import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { RepairFields } from "@/components/repair-fields";
import { PageHeader } from "@/components/ui";
import { getSession } from "@/lib/session";
import { saveRepair } from "../actions";

export const metadata: Metadata = { title: "Novo conserto" };

export default async function NewRepairPage() {
  const { profile, store } = await getSession();
  if (profile.role === "accountant") redirect("/pecas");
  return (
    <>
      <PageHeader title="Novo conserto" back="/consertos">O aparelho entra na loja {store.name}.</PageHeader>
      <ActionForm action={saveRepair} submit="Abrir conserto" className="grid gap-5"><RepairFields store={store.id} /></ActionForm>
    </>
  );
}
