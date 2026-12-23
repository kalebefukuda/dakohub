import { saveBill } from "@/app/(app)/contas/actions";
import type { Store } from "@/lib/session";
import { ActionForm } from "./action-form";
import { Field } from "./ui";

type Props = {
  stores: Store[]; suppliers: string[]; store: number;
  bill?: { id: string; description: string; supplier: string; due_on: string; amount: number };
};

export function BillForm({ stores, suppliers, store, bill }: Props) {
  return (
    <ActionForm action={saveBill} submit={bill ? "Salvar alterações" : "Salvar conta"} className="grid gap-5">
      {bill && <input type="hidden" name="bill" value={bill.id} />}
      <Field label="Do que é a conta">
        <input className="field" name="description" autoComplete="off" placeholder="Aluguel, energia, boleto…" defaultValue={bill?.description} required />
      </Field>
      <Field label="Fornecedor (opcional)">
        <input className="field" name="supplier" list="suppliers" autoComplete="off" defaultValue={bill?.supplier} />
      </Field>
      <datalist id="suppliers">{suppliers.map((name) => <option key={name} value={name} />)}</datalist>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Vencimento"><input className="field" type="date" name="due" defaultValue={bill?.due_on} required /></Field>
        <Field label="Valor (R$)">
          <input className="field" name="amount" inputMode="decimal" autoComplete="off" defaultValue={bill && String(bill.amount).replace(".", ",")} required />
        </Field>
      </div>
      <Field label="Loja">
        <select className="field" name="store" defaultValue={store}>
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
    </ActionForm>
  );
}
