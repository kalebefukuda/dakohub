import { Landmark, Wallet } from "lucide-react";
import { payBill } from "@/app/(app)/contas/actions";
import { today } from "@/lib/sales";
import { ActionForm } from "./action-form";
import { Choices, Field } from "./ui";

export function PayBillForm({ bill }: { bill: { id: string; amount: number } }) {
  return (
    <ActionForm action={payBill} submit="Marcar como paga">
      <input type="hidden" name="bill" value={bill.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Valor pago (R$)" hint="Mude se teve juros ou desconto.">
          <input className="field" name="amount" inputMode="decimal" autoComplete="off" defaultValue={bill.amount.toFixed(2).replace(".", ",")} required />
        </Field>
        <Field label="Dia do pagamento"><input className="field" type="date" name="day" defaultValue={today()} max={today()} required /></Field>
      </div>
      <Choices
        label="De onde saiu o dinheiro?" name="from" defaultValue="bank" columns="sm:grid-cols-2"
        options={[
          { value: "bank", label: "Do banco", hint: "Não mexe no caixa", icon: <Landmark size={18} aria-hidden /> },
          { value: "drawer", label: "Da gaveta do caixa", hint: "Entra como despesa de hoje", icon: <Wallet size={18} aria-hidden /> },
        ]}
      />
    </ActionForm>
  );
}
