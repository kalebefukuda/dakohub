import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";
import { setDiscounts } from "./actions";

export const metadata: Metadata = { title: "Ajustes" };

const links = [
  ["/ajustes/usuarios", "Usuários", "Quem entra no sistema, em qual loja e com qual acesso"],
  ["/ajustes/importar", "Importar peças", "Trazer as peças da matriz do sistema antigo"],
  ["/conta", "Minha conta", "Trocar a senha ou sair"],
];

export default async function SettingsPage() {
  const { supabase } = await requireOwner();
  const { data: settings, error } = await supabase.from("settings").select("*").single();
  if (error) throw error;
  return (
    <>
      <PageHeader title="Ajustes" />
      <ul className="card divide-y divide-line overflow-hidden">
        {links.map(([href, label, text]) => (
          <li key={href}>
            <Link href={href} className="flex items-center justify-between gap-4 px-4 py-5 -outline-offset-2 transition-colors hover:bg-canvas md:px-6">
              <span><span className="block font-semibold">{label}</span><span className="text-muted">{text}</span></span>
              <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <section className="card mt-8 p-5 md:p-6">
        <h2 className="mb-4 text-lg font-semibold">Descontos</h2>
        <ActionForm action={setDiscounts} submit="Salvar">
          <Field label="Desconto máximo sem o dono (%)" hint="Use 0 para o funcionário não dar desconto. O dono não tem limite.">
            <input className="field max-w-32" name="limit" inputMode="decimal" defaultValue={String(settings.employee_discount_limit).replace(".", ",")} required />
          </Field>
          <Field label="Desconto para técnico (%)" hint="Entra sozinho quando o vendedor marca que o cliente é técnico.">
            <input className="field max-w-32" name="technician" inputMode="decimal" defaultValue={String(settings.technician_discount).replace(".", ",")} required />
          </Field>
        </ActionForm>
      </section>
    </>
  );
}
