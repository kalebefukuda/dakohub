"use client";

import { useState } from "react";
import { closeCash } from "@/app/(app)/caixa/actions";
import { formatMoney, parseNumber } from "@/lib/format";
import { sum } from "@/lib/sales";
import { ActionForm } from "./action-form";
import { Field, Notice } from "./ui";

/** Says right away if the drawer matches, before anything is closed. */
export function CloseCashForm({ store, expected }: { store: number; expected: number }) {
  const [text, setText] = useState("");
  const counted = parseNumber(text);
  const difference = counted === null ? null : sum([counted, -expected]);
  return (
    <ActionForm action={closeCash} submit="Fechar caixa">
      <input type="hidden" name="store" value={store} />
      <p>Conte o dinheiro da gaveta, com o troco do começo. Deve ter <strong>{formatMoney(expected)}</strong>.</p>
      <Field label="Quanto você contou (R$)">
        <input className="field max-w-48" name="counted" inputMode="decimal" autoComplete="off" placeholder="0,00" value={text} onChange={(e) => setText(e.target.value)} required />
      </Field>
      {difference !== null && (
        <Notice role="status" tone={difference === 0 ? "success" : "warning"}>
          {difference === 0 ? "A gaveta bateu." : difference > 0 ? `Sobram ${formatMoney(difference)}. Conte de novo antes de fechar.` : `Faltam ${formatMoney(-difference)}. Conte de novo antes de fechar.`}
        </Notice>
      )}
      <Field label="Observação (opcional)"><input className="field" name="note" autoComplete="off" /></Field>
    </ActionForm>
  );
}
