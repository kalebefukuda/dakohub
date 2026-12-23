import type { ReactNode } from "react";
import { formatPhone, serviceCategories } from "@/lib/repairs";
import { categoryLabels } from "@/lib/sales";
import type { Database } from "@/lib/supabase/types";
import { Choices, Field, Panel, PanelBody } from "./ui";

type Repair = Database["public"]["Tables"]["repairs"]["Row"];

export function RepairFields({ store, repair }: { store: number; repair?: Repair }) {
  return (
    <>
      <input type="hidden" name="store" value={store} />
      {repair && <input type="hidden" name="repair" value={repair.id} />}
      <div className="grid items-start gap-5 xl:grid-cols-2">
      <Block title="Cliente">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nome do cliente"><input className="field" name="customer" autoComplete="off" defaultValue={repair?.customer_name} required /></Field>
          <Field label="Telefone com DDD" hint="Para avisar quando ficar pronto.">
            <input className="field" name="phone" type="tel" autoComplete="off" placeholder="(65) 90000-0000" defaultValue={repair?.customer_phone ? formatPhone(repair.customer_phone) : ""} />
          </Field>
        </div>
      </Block>
      <Block title="Aparelho" className="xl:col-start-2 xl:row-span-2 xl:row-start-1">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Aparelho"><input className="field" name="appliance" autoComplete="off" placeholder="Liquidificador, geladeira…" defaultValue={repair?.appliance} required /></Field>
          <Field label="Marca e modelo (opcional)"><input className="field" name="brand" autoComplete="off" defaultValue={repair?.brand_model ?? ""} /></Field>
        </div>
        <Field label="Defeito que o cliente contou"><textarea className="field min-h-24 py-3" name="defect" defaultValue={repair?.defect} required /></Field>
        <Field label="O que veio junto (opcional)" hint="Sai no comprovante do cliente.">
          <input className="field" name="accessories" autoComplete="off" placeholder="Copo, tampa, controle…" defaultValue={repair?.accessories ?? ""} />
        </Field>
      </Block>
      <Block title="Tipo de serviço" hint="É como o valor aparece no livro caixa.">
        <Choices
          label="Escolha um" name="category" defaultValue={repair?.category ?? "service_appliance"}
          options={serviceCategories.map((c) => ({ value: c, label: categoryLabels[c].replace("Serviço ", "").replace(/^(de|do) /, "").replace(/^./, (l) => l.toUpperCase()) }))}
        />
      </Block>
      </div>
    </>
  );
}

function Block({ title, hint, className, children }: { title: string; hint?: string; className?: string; children: ReactNode }) {
  return <Panel title={title} hint={hint} className={className}><PanelBody className="grid gap-5">{children}</PanelBody></Panel>;
}
