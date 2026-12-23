"use client";

import { useState } from "react";
import { addEntry } from "@/app/(app)/caixa/actions";
import { categoryLabels, isDrawerOnly, methodLabels, type CashCategory } from "@/lib/sales";
import { ActionForm } from "./action-form";
import { Field } from "./ui";

const categories = (Object.keys(categoryLabels) as CashCategory[]).filter((c) => c !== "part_sale");

export function CashEntryForm({ store }: { store: number }) {
  const [category, setCategory] = useState<CashCategory>("service_appliance");
  return (
    <ActionForm action={addEntry} submit="Lançar" className="grid gap-4" resetOnSuccess>
      <input type="hidden" name="store" value={store} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo">
          <select className="field" name="category" value={category} onChange={(e) => setCategory(e.target.value as CashCategory)}>
            {categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
          </select>
        </Field>
        <Field label="Valor (R$)"><input className="field" name="amount" inputMode="decimal" autoComplete="off" required /></Field>
        {!isDrawerOnly(category) && (
          <Field label="Forma">
            <select className="field" name="method">
              {Object.entries(methodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
        )}
        <Field label="Descrição">
          <input className="field" name="description" autoComplete="off" required={category === "expense" || category === "other_income"} />
        </Field>
      </div>
    </ActionForm>
  );
}
