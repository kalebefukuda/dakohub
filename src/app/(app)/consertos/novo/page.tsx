import type { Metadata } from "next";
import Link from "next/link";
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
      <Link href="/consertos" className="mb-4 inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">← Consertos</Link>
      <PageHeader title="Novo conserto">O aparelho entra na loja {store.name}.</PageHeader>
      <div className="card max-w-3xl p-5 md:p-8">
        <ActionForm action={saveRepair} submit="Abrir conserto" className="grid gap-5"><RepairFields store={store.id} /></ActionForm>
      </div>
    </>
  );
}
