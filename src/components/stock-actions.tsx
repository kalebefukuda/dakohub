"use client";

import { useState } from "react";
import { adjustStock, countStock, setMinimum, transferStock } from "@/app/(app)/pecas/actions";
import type { Store } from "@/lib/session";
import { ActionForm } from "./action-form";
import { Field } from "./ui";

type Props = { part: string; unit: string; store: Store; others: Store[]; owner: boolean; minimum: number };

export function StockActions({ part, unit, store, others, owner, minimum }: Props) {
  const tabs = [
    ["count", "Contar"],
    ["transfer", "Pegar da outra loja"],
    ...(owner ? [["adjust", "Entrada ou saída"], ["minimum", "Estoque mínimo"]] : []),
  ];
  const [tab, setTab] = useState("count");
  const hidden = (
    <>
      <input type="hidden" name="part" value={part} />
      <input type="hidden" name="store" value={store.id} />
    </>
  );
  const quantity = (label: string) => (
    <Field label={`${label} (${unit})`}>
      <input className="field max-w-44" name="quantity" inputMode="decimal" autoComplete="off" required />
    </Field>
  );

  return (
    <section className="card p-5 md:p-6">
      <h2 className="mb-3 section-title">Mexer no estoque: {store.name}</h2>
      <div className="mb-5 flex flex-wrap gap-1">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={`min-h-11 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9 ${
              tab === value ? "bg-accent-soft text-accent-strong" : "text-muted hover:bg-subtle hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "count" && (
        <ActionForm key="count" action={countStock} submit="Salvar contagem" resetOnSuccess>
          {hidden}
          {quantity("Quantas tem na prateleira")}
        </ActionForm>
      )}
      {tab === "transfer" && (
        <ActionForm key="transfer" action={transferStock} submit={`Trazer para ${store.name}`} resetOnSuccess>
          {hidden}
          <input type="hidden" name="from" value={others[0]?.id} />
          <p className="text-muted">Sai do estoque de {others[0]?.name} e entra em {store.name}.</p>
          {quantity("Quantidade")}
        </ActionForm>
      )}
      {tab === "adjust" && (
        <ActionForm key="adjust" action={adjustStock} submit="Salvar" resetOnSuccess>
          {hidden}
          <fieldset className="flex gap-6">
            <legend className="sr-only">Tipo</legend>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="direction" value="in" defaultChecked className="size-5 accent-accent" /> Entrou</label>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="direction" value="out" className="size-5 accent-accent" /> Saiu</label>
          </fieldset>
          {quantity("Quantidade")}
          <Field label="Motivo"><input className="field" name="note" placeholder="Compra, perda, defeito…" required /></Field>
        </ActionForm>
      )}
      {tab === "minimum" && (
        <ActionForm key="minimum" action={setMinimum} submit="Salvar mínimo">
          {hidden}
          <Field label={`Avisar quando chegar a (${unit})`} hint="Use 0 para não avisar.">
            <input className="field max-w-44" name="minimum" inputMode="decimal" defaultValue={String(minimum).replace(".", ",")} required />
          </Field>
        </ActionForm>
      )}
    </section>
  );
}
