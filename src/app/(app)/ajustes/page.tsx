import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";
import { addTechnician, setDiscounts, setTechnicianActive, setWarranty } from "./actions";

export const metadata: Metadata = { title: "Ajustes" };

const links = [
  ["/ajustes/usuarios", "Usuários", "Quem entra no sistema, em qual loja e com qual acesso"],
  ["/ajustes/importar", "Importar peças", "Trazer as peças da matriz do sistema antigo"],
  ["/conta", "Minha conta", "Trocar a senha ou sair"],
];

export default async function SettingsPage() {
  const { supabase } = await requireOwner();
  const [{ data: settings, error }, { data: technicians, error: techniciansError }] = await Promise.all([
    supabase.from("settings").select("*").single(),
    supabase.from("technicians").select("*").order("active", { ascending: false }).order("name"),
  ]);
  if (error || techniciansError) throw error ?? techniciansError;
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
      <section className="card mt-8 p-5 md:p-6">
        <h2 className="mb-4 text-lg font-semibold">Consertos</h2>
        <ActionForm action={setWarranty} submit="Salvar">
          <Field label="Garantia do conserto (dias)" hint="Sai no comprovante de entrega. Em branco, nada é impresso.">
            <input className="field max-w-32" name="days" inputMode="numeric" autoComplete="off" defaultValue={settings.repair_warranty_days ?? ""} />
          </Field>
        </ActionForm>
        <h3 className="mb-1 mt-8 font-semibold">Técnicos</h3>
        <p className="mb-4 text-muted">São os nomes que aparecem para escolher no orçamento. Eles não entram no sistema.</p>
        {technicians.length > 0 && (
          <ul className="mb-5 divide-y divide-line border-y border-line">
            {technicians.map((technician) => (
              <li key={technician.id} className="flex items-center justify-between gap-4 py-2">
                <span className={technician.active ? "font-medium" : "text-muted"}>{technician.name}{!technician.active && " · fora da lista"}</span>
                <ActionForm action={setTechnicianActive} submit={technician.active ? "Tirar da lista" : "Voltar para a lista"} quiet>
                  <input type="hidden" name="technician" value={technician.id} />
                  <input type="hidden" name="active" value={technician.active ? "0" : "1"} />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addTechnician} submit="Adicionar técnico" resetOnSuccess>
          <Field label="Nome do técnico"><input className="field max-w-sm" name="name" autoComplete="off" required /></Field>
        </ActionForm>
      </section>
    </>
  );
}
