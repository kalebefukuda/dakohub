"use client";

import { X } from "lucide-react";
import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/action";
import { formatMoney, parseNumber } from "@/lib/format";
import { methodLabels, sum, type PaymentMethod } from "@/lib/sales";
import { Field } from "./ui";

const methods = Object.keys(methodLabels) as PaymentMethod[];
const toText = (value: number) => value.toFixed(2).replace(".", ",");

type Payment = { method: PaymentMethod; amount: number };
type Props = { total: number; pay: (payments: Payment[]) => Promise<ActionState> };

export function PaymentForm({ total, pay }: Props) {
  const [parts, setParts] = useState<{ method: PaymentMethod; amount: string }[]>([]);
  const [received, setReceived] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const missing = sum([total, ...parts.map((p) => -(parseNumber(p.amount) ?? 0))]);
  const cash = sum(parts.filter((p) => p.method === "cash").map((p) => parseNumber(p.amount) ?? 0));
  const change = sum([parseNumber(received) ?? 0, -cash]);

  function choose(method: PaymentMethod) {
    setMessage("");
    // One tap covers the usual case: everything paid in a single way.
    if (parts.length === 1 && missing === 0) setParts([{ method, amount: toText(total) }]);
    else if (missing > 0 && !parts.some((p) => p.method === method)) setParts([...parts, { method, amount: toText(missing) }]);
  }

  function confirm() {
    setMessage("");
    startTransition(async () => {
      const result = await pay(parts.map((p) => ({ method: p.method, amount: parseNumber(p.amount) ?? 0 })));
      if (result && !result.ok) setMessage(result.message);
    });
  }

  return (
    <section className="card p-5 md:p-6">
      <h2 className="mb-3 section-title">Como o cliente pagou?</h2>
      <div className="grid grid-cols-2 gap-2">
        {methods.map((method) => (
          <button
            key={method}
            aria-pressed={parts.some((p) => p.method === method)}
            onClick={() => choose(method)}
            className={`min-h-14 rounded-[10px] border px-3 text-[15px] font-semibold transition-colors ${
              parts.some((p) => p.method === method) ? "border-ink bg-ink text-white" : "border-[#cbccda] hover:border-ink"
            }`}
          >
            {methodLabels[method]}
          </button>
        ))}
      </div>

      {parts.length > 0 && (
        <div className="mt-5 grid gap-4">
          {parts.map((part) => (
            <div key={part.method} className="flex items-end gap-2">
              <div className="flex-1">
                <Field label={`${methodLabels[part.method]} (R$)`}>
                  <input
                    className="field" inputMode="decimal" value={part.amount}
                    onChange={(e) => setParts(parts.map((p) => (p.method === part.method ? { ...p, amount: e.target.value } : p)))}
                  />
                </Field>
              </div>
              <button
                aria-label={`Tirar ${methodLabels[part.method]}`}
                className="grid size-[46px] place-items-center rounded-[10px] text-muted hover:text-danger"
                onClick={() => setParts(parts.filter((p) => p.method !== part.method))}
              >
                <X size={20} aria-hidden />
              </button>
            </div>
          ))}
          {cash > 0 && (
            <div className="flex items-end gap-4 border-t border-line pt-4">
              <Field label="Cliente entregou (R$)">
                <input className="field w-40" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} />
              </Field>
              {received && change >= 0 && <p className="pb-2.5 text-lg">Troco <strong>{formatMoney(change)}</strong></p>}
              {received && change < 0 && <p className="pb-2.5 text-danger">Faltam {formatMoney(-change)}</p>}
            </div>
          )}
          {missing !== 0 && (
            <p className={missing < 0 ? "text-danger" : "text-muted"}>
              {missing > 0 ? `Faltam ${formatMoney(missing)}. Escolha outra forma ou corrija o valor.` : `Passou ${formatMoney(-missing)} do total.`}
            </p>
          )}
        </div>
      )}
      <button className="btn btn-primary mt-6 w-full" disabled={pending || missing !== 0} onClick={confirm}>
        {pending ? "Confirmando…" : `Confirmar pagamento de ${formatMoney(total)}`}
      </button>
      <p role="alert" className="mt-3 text-sm text-danger empty:hidden">{message}</p>
    </section>
  );
}
