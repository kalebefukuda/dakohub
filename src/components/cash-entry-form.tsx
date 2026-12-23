"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { addEntry } from "@/app/(app)/caixa/actions";
import { categoryLabels, isDrawerOnly, isOutgoing, methodLabels, type CashCategory, type PaymentMethod } from "@/lib/sales";
import { ActionForm } from "./action-form";
import { Choices, Field } from "./ui";

const categories = (Object.keys(categoryLabels) as CashCategory[]).filter((c): c is Exclude<CashCategory, "part_sale"> => c !== "part_sale");
const hints: Partial<Record<CashCategory, string>> = {
  expense: "Gasto da loja",
  cash_withdrawal: "Tirou para guardar",
  cash_supply: "Não é venda",
  other_income: "Sucata, devolução",
};

/** First which way the money went, then what it was. Nobody has to read a long list. */
export function CashEntryForm({ store }: { store: number }) {
  const [way, setWay] = useState<"in" | "out">("in");
  const options = categories.filter((c) => isOutgoing(c) === (way === "out"));
  const [chosen, setChosen] = useState(options[0]);
  const category = options.includes(chosen) ? chosen : options[0];
  const mustExplain = category === "expense" || category === "other_income";
  return (
    <ActionForm action={addEntry} submit="Lançar">
      <input type="hidden" name="store" value={store} />
      <Choices
        label="O dinheiro entrou ou saiu?" name="way" value={way} onChange={setWay}
        options={[
          { value: "in", label: "Entrou", icon: <ArrowDownLeft size={18} aria-hidden /> },
          { value: "out", label: "Saiu", icon: <ArrowUpRight size={18} aria-hidden /> },
        ]}
      />
      <Choices label="O que foi?" name="category" value={category} onChange={setChosen} options={options.map((c) => ({ value: c, label: categoryLabels[c], hint: hints[c] }))} />
      <Field label="Valor (R$)"><input className="field max-w-48" name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" required /></Field>
      {!isDrawerOnly(category) && (
        <Choices<PaymentMethod>
          label="Como foi pago?" name="method" defaultValue="cash"
          options={(Object.keys(methodLabels) as PaymentMethod[]).map((value) => ({ value, label: methodLabels[value] }))}
        />
      )}
      <Field label={mustExplain ? "Explique o que foi" : "Observação (opcional)"}>
        <input className="field" name="description" autoComplete="off" placeholder={category === "expense" ? "Café, frete, material de limpeza…" : undefined} required={mustExplain} />
      </Field>
    </ActionForm>
  );
}
