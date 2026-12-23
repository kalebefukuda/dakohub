import { formatPhone, serviceCategories } from "@/lib/repairs";
import { categoryLabels } from "@/lib/sales";
import type { Database } from "@/lib/supabase/types";
import { Field } from "./ui";

type Repair = Database["public"]["Tables"]["repairs"]["Row"];

export function RepairFields({ store, repair }: { store: number; repair?: Repair }) {
  return (
    <>
      <input type="hidden" name="store" value={store} />
      {repair && <input type="hidden" name="repair" value={repair.id} />}
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Nome do cliente"><input className="field" name="customer" autoComplete="off" defaultValue={repair?.customer_name} required /></Field>
        <Field label="Telefone com DDD">
          <input className="field" name="phone" type="tel" autoComplete="off" defaultValue={repair?.customer_phone ? formatPhone(repair.customer_phone) : ""} />
        </Field>
        <Field label="Aparelho" hint="Exemplo: liquidificador, geladeira."><input className="field" name="appliance" autoComplete="off" defaultValue={repair?.appliance} required /></Field>
        <Field label="Marca e modelo"><input className="field" name="brand" autoComplete="off" defaultValue={repair?.brand_model ?? ""} /></Field>
      </div>
      <Field label="Defeito que o cliente contou"><textarea className="field min-h-24 py-3" name="defect" defaultValue={repair?.defect} required /></Field>
      <Field label="O que veio junto" hint="Exemplo: copo, tampa, controle. Sai no comprovante do cliente.">
        <input className="field" name="accessories" autoComplete="off" defaultValue={repair?.accessories ?? ""} />
      </Field>
      <Field label="Tipo de serviço" hint="É como o valor aparece no livro caixa.">
        <select className="field max-w-sm" name="category" defaultValue={repair?.category ?? "service_appliance"}>
          {serviceCategories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
        </select>
      </Field>
    </>
  );
}
