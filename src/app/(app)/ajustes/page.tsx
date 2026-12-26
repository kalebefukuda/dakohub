import { ChevronRight, FileDown, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { Empty, Field, IconTile, PageHeader, Panel, PanelBody } from "@/components/ui";
import { requireOwner } from "@/lib/session";
import { addTechnician, setDiscounts, setTechnicianActive, setWarranty } from "./actions";

export const metadata: Metadata = { title: "Ajustes" };

const links = [
  { href: "/ajustes/usuarios", label: "Usuários", text: "Quem entra no sistema e o que cada um pode fazer", icon: Users },
  { href: "/ajustes/importar", label: "Importar peças", text: "Trazer as peças do sistema antigo", icon: FileDown },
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
      <PageHeader title="Ajustes">Valem para as duas lojas.</PageHeader>
      <ul className="mb-5 grid gap-3 md:grid-cols-2 md:gap-4">
        {links.map(({ href, label, text, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="card flex h-full items-center gap-4 px-4 py-4 transition-colors hover:border-[#a9abc0] md:px-5">
              <IconTile><Icon size={19} strokeWidth={1.8} /></IconTile>
              <span className="flex-1"><span className="block font-semibold">{label}</span><span className="block text-sm text-muted">{text}</span></span>
              <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Descontos">
          <PanelBody>
            <ActionForm action={setDiscounts} submit="Salvar descontos">
              <Field label="Desconto máximo do funcionário (%)" hint="Use 0 para o funcionário não dar desconto. O administrador não tem limite.">
                <input className="field max-w-32" name="limit" inputMode="decimal" defaultValue={String(settings.employee_discount_limit).replace(".", ",")} required />
              </Field>
              <Field label="Desconto para técnico (%)" hint="Entra sozinho quando o vendedor marca que o cliente é técnico.">
                <input className="field max-w-32" name="technician" inputMode="decimal" defaultValue={String(settings.technician_discount).replace(".", ",")} required />
              </Field>
            </ActionForm>
          </PanelBody>
        </Panel>
        <Panel title="Garantia do conserto">
          <PanelBody>
            <ActionForm action={setWarranty} submit="Salvar garantia">
              <Field label="Quantos dias" hint="Sai no comprovante de entrega. Em branco, nada é impresso.">
                <input className="field max-w-32" name="days" inputMode="numeric" autoComplete="off" defaultValue={settings.repair_warranty_days ?? ""} />
              </Field>
            </ActionForm>
          </PanelBody>
        </Panel>
        <Panel
          title="Técnicos" hint="Os nomes para escolher no orçamento. Eles não entram no sistema." className="lg:col-span-2"
          action={
            <Dialog trigger={<><UserPlus size={17} aria-hidden /> Adicionar técnico</>} title="Adicionar técnico" icon={<UserPlus size={19} aria-hidden />}>
              <ActionForm action={addTechnician} submit="Adicionar"><Field label="Nome do técnico"><input className="field" name="name" autoComplete="off" required /></Field></ActionForm>
            </Dialog>
          }
        >
          {technicians.length === 0 ? <Empty title="Nenhum técnico ainda" /> : (
            <ul className="divide-y divide-line">
              {technicians.map((technician) => (
                <li key={technician.id} className="flex items-center justify-between gap-4 px-4 py-2.5 md:px-5">
                  <span className={technician.active ? "font-medium" : "text-muted"}>{technician.name}{!technician.active && " · fora da lista"}</span>
                  <ActionForm action={setTechnicianActive} submit={technician.active ? "Tirar da lista" : "Voltar para a lista"} quiet>
                    <input type="hidden" name="technician" value={technician.id} />
                    <input type="hidden" name="active" value={technician.active ? "0" : "1"} />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
